import test from "node:test";
import assert from "node:assert/strict";
import {
  createEncryptedDatabaseBackup,
  restoreEncryptedDatabaseBackup,
} from "../src/platform/database-backup.mjs";

const encryptionKey = Buffer.alloc(32, 23).toString("base64");

class FakePostgresClient {
  constructor({
    tableName = "admin_users",
    rows = [{ id: "owner-1", display_name: "Propietario" }],
    rlsRows = [],
    foreignKeyRows = [],
    failOnInsert = false,
  } = {}) {
    this.tableName = tableName;
    this.rows = rows;
    this.rlsRows = rlsRows;
    this.foreignKeyRows = foreignKeyRows;
    this.failOnInsert = failOnInsert;
    this.calls = [];
  }

  async query(sql, values = []) {
    this.calls.push({ sql, values });
    if (sql.includes("FROM information_schema.tables")) {
      return { rows: [{ table_name: this.tableName }] };
    }
    if (sql.includes("FROM pg_class")) return { rows: this.rlsRows };
    if (sql.includes("FROM information_schema.columns")) {
      return { rows: [
        { table_name: this.tableName, column_name: "id", ordinal_position: 1, data_type: "text", udt_name: "text", is_nullable: "NO", column_default: null, is_identity: "NO", is_generated: "NEVER" },
        { table_name: this.tableName, column_name: "display_name", ordinal_position: 2, data_type: "text", udt_name: "text", is_nullable: "NO", column_default: null, is_identity: "NO", is_generated: "NEVER" },
      ] };
    }
    if (sql.includes("FROM pg_constraint")) return { rows: this.foreignKeyRows };
    if (sql.startsWith("SELECT * FROM")) return { rows: this.rows };
    if (this.failOnInsert && sql.startsWith("INSERT INTO")) throw new Error("synthetic insert failure");
    if (/^SELECT pg_get_serial_sequence/u.test(sql)) return { rows: [{ sequence_name: null }] };
    return { rows: [], rowCount: 0 };
  }
}

class FakeR2Bucket {
  constructor() { this.objects = new Map(); }
  async put(key, value, options) {
    this.objects.set(key, { bytes: new Uint8Array(value), options });
  }
  async get(key) {
    const object = this.objects.get(key);
    if (!object) return null;
    return {
      arrayBuffer: async () => object.bytes.slice().buffer,
      httpMetadata: object.options.httpMetadata,
      customMetadata: object.options.customMetadata,
    };
  }
}

test("backup creation writes an authenticated encrypted object under the private prefix", async () => {
  const database = { client: new FakePostgresClient() };
  const bucket = new FakeR2Bucket();
  const result = await createEncryptedDatabaseBackup({ database, bucket, encryptionKey });
  assert.match(result.key, /^__private_backups\//u);
  assert.equal(result.tableCount, 1);
  assert.equal(result.rowCount, 1);
  const object = bucket.objects.get(result.key);
  assert.equal(object.options.customMetadata.encrypted, "true");
  assert.equal(object.options.httpMetadata.cacheControl, "private, no-store, max-age=0");
  assert.equal(Buffer.from(object.bytes).includes(Buffer.from("Propietario")), false);
});

test("restore decrypts and replaces rows only after validating the encryption key and schema", async () => {
  const source = { client: new FakePostgresClient() };
  const bucket = new FakeR2Bucket();
  const backup = await createEncryptedDatabaseBackup({ database: source, bucket, encryptionKey });
  const targetClient = new FakePostgresClient({ rows: [{ id: "other", display_name: "Otra cuenta" }] });
  const result = await restoreEncryptedDatabaseBackup({
    database: { client: targetClient }, bucket, encryptionKey, key: backup.key,
  });
  assert.equal(result.rowCount, 1);
  assert.ok(targetClient.calls.some(call => call.sql.startsWith("TRUNCATE TABLE")));
  assert.ok(targetClient.calls.some(call => call.sql.startsWith("INSERT INTO") && call.values.includes("owner-1")));
  assert.ok(targetClient.calls.some(call => call.sql === "COMMIT"));
});

test("wrong encryption key fails closed before any destructive SQL", async () => {
  const source = { client: new FakePostgresClient() };
  const bucket = new FakeR2Bucket();
  const backup = await createEncryptedDatabaseBackup({ database: source, bucket, encryptionKey });
  const targetClient = new FakePostgresClient();
  await assert.rejects(
    () => restoreEncryptedDatabaseBackup({
      database: { client: targetClient },
      bucket,
      encryptionKey: Buffer.alloc(32, 24).toString("base64"),
      key: backup.key,
    }),
    /No se pudo autenticar o descifrar/u,
  );
  assert.equal(targetClient.calls.some(call => call.sql.startsWith("TRUNCATE TABLE")), false);
});

test("schema drift and non-private object references are rejected before truncation", async () => {
  const source = { client: new FakePostgresClient() };
  const bucket = new FakeR2Bucket();
  const backup = await createEncryptedDatabaseBackup({ database: source, bucket, encryptionKey });
  const drifted = new FakePostgresClient({ tableName: "admin_accounts" });
  await assert.rejects(
    () => restoreEncryptedDatabaseBackup({ database: { client: drifted }, bucket, encryptionKey, key: backup.key }),
    /esquema de PostgreSQL cambió/u,
  );
  assert.equal(drifted.calls.some(call => call.sql.startsWith("TRUNCATE TABLE")), false);
  await assert.rejects(
    () => restoreEncryptedDatabaseBackup({ database: { client: drifted }, bucket, encryptionKey, key: "public/photo.jpg" }),
    /almacén privado/u,
  );
});

test("backup refuses tables with row-level security or foreign keys outside public", async () => {
  const bucket = new FakeR2Bucket();
  const rlsDatabase = { client: new FakePostgresClient({
    rlsRows: [{ table_name: "admin_users", relrowsecurity: true, relforcerowsecurity: false }],
  }) };
  await assert.rejects(
    () => createEncryptedDatabaseBackup({ database: rlsDatabase, bucket, encryptionKey }),
    /Row-Level Security habilitado/u,
  );
  const externalReferenceDatabase = { client: new FakePostgresClient({
    foreignKeyRows: [{
      table_name: "admin_users",
      column_name: "id",
      foreign_table_schema: "auth",
      foreign_table_name: "users",
      foreign_column_name: "id",
      is_deferrable: false,
      initially_deferred: false,
    }],
  }) };
  await assert.rejects(
    () => createEncryptedDatabaseBackup({ database: externalReferenceDatabase, bucket, encryptionKey }),
    /claves foráneas fuera de public/u,
  );
  assert.equal(bucket.objects.size, 0);
});

test("restore failure rolls back the table truncation and partial inserts", async () => {
  const source = { client: new FakePostgresClient() };
  const bucket = new FakeR2Bucket();
  const backup = await createEncryptedDatabaseBackup({ database: source, bucket, encryptionKey });
  const targetClient = new FakePostgresClient({ failOnInsert: true });
  await assert.rejects(
    () => restoreEncryptedDatabaseBackup({
      database: { client: targetClient }, bucket, encryptionKey, key: backup.key,
    }),
    /synthetic insert failure/u,
  );
  assert.ok(targetClient.calls.some(call => call.sql.startsWith("TRUNCATE TABLE")));
  assert.ok(targetClient.calls.some(call => call.sql === "ROLLBACK"));
  assert.equal(targetClient.calls.some(call => call.sql === "COMMIT"), false);
});
