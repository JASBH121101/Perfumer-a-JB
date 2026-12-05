import { buildInventoryAudienceBreakdown, buildInventoryStockAlerts } from "../public/assets/inventory-metrics.js";
import test from "node:test";
import assert from "node:assert/strict";
import { buildInventoryCapitalByType, buildInventoryKpiGroups, buildInventoryTypeBreakdown, calculateInventorySummary, getProductUnitEconomics } from "../public/assets/inventory-metrics.js";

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


test("inventory capital is grouped by fragrance type and keeps currencies separate", () => {
  const groups = buildInventoryCapitalByType([
    { stockQuantity: 2, purchaseCost: 10, purchaseCostCurrencyCode: "USD", prices: { USD: 20 }, attributes: { commercialFamily: "Nicho" } },
    { stockQuantity: 3, purchaseCost: 7, purchaseCostCurrencyCode: "USD", prices: { USD: 15 }, attributes: { classification: "Inspiración", commercialFamily: "Árabe" } },
    { stockQuantity: 1, purchaseCost: 5, purchaseCostCurrencyCode: "USD", prices: { USD: 12 }, attributes: {} },
    { stockQuantity: 4, purchaseCost: 100, purchaseCostCurrencyCode: "NIO", prices: { NIO: 2000 }, attributes: { commercialFamily: "Diseñador" } },
    { stockQuantity: 1, purchaseCost: 0, purchaseCostCurrencyCode: "NIO", prices: { NIO: 100 }, attributes: {} },
  ]);

  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map(group => ({
    currency: group.currency,
    totalInvestment: group.totalInvestment,
    totalUnits: group.totalUnits,
    totalProducts: group.totalProducts,
    valuedProducts: group.valuedProducts,
    unvaluedProducts: group.unvaluedProducts,
    unvaluedUnits: group.unvaluedUnits,
  })), [
    { currency: "USD", totalInvestment: 46, totalUnits: 6, totalProducts: 3, valuedProducts: 3, unvaluedProducts: 0, unvaluedUnits: 0 },
    { currency: "NIO", totalInvestment: 400, totalUnits: 5, totalProducts: 2, valuedProducts: 1, unvaluedProducts: 1, unvaluedUnits: 1 },
  ]);
  assert.deepEqual(groups[0].segments.map(segment => ({
    key: segment.key, investment: segment.investment, units: segment.units, products: segment.products,
  })), [
    { key: "niche", investment: 20, units: 2, products: 1 },
    { key: "inspiration", investment: 21, units: 3, products: 1 },
    { key: "other", investment: 5, units: 1, products: 1 },
  ]);
  assert.deepEqual(groups[0].segments.map(segment => segment.share), [20 / 46, 21 / 46, 5 / 46]);
  assert.deepEqual(groups[1].segments.map(segment => ({
    key: segment.key, investment: segment.investment, units: segment.units, products: segment.products, share: segment.share,
  })), [
    { key: "designer", investment: 400, units: 4, products: 1, share: 1 },
    { key: "other", investment: 0, units: 1, products: 1, share: 0 },
  ]);
});

test("inventory capital ignores products without positive stock and reports all-zero capital without losing stock", () => {
  assert.deepEqual(buildInventoryCapitalByType([
    { stockQuantity: 0, purchaseCost: 15, purchaseCostCurrencyCode: "USD", attributes: { commercialFamily: "Nicho" } },
    { stockQuantity: -2, purchaseCost: 20, purchaseCostCurrencyCode: "NIO", attributes: { commercialFamily: "Árabe" } },
  ]), []);

  const groups = buildInventoryCapitalByType([
    { stockQuantity: 2, purchaseCost: 0, purchaseCostCurrencyCode: "USD", attributes: { commercialFamily: "Nicho" } },
    { stockQuantity: 3, purchaseCost: -10, purchaseCostCurrencyCode: "USD", attributes: { classification: "Genérico" } },
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].totalInvestment, 0);
  assert.equal(groups[0].totalUnits, 5);
  assert.equal(groups[0].totalProducts, 2);
  assert.equal(groups[0].unvaluedProducts, 2);
  assert.deepEqual(groups[0].segments.map(segment => segment.share), [0, 0]);
});

