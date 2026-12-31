import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";
import { InventoryStockConflictError } from "../src/domain/inventory-errors.mjs";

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
    this.firstCalls = [];
    this.batchRowCounts = null;
    this.publicCatalogPageQuery = null;
    this.templateRows = [{
      id: "general-products",
      name: "Producto general",
      version: 1,
      product_types_json: '["physical_product","clothing"]',
      groups_json: '[{"id":"general-details","name":"Detalles","fields":[{"key":"brand","label":"Marca","type":"text","searchable":true}]}]',
      is_active: 1,
      is_system: 1,
    }];
    this.settingsRows = [
      { setting_key: "primaryCurrency", setting_value: "USD" },
      { setting_key: "photosEnabled", setting_value: "true" },
      { setting_key: "stockLowThreshold", setting_value: "5" },
    ];
    this.productRows = [
      {
        id: "p-1", sku: "JB-001", name: "Citrus Woods", slug: "citrus-woods",
        template_category_id: "perfumes", catalog_category_id: "category-perfumes",
        commercial_line_id: "fragancias",
        product_type: "perfume", description: "Cítrico", status: "published",
        is_featured: 1, sort_order: 0,
        attributes_json: '{"brand":"Casa Aroma","availability":"on_order"}',
        images_json: '[{"path":"media/citrus.webp"}]',
        tags_json: '["nuevo"]',
        purchase_cost_minor: 1000, purchase_cost_currency_code: "USD",
        purchase_cost_minor_unit: 2, stock_quantity: 5,
        created_at: "2026-11-14T20:00:00.000Z", updated_at: "2026-11-14T20:00:00.000Z",
        currency_code: "USD", amount_minor: 4500, minor_unit: 2,
      },
      {
        id: "p-1", sku: "JB-001", name: "Citrus Woods", slug: "citrus-woods",
        template_category_id: "perfumes", catalog_category_id: "category-perfumes",
        commercial_line_id: "fragancias",
        product_type: "perfume", description: "Cítrico", status: "published",
        is_featured: 1, sort_order: 0,
        attributes_json: '{"brand":"Casa Aroma","availability":"on_order"}',
        images_json: '[{"path":"media/citrus.webp"}]',
        tags_json: '["nuevo"]',
        purchase_cost_minor: 1000, purchase_cost_currency_code: "USD",
        purchase_cost_minor_unit: 2, stock_quantity: 5,
        created_at: "2026-11-14T20:00:00.000Z", updated_at: "2026-11-14T20:00:00.000Z",
        currency_code: "NIO", amount_minor: 165000, minor_unit: 2,
      },
    ];
  }
  prepare(sql) { return new FakeStatement(this, sql); }
  all(sql) {
    if (sql.includes("WITH page_ids AS")) this.publicCatalogPageQuery = sql;
    if (sql.includes("FROM product_templates")) return this.templateRows;
    if (sql.includes("FROM products p")) return this.productRows;
    if (sql.includes("SELECT setting_key")) return this.settingsRows;
    if (sql.includes("FROM currencies")) return [
      { code: "USD", name: "Dólar", minor_unit: 2 },
      { code: "NIO", name: "Córdoba", minor_unit: 2 },
    ];
    if (sql.includes("FROM catalog_categories")) {
      return [{ id: "category-perfumes", name: "Perfumes", slug: "perfumes", template_id: "perfumes", department_id: "beauty", parent_category_id: null, is_active: 1, sort_order: 0 }];
    }
    if (sql.includes("FROM product_field_definitions")) return [];
    if (sql.includes("FROM business_contacts")) return [];
    return [];
  }
  first(sql, values) {
    this.firstCalls.push({sql,values});
    if (sql.includes("SELECT COUNT(*)::integer AS total FROM products p")) return { total: 1 };
    if (sql.includes("WITH updated AS")) return { id: values[3] };
    if (sql.includes("WITH removed AS")) return { deleted_count: 1 };
    if (sql.includes("SELECT is_system FROM product_templates")) {
      const row = this.templateRows.find(item => item.id === values[0]);
      return row ? { is_system: row.is_system } : null;
    }
    if (sql.includes("FROM products p")) return this.productRows.find(row => row.id === values[0]) ?? null;
    if (sql.includes("FROM catalog_categories")) {
      return { id: "category-perfumes", name: "Perfumes", slug: "perfumes", template_id: "perfumes", department_id: "beauty", parent_category_id: null, is_active: 1, sort_order: 0 };
    }
    return null;
  }
  run(sql, values) {
    this.runs.push({ sql, values });
    if (sql.includes("INSERT INTO product_templates")) {
      const [id, name, version, productTypes, groups, isActive, createdAt, updatedAt] = values;
      const existing = this.templateRows.find(item => item.id === id);
      const row = {
        id, name, version, product_types_json: productTypes, groups_json: groups,
        is_active: isActive, is_system: 0, created_at: createdAt, updated_at: updatedAt,
      };
      if (existing) Object.assign(existing, row);
      else this.templateRows.push(row);
    }
    return { success: true, meta: { changes: 1 } };
  }
  async batch(statements, { validateResults } = {}) {
    this.batches.push(statements.map(statement => ({ sql: statement.sql, values: statement.values })));
    const results = statements.map((_, index) => ({
      success: true,
      meta: { changes: this.batchRowCounts?.[index] ?? 1 },
    }));
    if (typeof validateResults === "function") validateResults(results);
    return results;
  }
}

