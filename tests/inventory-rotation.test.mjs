import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateInventoryRotationMetrics } from "../src/domain/inventory-rotation.mjs";

const repository = [
  readFileSync(new URL("../src/platform/postgres-catalog-repository.mjs", import.meta.url), "utf8"),
  readFileSync(new URL("../src/platform/postgres-inventory-operations.mjs", import.meta.url), "utf8"),
].join("\n");
const application = readFileSync(new URL("../src/application/catalog-application.mjs", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");

test("turnover equals sold units divided by time-weighted average on-hand units", () => {
  assert.deepEqual(calculateInventoryRotationMetrics({ unitsSold: 12, averageStockUnits: 6, periodDays: 30 }),
    { rotationRate: 2, daysPerTurn: 15, status: "high" });
});
test("turnover distinguishes moderate and low movement", () => {
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: 3, averageStockUnits: 6, periodDays: 30 }).status, "moderate");
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: 2, averageStockUnits: 10, periodDays: 30 }).status, "low");
});
test("zero sales and zero stock do not divide by zero", () => {
  assert.deepEqual(calculateInventoryRotationMetrics({ unitsSold: 0, averageStockUnits: 5, periodDays: 30 }),
    { rotationRate: 0, daysPerTurn: null, status: "no_sales" });
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: 0, averageStockUnits: 0, periodDays: 30 }).status, "no_stock");
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: 1, averageStockUnits: 0, periodDays: 30 }).status, "unavailable");
});
test("invalid period produces an explicit insufficient-history status", () => {
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: 2, averageStockUnits: 4, periodDays: 0 }).status, "insufficient_history");
  assert.equal(calculateInventoryRotationMetrics({ unitsSold: -2, averageStockUnits: Number.NaN }).status, "no_stock");
});
test("repository uses auditable movement snapshots and only stock-deducted sales", () => {
  assert.match(repository, /async getInventoryRotation/u);
  assert.match(repository, /LEAD\(point_at, 1/u);
  assert.match(repository, /quantity_after/u);
  assert.match(repository, /stock_deducted = 1/u);
  assert.match(repository, /is_historical = 0/u);
  assert.match(repository, /untracked_products/u);
});
test("application validates periods and delegates to the repository", async () => {
  let received;
  const { createCatalogApplication } = await import("../src/application/catalog-application.mjs");
  const app = createCatalogApplication({ repository: {
    listProducts: async () => [],
    listCategories: async () => [],
    listEnabledCurrencies: async () => [],
    listFieldDefinitions: async () => [],
    getCatalogSettings: async () => ({}),
    listBusinessContacts: async () => [],
    getInventoryRotation: async options => { received = options; return { historyAvailable: true, items: [] }; },
  } });
  const result = await app.getInventoryRotation({ days: 60 });
  assert.deepEqual(received, { days: 60 });
  assert.deepEqual(result, { historyAvailable: true, items: [] });
  await assert.rejects(() => app.getInventoryRotation({ days: 45 }), /30, 60 o 90/u);
});
test("rotation is wired to the authenticated Worker API", () => {
  assert.match(worker, /\/api\/admin\/inventory\/rotation/u);
  assert.match(worker, /application\.getInventoryRotation/u);
});
