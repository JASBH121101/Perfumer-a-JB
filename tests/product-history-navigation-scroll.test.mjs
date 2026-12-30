import test from "node:test";
import assert from "node:assert/strict";
import { resolveCatalogScrollPosition } from "../public/assets/product-history-navigation.mjs";

test("catalog scroll restoration keeps the opening position when history contains a default zero", () => {
  assert.equal(resolveCatalogScrollPosition(0, 500), 500);
});

test("catalog scroll restoration uses the furthest valid saved position", () => {
  assert.equal(resolveCatalogScrollPosition(620, 500), 620);
  assert.equal(resolveCatalogScrollPosition(0, 0), 0);
});

test("catalog scroll restoration falls back safely when either value is missing or invalid", () => {
  assert.equal(resolveCatalogScrollPosition(undefined, 480), 480);
  assert.equal(resolveCatalogScrollPosition(Number.NaN, 310), 310);
  assert.equal(resolveCatalogScrollPosition(250, Number.NaN), 250);
  assert.equal(resolveCatalogScrollPosition(undefined, undefined), 0);
});
