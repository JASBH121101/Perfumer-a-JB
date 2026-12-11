import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../migrations/0035_customer_account_usernames.sql", import.meta.url), "utf8");

test("customer username migration backfills deterministic usernames and enforces uniqueness", () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS username TEXT/u);
  assert.match(migration, /row_number\(\) OVER \(ORDER BY created_at, id\)/u);
  assert.match(migration, /username_base \|\| '_' \|\| ranked\.account_number::text/u);
  assert.match(migration, /ALTER COLUMN username SET NOT NULL/u);
  assert.match(migration, /customer_accounts_username_format/u);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_username/u);
  assert.doesNotMatch(migration, /DROP COLUMN|DROP TABLE|password_hash\s*=/iu);
});
