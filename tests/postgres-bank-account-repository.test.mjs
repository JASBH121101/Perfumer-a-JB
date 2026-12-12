import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PostgresBankAccountRepository } from "../src/platform/postgres-bank-account-repository.mjs";

class FakeDatabase {
  constructor() {
    this.statements = [];
    this.batchCalls = [];
    this.firstRows = [];
    this.allRows = [];
    this.currencyRow = { code: "NIO", minor_unit: 2 };
    this.fromAccount = { currency_code: "NIO", minor_unit: 2 };
    this.toAccount = { currency_code: "NIO" };
    this.movementResult = { id: "movement-1" };
    this.transferResult = { debit_id: "bank-transfer-out-transfer-1", credit_id: "bank-transfer-in-transfer-1" };
  }

  prepare(sql) {
    const db = this;
    let values = [];
    const statement = {
      sql,
      get values() { return values; },
      bind(...args) { values = args; return this; },
      async first() {
        db.statements.push({ sql, values });
        if (sql.includes("WITH locked_account AS")) return db.movementResult;
        if (sql.includes("WITH locked AS")) return db.transferResult;
        if (sql.includes("SELECT code, minor_unit FROM currencies")) return db.currencyRow;
        if (sql.includes("SELECT id, currency_code, is_active")) return { id: "account-1", currency_code: "NIO", is_active: 1, minor_unit: 2 };
        if (sql.includes("SELECT currency_code, (SELECT minor_unit")) return db.fromAccount;
        if (sql.includes("SELECT currency_code FROM bank_accounts")) return db.toAccount;
        if (sql.includes("SELECT id FROM bank_accounts")) return { id: "account-1" };
        return null;
      },
      async all() {
        db.statements.push({ sql, values });
        return { success: true, results: db.allRows };
      },
    };
    return statement;
  }

  async batch(statements) {
    this.batchCalls.push(statements);
    return statements.map(() => ({ success: true, meta: { changes: 1 } }));
  }
}

const fixedNow = () => new Date("2026-12-12T14:00:00.000Z");

test("creating a bank account stores its opening balance as an audited ledger event", async () => {
  const db = new FakeDatabase();
  db.allRows = [{
    id: "account-1", bank_name: "LAFISE", holder_name: "Titular QA",
    account_alias: "Cuenta principal", currency_code: "NIO", currency_name: "Córdoba",
    minor_unit: 2, is_active: 1, balance_minor: 125000, movement_count: 1,
    created_at: fixedNow().toISOString(), updated_at: fixedNow().toISOString(),
  }];
  const repository = new PostgresBankAccountRepository(db, {
    clock: fixedNow, idFactory: () => "audit-account-1",
  });

  const account = await repository.createAccount({
    id: "account-1", bankName: "LAFISE", holderName: "Titular QA",
    accountAlias: "Cuenta principal", currency: "NIO", openingBalance: 1250,
  }, { id: "admin-1", displayName: "Gerencia QA" });

  assert.equal(account.balance, 1250);
  assert.equal(account.currency, "NIO");
  assert.equal(db.batchCalls.length, 1);
  assert.equal(db.batchCalls[0].length, 3);
  assert.match(db.batchCalls[0][0].sql, /INSERT INTO bank_accounts/u);
  assert.match(db.batchCalls[0][1].sql, /opening_balance/u);
  assert.match(db.batchCalls[0][2].sql, /security_audit_log/u);
});

test("sales bank-account options expose identifiers and currency without financial balances", async () => {
  const db = new FakeDatabase();
  db.allRows = [{
    id: "account-1", bank_name: "LAFISE", account_alias: "Cuenta principal",
    currency_code: "NIO",
  }];
  const repository = new PostgresBankAccountRepository(db, { clock: fixedNow });
  const options = await repository.listAccountOptions();

  assert.deepEqual(options, [{
    id: "account-1", bankName: "LAFISE", accountAlias: "Cuenta principal",
    currency: "NIO", isActive: true,
  }]);
  assert.match(db.statements[0].sql, /WHERE is_active = 1/u);
  assert.doesNotMatch(db.statements[0].sql, /balance_minor|movement_count|amount_minor/u);
});

test("manual withdrawals are serialized and recorded in the append-only ledger", async () => {
  const db = new FakeDatabase();
  db.allRows = [{
    id: "movement-1", bank_account_id: "account-1", bank_name: "LAFISE",
    account_alias: "Cuenta principal", currency_code: "NIO", minor_unit: 2,
    direction: "outflow", transaction_type: "withdrawal", amount_minor: 2500,
    description: "Pago de servicio", source_type: "manual", source_id: "movement-1",
    transfer_id: null, created_at: fixedNow().toISOString(), actor_label: "Gerencia QA",
  }];
  const repository = new PostgresBankAccountRepository(db, {
    clock: fixedNow, idFactory: () => "audit-movement-1",
  });

  const movement = await repository.recordMovement("account-1", {
    id: "movement-1", direction: "outflow", amount: 25, description: "Pago de servicio",
  }, { id: "admin-1", displayName: "Gerencia QA" });

  assert.equal(movement.amount, 25);
  assert.match(db.statements[1].sql, /WITH locked_account AS/u);
  assert.match(db.statements[1].sql, /FOR UPDATE/u);
  assert.match(db.statements[1].sql, /current_minor >= \?/u);
});

test("internal transfers lock both accounts and write linked debit and credit entries", async () => {
  const db = new FakeDatabase();
  const repository = new PostgresBankAccountRepository(db, {
    clock: fixedNow, idFactory: () => "audit-transfer-1",
  });

  const result = await repository.transferFunds({
    transferId: "transfer-1", fromAccountId: "account-from",
    toAccountId: "account-to", amount: 50, description: "Traspaso de fondos",
  }, { id: "admin-1", displayName: "Gerencia QA" });

  assert.equal(result.transferId, "transfer-1");
  assert.equal(result.amount, 50);
  const sql = db.statements.find(item => item.sql.includes("WITH locked AS"))?.sql;
  assert.match(sql, /FOR UPDATE/u);
  assert.match(sql, /'transfer_out'/u);
  assert.match(sql, /'transfer_in'/u);
  assert.match(sql, /debit CROSS JOIN credit/u);
});

test("internal transfers reject mixed currencies before writing ledger entries", async () => {
  const db = new FakeDatabase();
  db.toAccount = { currency_code: "USD" };
  const repository = new PostgresBankAccountRepository(db, {
    clock: fixedNow, idFactory: () => "audit-transfer-2",
  });

  await assert.rejects(() => repository.transferFunds({
    fromAccountId: "account-nio", toAccountId: "account-usd",
    amount: 50, description: "Cambio de moneda",
  }), /misma moneda/u);
  assert.equal(db.statements.some(item => item.sql.includes("WITH locked AS")), false);
});

test("bank migration keeps balances ledger-backed, append-only and avoids storing full account numbers", async () => {
  const migration = await readFile(new URL("../migrations/0038_bank_accounts.sql", import.meta.url), "utf8");
  assert.match(migration, /balance_minor bigint NOT NULL DEFAULT 0/u);
  assert.match(migration, /CREATE TABLE bank_transactions/u);
  assert.match(migration, /trg_protect_bank_transaction_ledger/u);
  assert.match(migration, /record_bank_sale_payment/u);
  assert.match(migration, /record_bank_supplier_payment/u);
  assert.match(migration, /FOR EACH ROW/u);
  assert.doesNotMatch(migration, /account_number|full_account_number|iban/iu);
});
