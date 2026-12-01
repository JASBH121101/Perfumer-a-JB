import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateInventoryReplenishment,
  DEFAULT_REPLENISHMENT_COVERAGE_DAYS,
} from "../src/domain/inventory-replenishment.mjs";

test("no recent sales never create a purchase suggestion, including zero-stock products", () => {
  assert.deepEqual(calculateInventoryReplenishment({ stock: 0, unitsSold: 0 }), {
    targetStock: 0, suggestedReorder: 0, targetCoverageDays: 14,
  });
  assert.equal(calculateInventoryReplenishment({ stock: 2, unitsSold: 0 }).suggestedReorder, 0);
});

test("replenishment targets only fourteen days of observed thirty-day demand", () => {
  assert.equal(DEFAULT_REPLENISHMENT_COVERAGE_DAYS, 14);
  assert.deepEqual(calculateInventoryReplenishment({ stock: 0, unitsSold: 30 }), {
    targetStock: 14, suggestedReorder: 14, targetCoverageDays: 14,
  });
  assert.equal(calculateInventoryReplenishment({ stock: 5, unitsSold: 30 }).suggestedReorder, 9);
});

test("existing stock is subtracted from the demand-based target", () => {
  assert.equal(calculateInventoryReplenishment({ stock: 14, unitsSold: 30 }).suggestedReorder, 0);
  assert.equal(calculateInventoryReplenishment({ stock: 20, unitsSold: 30 }).suggestedReorder, 0);
});

test("small observed demand rounds up only to the next whole unit", () => {
  assert.equal(calculateInventoryReplenishment({ stock: 0, unitsSold: 4 }).suggestedReorder, 2);
  assert.equal(calculateInventoryReplenishment({ stock: 1, unitsSold: 1 }).suggestedReorder, 0);
});

test("invalid or negative inputs cannot create a false replenishment", () => {
  assert.equal(calculateInventoryReplenishment({ stock: 0, unitsSold: -5 }).suggestedReorder, 0);
  assert.equal(calculateInventoryReplenishment({ stock: Number.NaN, unitsSold: Number.NaN }).suggestedReorder, 0);
  assert.equal(calculateInventoryReplenishment({ stock: 0, unitsSold: 5, salesPeriodDays: 0 }).suggestedReorder, 0);
});