test("paged public catalog query preserves the MAISON JB commercial line for storefront sections", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const page = await repository.getPublicCatalogPage({ pageSize: 12 });

  assert.equal(page.products.length, 1);
  assert.equal(page.products[0].commercialLineId, "fragancias");
  assert.match(
    database.publicCatalogPageQuery,
    /p\.catalog_category_id,\s*p\.commercial_line_id,/u,
    "the paginated product projection must select commercial_line_id",
  );
});

test("Postgres repository groups product-price rows and preserves catalog contract fields", async () => {
  const repository = new PostgresCatalogRepository(new FakePostgresDatabase());
  const products = await repository.listProducts();
  assert.equal(products.length, 1);
  assert.equal(products[0].categoryId, "perfumes");
  assert.equal(products[0].catalogCategoryId, "category-perfumes");
  assert.equal(products[0].commercialLineId, "fragancias");
  assert.equal(products[0].price.currency, "USD");
  assert.deepEqual(products[0].prices, { USD: 45, NIO: 1650 });
  assert.equal(products[0].purchaseCost, 10);
  assert.equal(products[0].purchaseCostCurrencyCode, "USD");
  assert.equal(products[0].stockQuantity, 5);
  assert.equal(products[0].attributes.brand, "Casa Aroma");
  assert.equal(products[0].attributes.availability, "on_order", "the repository must preserve the made-to-order flag from attributes_json");
  assert.equal(products[0].images[0].path, "media/citrus.webp");
  assert.deepEqual(products[0].tags, ["nuevo"]);
});

test("Postgres repository maps categories, currencies, custom fields, contacts and settings", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  assert.deepEqual(await repository.listCategories(), [{
    id: "category-perfumes", name: "Perfumes", slug: "perfumes", templateId: "perfumes", departmentId: "beauty", parentCategoryId: null, isActive: true, sortOrder: 0,
  }]);
  assert.equal((await repository.getCategory("category-perfumes")).departmentId, "beauty");
  const saved = await repository.saveCategory({
    id: "category-fashion", name: "Ropa", slug: "ropa",
    templateId: "general-products", departmentId: "fashion", parentCategoryId: "category-root", isActive: true, sortOrder: 2,
  });
  const categoryWrite = database.runs.at(-1);
  assert.match(categoryWrite.sql, /department_id/u);
  assert.match(categoryWrite.sql, /parent_category_id/u);
  assert.equal(categoryWrite.values[4], "fashion");
  assert.equal(categoryWrite.values[5], "category-root");
  assert.equal(categoryWrite.values[6], 1);
  assert.equal(saved, null, "the fake SQL adapter records the write but does not synthesize the inserted row");
  assert.deepEqual(await repository.listEnabledCurrencies(), [
    { code: "USD", name: "Dólar", minorUnit: 2, enabled: true },
    { code: "NIO", name: "Córdoba", minorUnit: 2, enabled: true },
  ]);
  assert.deepEqual(await repository.listFieldDefinitions(), []);
  assert.deepEqual(await repository.listBusinessContacts(), []);
  assert.deepEqual(await repository.getCatalogSettings(), {
    primaryCurrency: "USD", photosEnabled: true, stockLowThreshold: 5,
      productPromotions: [], catalogFacetVisibility: "auto",
    fragrancePriceRanges: { arabes: { base: null, minimum: null, maximum: null }, designers: { base: null, minimum: null, maximum: null }, niche: { base: null, minimum: null, maximum: null } },
    businessName: "Perfumería JB", locale: "es",
    storefront: {
      template: "luxury", campaignId: "none", customCampaignName: "",
      campaignEnabled: false, startsAt: null, endsAt: null, curatedCollections: [],
      heroCarouselEnabled: false, heroProductIds: [], heroCarouselMode: "manual", heroCarouselIntervalSeconds: 4,
    },
  });
});

