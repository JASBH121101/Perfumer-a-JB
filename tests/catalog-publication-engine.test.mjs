import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  buildCatalogCollectionIndex,
  isCatalogProductPublic,
  normalizeCatalogAvailability,
  projectCatalogPublication,
  resolveCatalogAvailability,
} from "../public/assets/catalog-publication.js";
import { buildPublicCatalog, getPublicProductDetail } from "../src/engines/site-engine.mjs";
import { buildCatalogPdfHtml, filterCatalogProductsForPdf } from "../public/assets/catalog-pdf.js";

test("publication availability uses order flag first and physical stock otherwise", () => {
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "on_order" }, stockQuantity: 0 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "Bajo pedido" }, stockQuantity: 0 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "on-order" }, stockQuantity: 0 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "POR ENCARGO" }, stockQuantity: 0 }), "on_order");
  assert.equal(normalizeCatalogAvailability("Bajo-pedido"), "on_order");
  assert.equal(normalizeCatalogAvailability("ON ORDER"), "on_order");
  assert.equal(normalizeCatalogAvailability("legacy-value"), "unknown");
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "legacy-value" } }), "unknown");
  assert.equal(resolveCatalogAvailability({ attributes: {}, stockQuantity: 4 }), "available");
  assert.equal(resolveCatalogAvailability({ attributes: { availability: "available" }, stockQuantity: 0 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availabilityMode: "automatic", availability: "on_order" }, stockQuantity: 4 }), "available");
  assert.equal(resolveCatalogAvailability({ attributes: { availabilityMode: "automatic", availability: "available" }, stockQuantity: 0 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availabilityMode: "manual", availability: "on_order" }, stockQuantity: 4 }), "on_order");
  assert.equal(resolveCatalogAvailability({ attributes: { availabilityMode: "manual", availability: "out_of_stock" }, stockQuantity: 4 }), "out_of_stock");
  assert.equal(resolveCatalogAvailability({ attributes: {} }), "available");
});

test("public product projection exposes availability and stable collection references but never stock or cost", () => {
  const product = {
    id: "p-1",
    slug: "amber-night",
    name: "Amber Night",
    status: "published",
    stockQuantity: 0,
    purchaseCost: 12,
    attributes: { classification: "Inspiración", commercialFamily: "Árabe", brand: "JB" },
  };
  const category = { id: "cat-1", name: "Perfumes", slug: "perfumes" };
  const fields = projectCatalogPublication(product, { category });
  assert.equal(fields.availability, "on_order");
  assert.deepEqual(fields.collectionIds, [
    "category:perfumes",
    "classification:inspiracion",
  ]);
  assert.equal(isCatalogProductPublic(product), true);
  assert.equal(isCatalogProductPublic({ ...product, status: "draft" }), false);
  assert.equal("stockQuantity" in fields, false);
  assert.equal("purchaseCost" in fields, false);
});

test("collection index combines categories and commercial facets without duplicates", () => {
  const result = buildCatalogCollectionIndex({
    categories: [
      { id: "c1", name: "Perfumes", slug: "perfumes", isActive: true },
      { id: "c2", name: "Oculta", slug: "oculta", isActive: false },
    ],
    segments: [
      { id: "classification:inspiracion", label: "Inspiraciones" },
      { id: "family:arabe", label: "Árabe" },
      { id: "family:arabe", label: "Árabe" },
    ],
  });
  assert.deepEqual(result.map(item => item.id), [
    "category:perfumes",
    "classification:inspiracion",
    "family:arabe",
  ]);
});

