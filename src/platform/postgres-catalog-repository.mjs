const PRODUCT_SELECT = `
  SELECT
    p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id,
    p.product_type, p.description, p.status, p.is_featured, p.sort_order,
    p.attributes_json, p.images_json, p.tags_json, p.created_at, p.updated_at,
    pp.currency_code, pp.amount_minor, c.minor_unit
  FROM products p
  LEFT JOIN product_prices pp ON pp.product_id = p.id
  LEFT JOIN currencies c ON c.code = pp.currency_code
  WHERE /*FILTER*/
  ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC
`;

function parseJson(value, fallback, label) {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("Stored " + label + " JSON is invalid");
  }
}

function asBoolean(value) {
  return value === true || value === 1;
}

function groupProductRows(rows, primaryCurrency = "USD") {
  const grouped = new Map();
  for (const row of rows) {
    let product = grouped.get(row.id);
    if (!product) {
      product = {
        id: row.id,
        sku: row.sku ?? undefined,
        name: row.name,
        slug: row.slug,
        categoryId: row.template_category_id,
        catalogCategoryId: row.catalog_category_id ?? null,
        productType: row.product_type,
        description: row.description ?? "",
        status: row.status,
        isFeatured: asBoolean(row.is_featured),
        sortOrder: Number(row.sort_order ?? 0),
        attributes: parseJson(row.attributes_json, {}, "product attributes"),
        images: parseJson(row.images_json, [], "product images"),
        tags: parseJson(row.tags_json, [], "product tags"),
        prices: {},
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
      grouped.set(row.id, product);
    }
    if (row.currency_code && row.amount_minor !== null && row.amount_minor !== undefined) {
      const minorUnit = Number.isInteger(row.minor_unit) ? row.minor_unit : 2;
      product.prices[row.currency_code] = Number(row.amount_minor) / (10 ** minorUnit);
    }
  }
  for (const product of grouped.values()) {
    const currency = product.prices[primaryCurrency] !== undefined
      ? primaryCurrency : Object.keys(product.prices)[0];
    if (currency) product.price = { currency, amount: product.prices[currency] };
  }
  return [...grouped.values()];
}

/**
 * Neon PostgreSQL persistence adapter for the existing NEXORA Admin/Site contracts.
 * All external values are supplied as prepared-statement bindings.
 */
export class PostgresCatalogRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
  }

  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.all();
    if (result?.success === false) throw new Error("PostgreSQL query failed");
    return Array.isArray(result?.results) ? result.results : [];
  }

  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.first();
    return result ?? null;
  }

  async queryRun(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.run();
    if (result?.success === false) throw new Error("PostgreSQL write failed");
    return result;
  }

  async getCatalogSettings() {
    const rows = await this.queryAll("SELECT setting_key, setting_value FROM business_settings");
    const values = Object.fromEntries(rows.map(row => [row.setting_key, row.setting_value]));
    return {
      primaryCurrency: values.primaryCurrency || "USD",
      photosEnabled: values.photosEnabled !== "false",
      businessName: values.businessName || "Perfumería JB",
      locale: values.locale || "es",
    };
  }

  async listEnabledCurrencies() {
    const rows = await this.queryAll(
      "SELECT code, name, minor_unit FROM currencies WHERE is_enabled = 1 ORDER BY sort_order ASC, code ASC",
    );
    return rows.map(row => ({ code: row.code, name: row.name, minorUnit: Number(row.minor_unit ?? 2), enabled: true }));
  }

  async listCategories() {
    const rows = await this.queryAll(
      "SELECT id, name, slug, is_active, sort_order FROM catalog_categories ORDER BY sort_order ASC, lower(name) ASC",
    );
    return rows.map(row => ({
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0),
    }));
  }

  async listFieldDefinitions() {
    const rows = await this.queryAll(
      `SELECT id, field_key, label, field_type, options_json, category_id,
              is_required, is_public, is_searchable, unit_code, sort_order
       FROM product_field_definitions
       ORDER BY sort_order ASC, lower(label) ASC`,
    );
    return rows.map(row => ({
      id: String(row.id),
      key: row.field_key,
      label: row.label,
      type: row.field_type,
      options: parseJson(row.options_json, [], "field options"),
      categoryId: row.category_id,
      required: asBoolean(row.is_required),
      showPublic: asBoolean(row.is_public),
      searchable: asBoolean(row.is_searchable),
      unit: row.unit_code,
      sortOrder: Number(row.sort_order ?? 0),
    }));
  }

  async getProductRows(filter, values = []) {
    const sql = PRODUCT_SELECT.replace("/*FILTER*/", filter);
    const [rows, settings] = await Promise.all([
      this.queryAll(sql, values),
      this.getCatalogSettings(),
    ]);
    return groupProductRows(rows, settings.primaryCurrency);
  }

  async listProducts() {
    return this.getProductRows("1 = 1");
  }

  async getProduct(productId) {
    const rows = await this.getProductRows("p.id = ?", [String(productId)]);
    return rows[0] ?? null;
  }

  async saveProduct(product) {
    if (!product || typeof product !== "object" || !product.id) {
      throw new TypeError("A validated product with an ID is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const prices = product.prices && typeof product.prices === "object"
      ? product.prices
      : product.price ? { [product.price.currency]: product.price.amount } : {};
    const enabledCurrencies = await this.listEnabledCurrencies();
    const currencyMap = new Map(enabledCurrencies.map(item => [item.code, item]));
    const amountMinor = (currency, amount) => {
      const definition = currencyMap.get(currency);
      if (!definition) throw new TypeError("Price currency is not enabled: " + currency);
      const minorUnit = Number.isInteger(definition.minorUnit) ? definition.minorUnit : 2;
      const scale = 10 ** minorUnit;
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 0 || !Number.isSafeInteger(Math.round(numericAmount * scale))) {
        throw new TypeError("Price amount is outside the supported precision for " + currency);
      }
      const scaled = Math.round(numericAmount * scale);
      if (Math.abs(scaled / scale - numericAmount) > 1e-8) {
        throw new TypeError("Price amount has too many decimal places for " + currency);
      }
      return scaled;
    };
    const statements = [
      this.db.prepare(`
        INSERT INTO products (
          id, sku, name, slug, template_category_id, catalog_category_id,
          product_type, description, status, is_featured, sort_order,
          attributes_json, images_json, tags_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          sku = excluded.sku,
          name = excluded.name,
          slug = excluded.slug,
          template_category_id = excluded.template_category_id,
          catalog_category_id = excluded.catalog_category_id,
          product_type = excluded.product_type,
          description = excluded.description,
          status = excluded.status,
          is_featured = excluded.is_featured,
          sort_order = excluded.sort_order,
          attributes_json = excluded.attributes_json,
          images_json = excluded.images_json,
          tags_json = excluded.tags_json,
          updated_at = excluded.updated_at
      `).bind(
        String(product.id),
        product.sku ?? null,
        String(product.name),
        String(product.slug),
        String(product.categoryId),
        product.catalogCategoryId == null ? null : String(product.catalogCategoryId),
        String(product.productType),
        String(product.description ?? ""),
        String(product.status ?? "draft"),
        product.isFeatured ? 1 : 0,
        Number.isInteger(product.sortOrder) ? product.sortOrder : 0,
        JSON.stringify(product.attributes ?? {}),
        JSON.stringify(product.images ?? []),
        JSON.stringify(product.tags ?? []),
        product.createdAt ?? now,
        now,
      ),
      this.db.prepare("DELETE FROM product_prices WHERE product_id = ?").bind(String(product.id)),
    ];
    for (const [currency, amount] of Object.entries(prices)) {
      statements.push(
        this.db.prepare(
          "INSERT INTO product_prices (product_id, currency_code, amount_minor) VALUES (?, ?, ?)",
        ).bind(String(product.id), currency, amountMinor(currency, amount)),
      );
    }
    await this.db.batch(statements);
    return this.getProduct(product.id);
  }

  async deleteProduct(productId) {
    const result = await this.queryRun("DELETE FROM products WHERE id = ?", [String(productId)]);
    return Number(result?.meta?.changes ?? 0) > 0;
  }

  async saveCategory(category) {
    if (!category || !category.id || !category.name || !category.slug) {
      throw new TypeError("A validated category is required");
    }
    await this.queryRun(`
      INSERT INTO catalog_categories (id, name, slug, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        is_active = excluded.is_active,
        sort_order = excluded.sort_order
    `, [
      String(category.id),
      String(category.name),
      String(category.slug),
      category.isActive === false ? 0 : 1,
      Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
    ]);
    return this.listCategories().then(items => items.find(item => item.id === String(category.id)) ?? null);
  }

  async getCategory(categoryId) {
    const row = await this.queryFirst(
      "SELECT id, name, slug, is_active, sort_order FROM catalog_categories WHERE id = ?",
      [String(categoryId)],
    );
    if (!row) return null;
    return {
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0),
    };
  }

  async listBusinessContacts() {
    const rows = await this.queryAll(
      `SELECT id, label, phone, is_primary, show_public, sort_order
       FROM business_contacts
       ORDER BY is_primary DESC, sort_order ASC, id ASC`,
    );
    return rows.map(row => ({
      id: String(row.id),
      label: row.label,
      phone: row.phone,
      isPrimary: asBoolean(row.is_primary),
      showPublic: asBoolean(row.show_public),
      sortOrder: Number(row.sort_order ?? 0),
    }));
  }

  async saveBusinessContact(contact) {
    if (!contact || !contact.id || !contact.label || !contact.phone) {
      throw new TypeError("A validated business contact is required");
    }
    const statements = [];
    if (contact.isPrimary) {
      statements.push(this.db.prepare(
        "UPDATE business_contacts SET is_primary = 0 WHERE id <> ?",
      ).bind(String(contact.id)));
    }
    statements.push(this.db.prepare(`
      INSERT INTO business_contacts (id, label, phone, is_primary, show_public, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        phone = excluded.phone,
        is_primary = excluded.is_primary,
        show_public = excluded.show_public,
        sort_order = excluded.sort_order
    `).bind(
      String(contact.id),
      String(contact.label),
      String(contact.phone),
      contact.isPrimary ? 1 : 0,
      contact.showPublic === false ? 0 : 1,
      Number.isInteger(contact.sortOrder) ? contact.sortOrder : 0,
    ));
    await this.db.batch(statements);
    return (await this.listBusinessContacts()).find(item => item.id === String(contact.id)) ?? null;
  }

  async deleteBusinessContact(contactId) {
    const result = await this.queryRun("DELETE FROM business_contacts WHERE id = ?", [String(contactId)]);
    return Number(result?.meta?.changes ?? 0) > 0;
  }
  async saveSaleRecord(sale) {
    if (!sale || !sale.id || !sale.productName || !sale.currencyCode) {
      throw new TypeError("A validated sale record is required");
    }
    await this.queryRun(`
      INSERT INTO sales_records (
        id, sold_on, product_id, product_name, quantity, currency_code,
        unit_sale_minor, unit_cost_minor, extra_expense_minor, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      String(sale.id), String(sale.soldOn), String(sale.productId),
      String(sale.productName), Number(sale.quantity), String(sale.currencyCode),
      Number(sale.unitSaleMinor), Number(sale.unitCostMinor),
      Number(sale.extraExpenseMinor), String(sale.createdAt),
    ]);
    return this.getSaleRecord(sale.id);
  }

  async getSaleRecord(saleId) {
    const row = await this.queryFirst(`
      SELECT sr.id, sr.sold_on, sr.product_id, sr.product_name, sr.quantity,
             sr.currency_code, sr.unit_sale_minor, sr.unit_cost_minor,
             sr.extra_expense_minor, sr.created_at, c.minor_unit
      FROM sales_records sr
      INNER JOIN currencies c ON c.code = sr.currency_code
      WHERE sr.id = ?
      LIMIT 1
    `, [String(saleId)]);
    return this.mapSaleRecord(row);
  }

  mapSaleRecord(row) {
    if (!row) return null;
    const scale = 10 ** Number(row.minor_unit ?? 2);
    const unitSaleMinor = Number(row.unit_sale_minor);
    const unitCostMinor = Number(row.unit_cost_minor);
    const extraExpenseMinor = Number(row.extra_expense_minor);
    const quantity = Number(row.quantity);
    if (![unitSaleMinor, unitCostMinor, extraExpenseMinor, quantity].every(Number.isSafeInteger)) {
      throw new RangeError("Stored sale record exceeds safe numeric precision");
    }
    const revenueMinor = quantity * unitSaleMinor;
    const costMinor = quantity * unitCostMinor;
    if (![revenueMinor, costMinor, revenueMinor + costMinor + extraExpenseMinor].every(Number.isSafeInteger)) {
      throw new RangeError("Stored sale totals exceed safe numeric precision");
    }
    const revenue = revenueMinor / scale;
    const cost = costMinor / scale;
    const extraExpense = extraExpenseMinor / scale;
    const grossProfit = revenue - cost;
    return {
      id: String(row.id),
      soldOn: String(row.sold_on).slice(0, 10),
      productId: row.product_id == null ? null : String(row.product_id),
      productName: String(row.product_name),
      quantity,
      currencyCode: String(row.currency_code),
      salePrice: unitSaleMinor / scale,
      unitCost: unitCostMinor / scale,
      extraExpense,
      revenue,
      cost,
      grossProfit,
      netProfit: grossProfit - extraExpense,
      createdAt: row.created_at,
    };
  }

  async listSaleRecords({ from = "", to = "", limit = 50 } = {}) {
    const clauses = [];
    const values = [];
    if (from) { clauses.push("sr.sold_on >= ?"); values.push(String(from)); }
    if (to) { clauses.push("sr.sold_on < ?"); values.push(String(to)); }
    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    const safeLimit = Math.max(1, Math.min(100, Number.isInteger(limit) ? limit : 50));
    const rows = await this.queryAll(`
      SELECT sr.id, sr.sold_on, sr.product_id, sr.product_name, sr.quantity,
             sr.currency_code, sr.unit_sale_minor, sr.unit_cost_minor,
             sr.extra_expense_minor, sr.created_at, c.minor_unit
      FROM sales_records sr
      INNER JOIN currencies c ON c.code = sr.currency_code
      ${where}
      ORDER BY sr.sold_on DESC, sr.created_at DESC, sr.id DESC
      LIMIT ?
    `, [...values, safeLimit]);
    return rows.map(row => this.mapSaleRecord(row));
  }

  async summarizeSaleRecords({ from = "", to = "" } = {}) {
    const clauses = [];
    const values = [];
    if (from) { clauses.push("sr.sold_on >= ?"); values.push(String(from)); }
    if (to) { clauses.push("sr.sold_on < ?"); values.push(String(to)); }
    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    const rows = await this.queryAll(`
      SELECT sr.currency_code, c.minor_unit,
             COUNT(*) AS sale_count,
             COALESCE(SUM(sr.quantity::numeric * sr.unit_sale_minor), 0) AS revenue_minor,
             COALESCE(SUM(sr.quantity::numeric * sr.unit_cost_minor), 0) AS cost_minor,
             COALESCE(SUM(sr.extra_expense_minor), 0) AS extra_expense_minor
      FROM sales_records sr
      INNER JOIN currencies c ON c.code = sr.currency_code
      ${where}
      GROUP BY sr.currency_code, c.minor_unit
      ORDER BY sr.currency_code ASC
    `, values);
    return rows.map(row => {
      const scale = 10 ** Number(row.minor_unit ?? 2);
      const count = Number(row.sale_count);
      const revenueMinor = Number(row.revenue_minor);
      const costMinor = Number(row.cost_minor);
      const extraExpenseMinor = Number(row.extra_expense_minor);
      if (![count, revenueMinor, costMinor, extraExpenseMinor].every(Number.isSafeInteger)) {
        throw new RangeError("Sales summary exceeds safe numeric precision");
      }
      const revenue = revenueMinor / scale;
      const cost = costMinor / scale;
      const extraExpenses = extraExpenseMinor / scale;
      const grossProfit = revenue - cost;
      return {
        currencyCode: String(row.currency_code),
        count,
        revenue,
        cost,
        grossProfit,
        extraExpenses,
        netProfit: grossProfit - extraExpenses,
      };
    });
  }

  async deleteSaleRecord(saleId) {
    const result = await this.queryRun("DELETE FROM sales_records WHERE id = ?", [String(saleId)]);
    return Number(result?.meta?.changes ?? 0) > 0;
  }

}