test("Postgres product writes a single atomic batch and bound parameters", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const saved = await repository.saveProduct({
    id: "p-1", name: "Citrus Woods", slug: "citrus-woods", categoryId: "perfumes",
    catalogCategoryId: "category-perfumes", commercialLineId: "maison-jb-signature",
    productType: "perfume", status: "published",
    attributes: { brand: "Casa Aroma", longevity: "6–8 horas" }, images: [], tags: [],
    prices: { USD: 45, NIO: 1650 }, price: { currency: "USD", amount: 45 },
    purchaseCost: 10, purchaseCostCurrencyCode: "USD", stockQuantity: 5,
    createdAt: "2026-11-14T20:00:00.000Z", sortOrder: 0,
  });
  assert.equal(database.batches.length, 1);
  assert.equal(database.batches[0].length, 4);
  assert.match(database.batches[0][0].sql, /ON CONFLICT\(id\) DO UPDATE/u);
  assert.match(database.batches[0][0].sql, /commercial_line_id/u);
  assert.match(database.batches[0][0].sql, /WITH previous AS MATERIALIZED/u);
  assert.match(database.batches[0][0].sql, /INSERT INTO inventory_stock_movements/u);
  assert.equal(database.batches[0][0].values[0], "p-1");
  assert.equal(database.batches[0][0].values[7], "maison-jb-signature");
  assert.equal(database.batches[0][0].values[8], "perfume");
  assert.deepEqual(JSON.parse(database.batches[0][0].values[13]), { brand: "Casa Aroma", longevity: "6–8 horas" });
  assert.equal(database.batches[0][0].values[16], 1000);
  assert.equal(database.batches[0][0].values[17], "USD");
  assert.equal(database.batches[0][0].values[18], 5);
  assert.deepEqual(saved.prices, { USD: 45, NIO: 1650 });
  assert.deepEqual(database.batches[0].slice(2).map(item => item.values), [
    ["p-1", "USD", 4500],
    ["p-1", "NIO", 165000],
  ]);
});

test("stock sale insertion is atomic and deleting that sale restores its quantity", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  await repository.saveSale({
    id: "sale-stock", productId: "p-1", productName: "Citrus Woods", quantity: 2,
    currency: "USD", unitSaleMinor: 4500, unitCostMinor: 1000,
    extraExpenseMinor: 0, stockDeducted: true, soldAt: "2026-11-20", notes: "",
  });
  const insert = database.firstCalls.find(call => call.sql.includes("WITH updated AS"));
  assert.ok(insert);
  assert.match(insert.sql, /UPDATE products[\s\S]*stock_quantity = stock_quantity - \?/u);
  assert.match(insert.sql, /INSERT INTO sales[\s\S]*stock_deducted/u);
  assert.match(insert.sql, /INSERT INTO inventory_stock_movements/u);
  assert.deepEqual(insert.values.slice(0, 4), [2, 2, "p-1", 2]);
  assert.equal(await repository.deleteSale("sale-stock"), true);
  const remove = database.firstCalls.find(call => call.sql.includes("WITH removed AS"));
  assert.ok(remove);
  assert.match(remove.sql, /stock_quantity = products\.stock_quantity \+ removed\.quantity/u);
  assert.match(remove.sql, /inventory_stock_movements/u);
  assert.match(remove.sql, /'sale_reversal'/u);
  assert.match(remove.sql, /availabilityMode/u);
  assert.match(remove.sql, /jsonb_set/u);
  assert.deepEqual(remove.values.slice(0, 1), ["sale-stock"]);
});

test("made-to-order sales are recorded without deducting inventory", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  await repository.saveSale({
    id: "sale-order", productId: "p-1", productName: "Citrus Woods", quantity: 3,
    currency: "USD", unitSaleMinor: 4500, unitCostMinor: 1000,
    extraExpenseMinor: 0, stockDeducted: false, soldAt: "2026-11-20", notes: "Bajo pedido",
  });
  assert.equal(database.runs.length, 1);
  assert.match(database.runs[0].sql, /stock_deducted\)\s*VALUES[\s\S]*, 0\)/u);
  assert.deepEqual(database.runs[0].values.slice(0, 4), ["sale-order", "p-1", "Citrus Woods", 3]);
  assert.equal(database.firstCalls.some(call => call.sql.includes("WITH updated AS")), false);
});

