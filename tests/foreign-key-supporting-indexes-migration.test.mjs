import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  new URL("../migrations/0042_foreign_key_supporting_indexes.sql", import.meta.url),
  "utf8",
);

test("foreign-key supporting-index migration is additive and covers only missing columns", () => {
  assert.ok(migration.includes("BEGIN;"), "migration is explicitly transactional");
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_user_id\s+ON admin_webauthn_challenges\(user_id\)/u);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_bank_transactions_actor_user_id\s+ON bank_transactions\(actor_user_id\)/u);
  assert.match(migration, /COMMIT;\s*$/u);
  assert.equal((migration.match(/CREATE INDEX IF NOT EXISTS/gu) || []).length, 2);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN|DELETE FROM|UPDATE /iu);
});
