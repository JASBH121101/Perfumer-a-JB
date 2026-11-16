import test from "node:test";
import assert from "node:assert/strict";
import { buildCatalogPdfHtml, filterCatalogProductsForPdf } from "../public/assets/catalog-pdf.js";

const categories = [
  { id: "cat-perfumes", name: "Perfumes", isActive: true, sortOrder: 1 },
  { id: "cat-hidden", name: "Archivados", isActive: false, sortOrder: 2 },
];
const products = [
  { id: "p-featured", name: "Featured Original", status: "published", catalogCategoryId: "cat-perfumes", productType: "perfume", isFeatured: true, sortOrder: 90, attributes: { classification: "Original", commercialFamily: "Diseñador", availability: "available" } },
  { id: "p-inspiration", name: "Inspiración", status: "published", catalogCategoryId: "cat-perfumes", productType: "perfume", sortOrder: 1, attributes: { classification: "Inspiración", availability: "on_order" } },
  { id: "p-generic", name: "Genérico", status: "active", catalogCategoryId: "cat-perfumes", productType: "perfume", sortOrder: 2, attributes: { classification: "Genérico", availability: "available" } },
  { id: "p-set", name: "Set", status: "published", catalogCategoryId: "cat-perfumes", productType: "perfume_set", sortOrder: 3, attributes: { classification: "Genérico", availability: "available" } },
  { id: "p-decant", name: "Decant", status: "published", catalogCategoryId: "cat-perfumes", productType: "decant", sortOrder: 4, attributes: { classification: "Genérico", availability: "available" } },
  { id: "p-body-mist", name: "Body Mist", status: "published", catalogCategoryId: "cat-perfumes", productType: "body_mist", sortOrder: 5, attributes: { classification: "Genérico", availability: "available" } },
  { id: "p-uncategorized", name: "Sin categoría", status: "published", catalogCategoryId: null, productType: "body_spray", sortOrder: 6, attributes: { classification: "Genérico", availability: "available" } },
  { id: "p-draft", name: "Borrador", status: "draft", catalogCategoryId: "cat-perfumes", productType: "perfume", attributes: { classification: "Original", availability: "available" } },
  { id: "p-inactive-category", name: "Categoría inactiva", status: "published", catalogCategoryId: "cat-hidden", productType: "perfume", attributes: { classification: "Original", availability: "available" } },
];
const ids = items => items.map(item => item.id);

test("PDF filter includes active and published products and excludes drafts and inactive catalog categories", () => {
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories)), [
    "p-featured", "p-inspiration", "p-generic", "p-set", "p-decant", "p-body-mist", "p-uncategorized",
  ]);
});

test("PDF availability filter keeps available and on-order groups separate", () => {
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { availability: "available" })), [
    "p-featured", "p-generic", "p-set", "p-decant", "p-body-mist", "p-uncategorized",
  ]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { availability: "on_order" })), ["p-inspiration"]);
  assert.equal(filterCatalogProductsForPdf(products, categories, { availability: "both" }).length, 7);
});

test("PDF classification filter distinguishes Original, Inspiración and Genérico", () => {
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { classification: "Original" })), ["p-featured"]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { classification: "Inspiración" })), ["p-inspiration"]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { classification: "Genérico" })), [
    "p-generic", "p-set", "p-decant", "p-body-mist", "p-uncategorized",
  ]);
});

test("PDF product-type filters map to perfumes, body mist, sets and decants", () => {
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { productType: "perfumes" })), [
    "p-featured", "p-inspiration", "p-generic",
  ]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { productType: "body-mist" })), [
    "p-body-mist", "p-uncategorized",
  ]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { productType: "sets" })), ["p-set"]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { productType: "decants" })), ["p-decant"]);
});

test("PDF category filter combines with the other selected filters", () => {
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, { categoryId: "cat-perfumes" })), [
    "p-featured", "p-inspiration", "p-generic", "p-set", "p-decant", "p-body-mist",
  ]);
  assert.deepEqual(ids(filterCatalogProductsForPdf(products, categories, {
    availability: "available", classification: "Genérico", productType: "perfumes", categoryId: "cat-perfumes",
  })), ["p-generic"]);
});

test("PDF product order is featured first, then sort order and Spanish name", () => {
  const tieProducts = [
    { id: "z", name: "Zafiro", status: "published", sortOrder: 1 },
    { id: "a", name: "Ámbar", status: "published", sortOrder: 1 },
    { id: "featured", name: "Primero", status: "published", isFeatured: true, sortOrder: 99 },
    { id: "last", name: "Último", status: "published", sortOrder: 8 },
  ];
  assert.deepEqual(ids(filterCatalogProductsForPdf(tieProducts, [])), ["featured", "a", "z", "last"]);
});

test("PDF HTML groups availability, separates inspiration products and escapes user-controlled text", () => {
  const html = buildCatalogPdfHtml({
    products: [
      {
        id: "safe-id", name: "<script>alert(1)</script>", description: "<img src=x onerror=alert(1)>",
        status: "published", catalogCategoryId: "cat-perfumes", productType: "perfume", prices: { USD: 25 },
        attributes: { classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior", availability: "available" },
      },
      {
        id: "order-id", name: "Perfume bajo pedido", status: "published", catalogCategoryId: "cat-perfumes",
        productType: "perfume", attributes: { classification: "Original", commercialFamily: "Nicho", availability: "on_order" },
      },
    ],
    categories, dateLabel: "16 de noviembre de 2026", filterDescription: "<svg onload=alert(1)>",
  });
  assert.match(html, /Esencias de Inspiración JB/u);
  assert.match(html, /Disponibles/u);
  assert.match(html, /Bajo pedido/u);
  assert.match(html, /Inspirado en Sauvage de Dior/u);
  assert.match(html, /Original · Nicho/u);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/u);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/u);
  assert.match(html, /&lt;svg onload=alert\(1\)&gt;/u);
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.equal(html.includes("<img src=x onerror=alert(1)>"), false);
});