test("sales summary converts minor units and calculates gross and net profit separately by currency", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  database.all = (sql, values) => {
    if (sql.includes("FROM operating_expenses")) return [];
    if (sql.includes("GROUP BY currency_code")) return [
      { currency_code: "USD", sale_count: 2, units: 3, revenue_minor: 6000, cost_minor: 2500, expense_minor: 500, collected_minor: 5000, outstanding_minor: 1000 },
      { currency_code: "NIO", sale_count: 1, units: 2, revenue_minor: 100000, cost_minor: 60000, expense_minor: 1000, collected_minor: 80000, outstanding_minor: 20000 },
    ];
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const summary = await repository.getSalesSummary({ from: "2026-10-21" });
  assert.deepEqual(summary, [
    { currency: "USD", saleCount: 2, units: 3, revenue: 60, cost: 25, expenses: 5, operatingExpenses: 0, totalExpenses: 5, collected: 50, outstanding: 10, grossProfit: 35, netProfit: 30 },
    { currency: "NIO", saleCount: 1, units: 2, revenue: 1000, cost: 600, expenses: 10, operatingExpenses: 0, totalExpenses: 10, collected: 800, outstanding: 200, grossProfit: 400, netProfit: 390 },
  ]);
});

test("financial reconciliation consolidates only compatible currency snapshots and exposes cash controls", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  database.all = (sql, values) => {
    if (sql.includes("WITH item_totals")) {
      assert.equal(values.length, 5, "sales snapshot query must bind the four item/payment currencies and accounting base");
      return [{
        order_count: 2, revenue_minor: 20000, cost_minor: 5000,
        selling_expense_minor: 500, collected_minor: 15000, outstanding_minor: 5000,
      }];
    }
    if (sql.includes("operating_expense_minor")) return [{ operating_expense_minor: 250, included_count: 1 }];
    if (sql.includes("WITH cash_events")) return [
      {
        direction: "inflow", source: "sale", payment_method: "cash", currency_code: "NIO",
        base_currency_code: "NIO", event_count: 1, amount_minor: 5000,
        base_amount_minor: 5000, unconverted_count: 0,
      },
      {
        direction: "outflow", source: "purchase", payment_method: "transfer", currency_code: "USD",
        base_currency_code: "NIO", event_count: 1, amount_minor: 1000,
        base_amount_minor: 36500, unconverted_count: 0,
      },
    ];
    if (sql.includes("FROM sales_orders o LEFT JOIN payment_totals")) return [{
      source: "sales", currency_code: "NIO", order_count: 2, mismatch_count: 1, difference_minor: 500,
    }];
    if (sql.includes("FROM purchase_orders po LEFT JOIN payment_totals")) return [{
      source: "purchases", currency_code: "USD", order_count: 1, mismatch_count: 0, difference_minor: 0,
    }];
    if (sql.includes("AS legacy_sales")) {
      assert.match(sql, /o\.base_exchange_rate IS NULL/u);
      assert.match(sql, /o\.base_total_minor IS NULL/u);
      assert.match(sql, /o\.base_extra_expense_minor IS NULL/u);
      assert.match(sql, /i\.base_cost_currency_code IS DISTINCT FROM \?/u);
      assert.match(sql, /i\.base_unit_cost_minor IS NULL/u);
      assert.match(sql, /p\.exchange_rate_to_base IS NULL/u);
      assert.match(sql, /p\.base_amount_minor IS NULL/u);
      assert.match(sql, /po\.exchange_rate IS NULL/u);
      assert.match(sql, /e\.exchange_rate_to_base IS NULL/u);
      assert.match(sql, /pp\.exchange_rate_to_base IS NULL/u);
      return [{
        legacy_sales: 3, sales_orders: 1, purchases: 2, operating_expenses: 4, sales_payments: 5,
        purchase_payments: 6,
      }];
    }
    if (sql.includes("SELECT source, event_date, currency_code")) return [
      {
        source: "sale collection", event_date: "2026-12-01", currency_code: "USD",
        base_currency_code: "NIO", exchange_rate: 36.5, amount_minor: 2000,
        base_amount_minor: 73000, event_count: 2,
      },
      {
        source: "purchase invoice", event_date: "2026-11-30", currency_code: "USD",
        base_currency_code: "NIO", exchange_rate: 36.5, amount_minor: 1000,
        base_amount_minor: 36500, event_count: 1,
      },
      {
        source: "purchase payment", event_date: "2026-12-02", currency_code: "NIO",
        base_currency_code: "USD", exchange_rate: 0.0273972603, amount_minor: 36500,
        base_amount_minor: 1000, event_count: 1,
      },
    ];
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const report = await repository.getFinancialReconciliation();
  assert.equal(report.baseCurrency, "NIO");
  assert.equal(report.summary.revenue, 200);
  assert.equal(report.summary.cost, 50);
  assert.equal(report.summary.collected, 150);
  assert.equal(report.summary.outstanding, 50);
  assert.equal(report.summary.operatingExpenses, 2.5);
  assert.equal(report.summary.netProfit, 142.5);
  assert.equal(report.cashMovements[0].amount, 50);
  assert.equal(report.cashMovements[0].baseAmount, 50);
  assert.equal(report.cashMovements[1].source, "purchase");
  assert.equal(report.cashMovements[1].baseAmount, 365);
  const purchaseInvoiceRate = report.rateAudit.find(item => item.source === "purchase invoice");
  assert.equal(purchaseInvoiceRate.exchangeRate, 36.5);
  assert.equal(purchaseInvoiceRate.amount, 10);
  assert.equal(purchaseInvoiceRate.baseAmount, 365);
  const supplierPaymentRate = report.rateAudit.find(item => item.source === "purchase payment");
  assert.equal(supplierPaymentRate.exchangeRate, 0.0273972603);
  assert.equal(supplierPaymentRate.amount, 365);
  assert.equal(supplierPaymentRate.baseAmount, 10);
  assert.equal(report.reconciliation[0].mismatchCount, 1);
  assert.equal(report.reconciliation[1].mismatchCount, 0);
  assert.deepEqual(report.unconverted, {
    legacySales: 3, salesOrders: 1, purchases: 2, operatingExpenses: 4,
    salesPayments: 5, purchasePayments: 6,
  });
  assert.equal(report.rateAudit[0].exchangeRate, 36.5);
});