test("inventory capital normalizes accented fragrance families and invalid input safely", () => {
  const groups = buildInventoryCapitalByType([
    { stockQuantity: "invalid", purchaseCost: 90, purchaseCostCurrencyCode: "USD" },
    { stockQuantity: 2, purchaseCost: "not-a-number", purchaseCostCurrencyCode: "USD", attributes: { commercialFamily: "Árabe" } },
    { stockQuantity: 1, purchaseCost: 3, purchaseCostCurrencyCode: "USD", attributes: { commercialFamily: "DISEÑADOR" } },
  ]);
  assert.equal(groups[0].totalInvestment, 3);
  assert.equal(groups[0].unvaluedProducts, 1);
  assert.deepEqual(groups[0].segments.map(segment => segment.key), ["arabic", "designer"]);
});

test("stock alerts classify exhausted and low stock, ignore healthy stock and prioritize urgency", () => {
  const alerts = buildInventoryStockAlerts([
    { id: "a", name: "Normal", stockQuantity: 7 },
    { id: "b", name: "Bajo", stockQuantity: 3 },
    { id: "c", name: "Agotado", stockQuantity: 0 },
    { id: "d", name: "Crítico", stockQuantity: 1 },
    { id: "e", name: "Dos", stockQuantity: 2 },
  ]);
  assert.deepEqual({ threshold: alerts.threshold, totalAlerts: alerts.totalAlerts, outOfStock: alerts.outOfStock, lowStock: alerts.lowStock }, {
    threshold: 3, totalAlerts: 4, outOfStock: 1, lowStock: 3,
  });
  assert.deepEqual(alerts.items.map(item => [item.name, item.status, item.stockQuantity]), [
    ["Agotado", "out_of_stock", 0],
    ["Crítico", "low_stock", 1],
    ["Dos", "low_stock", 2],
    ["Bajo", "low_stock", 3],
  ]);
});

test("stock alert threshold is configurable and invalid quantities normalize to zero", () => {
  const alerts = buildInventoryStockAlerts([
    { name: "Cinco", stockQuantity: 5 },
    { name: "Cuatro", stockQuantity: 4 },
    { name: "Invalid", stockQuantity: "invalid" },
    { name: "Negative", stockQuantity: -2 },
  ], 4);
  assert.equal(alerts.threshold, 4);
  assert.equal(alerts.totalAlerts, 3);
  assert.equal(alerts.outOfStock, 2);
  assert.equal(alerts.lowStock, 1);
});

test("stock alerts return a stable empty state for invalid or empty collections", () => {
  assert.deepEqual(buildInventoryStockAlerts([]), {
    threshold: 3, totalAlerts: 0, outOfStock: 0, lowStock: 0, items: [],
  });
  assert.deepEqual(buildInventoryStockAlerts(null), {
    threshold: 3, totalAlerts: 0, outOfStock: 0, lowStock: 0, items: [],
  });
});

test("inventory audience breakdown counts on-hand units by men, women and unisex", () => {
  const result = buildInventoryAudienceBreakdown([
    { stockQuantity: 2, attributes: { audience: "Hombre" } },
    { stockQuantity: 3, attributes: { audience: "Mujer" } },
    { stockQuantity: 1, attributes: { audience: "Unisex" } },
    { stockQuantity: 1, attributes: { audience: "Varón" } },
    { stockQuantity: 2, audience: "masculino" },
    { stockQuantity: 1, attributes: { audience: "femenino" } },
  ]);

  assert.equal(result.totalUnits, 10);
  assert.equal(result.totalProducts, 6);
  assert.deepEqual(result.segments.map(({ key, label, units, products }) => ({ key, label, units, products })), [
    { key: "men", label: "Hombre", units: 5, products: 3 },
    { key: "women", label: "Mujer", units: 4, products: 2 },
    { key: "unisex", label: "Unisex", units: 1, products: 1 },
  ]);
  assert.deepEqual(result.segments.map(segment => segment.share), [0.5, 0.4, 0.1]);
});

