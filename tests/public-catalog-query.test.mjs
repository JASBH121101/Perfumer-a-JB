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
  constructor() {
    this.calls = [];
    this.catalogProductCategoryIds = ["category-perfumes"];
    this.scopedCategoryIds = ["category-perfumes"];
  }
  async batch() { return []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...args) { values = args; return this; },
      async all() {
        database.calls.push({ kind: "all", sql, values });
        if (sql.includes("SELECT DISTINCT p.catalog_category_id")) {
          return { success: true, results: database.catalogProductCategoryIds.map(id => ({ id })) };
        }
        if (sql.includes("FROM catalog_categories") && sql.includes("parent_category_id")) {
          return { success: true, results: database.scopedCategoryIds.map(id => ({ id })) };
        }
        if (sql.includes("AS classification") && sql.includes("AS commercial_family")) {
          return { success: true, results: [
            { classification: "Inspiración", commercial_family: "", count: 4 },
            { classification: "Original", commercial_family: "", count: 2 },
          ] };
        }
        if (sql.includes("AS classification")) {
          return { success: true, results: [
            { classification: "Inspiración", count: 4 },
            { classification: "Original", count: 2 },
          ] };
        }
        if (sql.includes("AS commercial_family")) {
          return { success: true, results: [] };
        }
        if (sql.includes("AS audience")) {
          return { success: true, results: [
            { audience: "hombre", count: 3 }, { audience: "mujer", count: 1 }, { audience: "unisex", count: 2 },
          ] };
        }
        if (sql.includes("AS product_type")) {
          return { success: true, results: [
            { product_type: "perfumes", count: 4 },
            { product_type: "body-mist", count: 2 },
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
  assert.deepEqual(result.segments, [
    { id: "classification:inspiracion", label: "Inspiraciones", count: 4 },
    { id: "classification:original", label: "Originales", count: 2 },
  ]);
  assert.equal(result.selectedSegment, "classification:inspiracion");
  assert.deepEqual(result.productTypes, [
    { id: "perfumes", count: 4 },
    { id: "body-mist", count: 2 },
  ]);
  assert.equal(result.selectedProductType, "");

  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.ok(countCall.sql.includes("catalog_category_id IN (?)"));
  assert.ok(countCall.sql.includes("attributes_json::jsonb ->> ?"));
  assert.deepEqual(countCall.values, [
    "category-perfumes",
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

test("Postgres category parent filter expands to active direct subcategories with bounded SQL IDs", async () => {
  const database = new QueryDatabase();
  database.catalogProductCategoryIds = ["category-perfumes", "category-women"];
  database.scopedCategoryIds = ["category-perfumes", "category-women", "category-inactive"];
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({
    filters: { category: "perfumes" },
    pageSize: 12,
  });
  assert.deepEqual(result.categoryIds, ["category-perfumes", "category-women"]);
  const childLookup = database.calls.find(call =>
    call.kind === "all" && call.sql.includes("parent_category_id"));
  assert.ok(childLookup);
  assert.deepEqual(childLookup.values, ["category-perfumes", "category-perfumes"]);
  const countCall = database.calls.find(call =>
    call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.match(countCall.sql, /p\.catalog_category_id IN \(\?, \?\)/u);
  assert.deepEqual(countCall.values.slice(0, 2), ["category-perfumes", "category-women"]);
});

test("Postgres hero product lookup is bounded to selected published products", async () => {
  const database = new QueryDatabase();
  const basePrepare = database.prepare.bind(database);
  database.prepare = function(sql) {
    if (sql.includes("p.id, p.sku") && sql.includes("FROM products p") && sql.includes("WHERE p.id IN")) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async all() {
          database.calls.push({ kind: "all", sql, values });
          return { success: true, results: [productRow] };
        },
      };
    }
    return basePrepare(sql);
  };
  const repository = new PostgresCatalogRepository(database);
  const products = await repository.getPublicProductsByIds(["p-1", "p-2", "p-1"]);
  assert.equal(products.length, 1);
  assert.equal(products[0].id, "p-1");
  const query = database.calls.find(call => call.kind === "all" && call.sql.includes("WHERE p.id IN"));
  assert.ok(query.sql.includes("p.status IN ('active', 'published')"));
  assert.ok(query.sql.includes("active_category.is_active = 1"));
  assert.deepEqual(query.values, ["p-1", "p-2"]);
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
    async getPublicProductsByIds(ids) {
      calls.push({ heroProductIds: ids });
      return ids.includes("p-1") ? [product] : [];
    },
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
        productTypes: [{ id: "perfumes", label: "Perfumes / Fragancias", count: 41 }],
        selectedProductType: "perfumes",
      };
    },
    async getPublicProductBySlug(slug) {
      assert.equal(slug, "citrus-woods");
      return product;
    },
  };
  const application = createCatalogApplication({ repository });

  const heroSettingsRepository = {
    ...repository,
    async getCatalogSettings() {
      return { primaryCurrency: "USD", photosEnabled: true, storefront: {
        heroCarouselEnabled: true, heroProductIds: ["p-1"],
      } };
    },
    async getPublicProductsByIds(ids) {
      calls.push({ heroProductIds: ids });
      return ids.includes("p-1") ? [product] : [];
    },
  };
  const heroApplication = createCatalogApplication({ repository: heroSettingsRepository });
  const heroCatalog = await heroApplication.getPublicCatalog({ filters: {}, pageSize: 12 });
  assert.deepEqual(heroCatalog.heroProducts.map(item => item.id), ["p-1"]);
  assert.ok(calls.some(call => Array.isArray(call.heroProductIds) && call.heroProductIds[0] === "p-1"));

  const catalog = await application.getPublicCatalog({
    filters: { q: "Cítrica", category: "perfumes", segment: "classification:inspiracion", productType: "perfumes", page: "2" },
  });
  assert.equal(catalog.total, 41);
  assert.equal(catalog.page, 2);
  assert.deepEqual(catalog.productTypes, [{ id: "perfumes", label: "Fragancias / Perfumes", count: 41 }]);
  assert.equal(catalog.selectedProductType, "perfumes");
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

  database.calls.length = 0;
  const outOfStockResult = await repository.getPublicCatalogPage({
    filters: { availability: "out_of_stock" }, pageSize: 12,
  });
  assert.equal(outOfStockResult.total, 30);
  const outOfStockCountCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  const outOfStockPageCall = database.calls.find(call => call.kind === "all" && call.sql.includes("WITH page_ids"));
  assert.ok(outOfStockCountCall.values.includes("out_of_stock"));
  assert.ok(outOfStockPageCall.values.includes("out_of_stock"));
  assert.match(outOfStockCountCall.sql, /availabilityMode/u);
  assert.match(outOfStockPageCall.sql, /out_of_stock/u);
});


test("Postgres public catalog combines product type and commercial classification filters", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({
    filters: { productType: "perfumes", segment: "classification:inspiracion" },
    pageSize: 12,
  });
  assert.equal(result.selectedProductType, "perfumes");
  assert.equal(result.selectedSegment, "classification:inspiracion");
  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.match(countCall.sql, /PUBLIC_SEGMENT_SQL|classification/u);
  assert.match(countCall.sql, /p\.template_category_id = \?/u);
  assert.ok(countCall.values.includes("perfumes"));
});

test("Public audience facets are scoped to selected product type and filter normalized gender", async () => {
  const database = new QueryDatabase();
  const repository = new PostgresCatalogRepository(database);
  const result = await repository.getPublicCatalogPage({ filters: { productType: "body-mist", audience: "hombre" }, pageSize: 12 });
  assert.deepEqual(result.audiences, [
    { id: "hombre", label: "Hombre", count: 3 },
    { id: "mujer", label: "Mujer", count: 1 },
    { id: "unisex", label: "Unisex", count: 2 },
  ]);
  assert.equal(result.selectedAudience, "hombre");
  const facetCall = database.calls.find(call => call.kind === "all" && call.sql.includes("AS audience"));
  assert.ok(facetCall.sql.includes("p.template_category_id = ?"));
  assert.ok(facetCall.values.includes("body-mist"));
  const countCall = database.calls.find(call => call.kind === "first" && call.sql.includes("COUNT(*)"));
  assert.ok(countCall.sql.includes("THEN 'hombre'"));
  assert.ok(countCall.values.includes("hombre"));
});
