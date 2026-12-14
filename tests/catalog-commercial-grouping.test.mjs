import test from "node:test";
import assert from "node:assert/strict";
import { groupProductsByCommercialFamily } from "../public/assets/catalog-commercial-grouping.mjs";

test("groups Arabic, designer and niche products in a stable commercial order", () => {
  const products = [
    { id: "niche", attributes: { commercialFamily: "Nicho" } },
    { id: "designer", attributes: { commercialFamily: "Diseñador" } },
    { id: "arabic", attributes: { commercialFamily: "Árabe" } },
    { id: "arabic-2", attributes: { commercialFamily: "Árabe" } },
  ];
  const groups = groupProductsByCommercialFamily(products);
  assert.deepEqual(groups.map(group => group.label), ["Árabes", "Diseñadores", "Nicho"]);
  assert.deepEqual(groups.map(group => group.products.map(product => product.id)), [
    ["arabic", "arabic-2"], ["designer"], ["niche"],
  ]);
});

test("keeps products with missing or unrecognized families visible without guessing", () => {
  const groups = groupProductsByCommercialFamily([
    { id: "unknown", attributes: { commercialFamily: "Independiente" } },
    { id: "missing", attributes: {} },
  ]);
  assert.deepEqual(groups.map(group => group.label), ["Independiente", "Sin clasificar"]);
  assert.deepEqual(groups.flatMap(group => group.products.map(product => product.id)), ["unknown", "missing"]);
});

test("family matching tolerates casing and surrounding whitespace", () => {
  const groups = groupProductsByCommercialFamily([
    { id: "one", attributes: { commercialFamily: "  ÁRABE " } },
  ]);
  assert.equal(groups[0].label, "Árabes");
  assert.equal(groups[0].products[0].id, "one");
});
