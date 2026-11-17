import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";

class FakeStatement {
  constructor(database, sql) {
    this.database = database;
    this.sql = sql;
    this.values = [];
  }
  bind(...values) { this.values = values; return this; }
  async all() { return { success: true, results: this.database.all(this.sql, this.values) }; }
  async first() { return this.database.first(this.sql, this.values); }
  async run() { return this.database.run(this.sql, this.values); }
}

class FakePostgresDatabase {
  constructor() {
    this.batches = [];
    this.runs = [];
    this.saleRows = [];
    this.productRows = [
      {
        id: "p-1", sku: "JB-001", name: "Citrus Woods", slug: "citrus-woods",
        template_category_id: "perfumes", catalog_category_id: "category-perfumes",
        product_type: "perfume", description: "Cítrico", status: "published",
        is_featured: 1, sort_order: 0,
        attributes_json: '{"brand":"Casa Aroma"}',
        images_json: '[{"path":"media/citrus.webp"}]',
        tags_json: '["nuevo"]',
        created_at: "2026-11-14T20:00:00.000Z", updated_at: "2026-11-14T20:00:00.000Z",
        currency_code: "USD", amount_minor: 4500, minor_unit: 2,
      },
      {
        id: "p-1", sku: "JB-001", name: "Citrus Woods", slug: "citrus-woods",
        template_category_id: "perfumes", catalog_category_id: "category-perfumes",
        product_type: "perfume", description: "Cítrico", status: "published",
        is_featured: 1, sort_order: 0,
        attributes_json: '{"brand":"Casa Aroma"}',
        images_json: '[{"path":"media/citrus.webp"}]',
        tags_json: '["nuevo"]',
        created_at: "2026-11-14T20:00:00.000Z", updated_at: "2026-11-14T20:00:00.000Z",
        currency_code: "NIO", amount_minor: 165000, minor_unit: 2,
      },
    ];
  }
  prepare(sql) { return new FakeStatement(this, sql); }
  all(sql, values = []) {
    if (sql.includes("FROM sales_records sr")) {
      let rows = [...this.saleRows];
      let filterIndex = 0;
      if (sql.includes("sr.sold_on >= ?")) {
        const from = values[filterIndex++];
        rows = rows.filter(row => row.sold_on >= from);
      }
      if (sql.includes("sr.sold_on < ?")) {
        const to = values[filterIndex++];
        rows = rows.filter(row => row.sold_on < to);
      }
      if (sql.includes("SUM(sr.quantity::numeric")) {
        const grouped = new Map();
        for (const row of rows) {
          let item = grouped.get(row.currency_code);
          if (!item) {
            item = { currency_code: row.currency_code, minor_unit: 2, sale_count: 0, revenue_minor: 0, cost_minor: 0, extra_expense_minor: 0 };
            grouped.set(row.currency_code, item);
          }
          item.sale_count += 1;
          item.revenue_minor += row.quantity * row.unit_sale_minor;
          item.cost_minor += row.quantity * row.unit_cost_minor;
          item.extra_expense_minor += row.extra_expense_minor;
        }
        return [...grouped.values()];
      }
      const limit = values[filterIndex] ?? 50;
      return rows.sort((a, b) => b.sold_on.localeCompare(a.sold_on) || b.created_at.localeCompare(a.created_at)).slice(0, limit);
    }
    if (sql.includes("FROM products p")) return this.productRows;
    if (sql.includes("SELECT setting_key")) {
      return [
        { setting_key: "primaryCurrency", setting_value: "USD" },
        { setting_key: "photosEnabled", setting_value: "true" },
      ];
    }
    if (sql.includes("FROM currencies")) return [
      { code: "USD", name: "Dólar", minor_unit: 2 },
      { code: "NIO", name: "Córdoba", minor_unit: 2 },
    ];
    if (sql.includes("FROM catalog_categories")) {
      return [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", is_active: 1, sort_order: 0 }];
    }
    if (sql.includes("FROM product_field_definitions")) return [];
    if (sql.includes("FROM business_contacts")) return [];
    return [];
  }
  first(sql, values) {
    if (sql.includes("FROM sales_records sr")) return this.saleRows.find(row => row.id === values[0]) ?? null;
    if (sql.includes("FROM products p")) return this.productRows.find(row => row.id === values[0]) ?? null;
    if (sql.includes("FROM catalog_categories")) {
      return { id: "category-perfumes", name: "Perfumes", slug: "perfumes", is_active: 1, sort_order: 0 };
    }
    return null;
  }
  run(sql, values) {
    this.runs.push({ sql, values });
    if (sql.includes("INSERT INTO sales_records")) {
      this.saleRows.push({
        id: values[0], sold_on: values[1], product_id: values[2], product_name: values[3],
        quantity: values[4], currency_code: values[5], unit_sale_minor: values[6],
        unit_cost_minor: values[7], extra_expense_minor: values[8], created_at: values[9], minor_unit: 2,
      });
      return { success: true, meta: { changes: 1 } };
    }
    if (sql.includes("DELETE FROM sales_records")) {
      const before = this.saleRows.length;
      this.saleRows = this.saleRows.filter(row => row.id !== values[0]);
      return { success: true, meta: { changes: before - this.saleRows.length } };
    }
    return { success: true, meta: { changes: 1 } };
  }
  async batch(statements) {
    this.batches.push(statements.map(statement => ({ sql: statement.sql, values: statement.values })));
    return statements.map(() => ({ success: true, meta: { changes: 1 } }));
  }
}

test("Postgres repository groups product-price rows and preserves catalog contract fields", async () => {
  const repository = new PostgresCatalogRepository(new FakePostgresDatabase());
  const products = await repository.listProducts();
  assert.equal(products.length, 1);
  assert.equal(products[0].categoryId, "perfumes");
  assert.equal(products[0].catalogCategoryId, "category-perfumes");
  assert.equal(products[0].price.currency, "USD");
  assert.deepEqual(products[0].prices, { USD: 45, NIO: 1650 });
  assert.equal(products[0].attributes.brand, "Casa Aroma");
  assert.equal(products[0].images[0].path, "media/citrus.webp");
  assert.deepEqual(products[0].tags, ["nuevo"]);
});

test("Postgres repository maps categories, currencies, custom fields, contacts and settings", async () => {
  const repository = new PostgresCatalogRepository(new FakePostgresDatabase());
  assert.deepEqual(await repository.listCategories(), [{
    id: "category-perfumes", name: "Perfumes", slug: "perfumes", isActive: true, sortOrder: 0,
  }]);
  assert.deepEqual(await repository.listEnabledCurrencies(), [
    { code: "USD", name: "Dólar", minorUnit: 2, enabled: true },
    { code: "NIO", name: "Córdoba", minorUnit: 2, enabled: true },
  ]);
  assert.deepEqual(await repository.listFieldDefinitions(), []);
  assert.deepEqual(await repository.listBusinessContacts(), []);
  assert.deepEqual(await repository.getCatalogSettings(), {
    primaryCurrency: "USD", photosEnabled: true, businessName: "Perfumería JB", locale: "es",
  });
});

test("Postgres product writes a single atomic batch and bound parameters", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const saved = await repository.saveProduct({
    id: "p-1", name: "Citrus Woods", slug: "citrus-woods", categoryId: "perfumes",
    catalogCategoryId: "category-perfumes", productType: "perfume", status: "published",
    attributes: { brand: "Casa Aroma" }, images: [], tags: [],
    prices: { USD: 45, NIO: 1650 }, price: { currency: "USD", amount: 45 },
    createdAt: "2026-11-14T20:00:00.000Z", sortOrder: 0,
  });
  assert.equal(database.batches.length, 1);
  assert.equal(database.batches[0].length, 4);
  assert.match(database.batches[0][0].sql, /ON CONFLICT\(id\) DO UPDATE/u);
  assert.equal(database.batches[0][0].values[0], "p-1");
  assert.equal(database.batches[0][0].values[6], "perfume");
  assert.deepEqual(JSON.parse(database.batches[0][0].values[11]), { brand: "Casa Aroma" });
  assert.deepEqual(saved.prices, { USD: 45, NIO: 1650 });
  assert.deepEqual(database.batches[0].slice(2).map(item => item.values), [
    ["p-1", "USD", 4500],
    ["p-1", "NIO", 165000],
  ]);
});

