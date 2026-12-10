import test from "node:test";
import assert from "node:assert/strict";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

const productRow = {
  id: "p-1", sku: "JB-001", name: "Citrus Woods", slug: "citrus-woods",
  template_category_id: "perfumes", catalog_category_id: "category-perfumes",
  product_type: "perfume", description: "Fragancia cítrica", status: "published",
  is_featured: 1, sort_order: 0,
  attributes_json: '{"classification":"Inspiración","olfactoryFamily":"Cítrica"}',
  images_json: "[]", tags_json: "[]", stock_quantity: 0,
  created_at: "2026-11-14T20:00:00.000Z", updated_at: "2026-11-14T20:00:00.000Z",
  currency_code: "USD", amount_minor: 4500, minor_unit: 2,
};

class QueryDatabase {
  constructor() { this.calls = []; }
  async batch() { return []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async all() {
        database.calls.push({ kind: "all", sql, values });
        if (sql.includes("SELECT DISTINCT p.catalog_category_id")) {
          return { success: true, results: [{ id: "category-perfumes" }] };
        }
        if (sql.includes("AS product_type_id")) {
          const hasInspirationFilter = values.includes("inspiracion");
          return { success: true, results: hasInspirationFilter
            ? [{ product_type_id: "perfumes", count: 4 }]
            : [
              { product_type_id: "perfumes", count: 4 },
              { product_type_id: "body-mist", count: 1 },
            ] };
        }
        if (sql.includes("AS classification")) {
          return { success: true, results: [
            { classification: "Inspiración", commercial_family: "Árabe", count: 4 },
            { classification: "Original", commercial_family: "Árabe", count: 2 },
          ] };
        }
        if (sql.includes("WITH page_ids")) return { success: true, results: [productRow] };
        if (sql.includes("SELECT setting_key")) {
          return { success: true, results: [
            { setting_key: "primaryCurrency", setting_value: "USD" },
            { setting_key: "photosEnabled", setting_value: "true" },
          ] };
        }
        return { success: true, results: [] };
      },
      async first() {
        database.calls.push({ kind: "first", sql, values });
        if (sql.includes("COUNT(*)")) return { total: 30 };
        if (sql.startsWith("SELECT id FROM catalog_categories")) return { id: "category-perfumes" };
        return null;
      },
    };
  }
}

test("Postgres public catalog applies search, facets, ordering and pagination in SQL", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({
    filters: {
      q: "CÍTRICA",
      category: "perfumes",
      productType: "perfumes",
      classification: "inspiracion",
      segment: "classification:inspiracion",
      page: "2",
    },
    pageSize: 12,
    searchableKeysByCategory: { perfumes: ["olfactoryFamily"] },
  });

  assert.equal(result.total, 30);
  assert.equal(result.page, 2);
  assert.equal(result.pages, 3);
  assert.equal(result.pageSize, 12);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].price.amount, 45);
  assert.equal(result.products[0].stockQuantity, 0);
  assert.deepEqual(result.categoryIds, ["category-perfumes"]);
  assert.deepEqual(result.productTypes, [
    { id: "perfumes", count: 4 },
  ]);
  assert.equal(result.selectedProductType, "perfumes");
  assert.deepEqual(result.classifications, [
    { id: "inspiracion", label: "Inspiraciones", count: 4 },
    { id: "original", label: "Originales", count: 2 },
  ]);
  assert.equal(result.selectedClassification, "inspiracion");
  assert.deepEqual(result.segments, [
    { id: "family:arabe", label: "Árabe", count: 2 },
    { id: "classification:inspiracion", label: "Inspiraciones", count: 4 },
  ], "legacy family segments remain compatible; the separate classifications facet above carries Originales");
  assert.equal(result.selectedSegment, "classification:inspiracion");

  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.ok(countCall.sql.includes("catalog_category_id = ?"));
  assert.ok(countCall.sql.includes("attributes_json::jsonb ->> ?"));
  assert.deepEqual(countCall.values, [
    "category-perfumes",
    "perfumes",
    "inspiracion",
    "classification:inspiracion",
    "%citrica%",
    "%citrica%",
    "perfumes",
    "olfactoryFamily",
    "%citrica%",
  ]);

  const pageCall = database.calls.find(call => call.kind === "all" && call.sql.includes("WITH page_ids"));
  assert.ok(pageCall.sql.includes("p.stock_quantity"), "Public page query must hydrate stock for availability only");
  assert.ok(pageCall.sql.includes("LIMIT ? OFFSET ?"));
  assert.match(pageCall.sql, /ORDER BY p\.is_featured DESC, p\.sort_order ASC, lower\(p\.name\) ASC/u);
  assert.deepEqual(pageCall.values.slice(-2), [12, 12]);
  assert.equal(database.calls.some(call =>
    call.kind === "all" && call.sql.trim() === "SELECT * FROM products"), false);
});

