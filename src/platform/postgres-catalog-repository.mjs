import { normalizeStorefrontSettings } from "../domain/storefront-settings.mjs";
import { DEFAULT_CATALOG_SETTINGS, normalizeCatalogSettings, normalizeStockLowThreshold, normalizeFragrancePriceRanges } from "../domain/catalog-settings.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../domain/currency-settings.mjs";
import { normalizeProductTemplateDefinition } from "../domain/product-template-registry.mjs";
import { normalizeCatalogDepartmentId } from "../domain/catalog-departments.mjs";
import { generateCustomerCode } from "../domain/customer-codes.mjs";
import { normalizeProductPromotions } from "../domain/product-promotions.mjs";
import { parseJson, asBoolean } from "./postgres-catalog-mappers.mjs";
import * as catalogOperations from "./postgres-catalog-operations.mjs";
import * as salesOperations from "./postgres-sales-operations.mjs";
import * as financeOperations from "./postgres-finance-operations.mjs";
import * as operatingExpenseOperations from "./postgres-operating-expense-operations.mjs";
import * as procurementOperations from "./postgres-procurement-operations.mjs";
import * as inventoryOperations from "./postgres-inventory-operations.mjs";
/**
 * Neon PostgreSQL persistence adapter for the existing NEXORA Admin/Site contracts.
 * All external values are supplied as prepared-statement bindings.
 */
export class PostgresCatalogRepository {
  constructor(database, { clock = () => new Date(), customerCodeFactory = generateCustomerCode } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.customerCodeFactory = customerCodeFactory;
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
    let fragrancePriceRanges = DEFAULT_CATALOG_SETTINGS.fragrancePriceRanges;
    try {
      fragrancePriceRanges = normalizeFragrancePriceRanges(values.fragrancePriceRanges ? JSON.parse(values.fragrancePriceRanges) : fragrancePriceRanges);
    } catch {
      // Invalid optional price guidance must not make the public catalogue unavailable.
    }
    let productPromotions = [];
    try {
      productPromotions = normalizeProductPromotions(values.productPromotions ? JSON.parse(values.productPromotions) : []);
    } catch {
      // Invalid optional promotions must not make the public catalogue unavailable.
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
      productPromotions,
      catalogFacetVisibility: ["auto", "show", "hide"].includes(values.catalogFacetVisibility)
        ? values.catalogFacetVisibility : DEFAULT_CATALOG_SETTINGS.catalogFacetVisibility,
      fragrancePriceRanges,
      businessName: values.businessName || "Perfumería JB",
      locale: values.locale || "es",
      storefront,
    };
  }

