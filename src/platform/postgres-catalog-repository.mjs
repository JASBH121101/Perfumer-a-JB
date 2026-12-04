import { normalizeStorefrontSettings } from "../domain/storefront-settings.mjs";
import { DEFAULT_CATALOG_SETTINGS, normalizeCatalogSettings, normalizeStockLowThreshold } from "../domain/catalog-settings.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../domain/currency-settings.mjs";
import {
  parseJson,
  asBoolean,
} from "./postgres-catalog-mappers.mjs";
import {
  getProductRows as getProductRowsOperation,
  getPublicCatalogPage as getPublicCatalogPageOperation,
  listPublicAdvisorProducts as listPublicAdvisorProductsOperation,
  getPublicProductBySlug as getPublicProductBySlugOperation,
  listProducts as listProductsOperation,
  getProduct as getProductOperation,
  saveProduct as saveProductOperation,
} from "./postgres-catalog-operations.mjs";
import {
  saveSale as saveSaleOperation,
  saveSaleOrder as saveSaleOrderOperation,
  saveCreditPayment as saveCreditPaymentOperation,
  saveCreditPayments as saveCreditPaymentsOperation,
  listSaleOrderPayments as listSaleOrderPaymentsOperation,
  getSaleOrder as getSaleOrderOperation,
  listSaleOrders as listSaleOrdersOperation,
  getCreditSummary as getCreditSummaryOperation,
  listSales as listSalesOperation,
  getSalesSummary as getSalesSummaryOperation,
  deleteSale as deleteSaleOperation,
} from "./postgres-sales-operations.mjs";
import {
  getCashRegisterState as getCashRegisterStateOperation,
  openCashRegisterSession as openCashRegisterSessionOperation,
  closeCashRegisterSession as closeCashRegisterSessionOperation,
  createCashRegisterMovement as createCashRegisterMovementOperation,
  getFinancialReconciliation as getFinancialReconciliationOperation,
  listOperatingExpenses as listOperatingExpensesOperation,
  createOperatingExpense as createOperatingExpenseOperation,
  deleteOperatingExpense as deleteOperatingExpenseOperation,
} from "./postgres-finance-operations.mjs";
import {
  listSuppliers as listSuppliersOperation,
  saveSupplier as saveSupplierOperation,
  setSupplierActive as setSupplierActiveOperation,
  listPurchases as listPurchasesOperation,
  listPurchasePayments as listPurchasePaymentsOperation,
  getSupplierProfile as getSupplierProfileOperation,
  createPurchaseOrder as createPurchaseOrderOperation,
  receivePurchaseOrder as receivePurchaseOrderOperation,
  registerPurchasePayment as registerPurchasePaymentOperation,
} from "./postgres-procurement-operations.mjs";
import {
  getInventoryIntelligence as getInventoryIntelligenceOperation,
  getInventoryRotation as getInventoryRotationOperation,
  listStockMovements as listStockMovementsOperation,
} from "./postgres-inventory-operations.mjs";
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
    let storefront = normalizeStorefrontSettings();
    if (values.storefront) {
      try {
        storefront = normalizeStorefrontSettings(JSON.parse(values.storefront));
      } catch {
        // A malformed optional presentation setting must never take the public catalogue offline.
      }
    }
    let stockLowThreshold = DEFAULT_CATALOG_SETTINGS.stockLowThreshold;
    try {
      stockLowThreshold = normalizeStockLowThreshold(values.stockLowThreshold ?? stockLowThreshold);
    } catch {
      // An invalid legacy preference must not break the Admin bootstrap.
    }
    return {
      primaryCurrency: values.primaryCurrency || "USD",
      photosEnabled: values.photosEnabled !== "false",
      stockLowThreshold,
      businessName: values.businessName || "Perfumería JB",
      locale: values.locale || "es",
      storefront,
    };
  }

  async getCurrencySettings() {
    const [rows,enabledCurrencies]=await Promise.all([this.queryAll("SELECT setting_key, setting_value FROM business_settings"),this.listEnabledCurrencies()]);
    const values=Object.fromEntries(rows.map(row=>[row.setting_key,row.setting_value]));
    try{return normalizeCurrencySettings(values.currencySettings?JSON.parse(values.currencySettings):DEFAULT_CURRENCY_SETTINGS,{enabledCurrencies});}
    catch{return normalizeCurrencySettings(DEFAULT_CURRENCY_SETTINGS,{enabledCurrencies});}
  }
  async saveCurrencySettings(settings) {
    const enabledCurrencies=await this.listEnabledCurrencies();
    const normalized=normalizeCurrencySettings(settings,{enabledCurrencies});
    await this.queryRun("INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",["currencySettings",JSON.stringify(normalized)]);
    return normalized;
  }
  async saveStorefrontSettings(settings) {
    const normalized = normalizeStorefrontSettings(settings);
    await this.queryRun(
      "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ["storefront", JSON.stringify(normalized)],
    );
    return normalized;
  }

  async saveCatalogSettings(settings) {
    const enabledCurrencies = await this.listEnabledCurrencies();
    const normalized = normalizeCatalogSettings(settings, { enabledCurrencies });
    await this.db.batch([
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ).bind("primaryCurrency", normalized.primaryCurrency),
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ).bind("photosEnabled", String(normalized.photosEnabled)),
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ).bind("stockLowThreshold", String(normalized.stockLowThreshold)),
    ]);
    return normalized;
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
    return getProductRowsOperation.apply(this, arguments);
  }


  /**
   * Public catalogue query: filter, count and paginate in PostgreSQL so the
   * Worker does not hydrate the complete inventory for a storefront page.
   */
  async getPublicCatalogPage({ filters = {}, pageSize = 12, searchableKeysByCategory = {} } = {}) {
    return getPublicCatalogPageOperation.apply(this, arguments);
  }

  /**
   * Advisor reads only visible, non-set inventory. This preserves advisor
   * matching semantics while avoiding drafts and products in disabled categories.
   */
  async listPublicAdvisorProducts() {
    return listPublicAdvisorProductsOperation.apply(this, arguments);
  }

  async getPublicProductBySlug(slug) {
    return getPublicProductBySlugOperation.apply(this, arguments);
  }

  async listProducts() {
    return listProductsOperation.apply(this, arguments);
  }

  async getProduct(productId) {
    return getProductOperation.apply(this, arguments);
  }

  async saveProduct(product) {
    return saveProductOperation.apply(this, arguments);
  }

  async saveSale(sale) {
    return saveSaleOperation.apply(this, arguments);
  }


  async saveSaleOrder(order) {
    return saveSaleOrderOperation.apply(this, arguments);
  }

  async saveCreditPayment(payment) {
    return saveCreditPaymentOperation.apply(this, arguments);
  }

  async saveCreditPayments(payments) {
    return saveCreditPaymentsOperation.apply(this, arguments);
  }

  async listSaleOrderPayments(orderId) {
    return listSaleOrderPaymentsOperation.apply(this, arguments);
  }

  async getSaleOrder(orderId) {
    return getSaleOrderOperation.apply(this, arguments);
  }

  async listSaleOrders({ paymentType = null, orderId = null, customerId = null, limit = 100 } = {}) {
    return listSaleOrdersOperation.apply(this, arguments);
  }

  async getCreditSummary() {
    return getCreditSummaryOperation.apply(this, arguments);
  }

  async listSales() {
    return listSalesOperation.apply(this, arguments);
  }

  async getSalesSummary({ from = null, to = null } = {}) {
    return getSalesSummaryOperation.apply(this, arguments);
  }

  async getCashRegisterState() {
    return getCashRegisterStateOperation.apply(this, arguments);
  }

  async openCashRegisterSession(session) {
    return openCashRegisterSessionOperation.apply(this, arguments);
  }

  async closeCashRegisterSession({ id, closingBalances, note = "" } = {}) {
    return closeCashRegisterSessionOperation.apply(this, arguments);
  }

  async createCashRegisterMovement(movement) {
    return createCashRegisterMovementOperation.apply(this, arguments);
  }

  async getFinancialReconciliation({ from = null, to = null } = {}) {
    return getFinancialReconciliationOperation.apply(this, arguments);
  }

  async deleteSale(saleId) {
    return deleteSaleOperation.apply(this, arguments);
  }

  async listOperatingExpenses({ from = null, to = null, limit = 100 } = {}) {
    return listOperatingExpensesOperation.apply(this, arguments);
  }

  async createOperatingExpense(expense) {
    return createOperatingExpenseOperation.apply(this, arguments);
  }

  async deleteOperatingExpense(expenseId) {
    return deleteOperatingExpenseOperation.apply(this, arguments);
  }

  async listSuppliers() {
    return listSuppliersOperation.apply(this, arguments);
  }

  async saveSupplier(supplier) {
    return saveSupplierOperation.apply(this, arguments);
  }

  async setSupplierActive(supplierId, isActive) {
    return setSupplierActiveOperation.apply(this, arguments);
  }

  async listPurchases({ supplierId = null, limit = 100 } = {}) {
    return listPurchasesOperation.apply(this, arguments);
  }

  async listPurchasePayments(orderId) {
    return listPurchasePaymentsOperation.apply(this, arguments);
  }

  async getSupplierProfile(supplierId) {
    return getSupplierProfileOperation.apply(this, arguments);
  }

  async createPurchaseOrder(order) {
    return createPurchaseOrderOperation.apply(this, arguments);
  }

  async receivePurchaseOrder(orderId, receipt) {
    return receivePurchaseOrderOperation.apply(this, arguments);
  }

  async registerPurchasePayment(orderId, payment) {
    return registerPurchasePaymentOperation.apply(this, arguments);
  }

  async getInventoryIntelligence({ from = null, lowStockThreshold = 3 } = {}) {
    return getInventoryIntelligenceOperation.apply(this, arguments);
  }


  /**
   * Reconstructs each product's time-weighted average stock from the auditable
   * movement ledger, then divides stock-deducted units sold by that average.
   */
  async getInventoryRotation({ days = 30 } = {}) {
    return getInventoryRotationOperation.apply(this, arguments);
  }

  async listStockMovements({ limit = 50 } = {}) {
    return listStockMovementsOperation.apply(this, arguments);
  }

  async deleteProduct(productId) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH removed AS (
        DELETE FROM products WHERE id = ?
        RETURNING id, name, stock_quantity
      ),
      movement AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT ?, NULL, removed.name, 'product_removed', -removed.stock_quantity,
          removed.stock_quantity, 0, 'Existencias retiradas al eliminar el producto',
          removed.id, ?
        FROM removed
        WHERE removed.stock_quantity > 0
        RETURNING id
      )
      SELECT COUNT(*)::integer AS deleted_count FROM removed
    `, [
      String(productId),
      "stock-product-removed-" + globalThis.crypto.randomUUID(),
      now,
    ]);
    return Number(row?.deleted_count ?? 0) > 0;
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


  async listCustomers() {
    const rows = await this.queryAll(
      `SELECT id, full_name, phone, email, notes, is_active, created_at, updated_at
       FROM customers
       ORDER BY is_active DESC, lower(full_name) ASC, id ASC`,
    );
    return rows.map(row => ({
      id: String(row.id),
      fullName: String(row.full_name ?? ""),
      phone: String(row.phone ?? ""),
      email: String(row.email ?? ""),
      notes: String(row.notes ?? ""),
      isActive: asBoolean(row.is_active),
      createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? ""),
    }));
  }

  async saveCustomer(customer) {
    if (!customer || !customer.id || !customer.fullName) {
      throw new TypeError("A validated customer record is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(`
      INSERT INTO customers
        (id, full_name, phone, email, notes, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        full_name = excluded.full_name,
        phone = excluded.phone,
        email = excluded.email,
        notes = excluded.notes,
        is_active = excluded.is_active,
        updated_at = excluded.updated_at
    `, [
      String(customer.id), String(customer.fullName), String(customer.phone ?? ""),
      String(customer.email ?? ""), String(customer.notes ?? ""),
      customer.isActive === false ? 0 : 1, now, now,
    ]);
    return (await this.listCustomers()).find(item => item.id === String(customer.id)) ?? null;
  }

  async setCustomerActive(customerId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("Customer active state must be boolean");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(
      "UPDATE customers SET is_active = ?, updated_at = ? WHERE id = ?",
      [isActive ? 1 : 0, now, String(customerId)],
    );
    return (await this.listCustomers()).find(item => item.id === String(customerId)) ?? null;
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
}

