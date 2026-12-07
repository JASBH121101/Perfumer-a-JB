import test from "node:test";
import assert from "node:assert/strict";
import {
  PRODUCT_SELECT,
  PUBLIC_SEGMENT_SQL,
  asBoolean,
  escapeLikePattern,
  groupProductRows,
  normalizeCatalogText,
  parseJson,
  publicSegmentFromRows,
  slugifyCatalogSegment,
} from "../src/platform/postgres-catalog-mappers.mjs";

test("catalog mapper normalizes text and creates stable public slugs", () => {
  assert.equal(normalizeCatalogText("  Inspiración ÁRABE  "), "inspiracion arabe");
  assert.equal(slugifyCatalogSegment("Árabe / Diseñador"), "arabe-disenador");
  assert.deepEqual(publicSegmentFromRows({ classification: "Inspiración", commercial_family: "Árabe" }), {
    id: "classification:inspiracion", label: "Inspiraciones",
  });
  assert.deepEqual(publicSegmentFromRows({ classification: "Original", commercial_family: "Diseñador" }), {
    id: "family:disenador", label: "Diseñador",
  });
});

test("catalog mapper escapes LIKE metacharacters and parses stored JSON safely", () => {
  assert.equal(escapeLikePattern("a%_\\b"), "a\\%\\_\\\\b");
  assert.deepEqual(parseJson('{"enabled":true}', {}, "settings"), { enabled: true });
  assert.throws(() => parseJson("{", {}, "settings"), /Stored settings JSON is invalid/u);
});

test("catalog mapper groups product price rows without losing minor-unit precision", () => {
  const products = groupProductRows([
    {
      id: "p1", sku: "JB-1", name: "Aroma", slug: "aroma", template_category_id: "perfumes",
      product_type: "perfume", attributes_json: "{}", images_json: "[]", tags_json: "[]",
      is_featured: true, sort_order: 1, purchase_cost_minor: 1250, purchase_cost_minor_unit: 2,
      purchase_cost_currency_code: "USD", stock_quantity: 3, currency_code: "NIO",
      amount_minor: 36500, minor_unit: 2,
    },
    {
      id: "p1", sku: "JB-1", name: "Aroma", slug: "aroma", template_category_id: "perfumes",
      product_type: "perfume", attributes_json: "{}", images_json: "[]", tags_json: "[]",
      is_featured: true, sort_order: 1, purchase_cost_minor: 1250, purchase_cost_minor_unit: 2,
      purchase_cost_currency_code: "USD", stock_quantity: 3, currency_code: "USD",
      amount_minor: 1000, minor_unit: 2,
    },
  ], "USD");
  assert.equal(products.length, 1);
  assert.deepEqual(products[0].prices, { NIO: 365, USD: 10 });
  assert.deepEqual(products[0].price, { currency: "USD", amount: 10 });
  assert.equal(products[0].purchaseCost, 12.5);
  assert.equal(products[0].isFeatured, true);
  assert.equal(asBoolean(1), true);
  assert.equal(asBoolean(0), false);
});

test("extracted SQL templates preserve catalog query contracts", () => {
  assert.match(PRODUCT_SELECT, /LEFT JOIN product_prices pp/u);
  assert.match(PRODUCT_SELECT, /purchase_currency\.minor_unit/u);
  assert.match(PUBLIC_SEGMENT_SQL, /classification:inspiracion/u);
  assert.match(PUBLIC_SEGMENT_SQL, /commercialFamily/u);
});
