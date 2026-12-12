import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [migration, repository, worker, rbac, html, adminJs, staffJs] = await Promise.all([
  read("migrations/0029_bank_accounts.sql"),
  read("src/platform/postgres-bank-accounts-repository.mjs"),
  read("src/worker/index.mjs"),
  read("src/domain/admin-rbac.mjs"),
  read("public/admin/index.html"),
  read("public/assets/admin-v2.js"),
  read("public/assets/admin-staff-management.js"),
]);

test("bank account schema stores only masked account metadata and uses an append-only ledger", () => {
  assert.match(migration, /CREATE TABLE bank_accounts/u);
  assert.match(migration, /account_number_last4/u);
  assert.doesNotMatch(migration, /account_number\s+text/iu);
  assert.match(migration, /CREATE TABLE bank_account_movements/u);
  assert.match(migration, /ON DELETE RESTRICT/u);
  assert.match(migration, /trg_sales_payment_bank_movement/u);
  assert.match(migration, /trg_purchase_payment_bank_movement/u);
  assert.match(migration, /uq_bank_movements_payment_reference/u);
  assert.match(migration, /bank_account_id text NULL REFERENCES bank_accounts/u);
});

test("bank account repository derives balances and records audited, paired transfers", () => {
  assert.match(repository, /opening_balance_minor \+ COALESCE\(SUM/u);
  assert.match(repository, /bank_account\.created/u);
  assert.match(repository, /bank_movement\.created/u);
  assert.match(repository, /bank_transfer\.created/u);
  assert.match(repository, /WITH locked AS MATERIALIZED/u);
  assert.match(repository, /source\.balance_minor >= \?/u);
  assert.match(repository, /source\.currency_code = target\.currency_code/u);
  assert.match(repository, /transfer_out/u);
  assert.match(repository, /transfer_in/u);
});

test("bank account API is protected by dedicated finance permissions", () => {
  for (const route of ["/api/admin/bank-accounts", "/api/admin/bank-accounts/movements", "/api/admin/bank-accounts/transfers"]) {
    assert.ok(worker.includes(route), "Missing route " + route);
  }
  assert.match(rbac, /bank-accounts[\s\S]*?finance/u);
  assert.match(rbac, /"finance\.read", "finance\.write"/u);
  assert.match(staffJs, /bank: "finance\.read"/u);
});

test("Admin exposes the bank account view and operational forms", () => {
  for (const id of [
    "bank-accounts-summary", "bank-account-create-form", "bank-movement-form",
    "bank-transfer-form", "bank-account-movements",
  ]) assert.ok(html.includes('id="' + id + '"'), "Missing UI control " + id);
  assert.match(adminJs, /\/api\/admin\/bank-accounts/u);
  assert.match(adminJs, /\/api\/admin\/bank-accounts\/transfers/u);
  assert.match(adminJs, /amountMinor:Math\.round/u);
});
