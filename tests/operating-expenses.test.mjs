import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function memoryRepository() {
  const records = [];
  return {
    records,
    async listProducts() { return []; },
    async listCategories() { return []; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return {}; },
    async listBusinessContacts() { return []; },
    async listEnabledCurrencies() {
      return [{ code: "NIO", minorUnit: 2, enabled: true }, { code: "USD", minorUnit: 2, enabled: true }];
    },
    async getCurrencySettings() { return { baseCurrency: "NIO", usdToNioRate: 36.5 }; },
    async getFinancialReconciliation(range) { return { baseCurrency: "NIO", range }; },
    async listOperatingExpenses({ from = null, to = null } = {}) {
      return records.filter(item => (!from || item.expenseDate >= from) && (!to || item.expenseDate <= to));
    },
    async createOperatingExpense(expense) {
      const payments = expense.initialPayment ? [{
        id: expense.initialPayment.id, amount: expense.initialPayment.amountMinor / 100,
        currency: expense.currency, paymentMethod: expense.initialPayment.paymentMethod,
        bankAccountId: expense.initialPayment.bankAccountId, paidAt: expense.initialPayment.paidAt,
      }] : [];
      const amount = expense.amountMinor / 100;
      const paidAmount = expense.paymentScheduleEnabled ? payments.reduce((sum, item) => sum + item.amount, 0) : amount;
      const record = { ...structuredClone(expense), amount, paidAmount,
        outstanding: Math.max(0, amount - paidAmount), payments,
        paymentScheduleEnabled: expense.paymentScheduleEnabled === true,
        installmentCount: expense.installmentCount || 1, paidInstallmentCount: payments.length };
      records.unshift(record);
      return structuredClone(record);
    },
    async registerOperatingExpensePayment(id, payment) {
      const record = records.find(item => item.id === id);
      if (!record || payment.amountMinor / 100 > record.outstanding) return null;
      const item = { ...structuredClone(payment), amount: payment.amountMinor / 100 };
      record.payments.push(item);
      record.paidAmount += item.amount;
      record.outstanding = Math.max(0, record.amount - record.paidAmount);
      record.paidInstallmentCount = record.payments.length;
      return structuredClone(item);
    },
    async deleteOperatingExpense(id) {
      const index = records.findIndex(item => item.id === id);
      if (index < 0) return false;
      records.splice(index, 1);
      return true;
    },
    async getSalesSummary(range) { return range; },
  };
}

test("operating expenses validate and persist amounts in minor currency units", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "expense-001" });
  const expense = await app.createOperatingExpense({
    description: "Entrega local", category: "delivery", currency: "NIO",
    amount: "80.50", expenseDate: "2026-11-29", notes: "Pedido de Granada",
  });
  assert.equal(expense.id, "expense-001");
  assert.equal(expense.amountMinor, 8050);
  assert.equal(expense.currency, "NIO");
  assert.equal(expense.paymentMethod, "other");
  assert.equal(expense.baseCurrency, "NIO");
  assert.equal(expense.baseAmountMinor, 8050);
  assert.equal(expense.exchangeRateToBase, 1);
  assert.equal(repository.records.length, 1);
});

test("operating expenses reject invalid category, currency, date, zero and precision", async () => {
  const app = createCatalogApplication({ repository: memoryRepository(), idFactory: () => "x" });
  const base = { description: "Gasto de prueba", category: "other", currency: "NIO", amount: 10, expenseDate: "2026-11-29" };
  await assert.rejects(() => app.createOperatingExpense({ ...base, category: "stock" }), /categoría/u);
  await assert.rejects(() => app.createOperatingExpense({ ...base, currency: "EUR" }), /moneda/u);
  await assert.rejects(() => app.createOperatingExpense({ ...base, expenseDate: "2026-02-30" }), /fecha/u);
  await assert.rejects(() => app.createOperatingExpense({ ...base, amount: 0 }), /monto/u);
  await assert.rejects(() => app.createOperatingExpense({ ...base, amount: 10.001 }), /monto/u);
});