test("sales listing preserves whether stock was actually deducted", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  database.all = (sql, values) => {
    if (sql.includes("FROM sales")) return [
      { id: "sale-stock", product_id: "p-1", product_name: "Citrus Woods", quantity: 1,
        currency_code: "USD", unit_sale_minor: 4500, unit_cost_minor: 1000,
        extra_expense_minor: 0, sold_at: "2026-11-20", notes: "", stock_deducted: 1 },
      { id: "sale-order", product_id: "p-1", product_name: "Citrus Woods", quantity: 2,
        currency_code: "USD", unit_sale_minor: 4500, unit_cost_minor: 1000,
        extra_expense_minor: 0, sold_at: "2026-11-19", notes: "", stock_deducted: 0 },
    ];
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const sales = await repository.listSales();
  assert.equal(sales[0].stockDeducted, true);
  assert.equal(sales[1].stockDeducted, false);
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
    purchaseCost: 5, purchaseCostCurrencyCode: "USD", stockQuantity: 3,
  };
  await assert.rejects(() => repository.saveProduct(product), /too many decimal places/u);
  assert.equal(database.batches.length, 0);
  await assert.rejects(() => repository.saveProduct({ ...product, prices: { EUR: 10 } }), /not enabled/u);
  assert.equal(database.batches.length, 0);
});


test("Postgres product deletion records remaining stock before removing the product", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  assert.equal(await repository.deleteProduct("p-1"), true);
  const deletion = database.firstCalls.at(-1);
  assert.ok(deletion.sql.includes("DELETE FROM products WHERE id = ?"));
  assert.match(deletion.sql, /'product_removed'/u);
  assert.match(deletion.sql, /inventory_stock_movements/u);
  assert.deepEqual(deletion.values.slice(0, 1), ["p-1"]);
  const originalFirst = database.first.bind(database);
  database.first = (sql, values) => {
    if (sql.includes("DELETE FROM products")) {
      database.firstCalls.push({ sql, values });
      return { deleted_count: 0 };
    }
    return originalFirst(sql, values);
  };
  assert.equal(await repository.deleteProduct("missing"), false);
});

test("deleting a product preserves historical sales snapshots and cascades only its price rows", () => {
  const initialSchema = readFileSync(new URL("../migrations/0001_initial_schema.sql", import.meta.url), "utf8");
  const salesMigration = readFileSync(new URL("../migrations/0002_temporary_sales_register.sql", import.meta.url), "utf8");
  assert.match(initialSchema, /product_id TEXT NOT NULL REFERENCES products\(id\) ON DELETE CASCADE/u);
  assert.match(salesMigration, /product_id TEXT REFERENCES products\(id\) ON DELETE SET NULL/u);
  assert.match(salesMigration, /product_name TEXT NOT NULL/u);
});

