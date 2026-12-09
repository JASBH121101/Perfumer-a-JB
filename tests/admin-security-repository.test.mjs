import test from "node:test";
import assert from "node:assert/strict";
import {
  AdminSecurityConflictError,
  PostgresAdminSecurityRepository,
} from "../src/platform/postgres-admin-security-repository.mjs";

function createDatabase({ first = null, all = [], batchResults = null } = {}) {
  const database = {
    prepared: [],
    batchCalls: [],
    prepare(sql) {
      const query = { sql, values: [] };
      query.bind = (...values) => { query.values = values; return query; };
      query.first = async () => first;
      query.all = async () => ({ results: all });
      query.run = async () => ({ success: true, meta: { changes: 1 } });
      this.prepared.push(query);
      return query;
    },
    async batch(statements, options = {}) {
      this.batchCalls.push(statements);
      const results = batchResults ?? statements.map(() => ({ results: [{ id: "row-1" }] }));
      options.validateResults?.(results);
      return results;
    },
  };
  return database;
}

test("security audit events persist actor, outcome and bounded metadata", async () => {
  const database = createDatabase();
  const repository = new PostgresAdminSecurityRepository(database, {
    clock: () => new Date("2026-12-09T18:00:00.000Z"),
    idFactory: () => "event-1",
  });
  assert.equal(await repository.recordSecurityEvent({
    action: "admin.access_denied",
    resourceType: "admin_route",
    resourceId: "/api/admin/finance",
    outcome: "denied",
    metadata: { method: "GET" },
  }, { id: "owner-1", displayName: "Propietario" }), true);
  const query = database.prepared[0];
  assert.match(query.sql, /INSERT INTO security_audit_log/u);
  assert.equal(query.values[1], "owner-1");
  assert.equal(query.values[2], "Propietario");
  assert.equal(query.values[6], "denied");
  assert.equal(JSON.parse(query.values[8]).method, "GET");
});

test("backup registration is a manual reference and is written atomically with its audit event", async () => {
  const database = createDatabase({
    batchResults: [
      { results: [{ id: "backup-1" }] },
      { results: [{ id: "event-1" }] },
    ],
  });
  const repository = new PostgresAdminSecurityRepository(database, {
    clock: () => new Date("2026-12-09T18:00:00.000Z"),
    idFactory: () => "backup-1",
  });
  const backup = await repository.registerBackup({
    provider: "neon",
    reference: "snapshot-2026-12-09",
  }, { actor: { id: "owner-1", displayName: "Propietario" } });
  assert.equal(backup.status, "started");
  assert.equal(backup.recordedManually, true);
  assert.equal(database.batchCalls.length, 1);
  assert.equal(database.batchCalls[0].length, 2);
  assert.match(database.batchCalls[0][0].sql, /INSERT INTO security_backup_register/u);
  assert.equal(database.batchCalls[0][1].values[3], "backup.registered");
  await assert.rejects(() => repository.registerBackup({ provider: "unknown", reference: "snapshot" }), TypeError);
});

test("manual backup verification requires evidence and records that it was manually attested", async () => {
  const database = createDatabase({
    first: { id: "backup-1", status: "succeeded" },
    batchResults: [
      { results: [{ id: "backup-1" }] },
      { results: [{ id: "event-1" }] },
    ],
  });
  const repository = new PostgresAdminSecurityRepository(database, {
    clock: () => new Date("2026-12-09T18:05:00.000Z"),
    idFactory: () => "event-1",
  });
  await assert.rejects(
    () => repository.updateBackupStatus("backup-1", "verified", {
      actor: { id: "owner-1" },
      verificationEvidence: "comprobado",
    }),
    /al menos 20 caracteres/u,
  );
  assert.equal(database.batchCalls.length, 0);
  const result = await repository.updateBackupStatus("backup-1", "verified", {
    actor: { id: "owner-1" },
    verificationEvidence: "Restauración comprobada en entorno de prueba 2026-12-09",
  });
  assert.equal(result.status, "verified");
  assert.equal(result.verifiedManually, true);
  const update = database.batchCalls[0][0];
  assert.match(update.sql, /metadata=CASE WHEN \?='verified' THEN metadata \|\| \?::jsonb/u);
  const storedEvidence = JSON.parse(update.values[6]);
  assert.equal(storedEvidence.verifiedManually, true);
  assert.match(storedEvidence.verificationEvidence, /Restauración comprobada/u);
  assert.equal(database.batchCalls[0][1].values[3], "backup.verified");
});

test("backup status transitions reject an invalid lifecycle change", async () => {
  const database = createDatabase({ first: { id: "backup-1", status: "failed" } });
  const repository = new PostgresAdminSecurityRepository(database);
  await assert.rejects(
    () => repository.updateBackupStatus("backup-1", "verified", {
      verificationEvidence: "Evidencia suficiente para validar el respaldo",
    }),
    error => error instanceof AdminSecurityConflictError,
  );
  assert.equal(database.batchCalls.length, 0);
});

test("security event listing respects outcome filter and bounded page size", async () => {
  const database = createDatabase({
    all: [{
      id: "event-1", actor_user_id: "owner-1", actor_label: "Propietario",
      action: "admin.access_denied", resource_type: "admin_route",
      resource_id: "/api/admin/finance", outcome: "denied",
      metadata: '{"method":"GET"}', occurred_at: "2026-12-09T18:00:00Z",
    }],
  });
  const repository = new PostgresAdminSecurityRepository(database);
  const events = await repository.listAudit({ limit: 500, outcome: "denied" });
  assert.equal(events.length, 1);
  assert.equal(events[0].outcome, "denied");
  assert.equal(events[0].metadata.method, "GET");
  assert.equal(database.prepared[0].values[0], "denied");
  assert.equal(database.prepared[0].values[2], 100);
});

test("automated backup records are distinguished from manual references", async () => {
  const database = createDatabase({
    first: {
      id: "backup-auto-1",
      provider: "cloudflare-r2",
      reference: "__private_backups/1796840000000-123e4567-e89b-42d3-a456-426614174000.jbdbk",
      status: "succeeded",
      started_at: "2026-12-09T18:00:00.000Z",
      completed_at: "2026-12-09T18:01:00.000Z",
      verified_at: null,
      metadata: { recordedManually: false },
    },
    batchResults: [
      { results: [{ id: "backup-auto-1" }] },
      { results: [{ id: "event-1" }] },
    ],
  });
  const repository = new PostgresAdminSecurityRepository(database, {
    clock: () => new Date("2026-12-09T18:00:00.000Z"),
    idFactory: () => "backup-auto-1",
  });
  const backup = await repository.registerBackup({
    provider: "cloudflare-r2",
    reference: "__private_backups/1796840000000-123e4567-e89b-42d3-a456-426614174000.jbdbk",
  }, { actor: { id: "owner-1" }, recordedManually: false });
  assert.equal(backup.recordedManually, false);
  assert.equal(JSON.parse(database.batchCalls[0][0].values[4]).recordedManually, false);
  assert.equal(JSON.parse(database.batchCalls[0][1].values[8]).recordedManually, false);
  const stored = await repository.getBackup("backup-auto-1");
  assert.equal(stored.metadata.recordedManually, false);
  assert.match(database.prepared.at(-1).sql, /FROM security_backup_register WHERE id=\?/u);
});