test("public catalog separates product type from inspiration/original classification facets", () => {
  const categories = [
    { id: "cat-perfumes", name: "Fragancias/Perfumes", slug: "fragancias-perfumes", templateId: "perfumes", departmentId: "beauty", isActive: true },
    { id: "cat-body-mist", name: "Body mist", slug: "body-mist", templateId: "body-mist", departmentId: "beauty", isActive: true },
  ];
  const products = [
    {
      id: "inspiration", slug: "inspiration", name: "Inspiración Floral",
      categoryId: "perfumes", catalogCategoryId: "cat-perfumes", productType: "perfume",
      status: "published", attributes: { classification: "Inspiración", commercialFamily: "Árabe", brand: "JB" },
      prices: { NIO: 750 }, images: [], tags: [],
    },
    {
      id: "original", slug: "original", name: "Original Árabe",
      categoryId: "perfumes", catalogCategoryId: "cat-perfumes", productType: "perfume",
      status: "published", attributes: { classification: "Original", commercialFamily: "Árabe", brand: "Casa" },
      prices: { NIO: 1800 }, images: [], tags: [],
    },
    {
      id: "body-mist", slug: "body-mist", name: "Bruma Corporal",
      categoryId: "body-mist", catalogCategoryId: "cat-body-mist", productType: "body_mist",
      status: "published", attributes: { brand: "JB" },
      prices: { NIO: 500 }, images: [], tags: [],
    },
    {
      id: "draft-original", slug: "draft-original", name: "Original no publicado",
      categoryId: "perfumes", catalogCategoryId: "cat-perfumes", productType: "perfume",
      status: "draft", attributes: { classification: "Original" }, prices: {}, images: [], tags: [],
    },
  ];
  const catalog = buildPublicCatalog({ products, categories });
  assert.deepEqual(catalog.productTypes.map(item => item.id), ["body-mist", "perfumes"]);
  assert.deepEqual(catalog.productTypes.map(item => item.label), ["Body mist", "Fragancias/Perfumes"]);
  assert.deepEqual(catalog.classifications.map(item => item.id), ["inspiracion", "original"]);
  assert.equal("templateCategoryId" in catalog.products.find(item => item.id === "inspiration"), false,
    "internal template identifiers must not leak in public product records");
  assert.equal(catalog.total, 3);

  const onlyInspirations = buildPublicCatalog({ products: [products[0]], categories });
  assert.deepEqual(onlyInspirations.productTypes.map(item => item.id), ["perfumes"]);
  assert.deepEqual(onlyInspirations.classifications.map(item => item.id), ["inspiracion"]);
  assert.equal(onlyInspirations.classifications.some(item => item.id === "original"), false);

  const selected = buildPublicCatalog({
    products,
    categories,
    filters: { productType: "perfumes", classification: "original" },
  });
  assert.deepEqual(selected.products.map(item => item.id), ["original"]);
  assert.equal(selected.selectedProductType, "perfumes");
  assert.equal(selected.selectedClassification, "original");
});

test("Site Engine includes shared availability and collection references in list and detail", () => {
  const product = {
    id: "p-1", slug: "amber-night", name: "Amber Night", categoryId: "perfumes",
    catalogCategoryId: "cat-1", productType: "perfume", status: "published",
    stockQuantity: 0,
    attributes: { classification: "Inspiración", commercialFamily: "Árabe", brand: "JB", availability: "on_order" },
    prices: { NIO: 800 }, images: [], tags: [],
  };
  const categories = [{ id: "cat-1", name: "Perfumes", slug: "perfumes", isActive: true }];
  const catalog = buildPublicCatalog({ products: [product], categories });
  assert.equal(catalog.products[0].availability, "on_order");
  assert.equal("availability" in catalog.products[0].attributes, false, "private system availability is not exposed as a raw attribute");
  assert.deepEqual(catalog.products[0].collectionIds, [
    "category:perfumes", "classification:inspiracion",
  ]);
  assert.deepEqual(catalog.collections.map(item => item.id), [
    "category:perfumes", "classification:inspiracion",
  ]);
  const detail = getPublicProductDetail({ products: [product], categories, slug: "amber-night" });
  assert.equal(detail.availability, "on_order");
  assert.deepEqual(detail.collectionIds, catalog.products[0].collectionIds);
  assert.equal("stockQuantity" in catalog.products[0], false);
  assert.equal("purchaseCost" in catalog.products[0], false);
});

test("public inventory projection provides a bounded order cap without exposing raw stock", () => {
  const product = {
    id: "stock-one", slug: "stock-one", name: "Stock One", categoryId: "perfumes",
    productType: "perfume", status: "published", stockQuantity: 1,
    attributes: { brand: "JB" }, prices: { NIO: 800 }, images: [], tags: [],
  };
  const categories = [{ id: "cat-1", name: "Perfumes", slug: "perfumes", isActive: true }];
  const catalog = buildPublicCatalog({ products: [product], categories });
  assert.equal(catalog.products[0].maxOrderQuantity, 1);
  assert.equal("stockQuantity" in catalog.products[0], false);
  const detail = getPublicProductDetail({ products: [product], categories, slug: "stock-one" });
  assert.equal(detail.maxOrderQuantity, 1);
  assert.equal("stockQuantity" in detail, false);

  const largerStock = buildPublicCatalog({
    products: [{ ...product, id: "stock-many", slug: "stock-many", stockQuantity: 80 }],
    categories,
  });
  assert.equal(largerStock.products[0].maxOrderQuantity, 20);

  const onOrder = buildPublicCatalog({
    products: [{ ...product, id: "on-order", slug: "on-order", stockQuantity: 0, attributes: { brand: "JB", availability: "on_order" } }],
    categories,
  });
  assert.equal(onOrder.products[0].availability, "on_order");
  assert.equal(onOrder.products[0].maxOrderQuantity, 20);

  const exhausted = buildPublicCatalog({
    products: [{ ...product, id: "zero", slug: "zero", stockQuantity: 0, attributes: { brand: "JB", availabilityMode: "manual", availability: "out_of_stock" } }],
    categories,
  });
  assert.equal(exhausted.products[0].availability, "out_of_stock");
  assert.equal(exhausted.products[0].maxOrderQuantity, 0);
});

