import test from "node:test";
import assert from "node:assert/strict";
const repositoryModuleUrl = new URL("../src/platform/postgres-admin-notifications-repository.mjs", import.meta.url).href;
let PostgresAdminNotificationsRepository = null;
try {
  ({ PostgresAdminNotificationsRepository } = await import(repositoryModuleUrl));
} catch (error) {
  // This contract is introduced ahead of its implementation in an isolated PR.
  // Skip only while that exact module is absent; do not hide missing transitive dependencies.
  if (error?.code !== "ERR_MODULE_NOT_FOUND" || error?.url !== repositoryModuleUrl) throw error;
}

function notificationRow() {
  return {
    id: "notification-1",
    type: "complaint",
    channel: "whatsapp",
    priority: "critical",
    title: "Reclamo pendiente de revisión",
    body: "Hay un reclamo que requiere atención del equipo.",
    conversation_id: "conversation-1",
    status: "unread",
    created_at: "2026-12-25T18:00:00.000Z",
    read_at: null,
    resolved_at: null,
    metadata: { source: "jb-automation-engine" },
  };
}

function fakeDatabase({ insertRow = notificationRow(), existingRow = null } = {}) {
  const calls = [];
  const db = {
    calls,
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          calls.push({ method: "first", sql: this.sql, values: this.values });
          if (this.sql.includes("INSERT INTO admin_notifications")) return insertRow;
          if (this.sql.includes("SELECT id, type, channel")) return existingRow;
          return null;
        },
      };
      return statement;
    },
  };
  return db;
}

const input = {
  id: "notification-new",
  adminUserId: "owner-1",
  type: "complaint",
  channel: "whatsapp",
  priority: "critical",
  title: "Reclamo pendiente de revisión",
  body: "Hay un reclamo que requiere atención del equipo.",
  conversationId: "conversation-1",
  sourceEventId: "automation-alert-event-1",
  metadata: { source: "jb-automation-engine" },
};

test("Admin notification repository persists source event identity for idempotent alerts", { skip: !PostgresAdminNotificationsRepository }, async () => {
  const db = fakeDatabase();
  const repository = new PostgresAdminNotificationsRepository(db, {
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
  });
  const result = await repository.createNotification(input);
  assert.equal(result.id, "notification-1");
  assert.match(db.calls[0].sql, /source_event_id/u);
  assert.match(db.calls[0].sql, /ON CONFLICT \(admin_user_id, source_event_id\) DO NOTHING/u);
  assert.equal(db.calls[0].values.includes("automation-alert-event-1"), true);
});

test("duplicate Admin alert event returns the existing notification instead of creating another", { skip: !PostgresAdminNotificationsRepository }, async () => {
  const existing = notificationRow();
  const db = fakeDatabase({ insertRow: null, existingRow: existing });
  const repository = new PostgresAdminNotificationsRepository(db);
  const result = await repository.createNotification(input);
  assert.equal(result.id, "notification-1");
  assert.equal(db.calls.length, 2);
  assert.match(db.calls[1].sql, /WHERE admin_user_id = \? AND source_event_id = \?/u);
  assert.deepEqual(db.calls[1].values, ["owner-1", "automation-alert-event-1"]);
});

test("source event identity is optional for ordinary Admin system notifications", { skip: !PostgresAdminNotificationsRepository }, async () => {
  const db = fakeDatabase();
  const repository = new PostgresAdminNotificationsRepository(db);
  const result = await repository.createNotification({ ...input, sourceEventId: null, type: "system_test", channel: "admin" });
  assert.equal(result.id, "notification-1");
  assert.equal(db.calls[0].values.includes(null), true);
});