test("stock movement listing maps snapshots and caps the requested page size", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  database.all = (sql, values) => {
    if (sql.includes("FROM inventory_stock_movements")) {
      assert.deepEqual(values, [100]);
      return [{
        id: "m-1", product_id: "p-1", product_name: "Citrus Woods",
        movement_type: "adjustment", quantity_change: -2,
        quantity_before: 7, quantity_after: 5, reason: "Conteo físico",
        reference_id: "p-1", created_at: "2026-11-22T01:00:00.000Z",
      }];
    }
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const movements = await repository.listStockMovements({ limit: 500 });
  assert.deepEqual(movements, [{
    id: "m-1", productId: "p-1", productName: "Citrus Woods",
    type: "adjustment", quantityChange: -2, quantityBefore: 7, quantityAfter: 5,
    reason: "Conteo físico", referenceId: "p-1", createdAt: "2026-11-22T01:00:00.000Z",
  }]);
});

test("public and admin product listing prioritizes featured products before manual order", () => {
  const source = [
    "postgres-catalog-repository.mjs",
    "postgres-catalog-mappers.mjs",
    "postgres-catalog-operations.mjs",
  ].map(name => readFileSync(new URL("../src/platform/" + name, import.meta.url), "utf8")).join("\n");
  assert.ok(source.includes("ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC"));
});


test("catalog settings update uses one atomic batch and preserves unrelated business settings", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const saved = await repository.saveCatalogSettings({
    primaryCurrency: "NIO",
    photosEnabled: false,
    stockLowThreshold: 11,
  });
  assert.deepEqual(saved, { primaryCurrency: "NIO", photosEnabled: false, stockLowThreshold: 11, catalogFacetVisibility: "auto", fragrancePriceRanges: { arabes: { base: null, minimum: null, maximum: null }, designers: { base: null, minimum: null, maximum: null }, niche: { base: null, minimum: null, maximum: null } } });
  assert.equal(database.batches.length, 1);
  assert.deepEqual(database.batches[0].map(item => item.values), [
    ["primaryCurrency", "NIO"],
    ["photosEnabled", "false"],
    ["stockLowThreshold", "11"],
    ["catalogFacetVisibility", "auto"],
    ["fragrancePriceRanges", JSON.stringify({ arabes: { base: null, minimum: null, maximum: null }, designers: { base: null, minimum: null, maximum: null }, niche: { base: null, minimum: null, maximum: null } })],
  ]);
  assert.ok(database.batches[0].every(item =>
    item.sql.includes("INSERT INTO business_settings") &&
    item.sql.includes("ON CONFLICT (setting_key) DO UPDATE")
  ));
});


test("currency settings read the safe NIO default and preserve stored historical values", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  assert.deepEqual(await repository.getCurrencySettings(), { baseCurrency: "NIO", usdToNioRate: null });
  database.settingsRows.push({
    setting_key: "currencySettings",
    setting_value: JSON.stringify({ baseCurrency: "USD", usdToNioRate: 36.5 }),
  });
  assert.deepEqual(await repository.getCurrencySettings(), { baseCurrency: "USD", usdToNioRate: 36.5 });
});

test("currency settings persist as one independent business preference", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  const saved = await repository.saveCurrencySettings({ baseCurrency: "USD", usdToNioRate: "36.5" });
  assert.deepEqual(saved, { baseCurrency: "USD", usdToNioRate: 36.5 });
  assert.equal(database.runs.length, 1);
  assert.match(database.runs[0].sql, /INSERT INTO business_settings/u);
  assert.deepEqual(database.runs[0].values, ["currencySettings", '{"baseCurrency":"USD","usdToNioRate":36.5}']);
});

test("sale-order listing binds a customer filter and caps history page size", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  database.all = (sql, values) => {
    if (sql.includes("FROM sales_orders o")) {
      assert.deepEqual(values, ["customer-9", 500]);
      return [{
        id: "order-c9", customer_id: "customer-9", customer_name: "Cliente Demo",
        currency_code: "NIO", payment_type: "cash", subtotal_minor: 75000,
        discount_minor: 0, total_minor: 75000, paid_minor: 75000, balance_minor: 0,
        extra_expense_minor: 0, due_date: null, sold_at: "2026-11-29", notes: "",
        is_historical: 0, item_count: 1, units: 1, products: "Perfume Demo × 1", cost_minor: 55000,
      }];
    }
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const orders = await repository.listSaleOrders({ customerId: "customer-9", limit: 500 });
  assert.equal(orders.length, 1);
  assert.equal(orders[0].customerId, "customer-9");
  assert.equal(orders[0].customerName, "Cliente Demo");
  assert.equal(orders[0].total, 750);
  assert.equal(orders[0].paid, 750);
  assert.equal(orders[0].balance, 0);
});


