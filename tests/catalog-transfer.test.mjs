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
    categoryId: "cat-1",
    price: { amount: 45, currency: "USD" },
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
  assert.deepEqual(product.images, [{ path: "media/perfume-001/main.webp", alt: "Frasco" }]);
  assert.deepEqual(product.price, { amount: 45, currency: "USD" });
  assert.equal(imported.metadata.productCount, 1);
  assert.equal(validateCatalogExport(imported).schemaVersion, 1);
});

test("CSV does not silently convert currencies", () => {
  const product = {
    ...sampleCatalog.products[0],
    price: { amount: 1600, currency: "NIO" },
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


test("JSON backup distinguishes catalog categories from template categories and preserves all admin data", () => {
  const catalog = {
    products: [{
      id: "full-01", name: "Fragancia completa", categoryId: "perfumes",
      catalogCategoryId: "custom-perfumes", productType: "perfume",
      slug: "fragancia-completa", status: "active", isFeatured: true, sortOrder: 3,
      price: { amount: 48, currency: "USD" },
      prices: { USD: 48, NIO: 1760 },
      purchaseCost: 22.5, purchaseCostCurrencyCode: "USD", stockQuantity: 7,
      attributes: { classification: "Inspiración", inspiredBy: "Aroma de referencia", customField: ["uno", "dos"] },
      images: [{ path: "media/full-01/main.webp", alt: "Frasco frontal", sortOrder: 0 }],
      tags: ["nuevo"],
    }],
    categories: [{ id: "custom-perfumes", name: "Perfumes" }],
    brands: [],
    settings: {
      currencies: [{ code: "USD", minorUnit: 2 }, { code: "NIO", minorUnit: 2 }],
      contacts: [{ id: "contact-1", phone: "50588887777", showPublic: true }],
      fieldDefinitions: [{ id: "field-1", label: "Notas" }],
    },
  };
  const restored = importCatalogJSON(exportCatalogJSON(catalog, {
    clock: () => new Date("2026-11-22T17:00:00.000Z"),
  }));
  const product = restored.catalog.products[0];
  assert.equal(product.categoryId, "perfumes");
  assert.equal(product.catalogCategoryId, "custom-perfumes");
  assert.deepEqual(product.prices, { USD: 48, NIO: 1760 });
  assert.equal(product.purchaseCost, 22.5);
  assert.equal(product.purchaseCostCurrencyCode, "USD");
  assert.equal(product.stockQuantity, 7);
  assert.deepEqual(product.images, catalog.products[0].images);
  assert.deepEqual(restored.catalog.settings, catalog.settings);
});

test("CSV round-trip preserves multiple currencies, costs, stock, product category IDs, images and custom attributes", () => {
  const product = {
    id: "round-trip-02", sku: "JB-002", name: "Colección Noche",
    slug: "coleccion-noche", categoryId: "sets", catalogCategoryId: "cat-sets",
    productType: "perfume_set", description: "Set de prueba",
    status: "active", isFeatured: true, sortOrder: 4,
    price: { amount: 69, currency: "USD" },
    prices: { USD: 69, NIO: 2530 },
    purchaseCost: 31, purchaseCostCurrencyCode: "USD", stockQuantity: 9,
    attributes: { brand: "JB", contents: "Perfume + miniatura", pieceCount: 2, customField: { note: "Persistente" } },
    images: [{ path: "media/set/main.webp", alt: "Frente", sortOrder: 0 }, { path: "media/set/back.webp", alt: "Reverso", sortOrder: 1 }],
    tags: ["regalo", "temporada"],
  };
  const imported = importProductsCSV(exportProductsCSV([product]));
  const result = imported.catalog.products[0];
  for (const field of ["id", "sku", "name", "slug", "categoryId", "catalogCategoryId", "productType",
    "description", "status", "isFeatured", "sortOrder", "purchaseCost", "purchaseCostCurrencyCode", "stockQuantity"]) {
    assert.deepEqual(result[field], product[field], field);
  }
  assert.deepEqual(result.price, product.price);
  assert.deepEqual(result.prices, product.prices);
  assert.deepEqual(result.images, product.images);
  assert.deepEqual(result.attributes, product.attributes);
  assert.deepEqual(result.tags, product.tags);
});

test("CSV export neutralizes spreadsheet formula prefixes in user-controlled text", () => {
  const product = {
    id: "formula-01", name: "=HYPERLINK(\"https://example.test\",\"abrir\")",
    productType: "perfume", attributes: { brand: "+cmd|' /C calc'!A0" }, images: [], tags: [],
  };
  const csv = exportProductsCSV([product]);
  assert.match(csv, /'=HYPERLINK/u);
  assert.match(csv, /'\+cmd/u);
  const imported = importProductsCSV(csv).catalog.products[0];
  assert.ok(imported.name.startsWith("'="));
  assert.equal(imported.attributes.brand, product.attributes.brand, "the full attributes JSON remains intact while the standalone CSV cell is neutralized");
});

test("CSV import rejects invalid inventory values and malformed quoted trailing content", () => {
  const header = "id,name,productType,stockQuantity\n";
  assert.throws(() => importProductsCSV(header + "p,Perfume,perfume,-1\n"), /invalid stockQuantity/u);
  assert.throws(() => importProductsCSV('id,name,productType\np,"Fragancia"x,perfume\n'), /unexpected text/u);
});

test("JSON backup rejects invalid multi-currency amounts and impossible stock quantities", () => {
  const invalidPrices = JSON.parse(exportCatalogJSON(sampleCatalog));
  invalidPrices.catalog.products[0].prices = { USD: "45" };
  assert.throws(() => importCatalogJSON(invalidPrices), /invalid currency amount/u);

  const invalidStock = JSON.parse(exportCatalogJSON(sampleCatalog));
  invalidStock.catalog.products[0].stockQuantity = 1000001;
  assert.throws(() => importCatalogJSON(invalidStock), /stockQuantity/u);
});
