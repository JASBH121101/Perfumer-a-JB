import test from "node:test";
import assert from "node:assert/strict";
import {
  exportCatalogJSON, importCatalogJSON, exportProductsCSV, importProductsCSV,
  validateCatalogExport,
} from "../src/migration/catalog-transfer.mjs";

const sampleCatalog = {
  products: [{
    id: "perfume-001",
    sku: "JB-001",
    name: 'L\'Eau, "Noir"',
    productType: "perfume",
    description: "Aroma fresco,\ncon fondo amaderado",
    brandId: "brand-1",
    categoryId: "perfumes",
    catalogCategoryId: "cat-1",
    price: { amount: 45, currency: "USD" },
    prices: { USD: 45, NIO: 1650 },
    attributes: {
      volumeMl: 100,
      concentration: "edp",
      scentFamilies: ["citrus", "woody"],
      topNotes: ["bergamot", "lemon"],
      middleNotes: ["jasmine"],
      baseNotes: ["musk"],
      accords: ["fresh", "clean"],
    },
    images: [{ path: "media/perfume-001/main.webp", alt: "Frasco" }],
    tags: ["nuevo", "favorito"],
    status: "active",
    createdAt: "2026-11-14T20:00:00.000Z",
    updatedAt: "2026-11-14T20:10:00.000Z",
  }],
  categories: [{ id: "cat-1", name: "Perfumes" }],
  brands: [{ id: "brand-1", name: "Casa de prueba" }],
  settings: { defaultCurrency: "USD", currencyDisplay: "original" },
};

test("JSON export/import preserves relationships, currencies and attributes", () => {
  const exported = exportCatalogJSON(sampleCatalog, {
    clock: () => new Date("2026-11-14T21:00:00.000Z"),
  });
  const imported = importCatalogJSON(exported);
  assert.equal(imported.schemaVersion, 1);
  assert.equal(imported.catalog.products[0].name, sampleCatalog.products[0].name);
  assert.deepEqual(imported.catalog.products[0].attributes, sampleCatalog.products[0].attributes);
  assert.deepEqual(imported.catalog.products[0].price, { amount: 45, currency: "USD" });
  assert.deepEqual(imported.catalog.products[0].prices, { USD: 45, NIO: 1650 });
  assert.equal(imported.catalog.products[0].catalogCategoryId, "cat-1");
  assert.equal(imported.catalog.products[0].images[0].path, "media/perfume-001/main.webp");
  assert.equal(imported.catalog.categories[0].id, "cat-1");
});


test("exposes the validated version-one export contract as a public API", () => {
  const exported = JSON.parse(exportCatalogJSON(sampleCatalog));
  const validated = validateCatalogExport(exported);
  assert.equal(validated.format, "com.jb.perfumeria.catalog-export");
  assert.equal(validated.catalog.products.length, 1);
});

test("JSON import rejects duplicate IDs and broken references", () => {
  const exported = JSON.parse(exportCatalogJSON(sampleCatalog));
  exported.catalog.products.push({ ...exported.catalog.products[0], name: "Duplicado" });
  assert.throws(() => importCatalogJSON(exported), /Duplicate product ID/u);

  const broken = JSON.parse(exportCatalogJSON(sampleCatalog));
  broken.catalog.products[0].brandId = "missing";
  assert.throws(() => importCatalogJSON(broken), /references missing brand/u);
});

test("CSV round-trip preserves quoted text, lists, image paths and currency", () => {
  const csv = exportProductsCSV(sampleCatalog.products);
  const imported = importProductsCSV(csv, { clock: () => new Date("2026-11-14T21:00:00.000Z") });
  const product = imported.catalog.products[0];
  assert.equal(product.name, sampleCatalog.products[0].name);
  assert.equal(product.description, sampleCatalog.products[0].description);
  assert.deepEqual(product.attributes.scentFamilies, ["citrus", "woody"]);
  assert.deepEqual(product.images, [{ path: "media/perfume-001/main.webp" }]);
  assert.deepEqual(product.price, { amount: 45, currency: "USD" });
  assert.deepEqual(product.prices, { USD: 45, NIO: 1650 });
  assert.equal(product.catalogCategoryId, "cat-1");
  assert.equal(imported.metadata.productCount, 1);
  assert.equal(validateCatalogExport(imported).schemaVersion, 1);
});

test("CSV does not silently convert currencies", () => {
  const product = {
    ...sampleCatalog.products[0],
    price: { amount: 1600, currency: "NIO" },
    prices: { NIO: 1600 },
  };
  const imported = importProductsCSV(exportProductsCSV([product]));
  assert.deepEqual(imported.catalog.products[0].price, { amount: 1600, currency: "NIO" });
});

test("CSV parser rejects malformed quotes and missing required columns", () => {
  assert.throws(() => importProductsCSV('id,name,productType\n"broken,Perfume,perfume\n'), /unterminated/u);
  assert.throws(() => importProductsCSV("id,name\n1,Perfume\n"), /missing required column productType/u);
});

test("decants require a parent fragrance and positive volume", () => {
  assert.throws(() => exportProductsCSV([{
    id: "decant-1", name: "Decant", productType: "decant", attributes: {},
  }]), /parentFragranceId/u);
});

test("CSV round-trip preserves NEXORA perfume-set and decant-specific fields", () => {
  const products = [
    {
      id: "set-01", name: "Gift Set", productType: "perfume_set",
      attributes: { brand: "Casa Aroma", contents: "Perfume + miniatura", pieceCount: 2, audience: "Unisex" },
      images: [], tags: [], price: { amount: 65, currency: "USD" },
    },
    {
      id: "decant-01", name: "Citrus 5 ml", productType: "decant",
      attributes: { parentFragranceId: "perfume-001", volumeMl: 5 },
      images: [], tags: [], price: { amount: 8, currency: "USD" },
    },
  ];
  const imported = importProductsCSV(exportProductsCSV(products), {
    clock: () => new Date("2026-11-14T21:00:00.000Z"),
  });
  assert.equal(imported.catalog.products[0].productType, "perfume_set");
  assert.equal(imported.catalog.products[0].attributes.contents, "Perfume + miniatura");
  assert.equal(imported.catalog.products[0].attributes.pieceCount, 2);
  assert.equal(imported.catalog.products[1].attributes.parentFragranceId, "perfume-001");
  assert.equal(imported.catalog.products[1].attributes.volumeMl, 5);
});

test("JSON and CSV reject malformed multi-currency price maps", () => {
  const invalid = JSON.parse(exportCatalogJSON(sampleCatalog));
  invalid.catalog.products[0].prices = { usd: 12 };
  assert.throws(() => validateCatalogExport(invalid), /3-letter currency codes/u);
  const csv = exportProductsCSV(sampleCatalog.products).replace('"{""USD"":45,""NIO"":1650}"', '"{""usd"":45}"');
  assert.throws(() => importProductsCSV(csv), /invalid currency price/u);
});

test("catalog category relationship uses catalogCategoryId while template category remains independent", () => {
  const invalid = JSON.parse(exportCatalogJSON(sampleCatalog));
  invalid.catalog.products[0].catalogCategoryId = "missing";
  assert.throws(() => validateCatalogExport(invalid), /references missing category/u);
});