test("stock-deducting sale order binds base-cost values before inventory movement timestamp", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, saved: true });
  await repository.saveSaleOrder({
    id: "order-bind-regression",
    customerId: "customer-1",
    currency: "NIO",
    paymentType: "cash",
    subtotalMinor: 75000,
    discountMinor: 0,
    totalMinor: 75000,
    paidMinor: 75000,
    balanceMinor: 0,
    extraExpenseMinor: 0,
    dueDate: null,
    soldAt: "2026-12-04",
    notes: "",
    isHistorical: false,
    createdAt: "2026-12-04T01:07:54.231Z",
    baseCurrency: "NIO",
    baseExchangeRate: 1,
    baseSubtotalMinor: 75000,
    baseDiscountMinor: 0,
    baseTotalMinor: 75000,
    baseExtraExpenseMinor: 0,
    baseReceivedMinor: 75000,
    items: [{
      id: "order-bind-regression-item-1",
      productId: "p-1",
      productName: "Perfume Demo",
      quantity: 1,
      unitSaleMinor: 75000,
      unitCostMinor: 55000,
      stockDeducted: true,
      baseCostCurrencyCode: "NIO",
      baseUnitCostMinor: 55000,
    }],
    initialPayments: [],
  });
  const stockStatement = database.batches[0][1];
  assert.match(stockStatement.sql, /INSERT INTO sales_order_items/u);
  assert.match(stockStatement.sql, /INSERT INTO sales_order_items[\s\S]*FROM updated/u);
  assert.doesNotMatch(stockStatement.sql, /FROM \\(SELECT 1\\) AS guard/u);
  assert.match(stockStatement.sql, /availabilityMode/u);
  assert.deepEqual(stockStatement.values.slice(12), [
    "2026-12-04T01:07:54.231Z",
    "NIO",
    55000,
    "stock-sale-order-order-bind-regression-item-1",
    "2026-12-04T01:07:54.231Z",
  ]);
});

test("sale order rolls back when stock is no longer available at the atomic decrement", async () => {
  const database = new FakePostgresDatabase();
  database.batchRowCounts = [1, 0];
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, saved: true });
  await assert.rejects(() => repository.saveSaleOrder({
    id: "order-stock-race",
    customerId: "customer-1",
    currency: "NIO",
    paymentType: "cash",
    subtotalMinor: 75000,
    discountMinor: 0,
    totalMinor: 75000,
    paidMinor: 75000,
    balanceMinor: 0,
    extraExpenseMinor: 0,
    dueDate: null,
    soldAt: "2026-12-06",
    notes: "",
    isHistorical: false,
    createdAt: "2026-12-06T01:00:00.000Z",
    items: [{
      id: "order-stock-race-item-1",
      productId: "p-1",
      productName: "Citrus Woods",
      quantity: 2,
      unitSaleMinor: 75000,
      unitCostMinor: 55000,
      stockDeducted: true,
    }],
    initialPayments: [],
  }), InventoryStockConflictError);
});