test("Postgres repository validates its binding and parameterizes record lookup", async () => {
  assert.throws(() => new PostgresCatalogRepository(null), /PostgreSQL database adapter/u);
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const product = await repository.getProduct("p-1");
  assert.equal(product.id, "p-1");
  assert.equal(product.name, "Citrus Woods");
});

test("Postgres repository rejects disabled currencies and amounts with excess minor precision", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const product = {
    id: "p-2", name: "Citrus Woods", slug: "citrus-woods-2", categoryId: "perfumes",
    productType: "perfume", status: "draft", attributes: {}, images: [], tags: [],
    prices: { USD: 1.999 },
  };
  await assert.rejects(() => repository.saveProduct(product), /too many decimal places/u);
  assert.equal(database.batches.length, 0);
  await assert.rejects(() => repository.saveProduct({ ...product, prices: { EUR: 10 } }), /not enabled/u);
  assert.equal(database.batches.length, 0);
});


test("public and admin product listing prioritizes featured products before manual order", () => {
  const source=readFileSync(new URL("../src/platform/postgres-catalog-repository.mjs",import.meta.url),"utf8");
  assert.ok(source.includes("ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC"));
});


test("Postgres repository stores a sale snapshot and aggregates money per currency", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const saved = await repository.saveSaleRecord({
    id: "sale-1", soldOn: "2026-11-17", productId: "p-1", productName: "Citrus Woods",
    quantity: 2, currencyCode: "USD", unitSaleMinor: 2050, unitCostMinor: 825,
    extraExpenseMinor: 250, createdAt: "2026-11-17T13:00:00.000Z",
  });
  assert.equal(saved.productName, "Citrus Woods");
  assert.equal(saved.revenue, 41);
  assert.equal(saved.cost, 16.5);
  assert.equal(saved.grossProfit, 24.5);
  assert.equal(saved.netProfit, 22);
  const records = await repository.listSaleRecords({ from: "2026-11-01", to: "2026-12-01", limit: 50 });
  assert.equal(records.length, 1);
  assert.equal(records[0].currencyCode, "USD");
  const summary = await repository.summarizeSaleRecords({ from: "2026-11-01", to: "2026-12-01" });
  assert.deepEqual(summary, [{
    currencyCode: "USD", count: 1, revenue: 41, cost: 16.5,
    grossProfit: 24.5, extraExpenses: 2.5, netProfit: 22,
  }]);
  assert.equal(await repository.deleteSaleRecord("sale-1"), true);
  assert.equal(await repository.deleteSaleRecord("sale-1"), false);
});