test("Postgres catalogue builds independent template and commercial classification facets", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({
    filters: { productType: "perfumes", classification: "original" },
    pageSize: 12,
  });
  assert.equal(result.selectedProductType, "perfumes");
  assert.equal(result.selectedClassification, "original");
  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.ok(countCall.sql.includes("p.template_category_id = ?"));
  assert.ok(countCall.sql.includes("translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'classification', ''))),"));
  assert.deepEqual(countCall.values.slice(0, 2), ["perfumes", "original"]);
  const typeFacet = database.calls.find(call => call.kind === "all" && call.sql.includes("AS product_type_id"));
  assert.ok(typeFacet.sql.includes("GROUP BY p.template_category_id"));
});

test("Postgres catalogue search escapes SQL LIKE wildcards as literal text", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  await repository.getPublicCatalogPage({
    filters: { q: "citrica_50%" },
    pageSize: 12,
    searchableKeysByCategory: { perfumes: ["olfactoryFamily"] },
  });
  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.ok(countCall.sql.includes("ESCAPE E'\\\\'"));
  assert.deepEqual(countCall.values, [
    "%citrica\\_50\\%%",
    "%citrica\\_50\\%%",
    "perfumes",
    "olfactoryFamily",
    "%citrica\\_50\\%%",
  ]);
});

test("Postgres advisor inventory excludes drafts, inactive categories and perfume sets", async () => {
  const database = new QueryDatabase();
  database.prepare = function(sql) {
    const original = QueryDatabase.prototype.prepare.call(this, sql);
    const databaseRef = this;
    if (sql.includes("FROM products p")) {
      return {
        bind(...values) { this.values = values; return this; },
        async all() {
          databaseRef.calls.push({ kind: "all", sql, values: this.values || [] });
          return { success: true, results: [productRow] };
        },
      };
    }
    return original;
  };
  const repository = new PostgresCatalogRepository(database);
  const products = await repository.listPublicAdvisorProducts();
  assert.equal(products.length, 1);
  const query = database.calls.find(call => call.kind === "all" && call.sql.includes("FROM products p"));
  assert.ok(query.sql.includes("p.status IN ('active', 'published')"));
  assert.ok(query.sql.includes("COALESCE(p.product_type, '') <> 'perfume_set'"));
  assert.ok(query.sql.includes("active_category.is_active = 1"));
});

test("Postgres public product lookup filters by slug and published status", async () => {
  const database = new QueryDatabase();
  database.prepare = function(sql) {
    const original = QueryDatabase.prototype.prepare.call(this, sql);
    const databaseRef = this;
    if (sql.includes("FROM products p")) {
      return {
        bind(...values) { this.values = values; return this; },
        async all() {
          databaseRef.calls.push({ kind: "all", sql, values: this.values });
          return { success: true, results: [productRow] };
        },
      };
    }
    return original;
  };
  const repository = new PostgresCatalogRepository(database);
  const product = await repository.getPublicProductBySlug("citrus-woods");
  assert.equal(product.id, "p-1");
  const productQuery = database.calls.find(call => call.sql.includes("FROM products p"));
  assert.ok(productQuery.sql.includes("p.slug = ?"));
  assert.ok(productQuery.sql.includes("p.status IN ('active', 'published')"));
  assert.deepEqual(productQuery.values, ["citrus-woods"]);
});

