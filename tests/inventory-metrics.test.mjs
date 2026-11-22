import test from "node:test";
import assert from "node:assert/strict";
import { buildInventoryKpiGroups, buildInventoryTypeBreakdown, calculateInventorySummary, getProductUnitEconomics } from "../public/assets/inventory-metrics.js";

test("inventory valuation aggregates investment, catalog revenue and gross profit by currency", () => {
  const rows = calculateInventorySummary([
    { purchaseCost: 8, purchaseCostCurrencyCode: "USD", prices: { USD: 20, NIO: 700 }, stockQuantity: 5 },
    { purchaseCost: 10, purchaseCostCurrencyCode: "USD", prices: { USD: 25 }, stockQuantity: 3 },
    { purchaseCost: 400, purchaseCostCurrencyCode: "NIO", prices: { USD: 20, NIO: 600 }, stockQuantity: 2 },
  ]);
  assert.deepEqual(rows, [
    { currency: "USD", investment: 70, revenue: 175, profit: 105, units: 8, products: 2 },
    { currency: "NIO", investment: 800, revenue: 1200, profit: 400, units: 2, products: 1 },
  ]);
});

test("products without remaining stock do not increase investment or potential revenue", () => {
  const rows = calculateInventorySummary([
    { purchaseCost: 12, purchaseCostCurrencyCode: "USD", prices: { USD: 30 }, stockQuantity: 0 },
    { purchaseCost: 9, purchaseCostCurrencyCode: "NIO", prices: { NIO: 20 }, stockQuantity: -1 },
  ]);
  assert.deepEqual(rows, []);
});

test("unit profitability uses the registered cost currency and its matching catalog price", () => {
  assert.deepEqual(getProductUnitEconomics({
    purchaseCost: 8,
    purchaseCostCurrencyCode: "USD",
    prices: { USD: 20, NIO: 700 },
    price: { currency: "NIO", amount: 700 },
  }), {
    currency: "USD", salePrice: 20, purchaseCost: 8, unitProfit: 12, grossMargin: 0.6,
  });
});

test("unit margin is undefined rather than infinite when catalog price is zero", () => {
  const result = getProductUnitEconomics({
    purchaseCost: 5, purchaseCostCurrencyCode: "USD", prices: { USD: 0 },
  });
  assert.equal(result.unitProfit, -5);
  assert.equal(result.grossMargin, null);
});

test("loss-making stock is represented as negative gross profit and margin", () => {
  const result = getProductUnitEconomics({
    purchaseCost: 12, purchaseCostCurrencyCode: "USD", prices: { USD: 10 },
  });
  assert.equal(result.unitProfit, -2);
  assert.equal(result.grossMargin, -0.2);
});

test("invalid numeric product fields are normalized safely", () => {
  const result = getProductUnitEconomics({
    purchaseCost: "not-a-number",
    purchaseCostCurrencyCode: "USD",
    prices: { USD: "bad" },
  });
  assert.deepEqual(result, {
    currency: "USD", salePrice: 0, purchaseCost: 0, unitProfit: 0, grossMargin: null,
  });
});


test("dashboard KPI groups expose four stable indicators and keep each currency separate", () => {
  const groups = buildInventoryKpiGroups([
    { purchaseCost: 8, purchaseCostCurrencyCode: "USD", prices: { USD: 20, NIO: 700 }, stockQuantity: 5 },
    { purchaseCost: 10, purchaseCostCurrencyCode: "USD", prices: { USD: 25 }, stockQuantity: 3 },
    { purchaseCost: 400, purchaseCostCurrencyCode: "NIO", prices: { USD: 20, NIO: 600 }, stockQuantity: 2 },
  ]);

  assert.deepEqual(groups, [
    {
      currency: "USD",
      products: 2,
      metrics: [
        { key: "investment", label: "Capital invertido", value: 70, valueType: "money" },
        { key: "units", label: "Unidades en stock", value: 8, valueType: "count" },
        { key: "revenue", label: "Valor al vender todo", value: 175, valueType: "money" },
        { key: "profit", label: "Ganancia bruta potencial", value: 105, valueType: "money" },
      ],
    },
    {
      currency: "NIO",
      products: 1,
      metrics: [
        { key: "investment", label: "Capital invertido", value: 800, valueType: "money" },
        { key: "units", label: "Unidades en stock", value: 2, valueType: "count" },
        { key: "revenue", label: "Valor al vender todo", value: 1200, valueType: "money" },
        { key: "profit", label: "Ganancia bruta potencial", value: 400, valueType: "money" },
      ],
    },
  ]);
});

test("dashboard KPI groups stay empty when there are no positive stock quantities", () => {
  assert.deepEqual(buildInventoryKpiGroups([
    { purchaseCost: 12, purchaseCostCurrencyCode: "USD", prices: { USD: 30 }, stockQuantity: 0 },
    { purchaseCost: 9, purchaseCostCurrencyCode: "NIO", prices: { NIO: 20 }, stockQuantity: -1 },
  ]), []);
});


test("inventory type breakdown groups stock by commercial family and keeps inspirations separate", () => {
  const result = buildInventoryTypeBreakdown([
    { stockQuantity: 4, attributes: { classification: "Original", commercialFamily: "Nicho" } },
    { stockQuantity: 2, attributes: { classification: "Original", commercialFamily: "Árabe" } },
    { stockQuantity: 3, attributes: { classification: "Original", commercialFamily: "Diseñador" } },
    { stockQuantity: 5, attributes: { classification: "Inspiración", commercialFamily: "Árabe" } },
    { stockQuantity: 2, attributes: { classification: "Genérico" } },
    { stockQuantity: 0, attributes: { classification: "Original", commercialFamily: "Nicho" } },
    { stockQuantity: -3, attributes: { classification: "Original", commercialFamily: "Árabe" } },
    { stockQuantity: "invalid", attributes: { classification: "Original", commercialFamily: "Diseñador" } },
  ]);

  assert.equal(result.totalUnits, 16);
  assert.equal(result.totalProducts, 5);
  assert.deepEqual(result.segments.map(({ key, label, units, products }) => ({ key, label, units, products })), [
    { key: "niche", label: "Nicho", units: 4, products: 1 },
    { key: "arabic", label: "Árabes", units: 2, products: 1 },
    { key: "designer", label: "Diseñadores", units: 3, products: 1 },
    { key: "inspiration", label: "Inspiraciones", units: 5, products: 1 },
    { key: "other", label: "Otros", units: 2, products: 1 },
  ]);
  assert.deepEqual(result.segments.map(segment => segment.share), [0.25, 0.125, 0.1875, 0.3125, 0.125]);
});

test("inventory type breakdown returns a zeroed result when no stock is available", () => {
  assert.deepEqual(buildInventoryTypeBreakdown([
    { stockQuantity: 0, attributes: { commercialFamily: "Nicho" } },
    { stockQuantity: -1, attributes: { commercialFamily: "Árabe" } },
  ]), { totalUnits: 0, totalProducts: 0, segments: [] });
  assert.deepEqual(buildInventoryTypeBreakdown(null), { totalUnits: 0, totalProducts: 0, segments: [] });
});