test("Postgres repository receives a reserved order atomically and never re-receives it", async () => {
  const database = new FakePostgresDatabase();
  const originalFirst = database.first.bind(database);
  let receiptStatement = null;
  database.first = (sql, values) => {
    if (sql.includes("WITH movement_ids AS")) {
      receiptStatement = { sql, values };
      return { id: values[3] };
    }
    return originalFirst(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  repository.listPurchases = async () => [{
    id: "purchase-1", status: "received", receivedAt: "2026-11-30",
  }];
  const result = await repository.receivePurchaseOrder("purchase-1", {
    receivedAt: "2026-11-30",
    movementReason: "Recepción de apartado · Factura FAC-001",
    movements: [{ purchaseItemId: "item-1", productId: "product-1", movementId: "movement-receipt-1" }],
  });
  assert.equal(result.status, "received");
  assert.equal(receiptStatement.values.length, 7);
  assert.match(receiptStatement.sql, /SET status = 'received', received_at = \?, updated_at = \?/u);
  assert.match(receiptStatement.sql, /WHERE po\.id = \? AND po\.status = 'reserved'/u);
  assert.match(receiptStatement.sql, /stock_quantity = p\.stock_quantity \+ t\.quantity/u);
  assert.match(receiptStatement.sql, /purchase_cost_minor = t\.weighted_unit_cost_base_minor/u);
  assert.match(receiptStatement.sql, /INSERT INTO inventory_stock_movements/u);
  assert.match(receiptStatement.sql, /JOIN received_order o ON o\.id = i\.order_id/u);
  assert.deepEqual(JSON.parse(receiptStatement.values[0]), [{
    purchase_item_id: "item-1", product_id: "product-1", movement_id: "movement-receipt-1",
  }]);

  const retryDatabase = new FakePostgresDatabase();
  const retryFirst = retryDatabase.first.bind(retryDatabase);
  let retryCalls = 0;
  retryDatabase.first = (sql, values) => {
    if (sql.includes("WITH movement_ids AS")) {
      retryCalls++;
      return null;
    }
    return retryFirst(sql, values);
  };
  const retryRepository = new PostgresCatalogRepository(retryDatabase);
  assert.equal(await retryRepository.receivePurchaseOrder("purchase-1", {
    receivedAt: "2026-11-30",
    movementReason: "Recepción de apartado",
    movements: [{ purchaseItemId: "item-1", productId: "product-1", movementId: "movement-retry-1" }],
  }), null);
  assert.equal(retryCalls, 1);
});


test("Postgres repository reads and validates stored product template definitions", async () => {
  const repository = new PostgresCatalogRepository(new FakePostgresDatabase());
  const templates = await repository.listProductTemplates();
  assert.equal(templates[0].id, "general-products");
  assert.deepEqual(templates[0].productTypes, ["physical_product", "clothing"]);
  assert.equal(templates[0].groups[0].fields[0].key, "brand");
  assert.equal(templates[0].isSystem, true);
});

test("Postgres repository creates custom templates but protects system templates", async () => {
  const database = new FakePostgresDatabase();
  const repository = new PostgresCatalogRepository(database, {
    clock: () => new Date("2026-12-08T18:40:00.000Z"),
  });
  const custom = {
    id: "clothing",
    name: "Ropa",
    version: 1,
    productTypes: ["clothing"],
    groups: [{ id: "apparel", name: "Prenda", fields: [
      { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
    ] }],
  };
  const saved = await repository.saveProductTemplate(custom);
  assert.equal(saved.id, "clothing");
  assert.equal(saved.isSystem, false);
  assert.deepEqual(saved.productTypes, ["clothing"]);
  assert.ok(database.runs.some(run => run.sql.includes("INSERT INTO product_templates")));
  await assert.rejects(
    () => repository.saveProductTemplate({
      ...custom, id: "general-products", name: "Override",
    }),
    /System product templates are read-only/u,
  );
});

test("Postgres public catalog keeps product type, classification and commercial family independent", async () => {
  const database = new FakePostgresDatabase();
  const originalAll = database.all.bind(database);
  let pageQueryValues = [];
  const aggregateQueries = [];
  database.all = (sql, values) => {
    if (sql.includes("WITH page_ids AS")) pageQueryValues = [...values];
    if (sql.includes("AS product_type") && sql.includes("COUNT(DISTINCT p.id)")) {
      aggregateQueries.push(sql); return [{ product_type: "perfumes", count: 2 }];
    }
    if (sql.includes("AS commercial_family") && sql.includes("AS classification")) {
      aggregateQueries.push(sql);
      return [{ classification: "Inspiración", commercial_family: "Árabe", count: 1 }, { classification: "Original", commercial_family: "Diseñador", count: 1 }];
    }
    if (sql.includes("AS commercial_family") && sql.includes("COUNT(DISTINCT p.id)")) {
      aggregateQueries.push(sql); return [{ commercial_family: "Árabe", count: 1 }, { commercial_family: "Diseñador", count: 1 }];
    }
    if (sql.includes("AS classification") && sql.includes("COUNT(DISTINCT p.id)")) {
      aggregateQueries.push(sql); return [{ classification: "Inspiración", count: 1 }, { classification: "Original", count: 1 }];
    }
    return originalAll(sql, values);
  };
  const repository = new PostgresCatalogRepository(database);
  const page = await repository.getPublicCatalogPage({
    filters: { productType: "perfumes", classification: "classification:original", family: "family:disenador" },
    pageSize: 12,
  });
  assert.deepEqual(page.productTypes.map(item => item.id), ["perfumes"]);
  assert.deepEqual(page.classifications.map(item => item.id), ["classification:inspiracion", "classification:original"]);
  assert.deepEqual(page.families.map(item => item.id), ["family:arabe", "family:disenador"]);
  assert.equal(page.selectedProductType, "perfumes");
  assert.equal(page.selectedClassification, "classification:original");
  assert.equal(page.selectedFamily, "family:disenador");
  assert.ok(database.publicCatalogPageQuery.includes("p.template_category_id = ?"));
  assert.ok(database.publicCatalogPageQuery.includes("classification"));
  assert.ok(database.publicCatalogPageQuery.includes("commercialFamily"));
  assert.ok(pageQueryValues.includes("perfumes"));
  assert.ok(pageQueryValues.includes("classification:original"));
  assert.ok(pageQueryValues.includes("family:disenador"));
  assert.ok(aggregateQueries.length >= 3);
});
