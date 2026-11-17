import test from "node:test";
import assert from "node:assert/strict";
import {
  prepareSaleRecord,
  createFinanceSale,
  deleteFinanceSale,
  getFinanceDashboard,
  validateFinanceDateRange,
} from "../src/engines/finance-engine.mjs";

const products = [
  { id: "p-1", name: "Citrus Woods", prices: { USD: 25 } },
];
const currencies = [
  { code: "USD", minorUnit: 2, enabled: true },
  { code: "NIO", minorUnit: 2, enabled: true },
];

test("sale record snapshots product and amount inputs in integer minor units", () => {
  const sale = prepareSaleRecord({
    productId: "p-1",
    soldOn: "2026-11-17",
    quantity: 2,
    currencyCode: "USD",
    salePrice: "20.50",
    unitCost: "8.25",
    extraExpense: "2.50",
  }, {
    products, currencies,
    clock: () => new Date("2026-11-17T13:00:00.000Z"),
    idFactory: () => "sale-1",
  });

  assert.deepEqual(sale, {
    id: "sale-1",
    soldOn: "2026-11-17",
    productId: "p-1",
    productName: "Citrus Woods",
    quantity: 2,
    currencyCode: "USD",
    unitSaleMinor: 2050,
    unitCostMinor: 825,
    extraExpenseMinor: 250,
    createdAt: "2026-11-17T13:00:00.000Z",
  });
});

test("sale input rejects missing products, disabled currencies, invalid dates and invalid quantities", () => {
  const base = {
    productId: "p-1", soldOn: "2026-11-17", quantity: 1, currencyCode: "USD",
    salePrice: 10, unitCost: 5, extraExpense: 0,
  };
  const options = { products, currencies, idFactory: () => "sale-test" };
  assert.throws(() => prepareSaleRecord({ ...base, productId: "missing" }, options), /existing catalog product/u);
  assert.throws(() => prepareSaleRecord({ ...base, currencyCode: "EUR" }, options), /currency must be enabled/u);
  assert.throws(() => prepareSaleRecord({ ...base, soldOn: "2026-02-30" }, options), /valid calendar date/u);
  assert.throws(() => prepareSaleRecord({ ...base, quantity: 1.5 }, options), /integer between/u);
  assert.throws(() => prepareSaleRecord({ ...base, quantity: 0 }, options), /integer between/u);
});

test("sale input rejects invalid money and preserves currencies without conversion", () => {
  const base = {
    productId: "p-1", soldOn: "2026-11-17", quantity: 1, currencyCode: "USD",
    salePrice: 10, unitCost: 5, extraExpense: 0,
  };
  const options = { products, currencies, idFactory: () => "sale-test" };
  assert.throws(() => prepareSaleRecord({ ...base, salePrice: 0 }, options), /greater than zero/u);
  assert.throws(() => prepareSaleRecord({ ...base, unitCost: -1 }, options), /non-negative amount/u);
  assert.throws(() => prepareSaleRecord({ ...base, salePrice: 1.001 }, options), /too many decimal places/u);
  const cordobaSale = prepareSaleRecord({ ...base, currencyCode: "NIO" }, options);
  assert.equal(cordobaSale.currencyCode, "NIO");
});

test("sale input rejects totals outside JavaScript safe integer precision", () => {
  assert.throws(() => prepareSaleRecord({
    productId: "p-1", soldOn: "2026-11-17", quantity: 100000, currencyCode: "USD",
    salePrice: 999999999999.99, unitCost: 0, extraExpense: 0,
  }, { products, currencies, idFactory: () => "sale-large" }), /safe amount/u);
});

test("date ranges are empty or a valid inclusive-start exclusive-end pair", () => {
  assert.deepEqual(validateFinanceDateRange({}), { from: "", to: "" });
  assert.deepEqual(validateFinanceDateRange({ from: "2026-11-01", to: "2026-12-01" }), {
    from: "2026-11-01", to: "2026-12-01",
  });
  assert.throws(() => validateFinanceDateRange({ from: "2026-11-01" }), /supplied together/u);
  assert.throws(() => validateFinanceDateRange({ from: "2026-12-01", to: "2026-11-01" }), /later than/u);
});

test("finance operations use repository methods and return dashboard records", async () => {
  const saved = [];
  const deleted = [];
  const repository = {
    async listProducts() { return products; },
    async listEnabledCurrencies() { return currencies; },
    async saveSaleRecord(sale) { saved.push(sale); return sale; },
    async listSaleRecords(range) { assert.deepEqual(range, { from: "2026-11-01", to: "2026-12-01", limit: 50 }); return [{ id: "sale-1" }]; },
    async summarizeSaleRecords(range) { assert.deepEqual(range, { from: "2026-11-01", to: "2026-12-01" }); return [{ currencyCode: "USD", netProfit: 9.5 }]; },
    async deleteSaleRecord(id) { deleted.push(id); return id === "sale-1"; },
  };
  const sale = await createFinanceSale({
    repository,
    input: { productId: "p-1", soldOn: "2026-11-17", quantity: 1, currencyCode: "USD", salePrice: 20, unitCost: 10, extraExpense: 0 },
    idFactory: () => "sale-1",
  });
  assert.equal(sale.id, "sale-1");
  assert.equal(saved.length, 1);

  const dashboard = await getFinanceDashboard({ repository, range: { from: "2026-11-01", to: "2026-12-01" } });
  assert.equal(dashboard.sales[0].id, "sale-1");
  assert.equal(dashboard.summary[0].netProfit, 9.5);
  assert.equal(await deleteFinanceSale({ repository, saleId: "sale-1" }), true);
  assert.deepEqual(deleted, ["sale-1"]);
  await assert.rejects(() => deleteFinanceSale({ repository, saleId: "" }), /valid sale record ID/u);
});