test("application uses bounded repository methods for public list and detail", async () => {
  const product = {
    id: "p-1", name: "Citrus Woods", slug: "citrus-woods",
    categoryId: "perfumes", catalogCategoryId: "category-perfumes",
    productType: "perfume", status: "published",
    attributes: { classification: "Inspiración", olfactoryFamily: "Cítrica" },
    stockQuantity: 0,
    prices: { USD: 45 }, images: [], tags: [],
  };
  const calls = [];
  const repository = {
    async listProducts() { throw new Error("unbounded product listing must not be used by the public site"); },
    async listEnabledCurrencies() { return [{ code: "USD", name: "USD", minorUnit: 2, enabled: true }]; },
    async listCategories() { return [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", isActive: true, sortOrder: 0 }]; },
    async listBusinessContacts() { return [{ id: "sales", label: "Ventas", phone: "50588881111", isPrimary: true, showPublic: true }]; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "USD", photosEnabled: true, locale: "es" }; },
    async getPublicCatalogPage(input) {
      calls.push(input);
      return {
        products: [product],
        total: 41,
        page: 2,
        pageSize: 12,
        pages: 4,
        categoryIds: ["category-perfumes"],
        segments: [{ id: "classification:inspiracion", label: "Inspiraciones", count: 41 }],
        selectedSegment: "classification:inspiracion",
      };
    },
    async getPublicProductBySlug(slug) {
      assert.equal(slug, "citrus-woods");
      return product;
    },
  };
  const application = createCatalogApplication({ repository });

  const catalog = await application.getPublicCatalog({
    filters: { q: "Cítrica", category: "perfumes", segment: "classification:inspiracion", page: "2" },
  });
  assert.equal(catalog.total, 41);
  assert.equal(catalog.page, 2);
  assert.equal(catalog.products[0].name, "Citrus Woods");
  assert.equal(catalog.products[0].availability, "on_order");
  assert.equal("stockQuantity" in catalog.products[0], false);
  assert.equal(catalog.contacts[0].phone, "50588881111");
  assert.ok(Array.isArray(calls[0].searchableKeysByCategory.perfumes));
  assert.ok(Array.isArray(calls[0].searchableKeysByCategory.decants));

  const detail = await application.getPublicProduct("citrus-woods");
  assert.equal(detail.name, "Citrus Woods");
  assert.equal(detail.availability, "on_order");
  assert.equal("stockQuantity" in detail, false);
  assert.equal(detail.contacts[0].url.startsWith("https://wa.me/50588881111"), true);
});


test("application maps public product-template facets to commercial labels", async () => {
  const product = {
    id: "p-1", name: "Citrus Woods", slug: "citrus-woods",
    categoryId: "perfumes", catalogCategoryId: "category-perfumes",
    productType: "perfume", status: "published",
    attributes: { classification: "Inspiración", olfactoryFamily: "Cítrica" },
    stockQuantity: 0, prices: { NIO: 800 }, images: [], tags: [],
  };
  const repository = {
    async listProducts() { throw new Error("SQL-backed catalog query should be used"); },
    async listEnabledCurrencies() { return []; },
    async listCategories() { return [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", templateId: "perfumes", departmentId: "beauty", isActive: true }]; },
    async listBusinessContacts() { return []; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "NIO", photosEnabled: true, storefront: {} }; },
    async listProductTemplates() { return []; },
    async getPublicCatalogPage() {
      return {
        products: [product], total: 1, page: 1, pageSize: 12, pages: 1,
        categoryIds: ["category-perfumes"],
        productTypes: [{ id: "perfumes", count: 1 }],
        selectedProductType: "perfumes",
        classifications: [{ id: "inspiracion", label: "Inspiraciones", count: 1 }],
        selectedClassification: "inspiracion",
        segments: [], selectedSegment: "",
      };
    },
  };
  const catalog = await createCatalogApplication({ repository }).getPublicCatalog({
    filters: { productType: "perfumes", classification: "inspiracion" },
  });
  assert.deepEqual(catalog.productTypes, [{ id: "perfumes", label: "Fragancias/Perfumes", count: 1 }]);
  assert.deepEqual(catalog.classifications, [{ id: "inspiracion", label: "Inspiraciones", count: 1 }]);
  assert.deepEqual(catalog.collections, []);
});

test("Postgres availability filters are applied before count and pagination", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({
    filters: { availability: "on_order", page: "2" },
    pageSize: 12,
  });
  assert.equal(result.total, 30);
  assert.equal(result.page, 2);
  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  const pageCall = database.calls.find(call => call.kind === "all" && call.sql.includes("WITH page_ids"));
  assert.match(countCall.sql, /availabilityMode/u);
  assert.match(countCall.sql, /p\.stock_quantity/u);
  assert.match(countCall.sql, /regexp_replace/u);
  assert.ok(countCall.values.includes("on_order"));
  assert.match(pageCall.sql, /availabilityMode/u);
  assert.ok(pageCall.values.includes("on_order"));
  assert.deepEqual(pageCall.values.slice(-2), [12, 12]);
  await assert.rejects(
    () => repository.getPublicCatalogPage({ filters: { availability: "out_of_stock" } }),
    /Availability filter/u
  );
});