test("expense queries validate monthly ranges and pass them through to finance summaries", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository });
  const range = { from: "2026-11-01", to: "2026-11-30" };
  assert.deepEqual(await app.listOperatingExpenses(range), []);
  assert.deepEqual(await app.getSalesSummary(range), range);
  assert.deepEqual(await app.getFinancialReconciliation(range), { baseCurrency: "NIO", range });
  await assert.rejects(() => app.listOperatingExpenses({ from: "2026-12-01", to: "2026-11-30" }), /rango/u);
  await assert.rejects(() => app.getFinancialReconciliation({ from: "2026-12-01", to: "2026-11-30" }), /conciliación/u);
});
test("expense snapshots preserve the configured exchange rate and block missing rates", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "expense-usd" });
  const expense = await app.createOperatingExpense({
    description: "Publicidad USD", category: "marketing", currency: "USD",
    amount: 10, expenseDate: "2026-11-29", paymentMethod: "transfer",
    bankAccountId: "bank-account-test",
  });
  assert.equal(expense.baseCurrency, "NIO");
  assert.equal(expense.baseAmountMinor, 36500);
  assert.equal(expense.exchangeRateToBase, 36.5);
  assert.equal(expense.paymentMethod, "transfer");
  assert.equal(expense.payments[0].paymentMethod, "transfer");
  assert.equal(expense.payments[0].bankAccountId, "bank-account-test");
  await assert.rejects(() => app.createOperatingExpense({
    description: "Transferencia sin cuenta", category: "other", currency: "NIO",
    amount: 10, expenseDate: "2026-11-29", paymentMethod: "transfer",
  }), /cuenta bancaria/u);
  await assert.rejects(() => app.createOperatingExpense({
    description: "Otro gasto", category: "other", currency: "EUR",
    amount: 10, expenseDate: "2026-11-29",
  }), /moneda/u);
  repository.getCurrencySettings = async () => ({ baseCurrency: "NIO", usdToNioRate: null });
  await assert.rejects(() => app.createOperatingExpense({
    description: "Sin tasa", category: "other", currency: "USD",
    amount: 10, expenseDate: "2026-11-29",
  }), /tasa vigente/u);
  await assert.rejects(() => app.createOperatingExpense({
    description: "Método no válido", category: "other", currency: "NIO",
    amount: 10, expenseDate: "2026-11-29", paymentMethod: "crypto",
  }), /método de pago/u);
});

test("operating expenses can be removed without mutating other ledger entries", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "expense-001" });
  await app.createOperatingExpense({
    description: "Publicidad en redes", category: "marketing", currency: "USD",
    amount: 12.5, expenseDate: "2026-11-29",
  });
  assert.equal(await app.deleteOperatingExpense("expense-001"), true);
  assert.equal(await app.deleteOperatingExpense("missing"), false);
  assert.equal(repository.records.length, 0);
});

test("scheduled operating expenses recognize the total once and track partial payments separately", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: (() => { let n = 0; return () => "expense-split-" + (++n); })() });
  const expense = await app.createOperatingExpense({
    description: "Viniles adhesivos", category: "packaging", currency: "NIO",
    amount: 2000, expenseDate: "2026-12-13", installmentCount: 2,
    initialPayment: { amount: 1000, paymentMethod: "cash", paidAt: "2026-12-13" },
  });
  assert.equal(expense.amount, 2000);
  assert.equal(expense.paidAmount, 1000);
  assert.equal(expense.outstanding, 1000);
  assert.equal(expense.payments.length, 1);
  const second = await app.registerOperatingExpensePayment(expense.id, {
    amount: 1000, paymentMethod: "cash", paidAt: "2026-12-14",
  });
  assert.equal(second.amount, 1000);
  const updated = (await app.listOperatingExpenses()).find(item => item.id === expense.id);
  assert.equal(updated.paidAmount, 2000);
  assert.equal(updated.outstanding, 0);
  assert.equal(updated.payments.length, 2);
});

test("scheduled operating expenses validate installment counts and bank transfer accounts", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "expense-validation" });
  const base = {
    description: "Viniles adhesivos", category: "packaging", currency: "NIO",
    amount: 2000, expenseDate: "2026-12-13", installmentCount: 2,
    initialPayment: { amount: 500, paymentMethod: "transfer", paidAt: "2026-12-13" },
  };
  await assert.rejects(() => app.createOperatingExpense({ ...base, installmentCount: 0 }), /cantidad de pagos/u);
  await assert.rejects(() => app.createOperatingExpense(base), /cuenta bancaria/u);
  const expense = await app.createOperatingExpense({
    ...base, initialPayment: { ...base.initialPayment, bankAccountId: "bank-1" },
  });
  assert.equal(expense.outstanding, 1500);
  await assert.rejects(() => app.registerOperatingExpensePayment(expense.id, {
    amount: 1600, paymentMethod: "cash", paidAt: "2026-12-14",
  }), /saldo pendiente/u);
});

test("expense installment migration preserves old expenses and debits bank accounts per payment", async () => {
  const migration = await readFile(new URL("../migrations/0039_operating_expense_installments.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE operating_expense_payments/u);
  assert.match(migration, /planned_payment_count integer NOT NULL DEFAULT 1/u);
  assert.match(migration, /payment_schedule_enabled boolean NOT NULL DEFAULT false/u);
  assert.match(migration, /DROP TRIGGER IF EXISTS trg_record_bank_operating_expense/u);
  assert.match(migration, /trg_record_bank_operating_expense_payment/u);
  assert.match(migration, /INSERT INTO bank_transactions/u);
  assert.match(migration, /paid_amount_minor bigint NOT NULL DEFAULT 0/u);
  assert.match(migration, /registered_payment_count integer NOT NULL DEFAULT 0/u);
  assert.match(migration, /CHECK \(paid_amount_minor >= 0 AND paid_amount_minor <= amount_minor\)/u);
  assert.match(migration, /CREATE INDEX idx_operating_expense_payments_currency/u);
  assert.match(migration, /CREATE INDEX idx_operating_expense_payments_base_currency/u);
  assert.doesNotMatch(migration, /UPDATE operating_expenses\s+SET[^;]*payment_schedule_enabled/u);
});
