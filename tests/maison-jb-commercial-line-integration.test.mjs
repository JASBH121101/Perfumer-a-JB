import test from "node:test";
import assert from "node:assert/strict";
import { prepareAdminProduct } from "../src/engines/admin-engine.mjs";
import { buildPublicCatalog, getPublicProductDetail } from "../src/engines/site-engine.mjs";
import {
  getMaisonJbCommercialLine,
  normalizeMaisonJbCommercialLineId,
} from "../src/domain/maison-jb-commercial-lines.mjs";
import { readFileSync } from "node:fs";

const currencies = [{ code: "NIO", enabled: true }];
const baseProduct = {
  id: "phase3-test-perfume",
  name: "Invictus Inspiración",
  categoryId: "perfumes",
  catalogCategoryId: null,
  productType: "perfume",
  status: "published",
  description: "Fragancia de prueba",
  attributes: {
    classification: "Inspiración",
    commercialFamily: "Árabe",
    inspiredBy: "Invictus",
    inspiredBrand: "Referencia comercial",
    concentration: "EDP",
    volumeMl: 100,
    brand: "MAISON JB",
  },
  prices: { NIO: 850 },
  purchaseCost: 550,
  purchaseCostCurrencyCode: "NIO",
  stockQuantity: 2,
  images: [{ path: "products/test.webp" }],
  tags: [],
};

function prepare(commercialLineId) {
  return prepareAdminProduct({
    ...baseProduct,
    ...(commercialLineId === undefined ? {} : { commercialLineId }),
  }, {
    products: [],
    catalogCategories: [],
    currencies,
    primaryCurrency: "NIO",
    clock: () => new Date("2026-12-14T00:00:00.000Z"),
  });
}

test("legacy perfume products remain unassigned and keep their existing classification", () => {
  const prepared = prepare();
  assert.equal(prepared.commercialLineId, null);
  assert.equal(prepared.attributes.classification, "Inspiración");
  assert.equal(prepared.attributes.inspiredBy, "Invictus");
});

test("legacy perfumes can be classified manually and retain their line on later edits", () => {
  const options = {
    products: [],
    catalogCategories: [],
    currencies,
    primaryCurrency: "NIO",
    clock: () => new Date("2026-12-14T00:00:00.000Z"),
  };
  const legacy = prepareAdminProduct(baseProduct, options);
  assert.equal(legacy.commercialLineId, null);

  const classified = prepareAdminProduct({
    ...baseProduct,
    commercialLineId: "fragancias",
  }, { ...options, existingProduct: legacy });
  assert.equal(classified.id, legacy.id);
  assert.equal(classified.commercialLineId, "fragancias");

  const editedWithoutSelectorField = prepareAdminProduct({
    ...baseProduct,
    name: "Invictus Inspiración — edición",
  }, { ...options, existingProduct: classified });
  assert.equal(editedWithoutSelectorField.commercialLineId, "fragancias");
});

test("admin product preparation accepts only the three approved commercial lines", () => {
  for (const id of ["essences-privees", "maison-jb-signature", "fragancias"]) {
    assert.equal(prepare(id).commercialLineId, id);
  }
  assert.throws(() => prepare("beauty"), /Unsupported MAISON JB commercial line/u);
  assert.throws(() => prepare(42), /must be a string or null/u);
});

test("public product detail exposes only approved commercial-line presentation metadata", () => {
  const prepared = prepare("essences-privees");
  const detail = getPublicProductDetail({
    products: [prepared],
    categories: [],
    slug: prepared.slug,
  });
  assert.equal(detail.commercialLine.id, "essences-privees");
  assert.equal(detail.commercialLine.name, "ESSENCES PRIVÉES");
  assert.equal(detail.commercialLine.subtitle, "Creaciones originales de la casa");
  assert.equal(detail.commercialLine.description, "Composiciones exclusivas desarrolladas por MAISON JB.");
  assert.equal(detail.commercialLine.formula, undefined);
  assert.equal(detail.attributes.ingredients, undefined);
});

test("all three approved commercial lines flow from Admin Engine into public catalog and product detail", () => {
  const lineIds = ["essences-privees", "maison-jb-signature", "fragancias"];
  const options = {
    products: [],
    catalogCategories: [],
    currencies,
    primaryCurrency: "NIO",
    clock: () => new Date("2026-12-14T00:00:00.000Z"),
  };
  const preparedProducts = lineIds.map((commercialLineId, index) =>
    prepareAdminProduct({
      ...baseProduct,
      id: "phase3-e2e-" + commercialLineId,
      name: "Perfume de prueba " + (index + 1),
      commercialLineId,
    }, options),
  );

  const catalog = buildPublicCatalog({ products: preparedProducts, categories: [] });
  assert.equal(catalog.total, 3);
  assert.deepEqual(
    new Set(catalog.products.map(product => product.commercialLine?.id)),
    new Set(lineIds),
  );

  for (const commercialLineId of lineIds) {
    const sourceLine = getMaisonJbCommercialLine(commercialLineId);
    const expectedPublicLine = {
      id: sourceLine.id,
      name: sourceLine.name,
      subtitle: sourceLine.subtitle,
      description: sourceLine.description,
    };
    const productId = "phase3-e2e-" + commercialLineId;
    const catalogProduct = catalog.products.find(product => product.id === productId);
    assert.ok(catalogProduct, "catalog must include " + commercialLineId);
    assert.deepEqual(catalogProduct.commercialLine, expectedPublicLine);

    const detail = getPublicProductDetail({
      products: preparedProducts,
      categories: [],
      slug: catalogProduct.slug,
    });
    assert.deepEqual(detail.commercialLine, expectedPublicLine);
    assert.equal(detail.purchaseCost, undefined);
    assert.equal(detail.purchaseCostCurrencyCode, undefined);
  }
});

test("non-perfume products do not retain a fragrance commercial line", () => {
  const accessory = prepareAdminProduct({
    ...baseProduct,
    categoryId: "general-products",
    productType: "accessory",
    catalogCategoryId: null,
    commercialLineId: "essences-privees",
    attributes: { brand: "MAISON JB", material: "Acero inoxidable" },
  }, {
    products: [],
    catalogCategories: [],
    productTemplates: [],
    currencies,
    primaryCurrency: "NIO",
    clock: () => new Date("2026-12-14T00:00:00.000Z"),
  });
  assert.equal(accessory.commercialLineId, null);
});

test("commercial line migration is additive and leaves historic rows unassigned", () => {
  const migration = readFileSync(
    new URL("../migrations/0041_product_commercial_line.sql", import.meta.url),
    "utf8",
  );
  assert.match(migration, /ADD COLUMN IF NOT EXISTS commercial_line_id TEXT/u);
  assert.match(migration, /commercial_line_id IS NULL/u);
  assert.match(migration, /'essences-privees', 'maison-jb-signature', 'fragancias'/u);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_products_commercial_line_public/u);
  assert.doesNotMatch(migration, /UPDATE products\s+SET commercial_line_id/u);
});

test("public commercial copy remains distinct from the provider and product classification", () => {
  assert.equal(normalizeMaisonJbCommercialLineId("fragancias"), "fragancias");
  assert.equal(getMaisonJbCommercialLine("fragancias").subtitle, "Inspiraciones para cada estilo");
  assert.equal(getMaisonJbCommercialLine("maison-jb-signature").subtitle, "Fragancias preparadas por la casa");
});