test("inactive products remain saved but are excluded from the public web catalogue and PDF", () => {
  const inactive = {
    id: "hidden", slug: "hidden-fragrance", name: "Fragancia no publicada",
    categoryId: "perfumes", productType: "perfume", status: "inactive",
    attributes: { availability: "on_order" }, images: [], tags: [],
  };
  assert.equal(isCatalogProductPublic(inactive), false);
  assert.equal(buildPublicCatalog({ products: [inactive] }).products.length, 0);
  assert.deepEqual(filterCatalogProductsForPdf([inactive], []), []);
});

test("PDF and web use the same availability rule for zero-stock products", () => {
  const product = {
    id: "zero", name: "Sin existencias", status: "published", productType: "perfume",
    stockQuantity: 0, attributes: { availabilityMode: "manual", availability: "out_of_stock" },
  };
  assert.equal(filterCatalogProductsForPdf([product], [])[0].id, "zero");
  assert.deepEqual(filterCatalogProductsForPdf([product], [], { availability: "available" }), []);
  const html = buildCatalogPdfHtml({ products: [product] });
  assert.match(html, /Agotado/u);
});


test("unpublished product status is supported by the forward database migration", () => {
  const migration = readFileSync(new URL("../migrations/0018_product_unpublished_status.sql", import.meta.url), "utf8");
  assert.match(migration, /DROP CONSTRAINT IF EXISTS products_status_check/u);
  assert.match(migration, /CHECK \(status IN \('draft', 'published', 'inactive'\)\)/u);
  assert.doesNotMatch(migration, /UPDATE\s+products/u);
});

test("PDF marks unrecognized availability as Por confirmar", () => {
  const product = {
    id: "legacy-availability",
    name: "Fragancia con estado legado",
    status: "published",
    catalogCategoryId: "perfumes",
    productType: "perfume",
    attributes: { classification: "Inspiración", availability: "pending_review" },
  };
  const html = buildCatalogPdfHtml({ products: [product], categories: [{ id: "perfumes", name: "Perfumes", isActive: true }] });
  assert.match(html, /Por confirmar/u);
});


test("public catalogue filters all paginated products by resolved availability and defaults to all", () => {
  const categories = [{ id: "cat-1", name: "Perfumes", slug: "perfumes", isActive: true }];
  const products = [
    {
      id: "available", slug: "available", name: "Fragancia disponible", categoryId: "perfumes",
      catalogCategoryId: "cat-1", productType: "perfume", status: "published", stockQuantity: 3,
      attributes: { brand: "JB", availabilityMode: "automatic" }, prices: { NIO: 800 }, images: [], tags: [],
    },
    {
      id: "on-order", slug: "on-order", name: "Fragancia bajo pedido", categoryId: "perfumes",
      catalogCategoryId: "cat-1", productType: "perfume", status: "published", stockQuantity: 0,
      attributes: { brand: "JB", availabilityMode: "automatic" }, prices: { NIO: 850 }, images: [], tags: [],
    },
  ];

  const all = buildPublicCatalog({ products, categories });
  assert.deepEqual(all.products.map(product => product.id), ["on-order", "available"]);
  assert.equal(all.total, 2);

  const available = buildPublicCatalog({ products, categories, filters: { availability: "available" } });
  assert.deepEqual(available.products.map(product => product.id), ["available"]);
  assert.equal(available.total, 1);

  const onOrder = buildPublicCatalog({ products, categories, filters: { availability: "on_order" } });
  assert.deepEqual(onOrder.products.map(product => product.id), ["on-order"]);
  assert.equal(onOrder.total, 1);

  assert.throws(() => buildPublicCatalog({ products, categories, filters: { availability: "out_of_stock" } }), /Availability filter/u);
});