test("inventory audience breakdown keeps unclassified stock visible and ignores empty stock", () => {
  const result = buildInventoryAudienceBreakdown([
    { stockQuantity: 2, attributes: { audience: "Hombre" } },
    { stockQuantity: 3, attributes: { audience: "" } },
    { stockQuantity: 1, attributes: { audience: "Otra categoría" } },
    { stockQuantity: 0, attributes: { audience: "Mujer" } },
    { stockQuantity: -2, attributes: { audience: "Unisex" } },
    { stockQuantity: "invalid", attributes: { audience: "Hombre" } },
  ]);

  assert.equal(result.totalUnits, 6);
  assert.equal(result.totalProducts, 3);
  assert.deepEqual(result.segments.map(({ key, label, units, products }) => ({ key, label, units, products })), [
    { key: "men", label: "Hombre", units: 2, products: 1 },
    { key: "unclassified", label: "Sin clasificar", units: 4, products: 2 },
  ]);
  assert.equal(result.segments.reduce((sum, segment) => sum + segment.share, 0), 1);
});

test("inventory audience breakdown returns a stable empty result", () => {
  assert.deepEqual(buildInventoryAudienceBreakdown([]), {
    totalUnits: 0,
    totalProducts: 0,
    segments: [],
  });
  assert.deepEqual(buildInventoryAudienceBreakdown(null), {
    totalUnits: 0,
    totalProducts: 0,
    segments: [],
  });
});


test("single-pass dashboard metrics preserve every existing inventory calculation", async () => {
  const { buildInventoryDashboardMetrics } = await import("../public/assets/inventory-metrics.js");
  const products = [
    { id: "p1", name: "Nicho", status: "published", stockQuantity: 4, purchaseCost: 10, purchaseCostCurrencyCode: "USD", prices: { USD: 22 }, attributes: { commercialFamily: "Nicho", audience: "Hombre" } },
    { id: "p2", name: "Inspiración", status: "draft", stockQuantity: 2, purchaseCost: 5, purchaseCostCurrencyCode: "USD", prices: { USD: 12 }, attributes: { classification: "Inspiración", commercialFamily: "Árabe", audience: "Mujer" } },
    { id: "p3", name: "Árabe", status: "published", stockQuantity: 3, purchaseCost: 0, purchaseCostCurrencyCode: "NIO", prices: { NIO: 450 }, attributes: { commercialFamily: "Árabe", audience: "Unisex" } },
    { id: "p4", name: "Sin costo", status: "inactive", stockQuantity: 1, purchaseCost: -4, purchaseCostCurrencyCode: "NIO", attributes: { audience: "Otra" } },
    { id: "p5", name: "Agotado", status: "published", stockQuantity: 0, purchaseCost: 8, purchaseCostCurrencyCode: "USD", attributes: {} },
    { id: "p6", name: "Inválido", status: "draft", stockQuantity: "bad", attributes: {} },
  ];
  const result = buildInventoryDashboardMetrics(products, 2);
  assert.deepEqual(result.kpiGroups, buildInventoryKpiGroups(products));
  assert.deepEqual(result.typeBreakdown, buildInventoryTypeBreakdown(products));
  assert.deepEqual(result.audienceBreakdown, buildInventoryAudienceBreakdown(products));
  assert.deepEqual(result.capitalByType, buildInventoryCapitalByType(products));
  assert.deepEqual(result.stockAlerts, buildInventoryStockAlerts(products, 2));
  assert.deepEqual(
    [result.productCount, result.publishedCount, result.draftCount],
    [6, 3, 2],
  );
});

test("dashboard metrics read stock quantity once per product instead of rescanning five collections", async () => {
  const { buildInventoryDashboardMetrics } = await import("../public/assets/inventory-metrics.js");
  const reads = new Array(2500).fill(0);
  const products = reads.map((_, index) => new Proxy({
    id: "perf-" + index,
    name: "Producto " + index,
    status: index % 4 === 0 ? "published" : "draft",
    stockQuantity: index % 9,
    purchaseCost: 5 + (index % 11),
    purchaseCostCurrencyCode: index % 2 ? "USD" : "NIO",
    prices: { USD: 20, NIO: 700 },
    attributes: {
      classification: index % 5 === 0 ? "Inspiración" : "Original",
      commercialFamily: ["Nicho", "Árabe", "Diseñador"][index % 3],
      audience: ["Hombre", "Mujer", "Unisex"][index % 3],
    },
  }, {
    get(target, property, receiver) {
      if (property === "stockQuantity") reads[index] += 1;
      return Reflect.get(target, property, receiver);
    },
  }));
  const result = buildInventoryDashboardMetrics(products, 3);
  assert.ok(result.kpiGroups.length > 0);
  assert.equal(reads.every(count => count === 1), true);
  assert.equal(reads.reduce((sum, count) => sum + count, 0), products.length);
});