  async saveProductPromotions(promotions) {
    const normalized = normalizeProductPromotions(promotions);
    await this.queryRun(
      "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ["productPromotions", JSON.stringify(normalized)],
    );
    return normalized;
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
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ).bind("catalogFacetVisibility", normalized.catalogFacetVisibility),
      this.db.prepare(
        "INSERT INTO business_settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
      ).bind("fragrancePriceRanges", JSON.stringify(normalized.fragrancePriceRanges)),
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
      "SELECT id, name, slug, template_id, department_id, parent_category_id, is_active, sort_order FROM catalog_categories ORDER BY sort_order ASC, lower(name) ASC",
    );
    return rows.map(row => ({
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      templateId: row.template_id ?? null,
      departmentId: normalizeCatalogDepartmentId(row.department_id ?? null),
      parentCategoryId: row.parent_category_id == null ? null : String(row.parent_category_id),
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0),
    }));
  }

  async listProductTemplates() {
    const rows = await this.queryAll(
      `SELECT id, name, version, product_types_json, groups_json, is_active, is_system
       FROM product_templates
       ORDER BY is_system DESC, lower(name) ASC, id ASC`,
    );
    return rows.map(row => ({
      id: String(row.id),
      name: String(row.name),
      version: Number(row.version ?? 1),
      productTypes: parseJson(row.product_types_json, [], "template product types"),
      groups: parseJson(row.groups_json, [], "template groups"),
      isActive: asBoolean(row.is_active),
      isSystem: asBoolean(row.is_system),
    }));
  }

  async saveProductTemplate(input) {
    const template = normalizeProductTemplateDefinition(input);
    const existing = await this.queryFirst(
      "SELECT is_system FROM product_templates WHERE id = ?",
      [template.id],
    );
    if (existing && asBoolean(existing.is_system)) {
      throw new TypeError("System product templates are read-only");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(
      `INSERT INTO product_templates
         (id, name, version, product_types_json, groups_json, is_active, is_system, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         version = excluded.version,
         product_types_json = excluded.product_types_json,
         groups_json = excluded.groups_json,
         is_active = excluded.is_active,
         updated_at = excluded.updated_at
       WHERE product_templates.is_system = 0`,
      [
        template.id,
        template.name,
        template.version,
        JSON.stringify(template.productTypes),
        JSON.stringify(template.groups),
        input.isActive === false ? 0 : 1,
        now,
        now,
      ],
    );
    return (await this.listProductTemplates()).find(item => item.id === template.id) ?? null;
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

  async getProductRows(...args) {
    return catalogOperations.getProductRows.apply(this, args);
  }
  async getPublicProductsByIds(...args) {
    return catalogOperations.getPublicProductsByIds.apply(this, args);
  }
  async getPublicCatalogPage(...args) {
    return catalogOperations.getPublicCatalogPage.apply(this, args);
  }
  async listPublicAdvisorProducts(...args) {
    return catalogOperations.listPublicAdvisorProducts.apply(this, args);
  }
  async getPublicProductBySlug(...args) {
    return catalogOperations.getPublicProductBySlug.apply(this, args);
  }
  async listProducts(...args) {
    return catalogOperations.listProducts.apply(this, args);
  }
  async getProduct(...args) {
    return catalogOperations.getProduct.apply(this, args);
  }
  async saveProduct(...args) {
    return catalogOperations.saveProduct.apply(this, args);
  }
  async saveSale(...args) {
    return salesOperations.saveSale.apply(this, args);
  }
  async saveSaleOrder(...args) {
    return salesOperations.saveSaleOrder.apply(this, args);
  }
  async saveCreditAdjustment(...args) {
    return salesOperations.saveCreditAdjustment.apply(this, args);
  }
  async listSaleOrderAdjustments(...args) {
    return salesOperations.listSaleOrderAdjustments.apply(this, args);
  }
  async saveCreditPayment(...args) {
    return salesOperations.saveCreditPayment.apply(this, args);
  }
  async saveCreditPayments(...args) {
    return salesOperations.saveCreditPayments.apply(this, args);
  }
  async listSaleOrderPayments(...args) {
    return salesOperations.listSaleOrderPayments.apply(this, args);
  }
  async getSaleOrder(...args) {
    return salesOperations.getSaleOrder.apply(this, args);
  }
  async listSaleOrders(...args) {
    return salesOperations.listSaleOrders.apply(this, args);
  }
  async getCreditSummary(...args) {
    return salesOperations.getCreditSummary.apply(this, args);
  }
  async listSales(...args) {
    return salesOperations.listSales.apply(this, args);
  }
  async getSalesSummary(...args) {
    return salesOperations.getSalesSummary.apply(this, args);
  }
  async getCashRegisterState(...args) {
    return financeOperations.getCashRegisterState.apply(this, args);
  }
  async openCashRegisterSession(...args) {
    return financeOperations.openCashRegisterSession.apply(this, args);
  }
  async closeCashRegisterSession(...args) {
    return financeOperations.closeCashRegisterSession.apply(this, args);
  }
  async createCashRegisterMovement(...args) {
    return financeOperations.createCashRegisterMovement.apply(this, args);
  }
  async getFinancialReconciliation(...args) {
    return financeOperations.getFinancialReconciliation.apply(this, args);
  }
  async deleteSale(...args) {
    return salesOperations.deleteSale.apply(this, args);
  }
  async listOperatingExpenses(...args) {
    return operatingExpenseOperations.listOperatingExpenses.apply(this, args);
  }
  async createOperatingExpense(...args) {
    return operatingExpenseOperations.createOperatingExpense.apply(this, args);
  }
  async registerOperatingExpensePayment(...args) {
    return operatingExpenseOperations.registerOperatingExpensePayment.apply(this, args);
  }
  async deleteOperatingExpense(...args) {
    return operatingExpenseOperations.deleteOperatingExpense.apply(this, args);
  }
  async listSuppliers(...args) {
    return procurementOperations.listSuppliers.apply(this, args);
  }
  async saveSupplier(...args) {
    return procurementOperations.saveSupplier.apply(this, args);
  }
  async setSupplierActive(...args) {
    return procurementOperations.setSupplierActive.apply(this, args);
  }
  async listPurchases(...args) {
    return procurementOperations.listPurchases.apply(this, args);
  }
  async listPurchasePayments(...args) {
    return procurementOperations.listPurchasePayments.apply(this, args);
  }
  async getSupplierProfile(...args) {
    return procurementOperations.getSupplierProfile.apply(this, args);
  }
  async createPurchaseOrder(...args) {
    return procurementOperations.createPurchaseOrder.apply(this, args);
  }
  async receivePurchaseOrder(...args) {
    return procurementOperations.receivePurchaseOrder.apply(this, args);
  }
  async registerPurchasePayment(...args) {
    return procurementOperations.registerPurchasePayment.apply(this, args);
  }
  async getInventoryIntelligence(...args) {
    return inventoryOperations.getInventoryIntelligence.apply(this, args);
  }
  async getInventoryRotation(...args) {
    return inventoryOperations.getInventoryRotation.apply(this, args);
  }
  async listStockMovements(...args) {
    return inventoryOperations.listStockMovements.apply(this, args);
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
      INSERT INTO catalog_categories (id, name, slug, template_id, department_id, parent_category_id, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        template_id = excluded.template_id,
        department_id = excluded.department_id,
        parent_category_id = excluded.parent_category_id,
        is_active = excluded.is_active,
        sort_order = excluded.sort_order
    `, [
      String(category.id),
      String(category.name),
      String(category.slug),
      String(category.templateId ?? "general-products"),
      normalizeCatalogDepartmentId(category.departmentId),
      category.parentCategoryId == null ? null : String(category.parentCategoryId),
      category.isActive === false ? 0 : 1,
      Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
    ]);
    return this.listCategories().then(items => items.find(item => item.id === String(category.id)) ?? null);
  }

  async getCategory(categoryId) {
    const row = await this.queryFirst(
      "SELECT id, name, slug, template_id, department_id, parent_category_id, is_active, sort_order FROM catalog_categories WHERE id = ?",
      [String(categoryId)],
    );
    if (!row) return null;
    return {
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      templateId: row.template_id ?? null,
      departmentId: normalizeCatalogDepartmentId(row.department_id ?? null),
      parentCategoryId: row.parent_category_id == null ? null : String(row.parent_category_id),
      isActive: asBoolean(row.is_active),
      sortOrder: Number(row.sort_order ?? 0),
    };
  }


  async listCustomers() {
    const rows = await this.queryAll(
      `SELECT c.id, c.full_name, c.phone, c.email, c.notes, c.is_active,
         c.customer_code, c.created_at, c.updated_at,
         (SELECT MAX(so.sold_at) FROM sales_orders so WHERE so.customer_id = c.id) AS last_purchase_at
       FROM customers c
       ORDER BY c.is_active DESC, lower(c.full_name) ASC, c.id ASC`,
    );
    return rows.map(row => ({
      id: String(row.id),
      fullName: String(row.full_name ?? ""),
      phone: String(row.phone ?? ""),
      email: String(row.email ?? ""),
      notes: String(row.notes ?? ""),
      customerCode: String(row.customer_code ?? ""),
      lastPurchaseAt: row.last_purchase_at == null ? null : String(row.last_purchase_at),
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
    const id = String(customer.id);
    const existing = await this.queryFirst(
      "SELECT id, customer_code FROM customers WHERE id = ?",
      [id],
    );
    const values = [
      String(customer.fullName), String(customer.phone ?? ""),
      String(customer.email ?? ""), String(customer.notes ?? ""),
      customer.isActive === false ? 0 : 1, now,
    ];

    if (existing) {
      // Customer codes are immutable: profile edits never replace or release them.
      await this.queryRun(`
        UPDATE customers SET
          full_name = ?, phone = ?, email = ?, notes = ?, is_active = ?, updated_at = ?
        WHERE id = ?
      `, [...values, id]);
    } else {
      let inserted = false;
      for (let attempt = 0; attempt < 25 && !inserted; attempt += 1) {
        const code = String(this.customerCodeFactory()).toUpperCase();
        if (!/^JB-[0-9]{6}$/u.test(code)) {
          throw new TypeError("El generador produjo un código de cliente inválido.");
        }
        try {
          await this.db.batch([
            this.db.prepare(`
              INSERT INTO customers
                (id, full_name, phone, email, notes, is_active, customer_code, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).bind(id, ...values.slice(0, 5), code, now, now),
            this.db.prepare(`
              INSERT INTO customer_code_registry (customer_code, customer_id, assigned_at)
              VALUES (?, ?, ?)
            `).bind(code, id, now),
          ]);
          inserted = true;
        } catch (error) {
          // If the connection failed after a transaction committed, recognize the
          // already-created customer instead of retrying with a second code.
          const createdCustomer = await this.queryFirst(
            "SELECT id FROM customers WHERE id = ?",
            [id],
          );
          if (createdCustomer) {
            inserted = true;
            break;
          }
          const collision = await this.queryFirst(
            `SELECT customer_code FROM customers WHERE customer_code = ?
             UNION ALL
             SELECT customer_code FROM customer_code_registry WHERE customer_code = ?
             LIMIT 1`,
            [code, code],
          );
          if (!collision) throw error;
        }
      }
      if (!inserted) {
        throw new Error("No fue posible generar un código único para el cliente. Intentá nuevamente.");
      }
    }

    return (await this.listCustomers()).find(item => item.id === id) ?? null;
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
