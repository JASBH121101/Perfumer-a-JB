import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function memoryRepository() {
  const records = [];
  const payments = new Map();
  const scaleFor = code => code === "NIO" || code === "USD" ? 100 : 100;
  const hydrate = record => {
    if (!record) return null;
    const items = payments.get(record.id) || [];
    const paidMinor = items.reduce((sum, item) => sum + item.amountMinor, 0);
    const scale = scaleFor(record.currency);
    return {
      ...structuredClone(record),
      amount: record.amountMinor / scale,
      paid: paidMinor / scale,
      balance: Math.max(0, record.amountMinor - paidMinor) / scale,
      paymentCount: items.length,
      plannedPaymentCount: record.plannedPaymentCount || 1,
      paymentMethod: items[0]?.paymentMethod ?? record.initialPaymentMethod ?? "other",
      bankAccountId: items[0]?.bankAccountId ?? null,
    };
  };
  return {
    records,
    payments,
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
      return records.filter(item => (!from || item.expenseDate >= from) && (!to || item.expenseDate <= to)).map(hydrate);
    },
    async createOperatingExpense(expense) {
      records.unshift(structuredClone(expense));
      const initial = Number(expense.initialPaymentMinor || 0);
      payments.set(expense.id, initial > 0 ? [{
        id: expense.initialPaymentId, paymentNumber: 1, amountMinor: initial,
        currency: expense.currency, paymentMethod: expense.initialPaymentMethod,
        bankAccountId: expense.initialBankAccountId, paidAt: expense.initialPaymentDate,
      }] : []);
      return hydrate(expense);
    },
    async getOperatingExpenseById(id) {
      return hydrate(records.find(item => item.id === id));
    },
    async listOperatingExpensePayments(id) {
      const expense = hydrate(records.find(item => item.id === id));
      if (!expense) return null;
      return { expense, payments: structuredClone(payments.get(id) || []) };
    },
    async registerOperatingExpensePayment(payment) {
      const record = records.find(item => item.id === payment.expenseId);
      if (!record) return null;
      const rows = payments.get(payment.expenseId) || [];
      const paid = rows.reduce((sum, item) => sum + item.amountMinor, 0);
      if (payment.amountMinor > record.amountMinor - paid) return null;
      rows.push({
        ...structuredClone(payment),
        paymentNumber: rows.length + 1,
      });
      payments.set(payment.expenseId, rows);
      return { expense: hydrate(record), payments: structuredClone(rows) };
    },
    async deleteOperatingExpense(id) {
      const index = records.findIndex(item => item.id === id);
      if (index < 0) return false;
      records.splice(index, 1);
      payments.delete(id);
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


test("operating expenses support a planned two-payment purchase with an initial transfer", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: (() => { let n=0; return () => "installment-" + (++n); })() });
  const expense = await app.createOperatingExpense({
    description: "Viniles adhesivos", category: "packaging", currency: "NIO",
    amount: 2000, plannedPaymentCount: 2, initialPayment: 1000,
    initialPaymentMethod: "transfer", initialBankAccountId: "bank-lafise",
    expenseDate: "2026-12-13", initialPaymentDate: "2026-12-13",
  });
  assert.equal(expense.amountMinor, 200000);
  assert.equal(expense.plannedPaymentCount, 2);
  assert.equal(expense.paid, 1000);
  assert.equal(expense.balance, 1000);
  assert.equal(expense.paymentCount, 1);
  assert.equal(expense.paymentMethod, "transfer");
  assert.equal(repository.payments.get(expense.id)[0].bankAccountId, "bank-lafise");
  assert.equal(repository.records.length, 1);
});

test("operating expense subsequent payments close the balance without duplicating the expense", async () => {
  const repository = memoryRepository();
  const ids = ["expense-partial", "expense-payment-1", "expense-payment-2"];
  const app = createCatalogApplication({ repository, idFactory: () => ids.shift() || "extra-id" });
  const expense = await app.createOperatingExpense({
    description: "Viniles adhesivos", category: "packaging", currency: "NIO",
    amount: 2000, plannedPaymentCount: 2, initialPayment: 1000,
    initialPaymentMethod: "transfer", initialBankAccountId: "bank-lafise",
    expenseDate: "2026-12-13",
  });
  const second = await app.registerOperatingExpensePayment(expense.id, {
    amount: 1000, paymentMethod: "transfer", bankAccountId: "bank-lafise", paidAt: "2026-12-16",
  });
  assert.equal(second.expense.amount, 2000);
  assert.equal(second.expense.paid, 2000);
  assert.equal(second.expense.balance, 0);
  assert.equal(second.expense.paymentCount, 2);
  assert.equal(second.payments[1].paymentNumber, 2);
  assert.equal(repository.records.length, 1, "One expense must remain in the ledger, not one row per installment");
});

test("operating expense payments reject overpayment and transfers without a bank account", async () => {
  const repository = memoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "expense-validation" });
  const expense = await app.createOperatingExpense({
    description: "Viniles adhesivos", category: "packaging", currency: "NIO",
    amount: 2000, plannedPaymentCount: 2, initialPayment: 1000,
    initialPaymentMethod: "cash", expenseDate: "2026-12-13",
  });
  await assert.rejects(() => app.registerOperatingExpensePayment(expense.id, {
    amount: 1001, paymentMethod: "cash", paidAt: "2026-12-14",
  }), /superar el saldo pendiente/u);
  await assert.rejects(() => app.registerOperatingExpensePayment(expense.id, {
    amount: 500, paymentMethod: "transfer", paidAt: "2026-12-14",
  }), /cuenta bancaria/u);
  await assert.rejects(() => app.registerOperatingExpensePayment(expense.id, {
    amount: 500, paymentMethod: "cash", paidAt: "2026-02-30",
  }), /fecha del abono/u);
  const details = await app.listOperatingExpensePayments(expense.id);
  assert.equal(details.payments.length, 1);
  assert.equal(details.expense.balance, 1000);
});
