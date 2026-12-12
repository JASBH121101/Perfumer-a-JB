import test from "node:test";
import assert from "node:assert/strict";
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
      records.unshift(structuredClone(expense));
      return structuredClone(expense);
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
