import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRelatedProductAudience } from "../public/assets/product-detail-page.mjs";

test("related product audience accepts only the three explicit storefront labels", () => {
  assert.equal(normalizeRelatedProductAudience("Hombre"), "Hombre");
  assert.equal(normalizeRelatedProductAudience(" mujer "), "Mujer");
  assert.equal(normalizeRelatedProductAudience("UNISEX"), "Unisex");
  assert.equal(normalizeRelatedProductAudience(""), "");
  assert.equal(normalizeRelatedProductAudience(null), "");
  assert.equal(normalizeRelatedProductAudience("Todos"), "");
  assert.equal(normalizeRelatedProductAudience("Masculino"), "");
});
