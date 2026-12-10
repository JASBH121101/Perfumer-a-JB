import { InventoryStockConflictError } from "../domain/inventory-errors.mjs";
import { normalizeStorefrontSettings } from "../domain/storefront-settings.mjs";
import { DEFAULT_CATALOG_SETTINGS, normalizeCatalogSettings, normalizeStockLowThreshold } from "../domain/catalog-settings.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../domain/currency-settings.mjs";
import { calculateInventoryRotationMetrics } from "../domain/inventory-rotation.mjs";
import { calculateInventoryReplenishment } from "../domain/inventory-replenishment.mjs";
import { normalizeProductTemplateDefinition } from "../domain/product-template-registry.mjs";
import { normalizeCatalogDepartmentId } from "../domain/catalog-departments.mjs";
const PRODUCT_SELECT = `
  SELECT
    p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id,
    p.product_type, p.description, p.status, p.is_featured, p.sort_order,
    p.attributes_json, p.images_json, p.tags_json, p.created_at, p.updated_at,
    p.stock_quantity, p.purchase_cost_minor, p.purchase_cost_currency_code,
    purchase_currency.minor_unit AS purchase_cost_minor_unit,
    pp.currency_code, pp.amount_minor, c.minor_unit
  FROM products p
  LEFT JOIN currencies purchase_currency ON purchase_currency.code = p.purchase_cost_currency_code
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

function normalizeCatalogText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
}

function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/gu, match => "\\" + match);
}

function slugifyCatalogSegment(value) {
  return normalizeCatalogText(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}

function publicSegmentFromRows(row) {
  const classification = String(row.classification ?? "").trim();
  const family = String(row.commercial_family ?? "").trim();
  const normalizedClassification = normalizeCatalogText(classification);
  if (normalizedClassification === "inspiracion") {
    return { id: "classification:inspiracion", label: "Inspiraciones" };
  }
  if (family) return { id: "family:" + slugifyCatalogSegment(family), label: family };
  if (!classification) return null;
  const label = normalizedClassification === "original" ? "Originales"
    : normalizedClassification === "generico" ? "Genéricos"
    : classification;
  return { id: "classification:" + slugifyCatalogSegment(classification), label };
}

function publicClassificationFromRows(row) {
  const normalized = normalizeCatalogText(row.classification ?? "");
  if (normalized === "inspiracion") return { id: "classification:inspiracion", label: "Inspiraciones" };
  if (normalized === "original") return { id: "classification:original", label: "Originales" };
  return null;
}

const PUBLIC_CLASSIFICATION_SQL = (() => {
  const classification = "COALESCE(p.attributes_json::jsonb ->> 'classification', '')";
  const normalize = expression => `translate(lower(trim(${expression})), 'áéíóúüñ', 'aeiouun')`;
  return `CASE
    WHEN ${normalize(classification)} = 'inspiracion' THEN 'classification:inspiracion'
    WHEN ${normalize(classification)} = 'original' THEN 'classification:original'
    ELSE ''
  END`;
})();

const PUBLIC_FAMILY_SQL = (() => {
  const normalize = expression => `translate(lower(trim(${expression})), 'áéíóúüñ', 'aeiouun')`;
  const slug = expression => `trim(both '-' from regexp_replace(${normalize(expression)}, '[^a-z0-9]+', '-', 'g'))`;
  const family = "COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '')";
  return `CASE WHEN trim(${family}) <> '' THEN 'family:' || ${slug(family)} ELSE '' END`;
})();

const PUBLIC_SEGMENT_SQL = (() => {
  const normalize = expression => `translate(lower(trim(${expression})), 'áéíóúüñ', 'aeiouun')`;
  const slug = expression => `trim(both '-' from regexp_replace(${normalize(expression)}, '[^a-z0-9]+', '-', 'g'))`;
  const classification = "COALESCE(p.attributes_json::jsonb ->> 'classification', '')";
  const family = "COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '')";
  return `CASE
    WHEN ${normalize(classification)} = 'inspiracion' THEN 'classification:inspiracion'
    WHEN trim(${family}) <> '' THEN 'family:' || ${slug(family)}
    WHEN trim(${classification}) <> '' THEN 'classification:' || ${slug(classification)}
    ELSE ''
  END`;
})();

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
        purchaseCost: Number(row.purchase_cost_minor ?? 0) / (10 ** (Number.isInteger(row.purchase_cost_minor_unit) ? row.purchase_cost_minor_unit : 2)),
        purchaseCostCurrencyCode: row.purchase_cost_currency_code ?? "USD",
        stockQuantity: Number(row.stock_quantity ?? 0),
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
      "SELECT id, name, slug, template_id, department_id, is_active, sort_order FROM catalog_categories ORDER BY sort_order ASC, lower(name) ASC",
    );
    return rows.map(row => ({
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      templateId: row.template_id ?? null,
      departmentId: normalizeCatalogDepartmentId(row.department_id ?? null),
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

  async getProductRows(filter, values = []) {
    const sql = PRODUCT_SELECT.replace("/*FILTER*/", filter);
    const [rows, settings] = await Promise.all([
      this.queryAll(sql, values),
      this.getCatalogSettings(),
    ]);
    return groupProductRows(rows, settings.primaryCurrency);
  }


  /**
   * Public catalogue query: filter, count and paginate in PostgreSQL so the
   * Worker does not hydrate the complete inventory for a storefront page.
   */
  async getPublicCatalogPage({ filters = {}, pageSize = 12, searchableKeysByCategory = {} } = {}) {
    const query = String(filters.q ?? filters.search ?? "").trim();
    const categoryFilter = String(filters.category ?? "").trim();
    const segmentFilter = String(filters.segment ?? "").trim();
    const productTypeFilter = String(filters.productType ?? "").trim();
    const classificationFilter = String(filters.classification ?? "").trim();
    const familyFilter = String(filters.family ?? "").trim();
    const availabilityFilter = String(filters.availability ?? "").trim();
    if (query.length > 100) throw new TypeError("Search query must contain at most 100 characters");
    if (categoryFilter.length > 100) throw new TypeError("Category filter must contain at most 100 characters");
    if (segmentFilter.length > 100) throw new TypeError("Segment filter must contain at most 100 characters");
    if (productTypeFilter.length > 100) throw new TypeError("Product type filter must contain at most 100 characters");
    if (classificationFilter.length > 100) throw new TypeError("Classification filter must contain at most 100 characters");
    if (familyFilter.length > 100) throw new TypeError("Family filter must contain at most 100 characters");
    if (availabilityFilter && !["available", "on_order"].includes(availabilityFilter)) {
      throw new TypeError("Availability filter must be available or on_order");
    }

    const safePageSize = Math.max(1, Math.min(48, Number.isInteger(pageSize) ? pageSize : 12));
    const requestedPage = Number.isInteger(Number(filters.page)) && Number(filters.page) > 0
      ? Number(filters.page) : 1;

    const baseScope = `p.status IN ('active', 'published')
      AND (p.catalog_category_id IS NULL OR EXISTS (
        SELECT 1 FROM catalog_categories active_category
        WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
      ))`;

    const categoryRows = await this.queryAll(`
      SELECT DISTINCT p.catalog_category_id AS id
      FROM products p
      WHERE p.status IN ('active', 'published')
        AND p.catalog_category_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM catalog_categories active_category
          WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
        )
    `);
    const categoryIds = categoryRows.map(row => String(row.id));

    let categoryScope = baseScope;
    const categoryValues = [];
    if (categoryFilter) {
      const category = await this.queryFirst(
        "SELECT id FROM catalog_categories WHERE is_active = 1 AND (id = ? OR slug = ?) LIMIT 1",
        [categoryFilter, categoryFilter],
      );
      if (category?.id && categoryIds.includes(String(category.id))) {
        categoryScope += " AND p.catalog_category_id = ?";
        categoryValues.push(String(category.id));
      } else {
        categoryScope += " AND 1 = 0";
      }
    }

    if (Array.isArray(filters.departmentCategoryIds)) {
      const departmentCategoryIds = [...new Set(filters.departmentCategoryIds
        .filter(value => typeof value === "string" && value.length > 0 && value.length <= 160))];
      if (!departmentCategoryIds.length) {
        categoryScope += " AND 1 = 0";
      } else {
        categoryScope += " AND p.catalog_category_id IN (" + departmentCategoryIds.map(() => "?").join(", ") + ")";
        categoryValues.push(...departmentCategoryIds);
      }
    }
    if (Array.isArray(filters.productIds)) {
      const productIds = [...new Set(filters.productIds
        .filter(value => typeof value === "string" && value.length > 0 && value.length <= 160))].slice(0, 48);
      if (!productIds.length) {
        categoryScope += " AND 1 = 0";
      } else {
        categoryScope += " AND p.id IN (" + productIds.map(() => "?").join(", ") + ")";
        categoryValues.push(...productIds);
      }
    }

    const productTypeRows = await this.queryAll(`
      SELECT
        COALESCE(p.template_category_id, '') AS product_type,
        COUNT(DISTINCT p.id)::integer AS count
      FROM products p
      WHERE ${categoryScope}
      GROUP BY 1
    `, categoryValues);
    const productTypeCounts = new Map();
    for (const row of productTypeRows) {
      const id = String(row.product_type ?? "").trim();
      const count = Number(row.count ?? 0);
      if (!id || !Number.isSafeInteger(count) || count < 1) continue;
      productTypeCounts.set(id, (productTypeCounts.get(id) ?? 0) + count);
    }
    const productTypeOrder = ["perfumes", "body-mist", "sets", "decants"];
    const productTypes = [...productTypeCounts.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => {
        const ai = productTypeOrder.indexOf(a.id);
        const bi = productTypeOrder.indexOf(b.id);
        if (ai >= 0 || bi >= 0) {
          if (ai < 0) return 1;
          if (bi < 0) return -1;
          if (ai !== bi) return ai - bi;
        }
        return a.id.localeCompare(b.id, "es");
      });
    const selectedProductType = productTypes.find(item => item.id === productTypeFilter)?.id ?? "";

    const classificationRows = await this.queryAll(`
      SELECT
        COALESCE(p.attributes_json::jsonb ->> 'classification', '') AS classification,
        COUNT(DISTINCT p.id)::integer AS count
      FROM products p
      WHERE ${categoryScope}
      GROUP BY 1
    `, categoryValues);
    const classificationCounts = new Map();
    for (const row of classificationRows) {
      const classification = publicClassificationFromRows(row);
      const count = Number(row.count ?? 0);
      if (!classification || !Number.isSafeInteger(count) || count < 1) continue;
      const existing = classificationCounts.get(classification.id);
      if (existing) existing.count += count;
      else classificationCounts.set(classification.id, { ...classification, count });
    }
    const classificationOrder = ["classification:inspiracion", "classification:original"];
    const classifications = [...classificationCounts.values()]
      .sort((a, b) => classificationOrder.indexOf(a.id) - classificationOrder.indexOf(b.id));
    const selectedClassification = classifications.find(item => item.id === classificationFilter)?.id ?? "";

    const familyRows = await this.queryAll(`
      SELECT
        COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '') AS commercial_family,
        COUNT(DISTINCT p.id)::integer AS count
      FROM products p
      WHERE ${categoryScope}
      GROUP BY 1
    `, categoryValues);
    const familyCounts = new Map();
    for (const row of familyRows) {
      const label = String(row.commercial_family ?? "").trim();
      const id = "family:" + slugifyCatalogSegment(label);
      const count = Number(row.count ?? 0);
      if (!label || !id.slice("family:".length) || !Number.isSafeInteger(count) || count < 1) continue;
      const current = familyCounts.get(id);
      if (current) current.count += count;
      else familyCounts.set(id, { id, label, count });
    }
    const families = [...familyCounts.values()]
      .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
    const selectedFamily = families.length > 1
      ? (families.find(item => item.id === familyFilter)?.id ?? "")
      : "";

    const segmentRows = await this.queryAll(`
      SELECT
        COALESCE(p.attributes_json::jsonb ->> 'classification', '') AS classification,
        COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '') AS commercial_family,
        COUNT(DISTINCT p.id)::integer AS count
      FROM products p
      WHERE ${categoryScope}
      GROUP BY 1, 2
    `, categoryValues);

    const segmentMap = new Map();
    for (const row of segmentRows) {
      const segment = publicSegmentFromRows(row);
      if (!segment) continue;
      const current = segmentMap.get(segment.id);
      if (current) current.count += Number(row.count ?? 0);
      else segmentMap.set(segment.id, { ...segment, count: Number(row.count ?? 0) });
    }
    const segments = [...segmentMap.values()]
      .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
    const selectedSegment = segments.find(item => item.id === segmentFilter)?.id ?? "";

    let where = categoryScope;
    const values = [...categoryValues];
    if (selectedProductType) {
      where += " AND p.template_category_id = ?";
      values.push(selectedProductType);
    }
    if (selectedClassification) {
      where += " AND " + PUBLIC_CLASSIFICATION_SQL + " = ?";
      values.push(selectedClassification);
    }
    if (selectedFamily) {
      where += " AND " + PUBLIC_FAMILY_SQL + " = ?";
      values.push(selectedFamily);
    }
    if (selectedSegment) {
      where += " AND " + PUBLIC_SEGMENT_SQL + " = ?";
      values.push(selectedSegment);
    }
    if (availabilityFilter) {
      const explicitAvailability = "regexp_replace(translate(lower(btrim(COALESCE(p.attributes_json::jsonb ->> 'availability', ''))), 'áéíóúüñ', 'aeiouun'), '[[:space:]-]+', '_', 'g')";
      const availabilityMode = "lower(btrim(COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '')))";
      const availabilitySql = `CASE
        WHEN ${availabilityMode} = 'manual'
          OR (${availabilityMode} = '' AND ${explicitAvailability} IN ('on_order', 'bajo_pedido', 'por_encargo', 'pedido', 'out_of_stock', 'agotado', 'sin_stock', 'unavailable'))
        THEN CASE
          WHEN ${explicitAvailability} IN ('on_order', 'bajo_pedido', 'por_encargo', 'pedido') THEN 'on_order'
          WHEN ${explicitAvailability} IN ('out_of_stock', 'agotado', 'sin_stock', 'unavailable') THEN 'out_of_stock'
          WHEN ${explicitAvailability} IN ('available', 'disponible', 'in_stock', 'en_stock') AND p.stock_quantity = 0 THEN 'on_order'
          WHEN ${explicitAvailability} IN ('available', 'disponible', 'in_stock', 'en_stock') THEN 'available'
          ELSE 'unknown'
        END
        WHEN p.stock_quantity IS NOT NULL THEN CASE WHEN p.stock_quantity > 0 THEN 'available' ELSE 'on_order' END
        WHEN ${explicitAvailability} IN ('on_order', 'bajo_pedido', 'por_encargo', 'pedido') THEN 'on_order'
        WHEN ${explicitAvailability} IN ('out_of_stock', 'agotado', 'sin_stock', 'unavailable') THEN 'out_of_stock'
        WHEN ${explicitAvailability} IN ('available', 'disponible', 'in_stock', 'en_stock') OR ${explicitAvailability} = '' THEN 'available'
        ELSE 'unknown'
      END`;
      where += " AND (" + availabilitySql + ") = ?";
      values.push(availabilityFilter);
    }

    const normalizedQuery = normalizeCatalogText(query);
    if (normalizedQuery) {
      const pattern = "%" + escapeLikePattern(normalizedQuery) + "%";
      const searchable = [
        "translate(lower(COALESCE(p.name, '')), 'áéíóúüñ', 'aeiouun') LIKE ? ESCAPE E'\\\\'",
        "translate(lower(COALESCE(p.description, '')), 'áéíóúüñ', 'aeiouun') LIKE ? ESCAPE E'\\\\'",
      ];
      const searchValues = [pattern, pattern];
      for (const [templateCategory, rawKeys] of Object.entries(searchableKeysByCategory)) {
        const keys = Array.isArray(rawKeys)
          ? [...new Set(rawKeys.filter(key => typeof key === "string" && key.length <= 100))]
          : [];
        for (const key of keys) {
          searchable.push("(p.template_category_id = ? AND translate(lower(COALESCE(p.attributes_json::jsonb ->> ?, '')), 'áéíóúüñ', 'aeiouun') LIKE ? ESCAPE E'\\\\')");
          searchValues.push(templateCategory, key, pattern);
        }
      }
      where += " AND (" + searchable.join(" OR ") + ")";
      values.push(...searchValues);
    }

    const totalRow = await this.queryFirst(
      "SELECT COUNT(*)::integer AS total FROM products p WHERE " + where,
      values,
    );
    const total = Number(totalRow?.total ?? 0);
    const pages = Math.max(1, Math.ceil(total / safePageSize));
    const page = Math.min(requestedPage, pages);
    const offset = (page - 1) * safePageSize;

    const pageRowsSql = `
      WITH page_ids AS (
        SELECT p.id
        FROM products p
        WHERE ${where}
        ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC
        LIMIT ? OFFSET ?
      )
      SELECT
        p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id,
        p.product_type, p.description, p.status, p.is_featured, p.sort_order, p.stock_quantity,
        p.attributes_json, p.images_json, p.tags_json, p.created_at, p.updated_at,
        pp.currency_code, pp.amount_minor, c.minor_unit
      FROM page_ids page
      INNER JOIN products p ON p.id = page.id
      LEFT JOIN product_prices pp ON pp.product_id = p.id
      LEFT JOIN currencies c ON c.code = pp.currency_code
      ORDER BY p.is_featured DESC, p.sort_order ASC, lower(p.name) ASC, pp.currency_code ASC
    `;
    const [rows, settings] = await Promise.all([
      this.queryAll(pageRowsSql, [...values, safePageSize, offset]),
      this.getCatalogSettings(),
    ]);

    return {
      products: groupProductRows(rows, settings.primaryCurrency),
      total,
      page,
      pageSize: safePageSize,
      pages,
      categoryIds,
      productTypes,
      selectedProductType,
      classifications,
      selectedClassification,
      families,
      selectedFamily,
      segments,
      selectedSegment,
      search: query,
    };
  }

  /**
   * Advisor reads only visible, non-set inventory. This preserves advisor
   * matching semantics while avoiding drafts and products in disabled categories.
   */
  async listPublicAdvisorProducts() {
    return this.getProductRows(`p.status IN ('active', 'published')
      AND COALESCE(p.product_type, '') <> 'perfume_set'
      AND (p.catalog_category_id IS NULL OR EXISTS (
        SELECT 1 FROM catalog_categories active_category
        WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
      ))`);
  }

  async getPublicProductBySlug(slug) {
    if (typeof slug !== "string" || !slug.trim() || slug.length > 160) return null;
    const rows = await this.getProductRows(
      `p.slug = ? AND p.status IN ('active', 'published')
       AND (p.catalog_category_id IS NULL OR EXISTS (
         SELECT 1 FROM catalog_categories active_category
         WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
       ))`,
      [slug],
    );
    return rows[0] ?? null;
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
    const purchaseCostCurrencyCode = String(product.purchaseCostCurrencyCode ?? product.price?.currency ?? Object.keys(prices)[0] ?? "");
    const purchaseCostMinor = amountMinor(purchaseCostCurrencyCode, product.purchaseCost);
    const stockQuantity = Number(product.stockQuantity ?? 0);
    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000) {
      throw new TypeError("Stock quantity must be an integer between 0 and 1000000");
    }
    const movementId = "stock-" + globalThis.crypto.randomUUID();
    const movementReason = String(product.stockMovementReason ?? "").trim();
    if (movementReason.length > 180) {
      throw new TypeError("Stock movement reason must contain at most 180 characters");
    }
    const statements = [
      this.db.prepare(`
        WITH previous AS MATERIALIZED (
          SELECT id, stock_quantity FROM products WHERE id = ?
        ),
        upserted AS (
          INSERT INTO products (
          id, sku, name, slug, template_category_id, catalog_category_id,
          product_type, description, status, is_featured, sort_order,
          attributes_json, images_json, tags_json, purchase_cost_minor,
          purchase_cost_currency_code, stock_quantity, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          purchase_cost_minor = excluded.purchase_cost_minor,
          purchase_cost_currency_code = excluded.purchase_cost_currency_code,
          stock_quantity = excluded.stock_quantity,
          updated_at = excluded.updated_at
          RETURNING id, name, stock_quantity
        ),
        movement AS (
          INSERT INTO inventory_stock_movements
            (id, product_id, product_name, movement_type, quantity_change,
             quantity_before, quantity_after, reason, reference_id, created_at)
          SELECT ?, upserted.id, upserted.name,
            CASE WHEN previous.id IS NULL THEN 'initial' ELSE 'adjustment' END,
            upserted.stock_quantity - COALESCE(previous.stock_quantity, 0),
            COALESCE(previous.stock_quantity, 0), upserted.stock_quantity,
            CASE WHEN previous.id IS NULL
              THEN COALESCE(NULLIF(?, ''), 'Stock inicial registrado')
              ELSE COALESCE(NULLIF(?, ''), 'Ajuste manual desde la ficha del producto')
            END,
            upserted.id, ?
          FROM upserted
          LEFT JOIN previous ON previous.id = upserted.id
          WHERE upserted.stock_quantity <> COALESCE(previous.stock_quantity, 0)
          RETURNING id
        )
        SELECT id FROM upserted
      `).bind(
        String(product.id),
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
        purchaseCostMinor,
        purchaseCostCurrencyCode,
        stockQuantity,
        product.createdAt ?? now,
        now,
        movementId,
        movementReason,
        movementReason,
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

  async saveSale(sale) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const values = [
      sale.id, sale.productId, sale.productName, sale.quantity, sale.currency,
      sale.unitSaleMinor, sale.unitCostMinor, sale.extraExpenseMinor, sale.soldAt, sale.notes, now,
    ];
    if (sale.stockDeducted) {
      const inserted = await this.db.prepare(`
        WITH updated AS (
          UPDATE products
          SET stock_quantity = stock_quantity - ?,
            attributes_json = CASE
              WHEN COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
                OR (COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = ''
                  AND COALESCE(attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
              THEN attributes_json
              ELSE jsonb_set(jsonb_set(COALESCE(attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
                to_jsonb(CASE WHEN stock_quantity - ? > 0 THEN 'available' ELSE 'on_order' END), true)::text
            END
          WHERE id = ? AND stock_quantity >= ?
          RETURNING id, name, stock_quantity
        ),
        inserted AS (
          INSERT INTO sales
            (id, product_id, product_name, quantity, currency_code, unit_sale_minor,
             unit_cost_minor, extra_expense_minor, sold_at, notes, created_at, stock_deducted)
          SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1
          FROM updated
          RETURNING id, product_id, quantity
        ),
        movement AS (
          INSERT INTO inventory_stock_movements
            (id, product_id, product_name, movement_type, quantity_change,
             quantity_before, quantity_after, reason, reference_id, created_at)
          SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
            updated.stock_quantity + inserted.quantity, updated.stock_quantity,
            'Salida por venta registrada', inserted.id, ?
          FROM updated
          JOIN inserted ON inserted.product_id = updated.id
          RETURNING id
        )
        SELECT id FROM inserted
      `).bind(
        sale.quantity, sale.quantity, sale.productId, sale.quantity, ...values,
        "stock-sale-" + sale.id, now,
      ).first();
      if (!inserted) throw new InventoryStockConflictError();
    } else {
      await this.queryRun(`INSERT INTO sales
        (id, product_id, product_name, quantity, currency_code, unit_sale_minor, unit_cost_minor,
         extra_expense_minor, sold_at, notes, created_at, stock_deducted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`, values);
    }
    return (await this.listSales()).find(item => item.id === sale.id) ?? null;
  }


  async saveSaleOrder(order) {
    if (!order || !order.id || !Array.isArray(order.items) || order.items.length < 1) {
      throw new TypeError("A validated sale order is required");
    }
    const statements = [this.db.prepare(`
      INSERT INTO sales_orders
        (id, customer_id, currency_code, payment_type, subtotal_minor, discount_minor,
         total_minor, paid_minor, balance_minor, extra_expense_minor, due_date, sold_at, notes,
         is_historical, created_at, base_currency_code, base_exchange_rate,
         base_subtotal_minor, base_discount_minor, base_total_minor, base_extra_expense_minor, base_received_minor)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      order.id, order.customerId, order.currency, order.paymentType, order.subtotalMinor,
      order.discountMinor, order.totalMinor, order.paidMinor, order.balanceMinor,
      order.extraExpenseMinor, order.dueDate, order.soldAt, order.notes, order.isHistorical ? 1 : 0, order.createdAt,
      order.baseCurrency ?? null, order.baseExchangeRate ?? null, order.baseSubtotalMinor ?? null,
      order.baseDiscountMinor ?? null, order.baseTotalMinor ?? null, order.baseExtraExpenseMinor ?? null,
      order.baseReceivedMinor ?? null,
    )];
    const stockStatementIndexes = [];
    for (const item of order.items) {
      if (item.stockDeducted) {
        stockStatementIndexes.push(statements.length);
        statements.push(this.db.prepare(`
          WITH updated AS (
            UPDATE products
            SET stock_quantity = stock_quantity - ?,
              attributes_json = CASE
                WHEN COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
                  OR (COALESCE(attributes_json::jsonb ->> 'availabilityMode', '') = ''
                    AND COALESCE(attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
                THEN attributes_json
                ELSE jsonb_set(jsonb_set(COALESCE(attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
                  to_jsonb(CASE WHEN stock_quantity - ? > 0 THEN 'available' ELSE 'on_order' END), true)::text
              END
            WHERE id = ? AND stock_quantity >= ?
            RETURNING id, name, stock_quantity
          ),
          inserted AS (
            INSERT INTO sales_order_items
              (id, order_id, product_id, product_name, quantity, currency_code,
               unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
               base_cost_currency_code, base_unit_cost_minor)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?
            FROM updated
            RETURNING id, product_id, quantity
          ),
          movement AS (
            INSERT INTO inventory_stock_movements
              (id, product_id, product_name, movement_type, quantity_change,
               quantity_before, quantity_after, reason, reference_id, created_at)
            SELECT ?, updated.id, updated.name, 'sale', -inserted.quantity,
              updated.stock_quantity + inserted.quantity, updated.stock_quantity,
              'Salida por venta registrada', inserted.id, ?
            FROM updated JOIN inserted ON inserted.product_id = updated.id
            RETURNING id
          )
          SELECT id FROM inserted
        `).bind(
          item.quantity, item.quantity, item.productId, item.quantity, item.id, order.id, item.productId,
          item.productName, item.quantity, order.currency, item.unitSaleMinor, item.unitCostMinor,
          order.createdAt, item.baseCostCurrencyCode ?? null, item.baseUnitCostMinor ?? null,
          "stock-sale-order-" + item.id, order.createdAt,
        ));
      } else {
        statements.push(this.db.prepare(`
          INSERT INTO sales_order_items
            (id, order_id, product_id, product_name, quantity, currency_code,
             unit_sale_minor, unit_cost_minor, stock_deducted, created_at,
             base_cost_currency_code, base_unit_cost_minor)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
        `).bind(
          item.id, order.id, item.productId, item.productName, item.quantity, order.currency,
          item.unitSaleMinor, item.unitCostMinor, order.createdAt,
          item.baseCostCurrencyCode ?? null, item.baseUnitCostMinor ?? null,
        ));
      }
    }
    const initialPayments = Array.isArray(order.initialPayments)
      ? order.initialPayments
      : (order.initialPayment ? [order.initialPayment] : []);
    for (const payment of initialPayments) {
      statements.push(this.db.prepare(`
        INSERT INTO sales_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
           tender_currency_code, tender_amount_minor, exchange_rate_to_order,
           base_currency_code, base_amount_minor, exchange_rate_to_base)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        payment.id, order.id, payment.amountMinor,
        payment.method, payment.paymentKind, payment.paidAt, order.createdAt,
        payment.tenderCurrency ?? order.currency, payment.tenderAmountMinor ?? payment.amountMinor,
        String(payment.exchangeRateToOrder ?? 1), payment.baseCurrency ?? null,
        payment.baseAmountMinor ?? null,
        payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
      ));
    }
    await this.db.batch(statements, {
      validateResults(results) {
        for (const index of stockStatementIndexes) {
          if (Number(results[index]?.meta?.changes ?? 0) !== 1) {
            throw new InventoryStockConflictError();
          }
        }
      },
    });
    return this.getSaleOrder(order.id);
  }

  async saveCreditPayment(payment) {
    if (!payment || !payment.id || !payment.orderId || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0) {
      throw new TypeError("A validated credit payment is required");
    }
    const existingOrder = await this.getSaleOrder(payment.orderId);
    const tenderCurrency = String(payment.tenderCurrency ?? existingOrder?.currency ?? "NIO").toUpperCase();
    const baseCurrency = payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase();
    const tenderAmountMinor = payment.tenderAmountMinor ?? payment.amountMinor;
    const exchangeRateToOrder = Number(payment.exchangeRateToOrder ?? 1);
    const baseAmountMinor = payment.baseAmountMinor ?? null;
    const exchangeRateToBase = payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase);
    if (!Number.isSafeInteger(tenderAmountMinor) || tenderAmountMinor <= 0 ||
        !Number.isFinite(exchangeRateToOrder) || exchangeRateToOrder <= 0 ||
        (baseAmountMinor !== null && (!Number.isSafeInteger(baseAmountMinor) || baseAmountMinor < 0)) ||
        (exchangeRateToBase !== null && (!Number.isFinite(exchangeRateToBase) || exchangeRateToBase <= 0))) {
      throw new TypeError("A validated tender currency snapshot is required");
    }
    // The balance guard, accounting snapshot and payment insert live in one PostgreSQL statement.
    // Concurrent requests cannot over-collect the same receivable.
    const results = await this.db.batch([this.db.prepare(`
      WITH updated AS (
        UPDATE sales_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
            base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
              THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
        WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
        RETURNING id
      )
      INSERT INTO sales_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
         tender_currency_code, tender_amount_minor, exchange_rate_to_order,
         base_currency_code, base_amount_minor, exchange_rate_to_base)
      SELECT ?, updated.id, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?
      FROM updated
      RETURNING id
    `).bind(
      payment.amountMinor, payment.amountMinor, baseCurrency,
      baseAmountMinor, baseAmountMinor,
      payment.orderId, payment.amountMinor,
      payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
      tenderCurrency, tenderAmountMinor, String(exchangeRateToOrder),
      baseCurrency, baseAmountMinor, exchangeRateToBase == null ? null : String(exchangeRateToBase),
    )]);
    if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return null;
    return this.getSaleOrder(payment.orderId);
  }

  async saveCreditPayments(payments) {
    if (!Array.isArray(payments) || payments.length < 2 || payments.length > 5) {
      throw new TypeError("Between two and five validated credit payments are required");
    }
    const orderId = String(payments[0]?.orderId ?? "");
    const existingOrder = await this.getSaleOrder(orderId);
    const fallbackCurrency = String(existingOrder?.currency ?? "NIO").toUpperCase();
    const normalized = payments.map(payment => ({
      ...payment,
      tenderCurrency: String(payment.tenderCurrency ?? fallbackCurrency).toUpperCase(),
      tenderAmountMinor: payment.tenderAmountMinor ?? payment.amountMinor,
      exchangeRateToOrder: Number(payment.exchangeRateToOrder ?? 1),
      baseCurrency: payment.baseCurrency == null ? null : String(payment.baseCurrency).toUpperCase(),
      baseAmountMinor: payment.baseAmountMinor ?? null,
      exchangeRateToBase: payment.exchangeRateToBase == null ? null : Number(payment.exchangeRateToBase),
    }));
    const totalMinor = normalized.reduce((sum, payment) => sum + Number(payment?.amountMinor ?? 0), 0);
    const baseCurrency = normalized[0]?.baseCurrency ?? null;
    if (!orderId || !Number.isSafeInteger(totalMinor) || totalMinor <= 0 ||
        normalized.some(payment => !payment?.id || String(payment.orderId) !== orderId ||
          !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
          !Number.isSafeInteger(payment.tenderAmountMinor) || payment.tenderAmountMinor <= 0 ||
          !Number.isFinite(payment.exchangeRateToOrder) || payment.exchangeRateToOrder <= 0 ||
          (payment.baseCurrency !== baseCurrency) ||
          (payment.baseAmountMinor !== null && (!Number.isSafeInteger(payment.baseAmountMinor) || payment.baseAmountMinor < 0)) ||
          (payment.exchangeRateToBase !== null && (!Number.isFinite(payment.exchangeRateToBase) || payment.exchangeRateToBase <= 0)) ||
          !["cash", "transfer", "card", "other"].includes(payment.method) ||
          !payment.paidAt || !payment.createdAt)) {
      throw new TypeError("Validated split credit payments are required");
    }
    const baseTotalMinor = normalized.every(payment => payment.baseAmountMinor !== null)
      ? normalized.reduce((sum, payment) => sum + payment.baseAmountMinor, 0)
      : null;
    if (baseTotalMinor !== null && !Number.isSafeInteger(baseTotalMinor)) {
      throw new TypeError("The base-currency payment total is outside the supported range");
    }
    const paymentRows = normalized.map(() => "(?, ?, ?, 'installment', ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const values = normalized.flatMap(payment => [
      payment.id, payment.amountMinor, payment.method, payment.paidAt, payment.createdAt,
      payment.tenderCurrency, payment.tenderAmountMinor, String(payment.exchangeRateToOrder),
      payment.baseCurrency, payment.baseAmountMinor,
      payment.exchangeRateToBase == null ? null : String(payment.exchangeRateToBase),
    ]);
    const results = await this.db.batch([this.db.prepare(`
      WITH updated AS (
        UPDATE sales_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?,
            base_received_minor = CASE WHEN base_currency_code = ? AND ? IS NOT NULL
              THEN COALESCE(base_received_minor, 0) + ? ELSE base_received_minor END
        WHERE id = ? AND payment_type = 'credit' AND balance_minor > 0 AND balance_minor >= ?
        RETURNING id
      ),
      payment_rows (id, amount_minor, payment_method, payment_kind, paid_at, created_at,
        tender_currency_code, tender_amount_minor, exchange_rate_to_order,
        base_currency_code, base_amount_minor, exchange_rate_to_base) AS (
        VALUES ${paymentRows}
      )
      INSERT INTO sales_order_payments
        (id, order_id, amount_minor, payment_method, payment_kind, paid_at, created_at,
         tender_currency_code, tender_amount_minor, exchange_rate_to_order,
         base_currency_code, base_amount_minor, exchange_rate_to_base)
      SELECT p.id, updated.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at, p.created_at,
        p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
        p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base
      FROM payment_rows p CROSS JOIN updated
      RETURNING id
    `).bind(totalMinor, totalMinor, baseCurrency, baseTotalMinor, baseTotalMinor,
      orderId, totalMinor, ...values)]);
    if (Number(results?.[0]?.meta?.changes ?? 0) !== normalized.length) return null;
    return this.getSaleOrder(orderId);
  }

  async listSaleOrderPayments(orderId) {
    const rows = await this.queryAll(`
      SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.paid_at,
        p.tender_currency_code, p.tender_amount_minor, p.exchange_rate_to_order,
        p.base_currency_code, p.base_amount_minor, p.exchange_rate_to_base,
        o.currency_code AS order_currency_code, order_currency.minor_unit AS order_minor_unit,
        tender_currency.minor_unit AS tender_minor_unit,
        base_currency.minor_unit AS base_minor_unit
      FROM sales_order_payments p
      JOIN sales_orders o ON o.id = p.order_id
      JOIN currencies order_currency ON order_currency.code = o.currency_code
      JOIN currencies tender_currency ON tender_currency.code = p.tender_currency_code
      LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
      WHERE p.order_id = ?
      ORDER BY p.paid_at DESC, p.created_at DESC
    `, [String(orderId)]);
    return rows.map(row => ({
      id: String(row.id),
      amount: Number(row.tender_amount_minor) / (10 ** (Number.isInteger(row.tender_minor_unit) ? row.tender_minor_unit : 2)),
      currency: row.tender_currency_code,
      appliedAmount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.order_minor_unit) ? row.order_minor_unit : 2)),
      appliedCurrency: row.order_currency_code,
      exchangeRateToOrder: Number(row.exchange_rate_to_order),
      baseAmount: row.base_amount_minor == null ? null
        : Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
      baseCurrency: row.base_currency_code == null ? null : row.base_currency_code,
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      paymentMethod: row.payment_method,
      paymentKind: row.payment_kind,
      paidAt: String(row.paid_at),
    }));
  }

  async getSaleOrder(orderId) {
    const orders = await this.listSaleOrders({ orderId, limit: 1 });
    return orders[0] ?? null;
  }

  async listSaleOrders({ paymentType = null, orderId = null, customerId = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 500) : 100;
    const clauses = [];
    const values = [];
    if (paymentType) {
      if (!["cash", "credit"].includes(paymentType)) throw new TypeError("Invalid sale order payment type");
      clauses.push("o.payment_type = ?");
      values.push(paymentType);
    }
    if (orderId) {
      clauses.push("o.id = ?");
      values.push(String(orderId));
    }
    if (customerId) {
      clauses.push("o.customer_id = ?");
      values.push(String(customerId));
    }
    const where = clauses.length ? "WHERE " + clauses.join(" AND ") : "";
    values.push(safeLimit);
    const rows = await this.queryAll(`
      SELECT o.id, o.customer_id, c.full_name AS customer_name, o.currency_code,
        o.payment_type, o.subtotal_minor, o.discount_minor, o.total_minor, o.paid_minor,
        o.balance_minor, o.extra_expense_minor, o.due_date, o.sold_at, o.notes, o.is_historical, o.created_at,
        o.base_currency_code, o.base_exchange_rate, o.base_subtotal_minor, o.base_discount_minor,
        o.base_total_minor, o.base_extra_expense_minor, o.base_received_minor,
        COUNT(DISTINCT i.id) AS item_count, COUNT(i.base_unit_cost_minor) AS base_cost_item_count,
        COALESCE(SUM(i.quantity * i.base_unit_cost_minor),0) AS base_cost_minor,
        COALESCE(SUM(i.quantity),0) AS units,
        COALESCE(STRING_AGG(i.product_name || ' × ' || i.quantity::text, ', ' ORDER BY i.product_name), '') AS products,
        COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor
      FROM sales_orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      LEFT JOIN sales_order_items i ON i.order_id = o.id
      ${where}
      GROUP BY o.id, c.full_name
      ORDER BY o.sold_at DESC, o.created_at DESC
      LIMIT ?
    `, values);
    const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
    return rows.map(row => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      const baseScale = 10 ** (currencies.get(row.base_currency_code)?.minorUnit ?? 2);
      const total = Number(row.total_minor) / scale;
      const cost = Number(row.cost_minor) / scale;
      const expenses = Number(row.extra_expense_minor) / scale;
      return {
        id: String(row.id), orderId: String(row.id),
        customerId: row.customer_id == null ? null : String(row.customer_id),
        customerName: row.customer_name == null ? "" : String(row.customer_name),
        currency: row.currency_code, paymentType: row.payment_type, isHistorical: row.is_historical === true || Number(row.is_historical) === 1,
        subtotal: Number(row.subtotal_minor) / scale, discount: Number(row.discount_minor) / scale,
        total, paid: Number(row.paid_minor) / scale, balance: Number(row.balance_minor) / scale,
        baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
        baseExchangeRate: row.base_exchange_rate == null ? null : Number(row.base_exchange_rate),
        baseSubtotal: row.base_subtotal_minor == null ? null : Number(row.base_subtotal_minor) / baseScale,
        baseDiscount: row.base_discount_minor == null ? null : Number(row.base_discount_minor) / baseScale,
        baseTotal: row.base_total_minor == null ? null : Number(row.base_total_minor) / baseScale,
        baseExtraExpense: row.base_extra_expense_minor == null ? null : Number(row.base_extra_expense_minor) / baseScale,
        baseReceived: row.base_received_minor == null ? null : Number(row.base_received_minor) / baseScale,
        baseCost: row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count)
          ? null : Number(row.base_cost_minor) / baseScale,
        baseNetProfit: row.base_total_minor == null || row.base_extra_expense_minor == null ||
          row.base_currency_code == null || Number(row.base_cost_item_count) !== Number(row.item_count)
          ? null : (Number(row.base_total_minor) - Number(row.base_cost_minor) - Number(row.base_extra_expense_minor)) / baseScale,
        totalRevenue: total, totalCost: cost, extraExpense: expenses, netProfit: total - cost - expenses,
        dueDate: row.due_date == null ? null : String(row.due_date), soldAt: String(row.sold_at),
        notes: String(row.notes ?? ""), itemCount: Number(row.item_count), quantity: Number(row.units),
        productName: String(row.products || "Venta sin artículos"), stockDeducted: false,
        isCredit: row.payment_type === "credit",
      };
    });
  }

  async getCreditSummary() {
    const rows = await this.queryAll(`
      SELECT currency_code, COUNT(*) AS order_count,
        COALESCE(SUM(total_minor),0) AS credit_sold_minor,
        COALESCE(SUM(paid_minor),0) AS collected_minor,
        COALESCE(SUM(balance_minor),0) AS outstanding_minor,
        COUNT(*) FILTER (WHERE balance_minor > 0) AS open_orders,
        COUNT(*) FILTER (WHERE balance_minor > 0 AND due_date < CURRENT_DATE::text) AS overdue_orders
      FROM sales_orders
      WHERE payment_type = 'credit'
      GROUP BY currency_code
      ORDER BY currency_code
    `);
    const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
    return rows.map(row => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        currency: row.currency_code, orderCount: Number(row.order_count),
        creditSold: Number(row.credit_sold_minor) / scale,
        collected: Number(row.collected_minor) / scale,
        outstanding: Number(row.outstanding_minor) / scale,
        openOrders: Number(row.open_orders), overdueOrders: Number(row.overdue_orders),
      };
    });
  }

  async listSales() {
    const [legacyRows, orderRows] = await Promise.all([
      this.queryAll(`SELECT id, product_id, product_name, quantity, currency_code,
        unit_sale_minor, unit_cost_minor, extra_expense_minor, sold_at, notes, stock_deducted
        FROM sales ORDER BY sold_at DESC, created_at DESC`),
      this.listSaleOrders({ limit: 500 }),
    ]);
    const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
    const legacy = legacyRows.map(row => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        id: String(row.id), productId: row.product_id == null ? null : String(row.product_id),
        productName: row.product_name, quantity: Number(row.quantity), currency: row.currency_code,
        unitSalePrice: Number(row.unit_sale_minor) / scale, unitCost: Number(row.unit_cost_minor) / scale,
        totalRevenue: Number(row.unit_sale_minor) * Number(row.quantity) / scale,
        totalCost: Number(row.unit_cost_minor) * Number(row.quantity) / scale,
        extraExpense: Number(row.extra_expense_minor) / scale,
        stockDeducted: row.stock_deducted === true || row.stock_deducted === 1,
        soldAt: row.sold_at, notes: row.notes ?? "", isCredit: false,
      };
    });
    return [...legacy, ...orderRows].sort((a, b) => String(b.soldAt).localeCompare(String(a.soldAt)));
  }

  async getSalesSummary({ from = null, to = null } = {}) {
    const filters = [], values = [];
    if (from) { filters.push("sold_at >= ?"); values.push(from); }
    if (to) { filters.push("sold_at <= ?"); values.push(to); }
    const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
    const rows = await this.queryAll(`
      WITH ledger AS (
        SELECT currency_code, sold_at, quantity AS units,
          quantity * unit_sale_minor AS revenue_minor,
          quantity * unit_cost_minor AS cost_minor,
          extra_expense_minor AS expense_minor,
          quantity * unit_sale_minor AS collected_minor,
          0::bigint AS outstanding_minor
        FROM sales
        UNION ALL
        SELECT o.currency_code, o.sold_at,
          COALESCE(SUM(i.quantity),0) AS units,
          o.total_minor AS revenue_minor,
          COALESCE(SUM(i.quantity * i.unit_cost_minor),0) AS cost_minor,
          o.extra_expense_minor AS expense_minor,
          o.paid_minor AS collected_minor,
          o.balance_minor AS outstanding_minor
        FROM sales_orders o
        LEFT JOIN sales_order_items i ON i.order_id = o.id
        GROUP BY o.id
      )
      SELECT currency_code, COUNT(*) AS sale_count, COALESCE(SUM(units),0) AS units,
        COALESCE(SUM(revenue_minor),0) AS revenue_minor,
        COALESCE(SUM(cost_minor),0) AS cost_minor,
        COALESCE(SUM(expense_minor),0) AS expense_minor,
        COALESCE(SUM(collected_minor),0) AS collected_minor,
        COALESCE(SUM(outstanding_minor),0) AS outstanding_minor
      FROM ledger ${where}
      GROUP BY currency_code ORDER BY currency_code
    `, values);
    const expenseFilters = [], expenseValues = [];
    if (from) { expenseFilters.push("expense_date >= ?"); expenseValues.push(from); }
    if (to) { expenseFilters.push("expense_date <= ?"); expenseValues.push(to); }
    const expenseWhere = expenseFilters.length ? "WHERE " + expenseFilters.join(" AND ") : "";
    const expenseRows = await this.queryAll(`
      SELECT currency_code, COALESCE(SUM(amount_minor),0) AS operating_expense_minor
      FROM operating_expenses ${expenseWhere}
      GROUP BY currency_code ORDER BY currency_code
    `, expenseValues);
    const salesByCurrency = new Map(rows.map(row => [row.currency_code, row]));
    const expensesByCurrency = new Map(expenseRows.map(row => [row.currency_code, row]));
    const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
    const codes = [...new Set([...salesByCurrency.keys(), ...expensesByCurrency.keys()])];
    return codes.map(code => {
      const row = salesByCurrency.get(code) ?? {};
      const scale = 10 ** (currencies.get(code)?.minorUnit ?? 2);
      const revenue = Number(row.revenue_minor ?? 0) / scale;
      const cost = Number(row.cost_minor ?? 0) / scale;
      const expenses = Number(row.expense_minor ?? 0) / scale;
      const operatingExpenses = Number(expensesByCurrency.get(code)?.operating_expense_minor ?? 0) / scale;
      const collected = Number(row.collected_minor ?? 0) / scale;
      const outstanding = Number(row.outstanding_minor ?? 0) / scale;
      return {
        currency: code, saleCount: Number(row.sale_count ?? 0), units: Number(row.units ?? 0),
        revenue, cost, expenses, operatingExpenses, totalExpenses: expenses + operatingExpenses,
        collected, outstanding, grossProfit: revenue - cost,
        netProfit: revenue - cost - expenses - operatingExpenses,
      };
    });
  }

  async getCashRegisterState() {
    const currencies = await this.listEnabledCurrencies();
    const session = await this.queryFirst(`
      SELECT id, status, opened_at, closed_at, opening_note, closing_note
      FROM cash_register_sessions
      ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, opened_at DESC
      LIMIT 1
    `);
    if (!session) return { currencies, session: null, cashMovements: [] };

    const balanceRows = await this.queryAll(`
      SELECT b.currency_code, b.opening_minor, b.closing_minor,
        b.expected_minor, b.difference_minor, c.minor_unit, c.name AS currency_name
      FROM cash_register_session_balances b
      JOIN currencies c ON c.code = b.currency_code
      WHERE b.session_id = ?
      ORDER BY b.currency_code
    `, [String(session.id)]);
    const nowValue = this.clock();
    const until = session.closed_at ?? (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const eventRows = await this.queryAll(`
      WITH cash_events AS (
        SELECT 'sale'::text AS source, 'inflow'::text AS direction,
          p.tender_currency_code AS currency_code, p.tender_amount_minor AS amount_minor
        FROM sales_order_payments p
        WHERE p.payment_method = 'cash'
          AND p.created_at::timestamptz > ?::timestamptz
          AND p.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'purchase', 'outflow', po.currency_code, pp.amount_minor
        FROM purchase_order_payments pp
        JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.payment_method = 'cash'
          AND pp.created_at::timestamptz > ?::timestamptz
          AND pp.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'operating_expense', 'outflow', e.currency_code, e.amount_minor
        FROM operating_expenses e
        WHERE e.payment_method = 'cash'
          AND e.created_at::timestamptz > ?::timestamptz
          AND e.created_at::timestamptz <= ?::timestamptz
        UNION ALL
        SELECT 'manual', m.direction, m.currency_code, m.amount_minor
        FROM cash_register_movements m
        WHERE m.session_id = ?
          AND m.created_at::timestamptz > ?::timestamptz
          AND m.created_at::timestamptz <= ?::timestamptz
      )
      SELECT source, direction, currency_code,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor
      FROM cash_events
      GROUP BY source, direction, currency_code
      ORDER BY currency_code, source, direction
    `, [
      String(session.opened_at), until,
      String(session.opened_at), until,
      String(session.opened_at), until,
      String(session.id), String(session.opened_at), until,
    ]);
    const currencyMap = new Map(currencies.map(item => [item.code, item]));
    const balances = balanceRows.map(row => {
      const minorUnit = Number.isInteger(row.minor_unit) ? row.minor_unit : 2;
      const scale = 10 ** minorUnit;
      const openingMinor = Number(row.opening_minor);
      const events = eventRows.filter(event => event.currency_code === row.currency_code);
      const inflowMinor = events.filter(event => event.direction === "inflow")
        .reduce((sum, event) => sum + Number(event.amount_minor), 0);
      const outflowMinor = events.filter(event => event.direction === "outflow")
        .reduce((sum, event) => sum + Number(event.amount_minor), 0);
      const calculatedExpected = openingMinor + inflowMinor - outflowMinor;
      const expectedMinor = row.expected_minor == null ? calculatedExpected : Number(row.expected_minor);
      return {
        currency: String(row.currency_code), currencyName: String(row.currency_name),
        minorUnit, opening: openingMinor / scale,
        cashIn: inflowMinor / scale, cashOut: outflowMinor / scale,
        expected: expectedMinor / scale,
        closing: row.closing_minor == null ? null : Number(row.closing_minor) / scale,
        difference: row.difference_minor == null ? null : Number(row.difference_minor) / scale,
        openingMinor, expectedMinor,
        closingMinor: row.closing_minor == null ? null : Number(row.closing_minor),
        differenceMinor: row.difference_minor == null ? null : Number(row.difference_minor),
      };
    });
    return {
      currencies,
      session: {
        id: String(session.id), status: String(session.status),
        openedAt: String(session.opened_at),
        closedAt: session.closed_at == null ? null : String(session.closed_at),
        openingNote: String(session.opening_note ?? ""),
        closingNote: String(session.closing_note ?? ""),
        balances,
      },
      cashMovements: eventRows.map(row => {
        const currency = currencyMap.get(row.currency_code);
        const scale = 10 ** (currency?.minorUnit ?? 2);
        return {
          source: String(row.source), direction: String(row.direction),
          currency: String(row.currency_code), eventCount: Number(row.event_count ?? 0),
          amount: Number(row.amount_minor ?? 0) / scale,
        };
      }),
    };
  }

  async openCashRegisterSession(session) {
    if (!session?.id || !Array.isArray(session.openingBalances) || session.openingBalances.length === 0) {
      throw new TypeError("A validated cash register opening is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH opened AS (
        INSERT INTO cash_register_sessions
          (id, status, opened_at, closed_at, opening_note, closing_note, created_at, updated_at)
        VALUES (?, 'open', ?::timestamptz, NULL, ?, '', ?, ?)
        ON CONFLICT DO NOTHING
        RETURNING id
      ), balances AS (
        INSERT INTO cash_register_session_balances (session_id, currency_code, opening_minor)
        SELECT opened.id, balance.currency_code, balance.opening_minor
        FROM opened
        CROSS JOIN jsonb_to_recordset(?::jsonb) AS balance(currency_code text, opening_minor bigint)
        RETURNING session_id
      )
      SELECT id FROM opened
    `, [
      String(session.id), now, String(session.note ?? ""), now, now,
      JSON.stringify(session.openingBalances.map(item => ({
        currency_code: String(item.currency), opening_minor: item.amountMinor,
      }))),
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }

  async closeCashRegisterSession({ id, closingBalances, note = "" } = {}) {
    if (!id || !Array.isArray(closingBalances) || closingBalances.length === 0) {
      throw new TypeError("A validated cash register closing is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH closed AS (
        UPDATE cash_register_sessions
        SET status = 'closed', closed_at = ?::timestamptz,
            closing_note = ?, updated_at = ?
        WHERE id = ? AND status = 'open'
        RETURNING id, opened_at, closed_at
      ), counted AS (
        SELECT currency_code, closing_minor
        FROM jsonb_to_recordset(?::jsonb) AS counts(currency_code text, closing_minor bigint)
      ), cash_events AS (
        SELECT 'inflow'::text AS direction, p.tender_currency_code AS currency_code,
          p.tender_amount_minor AS amount_minor
        FROM closed c
        JOIN sales_order_payments p
          ON p.created_at::timestamptz > c.opened_at
         AND p.created_at::timestamptz <= c.closed_at
        WHERE p.payment_method = 'cash'
        UNION ALL
        SELECT 'outflow', po.currency_code, pp.amount_minor
        FROM closed c
        JOIN purchase_order_payments pp
          ON pp.created_at::timestamptz > c.opened_at
         AND pp.created_at::timestamptz <= c.closed_at
        JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.payment_method = 'cash'
        UNION ALL
        SELECT 'outflow', e.currency_code, e.amount_minor
        FROM closed c
        JOIN operating_expenses e
          ON e.created_at::timestamptz > c.opened_at
         AND e.created_at::timestamptz <= c.closed_at
        WHERE e.payment_method = 'cash'
        UNION ALL
        SELECT m.direction, m.currency_code, m.amount_minor
        FROM closed c
        JOIN cash_register_movements m
          ON m.session_id = c.id
         AND m.created_at::timestamptz > c.opened_at
         AND m.created_at::timestamptz <= c.closed_at
      ), totals AS (
        SELECT currency_code,
          COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount_minor ELSE -amount_minor END),0)::bigint AS net_minor
        FROM cash_events
        GROUP BY currency_code
      ), calculated AS (
        SELECT b.session_id, b.currency_code, b.opening_minor,
          counted.closing_minor,
          (b.opening_minor + COALESCE(totals.net_minor,0))::bigint AS expected_minor
        FROM cash_register_session_balances b
        JOIN closed c ON c.id = b.session_id
        JOIN counted ON counted.currency_code = b.currency_code
        LEFT JOIN totals ON totals.currency_code = b.currency_code
      ), updated AS (
        UPDATE cash_register_session_balances b
        SET closing_minor = calculated.closing_minor,
            expected_minor = calculated.expected_minor,
            difference_minor = calculated.closing_minor - calculated.expected_minor
        FROM calculated
        WHERE b.session_id = calculated.session_id
          AND b.currency_code = calculated.currency_code
        RETURNING b.session_id
      )
      SELECT id FROM closed
    `, [
      now, String(note), now, String(id),
      JSON.stringify(closingBalances.map(item => ({
        currency_code: String(item.currency), closing_minor: item.amountMinor,
      }))),
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }

  async createCashRegisterMovement(movement) {
    if (!movement?.id || !["inflow", "outflow"].includes(movement.direction) ||
        !movement.currency || !Number.isSafeInteger(movement.amountMinor) || movement.amountMinor <= 0 ||
        !movement.reason) {
      throw new TypeError("A validated manual cash movement is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH opened AS (
        SELECT id FROM cash_register_sessions WHERE status = 'open'
      ), inserted AS (
        INSERT INTO cash_register_movements
          (id, session_id, direction, currency_code, amount_minor, reason, notes, created_at)
        SELECT ?, opened.id, ?, ?, ?, ?, ?, ?
        FROM opened
        RETURNING id
      )
      SELECT id FROM inserted
    `, [
      String(movement.id), String(movement.direction), String(movement.currency),
      movement.amountMinor, String(movement.reason), String(movement.notes ?? ""), now,
    ]);
    if (!row?.id) return null;
    return this.getCashRegisterState();
  }

  async getFinancialReconciliation({ from = null, to = null } = {}) {
    const settings = await this.getCurrencySettings();
    const baseCurrency = String(settings?.baseCurrency ?? "NIO");
    const enabled = await this.listEnabledCurrencies();
    const currencyMap = new Map(enabled.map(item => [item.code, item]));
    const baseScale = 10 ** (currencyMap.get(baseCurrency)?.minorUnit ?? 2);
    const dateFilters = (column, values = []) => {
      const clauses = [];
      if (from) { clauses.push(column + " >= ?"); values.push(from); }
      if (to) { clauses.push(column + " <= ?"); values.push(to); }
      return { sql: clauses.length ? " AND " + clauses.join(" AND ") : "", values };
    };

    const salesRange = dateFilters("o.sold_at");
    const salesRows = await this.queryAll(`
      WITH item_totals AS (
        SELECT i.order_id, COUNT(*)::integer AS item_count,
          COUNT(*) FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL)::integer AS base_cost_count,
          COALESCE(SUM(i.quantity * i.base_unit_cost_minor)
            FILTER (WHERE i.base_cost_currency_code = ? AND i.base_unit_cost_minor IS NOT NULL), 0)::bigint AS cost_minor
        FROM sales_order_items i GROUP BY i.order_id
      ),
      payment_totals AS (
        SELECT p.order_id, COUNT(*)::integer AS payment_count,
          COUNT(*) FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL)::integer AS base_payment_count,
          COALESCE(SUM(p.base_amount_minor)
            FILTER (WHERE p.base_currency_code = ? AND p.base_amount_minor IS NOT NULL), 0)::bigint AS collected_minor
        FROM sales_order_payments p GROUP BY p.order_id
      )
      SELECT COUNT(*)::integer AS order_count,
        COALESCE(SUM(o.base_total_minor),0)::bigint AS revenue_minor,
        COALESCE(SUM(i.cost_minor),0)::bigint AS cost_minor,
        COALESCE(SUM(o.base_extra_expense_minor),0)::bigint AS selling_expense_minor,
        COALESCE(SUM(COALESCE(p.collected_minor,0)),0)::bigint AS collected_minor,
        COALESCE(SUM(o.base_total_minor - COALESCE(p.collected_minor,0)),0)::bigint AS outstanding_minor
      FROM sales_orders o
      JOIN item_totals i ON i.order_id = o.id
      LEFT JOIN payment_totals p ON p.order_id = o.id
      WHERE o.base_currency_code = ? AND o.base_total_minor IS NOT NULL
        AND o.base_extra_expense_minor IS NOT NULL
        AND i.item_count > 0 AND i.item_count = i.base_cost_count
        AND COALESCE(p.payment_count,0) = COALESCE(p.base_payment_count,0)
        ${salesRange.sql}
    `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...salesRange.values]);
    const expenseRange = dateFilters("expense_date", [baseCurrency]);
    const expenseRows = await this.queryAll(`
      SELECT COALESCE(SUM(base_amount_minor),0)::bigint AS operating_expense_minor,
        COUNT(*)::integer AS included_count
      FROM operating_expenses
      WHERE base_currency_code = ? AND base_amount_minor IS NOT NULL
        ${expenseRange.sql}
    `, expenseRange.values);

    const cashDate = dateFilters("event_date");
    const cashRows = await this.queryAll(`
      WITH cash_events AS (
        SELECT 'inflow'::text AS direction, 'sale'::text AS source,
          p.payment_method, p.tender_currency_code AS currency_code,
          p.tender_amount_minor AS amount_minor,
          CASE WHEN p.base_currency_code = ? THEN p.base_amount_minor ELSE NULL END AS base_amount_minor,
          CASE WHEN p.base_currency_code = ? THEN p.base_currency_code ELSE NULL END AS base_currency_code,
          p.paid_at::date AS event_date
        FROM sales_order_payments p
        UNION ALL
        SELECT 'outflow', 'purchase', pp.payment_method, po.currency_code,
          pp.amount_minor,
          CASE WHEN pp.base_currency_code = ? THEN pp.base_amount_minor ELSE NULL END,
          CASE WHEN pp.base_currency_code = ? THEN pp.base_currency_code ELSE NULL END,
          pp.paid_at::date
        FROM purchase_order_payments pp
        JOIN purchase_orders po ON po.id = pp.order_id
        UNION ALL
        SELECT 'outflow', 'operating_expense', e.payment_method, e.currency_code,
          e.amount_minor,
          CASE WHEN e.base_currency_code = ? THEN e.base_amount_minor ELSE NULL END,
          CASE WHEN e.base_currency_code = ? THEN e.base_currency_code ELSE NULL END,
          e.expense_date::date
        FROM operating_expenses e
      )
      SELECT direction, source, payment_method, currency_code, base_currency_code,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
        SUM(base_amount_minor)::bigint AS base_amount_minor,
        COUNT(*) FILTER (WHERE base_amount_minor IS NULL)::integer AS unconverted_count
      FROM cash_events
      WHERE 1=1 ${cashDate.sql}
      GROUP BY direction, source, payment_method, currency_code, base_currency_code
      ORDER BY direction, source, currency_code, payment_method
    `, [baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, baseCurrency, ...cashDate.values]);

    const reconciliationRangeSales = dateFilters("o.sold_at", [baseCurrency]);
    const reconciliationSales = await this.queryAll(`
      WITH payment_totals AS (
        SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
        FROM sales_order_payments GROUP BY order_id
      )
      SELECT 'sales'::text AS source, o.currency_code,
        COUNT(*)::integer AS order_count,
        COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> o.paid_minor)::integer AS mismatch_count,
        COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - o.paid_minor)),0)::bigint AS difference_minor
      FROM sales_orders o LEFT JOIN payment_totals p ON p.order_id = o.id
      WHERE o.base_currency_code = ? ${reconciliationRangeSales.sql}
      GROUP BY o.currency_code
    `, reconciliationRangeSales.values);
    const reconciliationRangePurchases = dateFilters("po.purchased_at", [baseCurrency]);
    const reconciliationPurchases = await this.queryAll(`
      WITH payment_totals AS (
        SELECT order_id, COALESCE(SUM(amount_minor),0)::bigint AS recorded_paid_minor
        FROM purchase_order_payments GROUP BY order_id
      )
      SELECT 'purchases'::text AS source, po.currency_code,
        COUNT(*)::integer AS order_count,
        COUNT(*) FILTER (WHERE COALESCE(p.recorded_paid_minor,0) <> po.paid_minor)::integer AS mismatch_count,
        COALESCE(SUM(ABS(COALESCE(p.recorded_paid_minor,0) - po.paid_minor)),0)::bigint AS difference_minor
      FROM purchase_orders po LEFT JOIN payment_totals p ON p.order_id = po.id
      WHERE po.base_currency_code = ? ${reconciliationRangePurchases.sql}
      GROUP BY po.currency_code
    `, reconciliationRangePurchases.values);

    const unconvertedRangeSales = dateFilters("sold_at");
    const unconvertedRangePurchases = dateFilters("purchased_at");
    const unconvertedRangeExpenses = dateFilters("expense_date");
    const unconvertedRows = await this.queryAll(`
      SELECT
        (SELECT COUNT(*) FROM sales WHERE 1=1 ${unconvertedRangeSales.sql})::integer AS legacy_sales,
        (SELECT COUNT(*) FROM sales_orders o WHERE (o.base_currency_code IS NULL OR o.base_currency_code <> ?)
          ${dateFilters("o.sold_at").sql})::integer AS sales_orders,
        (SELECT COUNT(*) FROM purchase_orders po WHERE (po.base_currency_code IS NULL OR po.base_currency_code <> ?)
          ${unconvertedRangePurchases.sql})::integer AS purchases,
        (SELECT COUNT(*) FROM operating_expenses e WHERE (e.base_currency_code IS NULL OR e.base_currency_code <> ?)
          ${unconvertedRangeExpenses.sql})::integer AS operating_expenses,
        (SELECT COUNT(*) FROM sales_order_payments p WHERE
          (p.base_currency_code IS NULL OR p.base_currency_code <> ?)
          ${dateFilters("p.paid_at").sql})::integer AS sales_payments,
        (SELECT COUNT(*) FROM purchase_order_payments pp WHERE
          (pp.base_currency_code IS NULL OR pp.base_currency_code <> ?)
          ${dateFilters("pp.paid_at").sql})::integer AS purchase_payments
    `, [
      ...unconvertedRangeSales.values,
      baseCurrency, ...dateFilters("o.sold_at").values,
      baseCurrency, ...unconvertedRangePurchases.values,
      baseCurrency, ...unconvertedRangeExpenses.values,
      baseCurrency, ...dateFilters("p.paid_at").values,
      baseCurrency, ...dateFilters("pp.paid_at").values,
    ]);
    const rateRows = await this.queryAll(`
      SELECT source, event_date, currency_code, base_currency_code, exchange_rate,
        COUNT(*)::integer AS event_count,
        COALESCE(SUM(amount_minor),0)::bigint AS amount_minor,
        COALESCE(SUM(base_amount_minor),0)::bigint AS base_amount_minor
      FROM (
        SELECT 'sale invoice'::text AS source, o.sold_at::date AS event_date,
          o.currency_code, o.base_currency_code, o.base_exchange_rate AS exchange_rate,
          o.total_minor AS amount_minor, o.base_total_minor AS base_amount_minor
        FROM sales_orders o
        WHERE o.base_currency_code IS NOT NULL AND o.base_exchange_rate IS NOT NULL
          AND o.base_total_minor IS NOT NULL
        UNION ALL
        SELECT 'sale collection', p.paid_at::date, p.tender_currency_code, p.base_currency_code,
          p.exchange_rate_to_base, p.tender_amount_minor, p.base_amount_minor
        FROM sales_order_payments p
        WHERE p.base_currency_code IS NOT NULL AND p.exchange_rate_to_base IS NOT NULL
          AND p.base_amount_minor IS NOT NULL
        UNION ALL
        SELECT 'purchase invoice', po.purchased_at::date, po.currency_code, po.base_currency_code,
          po.exchange_rate, po.total_minor, po.base_total_minor
        FROM purchase_orders po
        WHERE po.base_currency_code IS NOT NULL AND po.exchange_rate IS NOT NULL
          AND po.base_total_minor IS NOT NULL
        UNION ALL
        SELECT 'purchase payment', pp.paid_at::date, po.currency_code, pp.base_currency_code,
          pp.exchange_rate_to_base, pp.amount_minor, pp.base_amount_minor
        FROM purchase_order_payments pp JOIN purchase_orders po ON po.id = pp.order_id
        WHERE pp.base_currency_code IS NOT NULL AND pp.exchange_rate_to_base IS NOT NULL
          AND pp.base_amount_minor IS NOT NULL
        UNION ALL
        SELECT 'operating expense', e.expense_date::date, e.currency_code, e.base_currency_code,
          e.exchange_rate_to_base, e.amount_minor, e.base_amount_minor
        FROM operating_expenses e
        WHERE e.base_currency_code IS NOT NULL AND e.exchange_rate_to_base IS NOT NULL
          AND e.base_amount_minor IS NOT NULL
      ) snapshots
      WHERE 1=1 ${dateFilters("event_date").sql}
      GROUP BY source, event_date, currency_code, base_currency_code, exchange_rate
      ORDER BY event_date DESC, source, currency_code
      LIMIT 100
    `, dateFilters("event_date").values);

    const summary = salesRows[0] ?? {};
    const expenses = Number(expenseRows[0]?.operating_expense_minor ?? 0);
    const reconciliation = [...reconciliationSales, ...reconciliationPurchases].map(row => {
      const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
      return {
        source: row.source, currency: row.currency_code, orderCount: Number(row.order_count ?? 0),
        mismatchCount: Number(row.mismatch_count ?? 0),
        difference: Number(row.difference_minor ?? 0) / scale,
      };
    });
    const cashMovements = cashRows.map(row => {
      const scale = 10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2);
      return {
        direction: row.direction, source: row.source, paymentMethod: row.payment_method,
        currency: row.currency_code, eventCount: Number(row.event_count ?? 0),
        amount: Number(row.amount_minor ?? 0) / scale,
        baseCurrency: row.base_currency_code ?? null,
        baseAmount: row.base_amount_minor == null ? null : Number(row.base_amount_minor) / baseScale,
        unconvertedCount: Number(row.unconverted_count ?? 0),
      };
    });
    const rateAudit = rateRows.map(row => ({
      source: String(row.source), date: String(row.event_date), currency: String(row.currency_code),
      baseCurrency: String(row.base_currency_code), exchangeRate: Number(row.exchange_rate),
      amount: Number(row.amount_minor ?? 0) / (10 ** (currencyMap.get(row.currency_code)?.minorUnit ?? 2)),
      baseAmount: Number(row.base_amount_minor ?? 0) /
        (10 ** (currencyMap.get(row.base_currency_code)?.minorUnit ?? 2)),
      eventCount: Number(row.event_count ?? 0),
    }));
    const missing = unconvertedRows[0] ?? {};
    const unconverted = {
      legacySales: Number(missing.legacy_sales ?? 0), salesOrders: Number(missing.sales_orders ?? 0),
      purchases: Number(missing.purchases ?? 0), operatingExpenses: Number(missing.operating_expenses ?? 0),
      salesPayments: Number(missing.sales_payments ?? 0), purchasePayments: Number(missing.purchase_payments ?? 0),
    };
    return {
      baseCurrency,
      exchangeRate: settings?.usdToNioRate ?? null,
      summary: {
        saleOrderCount: Number(summary.order_count ?? 0),
        revenue: Number(summary.revenue_minor ?? 0) / baseScale,
        collected: Number(summary.collected_minor ?? 0) / baseScale,
        outstanding: Number(summary.outstanding_minor ?? 0) / baseScale,
        cost: Number(summary.cost_minor ?? 0) / baseScale,
        sellingExpenses: Number(summary.selling_expense_minor ?? 0) / baseScale,
        operatingExpenses: expenses / baseScale,
        grossProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0)) / baseScale,
        netProfit: (Number(summary.revenue_minor ?? 0) - Number(summary.cost_minor ?? 0) -
          Number(summary.selling_expense_minor ?? 0)) / baseScale - expenses / baseScale,
      },
      cashMovements, reconciliation, rateAudit, unconverted,
    };
  }

  async deleteSale(saleId) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      WITH removed AS (
        DELETE FROM sales WHERE id = ?
        RETURNING product_id, product_name, quantity, stock_deducted
      ),
      restored AS (
        UPDATE products
        SET stock_quantity = products.stock_quantity + removed.quantity,
          attributes_json = CASE
            WHEN COALESCE(products.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
              OR (COALESCE(products.attributes_json::jsonb ->> 'availabilityMode', '') = ''
                AND COALESCE(products.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
            THEN products.attributes_json
            ELSE jsonb_set(jsonb_set(COALESCE(products.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
              to_jsonb(CASE WHEN products.stock_quantity + removed.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
          END
        FROM removed
        WHERE products.id = removed.product_id AND removed.stock_deducted = 1
        RETURNING products.id, products.name, products.stock_quantity
      ),
      movement AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT ?, restored.id, restored.name, 'sale_reversal', removed.quantity,
          restored.stock_quantity - removed.quantity, restored.stock_quantity,
          'Reintegro por anulación de venta', ?, ?
        FROM restored
        JOIN removed ON removed.product_id = restored.id
        RETURNING id
      )
      SELECT COUNT(*)::integer AS deleted_count FROM removed
    `, [
      String(saleId),
      "stock-sale-reversal-" + globalThis.crypto.randomUUID(),
      String(saleId),
      now,
    ]);
    return Number(row?.deleted_count ?? 0) > 0;
  }

  async listOperatingExpenses({ from = null, to = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
    const filters = [], values = [];
    if (from) { filters.push("e.expense_date >= ?"); values.push(from); }
    if (to) { filters.push("e.expense_date <= ?"); values.push(to); }
    const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
    const rows = await this.queryAll(`
      SELECT e.id, e.description, e.category, e.currency_code, e.amount_minor,
        e.payment_method, e.base_currency_code, e.base_amount_minor, e.exchange_rate_to_base,
        e.expense_date, e.notes, e.created_at, c.minor_unit,
        base_currency.minor_unit AS base_minor_unit
      FROM operating_expenses e
      JOIN currencies c ON c.code = e.currency_code
      LEFT JOIN currencies base_currency ON base_currency.code = e.base_currency_code
      ${where}
      ORDER BY e.expense_date DESC, e.created_at DESC, e.id DESC
      LIMIT ?
    `, [...values, safeLimit]);
    return rows.map(row => ({
      id: String(row.id), description: String(row.description), category: String(row.category),
      currency: String(row.currency_code),
      amount: Number(row.amount_minor) / (10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2)),
      paymentMethod: String(row.payment_method ?? "other"),
      baseCurrency: row.base_currency_code == null ? null : String(row.base_currency_code),
      baseAmount: row.base_amount_minor == null ? null :
        Number(row.base_amount_minor) / (10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2)),
      exchangeRateToBase: row.exchange_rate_to_base == null ? null : Number(row.exchange_rate_to_base),
      expenseDate: String(row.expense_date), notes: String(row.notes ?? ""),
      createdAt: String(row.created_at ?? ""),
    }));
  }

  async createOperatingExpense(expense) {
    if (!expense?.id || !expense?.description || !expense?.currency ||
        !Number.isSafeInteger(expense.amountMinor) || expense.amountMinor <= 0 ||
        !["cash", "transfer", "card", "other"].includes(expense.paymentMethod) ||
        !expense.baseCurrency || !Number.isSafeInteger(expense.baseAmountMinor) || expense.baseAmountMinor < 0 ||
        !Number.isFinite(expense.exchangeRateToBase) || expense.exchangeRateToBase <= 0) {
      throw new TypeError("A validated operating expense with accounting snapshot is required");
    }
    const timestampValue = this.clock();
    const createdAt = (timestampValue instanceof Date ? timestampValue : new Date(timestampValue)).toISOString();
    await this.queryRun(`
      INSERT INTO operating_expenses
        (id, description, category, currency_code, amount_minor, payment_method,
         base_currency_code, base_amount_minor, exchange_rate_to_base,
         expense_date, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [String(expense.id), String(expense.description), String(expense.category),
      String(expense.currency), expense.amountMinor, String(expense.paymentMethod),
      String(expense.baseCurrency), expense.baseAmountMinor, String(expense.exchangeRateToBase),
      String(expense.expenseDate), String(expense.notes ?? ""), createdAt]);
    return (await this.listOperatingExpenses({ limit: 300 })).find(item => item.id === String(expense.id)) ?? null;
  }

  async deleteOperatingExpense(expenseId) {
    const row = await this.queryFirst("DELETE FROM operating_expenses WHERE id = ? RETURNING id", [String(expenseId)]);
    return Boolean(row?.id);
  }

  async listSuppliers() {
    const rows = await this.queryAll(`
      SELECT s.id, s.name, s.contact_name, s.phone, s.email, s.country, s.city,
        s.supplier_type, s.currency_code, s.payment_terms, s.notes, s.is_active,
        s.created_at, s.updated_at,
        COUNT(DISTINCT po.id)::integer AS purchase_count
      FROM suppliers s
      LEFT JOIN purchase_orders po ON po.supplier_id = s.id
      GROUP BY s.id
      ORDER BY s.is_active DESC, lower(s.name) ASC, s.id ASC
    `);
    return rows.map(row => ({
      id: String(row.id), name: String(row.name), contactName: String(row.contact_name ?? ""),
      phone: String(row.phone ?? ""), email: String(row.email ?? ""), country: String(row.country ?? ""),
      city: String(row.city ?? ""), supplierType: String(row.supplier_type ?? "other"),
      currencyCode: String(row.currency_code), paymentTerms: String(row.payment_terms ?? ""),
      notes: String(row.notes ?? ""), isActive: asBoolean(row.is_active),
      purchaseCount: Number(row.purchase_count ?? 0), createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? ""),
    }));
  }

  async saveSupplier(supplier) {
    if (!supplier?.id || !supplier?.name || !supplier?.currencyCode) {
      throw new TypeError("A validated supplier record is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun(`
      INSERT INTO suppliers
        (id, name, contact_name, phone, email, country, city, supplier_type,
         currency_code, payment_terms, notes, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, contact_name = excluded.contact_name, phone = excluded.phone,
        email = excluded.email, country = excluded.country, city = excluded.city,
        supplier_type = excluded.supplier_type, currency_code = excluded.currency_code,
        payment_terms = excluded.payment_terms, notes = excluded.notes,
        is_active = excluded.is_active, updated_at = excluded.updated_at
    `, [
      String(supplier.id), String(supplier.name), String(supplier.contactName ?? ""),
      String(supplier.phone ?? ""), String(supplier.email ?? ""), String(supplier.country ?? "Nicaragua"),
      String(supplier.city ?? ""), String(supplier.supplierType ?? "other"),
      String(supplier.currencyCode), String(supplier.paymentTerms ?? ""), String(supplier.notes ?? ""),
      supplier.isActive === false ? 0 : 1, now, now,
    ]);
    return (await this.listSuppliers()).find(item => item.id === String(supplier.id)) ?? null;
  }

  async setSupplierActive(supplierId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("Supplier active state must be boolean");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.queryRun("UPDATE suppliers SET is_active = ?, updated_at = ? WHERE id = ?", [
      isActive ? 1 : 0, now, String(supplierId),
    ]);
    return (await this.listSuppliers()).find(item => item.id === String(supplierId)) ?? null;
  }

  async listPurchases({ supplierId = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 200) : 100;
    const where = supplierId ? "WHERE po.supplier_id = ?" : "";
    const rows = await this.queryAll(`
      SELECT po.id, po.supplier_id, s.name AS supplier_name, po.currency_code,
        po.base_currency_code, po.exchange_rate, po.base_subtotal_minor, po.base_discount_minor,
        po.base_total_minor, po.invoice_number, po.status, po.received_at, po.subtotal_minor, po.discount_minor, po.total_minor,
        po.paid_minor, po.balance_minor, po.due_date, po.purchased_at, po.notes,
        po.created_at, po.updated_at, c.minor_unit, bc.minor_unit AS base_minor_unit,
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', i.id, 'productId', i.product_id, 'productName', i.product_name,
            'quantity', i.quantity, 'unitCostMinor', i.unit_cost_minor,
            'lineTotalMinor', i.line_total_minor, 'unitCostBaseMinor', i.unit_cost_base_minor,
            'lineTotalBaseMinor', i.line_total_base_minor
          ) ORDER BY i.product_name)
          FROM purchase_order_items i WHERE i.order_id = po.id
        ), '[]'::json) AS items_json
      FROM purchase_orders po
      JOIN suppliers s ON s.id = po.supplier_id
      JOIN currencies c ON c.code = po.currency_code
      JOIN currencies bc ON bc.code = po.base_currency_code
      ${where}
      ORDER BY po.purchased_at DESC, po.created_at DESC
      LIMIT ?
    `, supplierId ? [String(supplierId), safeLimit] : [safeLimit]);
    return rows.map(row => {
      const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
      const baseScale = 10 ** (Number.isInteger(row.base_minor_unit) ? row.base_minor_unit : 2);
      const items = Array.isArray(row.items_json) ? row.items_json : parseJson(row.items_json, [], "purchase items");
      return {
        id: String(row.id), supplierId: String(row.supplier_id), supplierName: String(row.supplier_name),
        currency: String(row.currency_code), baseCurrency: String(row.base_currency_code),
        exchangeRate: Number(row.exchange_rate), invoiceNumber: String(row.invoice_number ?? ""),
        status: String(row.status), receivedAt: row.received_at ?? null, subtotal: Number(row.subtotal_minor) / scale,
        discount: Number(row.discount_minor) / scale, total: Number(row.total_minor) / scale,
        baseSubtotal: Number(row.base_subtotal_minor) / baseScale,
        baseDiscount: Number(row.base_discount_minor) / baseScale,
        baseTotal: Number(row.base_total_minor) / baseScale,
        paid: Number(row.paid_minor) / scale, balance: Number(row.balance_minor) / scale,
        dueDate: row.due_date ?? null, purchasedAt: String(row.purchased_at), notes: String(row.notes ?? ""),
        items: items.map(item => ({
          id: String(item.id), productId: item.productId == null ? null : String(item.productId),
          productName: String(item.productName ?? ""), quantity: Number(item.quantity),
          unitCost: Number(item.unitCostMinor) / scale, lineTotal: Number(item.lineTotalMinor) / scale,
          unitCostBase: Number(item.unitCostBaseMinor) / baseScale,
          lineTotalBase: Number(item.lineTotalBaseMinor) / baseScale,
        })),
      };
    });
  }

  async listPurchasePayments(orderId) {
    const row = await this.queryFirst(
      "SELECT currency_code FROM purchase_orders WHERE id = ?", [String(orderId)],
    );
    if (!row) return null;
    const currency = (await this.listEnabledCurrencies()).find(item => item.code === row.currency_code);
    const scale = 10 ** (currency?.minorUnit ?? 2);
    const rows = await this.queryAll(`
      SELECT p.id, p.amount_minor, p.payment_method, p.payment_kind, p.base_currency_code,
        p.base_amount_minor, p.exchange_rate_to_base, p.paid_at, p.created_at,
        base_currency.minor_unit AS base_minor_unit
      FROM purchase_order_payments p
      LEFT JOIN currencies base_currency ON base_currency.code = p.base_currency_code
      WHERE p.order_id = ?
      ORDER BY p.paid_at DESC, p.created_at DESC
    `, [String(orderId)]);
    return rows.map(payment => ({
      id: String(payment.id), amount: Number(payment.amount_minor) / scale,
      currency: row.currency_code, paymentMethod: String(payment.payment_method),
      paymentKind: String(payment.payment_kind ?? "installment"),
      baseCurrency: payment.base_currency_code == null ? null : String(payment.base_currency_code),
      baseAmount: payment.base_amount_minor == null ? null :
        Number(payment.base_amount_minor) / (10 ** (Number.isInteger(payment.base_minor_unit) ? payment.base_minor_unit : 2)),
      exchangeRateToBase: payment.exchange_rate_to_base == null ? null : Number(payment.exchange_rate_to_base),
      paidAt: String(payment.paid_at), createdAt: String(payment.created_at),
    }));
  }

  async getSupplierProfile(supplierId) {
    const supplier = (await this.listSuppliers()).find(item => item.id === String(supplierId));
    if (!supplier) return null;
    const summaryRows = await this.queryAll(`
      SELECT currency_code, COUNT(*)::integer AS order_count,
        COALESCE(SUM(total_minor), 0) AS purchased_minor,
        COALESCE(SUM(paid_minor), 0) AS paid_minor,
        COALESCE(SUM(balance_minor), 0) AS balance_minor,
        MAX(purchased_at) AS last_purchase_at
      FROM purchase_orders WHERE supplier_id = ?
      GROUP BY currency_code ORDER BY currency_code
    `, [String(supplierId)]);
    const currencies = new Map((await this.listEnabledCurrencies()).map(item => [item.code, item]));
    const summary = summaryRows.map(row => {
      const scale = 10 ** (currencies.get(row.currency_code)?.minorUnit ?? 2);
      return {
        currency: row.currency_code, orderCount: Number(row.order_count),
        purchased: Number(row.purchased_minor) / scale, paid: Number(row.paid_minor) / scale,
        outstanding: Number(row.balance_minor) / scale, lastPurchaseAt: row.last_purchase_at ?? null,
      };
    });
    const purchases = await this.listPurchases({ supplierId, limit: 200 });
    const purchaseHistory = await Promise.all(purchases.map(async purchase => ({
      ...purchase,
      payments: await this.listPurchasePayments(purchase.id),
    })));
    return { supplier, summary, purchases: purchaseHistory };
  }

  async createPurchaseOrder(order) {
    if (!order?.id || !Array.isArray(order.items) || order.items.length === 0) {
      throw new TypeError("A validated purchase order is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const itemPayload = order.items.map(item => ({
      id: item.id, movement_id: item.movementId, product_id: item.productId,
      product_name: item.productName, quantity: item.quantity,
      unit_cost_minor: item.unitCostMinor, line_total_minor: item.lineTotalMinor,
      unit_cost_base_minor: item.unitCostBaseMinor, line_total_base_minor: item.lineTotalBaseMinor,
    }));
    const inserted = await this.queryFirst(`
      WITH order_row AS (
        INSERT INTO purchase_orders
          (id, supplier_id, currency_code, base_currency_code, exchange_rate, invoice_number, status, received_at,
           subtotal_minor, discount_minor, total_minor, base_subtotal_minor, base_discount_minor,
           base_total_minor, paid_minor, balance_minor, due_date, purchased_at, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING id, base_currency_code, status
      ),
      input_rows AS (
        SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
          id text, movement_id text, product_id text, product_name text,
          quantity integer, unit_cost_minor bigint, line_total_minor bigint,
          unit_cost_base_minor bigint, line_total_base_minor bigint
        )
      ),
      inserted_items AS (
        INSERT INTO purchase_order_items
          (id, order_id, product_id, product_name, quantity, unit_cost_minor,
           line_total_minor, unit_cost_base_minor, line_total_base_minor, created_at)
        SELECT x.id, o.id, x.product_id, x.product_name, x.quantity,
          x.unit_cost_minor, x.line_total_minor, x.unit_cost_base_minor, x.line_total_base_minor, ?
        FROM input_rows x CROSS JOIN order_row o
        RETURNING id, product_id, product_name, quantity
      ),
      updated_products AS (
        UPDATE products p
        SET stock_quantity = p.stock_quantity + i.quantity,
          attributes_json = CASE
            WHEN COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
              OR (COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = ''
                AND COALESCE(p.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
            THEN p.attributes_json
            ELSE jsonb_set(jsonb_set(COALESCE(p.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
              to_jsonb(CASE WHEN p.stock_quantity + i.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
          END,
          purchase_cost_minor = x.unit_cost_base_minor,
          purchase_cost_currency_code = o.base_currency_code,
          updated_at = ?
        FROM inserted_items i
        JOIN input_rows x ON x.id = i.id
        CROSS JOIN order_row o
        WHERE p.id = i.product_id AND o.status = 'received'
        RETURNING p.id, p.name, p.stock_quantity, i.quantity, x.movement_id
      ),
      inserted_movements AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT u.movement_id, u.id, u.name, 'purchase', u.quantity,
          u.stock_quantity - u.quantity, u.stock_quantity,
          ?, o.id, ?
        FROM updated_products u CROSS JOIN order_row o
        RETURNING id
      ),
      inserted_payment AS (
        INSERT INTO purchase_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
           base_amount_minor, exchange_rate_to_base, paid_at, created_at)
        SELECT ?, o.id, ?, ?, ?, ?, ?, ?, ?, ?
        FROM order_row o WHERE ? > 0
        RETURNING id
      )
      SELECT id FROM order_row
    `, [
      order.id, order.supplierId, order.currency, order.baseCurrency, String(order.exchangeRate),
      order.invoiceNumber, order.status ?? "received",
      order.receivedAt ?? ((order.status ?? "received") === "received" ? order.purchasedAt : null),
      order.subtotalMinor, order.discountMinor, order.totalMinor,
      order.baseSubtotalMinor, order.baseDiscountMinor, order.baseTotalMinor,
      order.paidMinor, order.balanceMinor, order.dueDate, order.purchasedAt, order.notes, now, now,
      JSON.stringify(itemPayload), now, now,
      order.movementReason, now,
      order.initialPaymentId, order.paidMinor, order.paymentMethod, order.initialPaymentKind ?? "installment",
      order.initialPaymentBaseCurrency ?? order.baseCurrency,
      order.initialPaymentBaseAmountMinor ?? order.paidMinor,
      String(order.initialPaymentExchangeRateToBase ?? order.exchangeRate),
      order.purchasedAt, now, order.paidMinor,
    ]);
    if (!inserted?.id) throw new Error("La compra no pudo registrarse");
    return (await this.listPurchases({ supplierId: order.supplierId, limit: 200 }))
      .find(item => item.id === String(order.id)) ?? null;
  }

  async receivePurchaseOrder(orderId, receipt) {
    if (!receipt?.receivedAt || !Array.isArray(receipt.movements) || receipt.movements.length === 0) {
      throw new TypeError("A validated purchase receipt is required");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const movementPayload = receipt.movements.map(item => ({
      purchase_item_id: String(item.purchaseItemId),
      movement_id: String(item.movementId),
    }));
    const received = await this.queryFirst(`
      WITH received_order AS (
        UPDATE purchase_orders
        SET status = 'received', received_at = ?, updated_at = ?
        WHERE id = ? AND status = 'reserved'
        RETURNING id, base_currency_code, invoice_number
      ),
      movement_ids AS (
        SELECT * FROM jsonb_to_recordset(?::jsonb) AS x(
          purchase_item_id text, movement_id text
        )
      ),
      receipt_items AS (
        SELECT i.id, i.product_id, i.product_name, i.quantity,
          i.unit_cost_base_minor, m.movement_id
        FROM purchase_order_items i
        JOIN movement_ids m ON m.purchase_item_id = i.id
        JOIN received_order o ON o.id = i.order_id
      ),
      updated_products AS (
        UPDATE products p
        SET stock_quantity = p.stock_quantity + i.quantity,
          attributes_json = CASE
            WHEN COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = 'manual'
              OR (COALESCE(p.attributes_json::jsonb ->> 'availabilityMode', '') = ''
                AND COALESCE(p.attributes_json::jsonb ->> 'availability', '') IN ('on_order', 'out_of_stock'))
            THEN p.attributes_json
            ELSE jsonb_set(jsonb_set(COALESCE(p.attributes_json::jsonb, '{}'::jsonb), '{availabilityMode}', '"automatic"'::jsonb, true), '{availability}',
              to_jsonb(CASE WHEN p.stock_quantity + i.quantity > 0 THEN 'available' ELSE 'on_order' END), true)::text
          END,
          purchase_cost_minor = i.unit_cost_base_minor,
          purchase_cost_currency_code = o.base_currency_code,
          updated_at = ?
        FROM receipt_items i
        CROSS JOIN received_order o
        WHERE p.id = i.product_id
        RETURNING p.id, p.name, p.stock_quantity, i.quantity, i.movement_id
      ),
      inserted_movements AS (
        INSERT INTO inventory_stock_movements
          (id, product_id, product_name, movement_type, quantity_change,
           quantity_before, quantity_after, reason, reference_id, created_at)
        SELECT u.movement_id, u.id, u.name, 'purchase', u.quantity,
          u.stock_quantity - u.quantity, u.stock_quantity,
          ?, o.id, ?
        FROM updated_products u
        CROSS JOIN received_order o
        RETURNING id
      )
      SELECT id FROM received_order
    `, [
      receipt.receivedAt, now, String(orderId), JSON.stringify(movementPayload),
      now, receipt.movementReason, now,
    ]);
    if (!received?.id) return null;
    return (await this.listPurchases({ limit: 200 }))
      .find(item => item.id === String(orderId)) ?? null;
  }

  async registerPurchasePayment(orderId, payment) {
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const result = await this.queryFirst(`
      WITH updated AS (
        UPDATE purchase_orders
        SET paid_minor = paid_minor + ?, balance_minor = balance_minor - ?, updated_at = ?
        WHERE id = ? AND balance_minor >= ?
        RETURNING id
      ),
      inserted AS (
        INSERT INTO purchase_order_payments
          (id, order_id, amount_minor, payment_method, payment_kind, base_currency_code,
           base_amount_minor, exchange_rate_to_base, paid_at, created_at)
        SELECT ?, updated.id, ?, ?, ?, ?, ?, ?, ?, ? FROM updated
        RETURNING id
      )
      SELECT id FROM updated
    `, [
      payment.amountMinor, payment.amountMinor, now, String(orderId), payment.amountMinor,
      payment.id, payment.amountMinor, payment.paymentMethod, payment.paymentKind ?? "installment",
      payment.baseCurrency, payment.baseAmountMinor, String(payment.exchangeRateToBase),
      payment.paidAt, now,
    ]);
    if (!result?.id) return null;
    const payments = await this.listPurchasePayments(orderId);
    return { order: (await this.listPurchases({ limit: 200 })).find(item => item.id === String(orderId)) ?? null, payments };
  }

  async getInventoryIntelligence({ from = null, lowStockThreshold = 3 } = {}) {
    const start = from || new Date(new Date(this.clock()).getTime() - 30 * 86400000).toISOString().slice(0, 10);
    const rows = await this.queryAll(`
      WITH sold AS (
        SELECT product_id, SUM(quantity)::integer AS units_30d
        FROM (
          SELECT product_id, quantity FROM sales
          WHERE stock_deducted = 1 AND sold_at >= ?
          UNION ALL
          SELECT i.product_id, i.quantity
          FROM sales_order_items i
          JOIN sales_orders o ON o.id = i.order_id
          WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
            AND o.is_historical = 0 AND o.sold_at >= ?
        ) all_sales
        WHERE product_id IS NOT NULL
        GROUP BY product_id
      )
      SELECT p.id, p.name, p.product_type, p.stock_quantity,
        p.purchase_cost_minor, p.purchase_cost_currency_code, c.minor_unit,
        COALESCE(s.units_30d, 0)::integer AS units_30d,
        (SELECT po.purchased_at FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_at,
        (SELECT i.unit_cost_base_minor FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_cost_base_minor,
        (SELECT po.base_currency_code FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_currency,
        (SELECT bc.minor_unit FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          JOIN currencies bc ON bc.code = po.base_currency_code
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_purchase_base_minor_unit,
        (SELECT sp.name FROM purchase_order_items i
          JOIN purchase_orders po ON po.id = i.order_id
          JOIN suppliers sp ON sp.id = po.supplier_id
          WHERE i.product_id = p.id ORDER BY po.purchased_at DESC, po.created_at DESC LIMIT 1) AS last_supplier_name
      FROM products p
      LEFT JOIN sold s ON s.product_id = p.id
      LEFT JOIN currencies c ON c.code = p.purchase_cost_currency_code
      ORDER BY p.stock_quantity ASC, lower(p.name) ASC
    `, [start, start]);
    const threshold = Math.max(1, Number(lowStockThreshold) || 3);
    return rows.map(row => {
      const scale = 10 ** (Number.isInteger(row.minor_unit) ? row.minor_unit : 2);
      const stock = Number(row.stock_quantity ?? 0);
      const units30d = Number(row.units_30d ?? 0);
      const averageDaily = units30d / 30;
      const coverageDays = averageDaily > 0 ? Math.round((stock / averageDaily) * 10) / 10 : null;
      const replenishment = calculateInventoryReplenishment({ stock, unitsSold: units30d });
      const cost = Number(row.purchase_cost_minor ?? 0) / scale;
      const lastBaseScale = 10 ** (Number.isInteger(row.last_purchase_base_minor_unit) ? row.last_purchase_base_minor_unit : 2);
      const lastCost = row.last_purchase_cost_base_minor == null ? null : Number(row.last_purchase_cost_base_minor) / lastBaseScale;
      return {
        productId: String(row.id), productName: String(row.name), productType: String(row.product_type ?? ""),
        stock, threshold, status: stock === 0 ? "out" : stock <= threshold ? "low" : "healthy",
        unitsSold30d: units30d, averageDailySales: Math.round(averageDaily * 100) / 100,
        coverageDays, suggestedReorder: replenishment.suggestedReorder,
        reorderTargetStock: replenishment.targetStock, reorderCoverageDays: replenishment.targetCoverageDays,
        currency: String(row.purchase_cost_currency_code),
        stockValue: cost * stock, currentUnitCost: cost, lastPurchaseCost: lastCost,
        lastPurchaseCurrency: row.last_purchase_base_currency ?? null,
        lastPurchaseAt: row.last_purchase_at ?? null, lastSupplierName: row.last_supplier_name ?? null,
      };
    });
  }


  /**
   * Reconstructs each product's time-weighted average stock from the auditable
   * movement ledger, then divides stock-deducted units sold by that average.
   */
  async getInventoryRotation({ days = 30 } = {}) {
    const requestedDays = Number(days);
    if (![30, 60, 90].includes(requestedDays)) throw new TypeError("El período debe ser de 30, 60 o 90 días");
    const clockValue = this.clock();
    const endAt = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString();
    const endMs = new Date(endAt).getTime();
    const requestedStartMs = endMs - requestedDays * 86400000;
    const history = await this.queryFirst(`
      SELECT MIN(created_at)::text AS history_start_at,
        (SELECT COUNT(*)::integer FROM products p
         WHERE p.stock_quantity > 0 AND NOT EXISTS (
           SELECT 1 FROM inventory_stock_movements m WHERE m.product_id = p.id
         )) AS untracked_products
      FROM inventory_stock_movements
    `);
    const rawHistoryStart = history?.history_start_at ?? null;
    const parsedHistoryStart = rawHistoryStart ? new Date(rawHistoryStart).getTime() : Number.NaN;
    const historyStartMs = Number.isFinite(parsedHistoryStart) && parsedHistoryStart <= endMs ? parsedHistoryStart : null;
    const startMs = historyStartMs === null ? endMs : Math.max(requestedStartMs, historyStartMs);
    const startAt = new Date(startMs).toISOString();
    const effectiveDays = Math.max(0, (endMs - startMs) / 86400000);
    const historyStartDate = historyStartMs === null ? null : new Date(historyStartMs).toISOString();
    const untrackedProducts = Number(history?.untracked_products ?? 0);
    const historyAvailable = historyStartMs !== null && effectiveDays > 0;
    const historyLimited = !historyAvailable || startMs > requestedStartMs + 60000;

    if (!historyAvailable) {
      return {
        requestedDays, effectiveDays: 0, from: null, to: endAt, historyStartDate,
        historyAvailable: false, historyLimited: true,
        dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
        summary: { unitsSold: null, averageStockUnits: null, rotationRate: null, daysPerTurn: null, status: "insufficient_history" },
        items: [],
      };
    }

    const startDate = startAt.slice(0, 10), endDate = endAt.slice(0, 10);
    const rows = await this.queryAll(`
      WITH movement_rows AS (
        SELECT COALESCE(product_id, reference_id) AS product_id, product_name,
          created_at::timestamptz AS point_at, quantity_after::numeric AS quantity_after, id
        FROM inventory_stock_movements
        WHERE COALESCE(product_id, reference_id) IS NOT NULL
          AND created_at::timestamptz <= ?::timestamptz
      ),
      product_ids AS (SELECT DISTINCT product_id FROM movement_rows),
      opening AS (
        SELECT DISTINCT ON (product_id) product_id, product_name, quantity_after, point_at, id
        FROM movement_rows WHERE point_at <= ?::timestamptz
        ORDER BY product_id, point_at DESC, id DESC
      ),
      latest_names AS (
        SELECT DISTINCT ON (product_id) product_id, product_name
        FROM movement_rows ORDER BY product_id, point_at DESC, id DESC
      ),
      anchors AS (
        SELECT ids.product_id,
          COALESCE(p.name, opening.product_name, latest_names.product_name, 'Producto retirado') AS product_name,
          COALESCE(opening.quantity_after, 0)::numeric AS quantity_after,
          ?::timestamptz AS point_at, '0'::text AS movement_id
        FROM product_ids ids
        LEFT JOIN products p ON p.id = ids.product_id
        LEFT JOIN opening ON opening.product_id = ids.product_id
        LEFT JOIN latest_names ON latest_names.product_id = ids.product_id
      ),
      movement_points AS (
        SELECT product_id, product_name, quantity_after, point_at, id AS movement_id
        FROM movement_rows WHERE point_at > ?::timestamptz AND point_at < ?::timestamptz
      ),
      timeline AS (
        SELECT * FROM anchors
        UNION ALL SELECT * FROM movement_points
      ),
      intervals AS (
        SELECT product_id, product_name, quantity_after, point_at,
          LEAD(point_at, 1, ?::timestamptz) OVER (
            PARTITION BY product_id ORDER BY point_at, movement_id
          ) AS next_at
        FROM timeline
      ),
      average_stock AS (
        SELECT product_id, MAX(product_name) AS product_name,
          SUM(quantity_after * GREATEST(EXTRACT(EPOCH FROM (next_at - point_at)), 0))
          / NULLIF(EXTRACT(EPOCH FROM (?::timestamptz - ?::timestamptz)), 0) AS average_stock_units
        FROM intervals GROUP BY product_id
      ),
      sold AS (
        SELECT product_id, SUM(quantity)::integer AS units_sold FROM (
          SELECT product_id, quantity FROM sales
          WHERE stock_deducted = 1 AND product_id IS NOT NULL AND sold_at >= ? AND sold_at <= ?
          UNION ALL
          SELECT i.product_id, i.quantity FROM sales_order_items i
          JOIN sales_orders o ON o.id = i.order_id
          WHERE i.stock_deducted = 1 AND i.product_id IS NOT NULL
            AND o.is_historical = 0 AND o.sold_at >= ? AND o.sold_at <= ?
        ) sale_rows GROUP BY product_id
      ),
      all_product_ids AS (
        SELECT product_id FROM average_stock UNION SELECT product_id FROM sold
      )
      SELECT ids.product_id,
        COALESCE(p.name, average_stock.product_name, 'Producto retirado') AS product_name,
        COALESCE(p.stock_quantity, 0)::integer AS current_stock,
        COALESCE(average_stock.average_stock_units, 0)::numeric AS average_stock_units,
        COALESCE(sold.units_sold, 0)::integer AS units_sold
      FROM all_product_ids ids
      LEFT JOIN products p ON p.id = ids.product_id
      LEFT JOIN average_stock ON average_stock.product_id = ids.product_id
      LEFT JOIN sold ON sold.product_id = ids.product_id
      ORDER BY units_sold ASC, lower(COALESCE(p.name, average_stock.product_name, '')) ASC
    `, [endAt, startAt, startAt, startAt, endAt, endAt, endAt, startAt, startDate, endDate, startDate, endDate]);

    const round = (value, places = 2) => {
      const numeric = Number(value), factor = 10 ** places;
      return Number.isFinite(numeric) ? Math.round(numeric * factor) / factor : 0;
    };
    const items = rows.map(row => {
      const unitsSold = Number(row.units_sold ?? 0);
      const averageStockUnits = Number(row.average_stock_units ?? 0);
      return {
        productId: String(row.product_id), productName: String(row.product_name ?? "Producto sin nombre"),
        currentStock: Number(row.current_stock ?? 0), unitsSold,
        averageStockUnits: round(averageStockUnits),
        ...calculateInventoryRotationMetrics({ unitsSold, averageStockUnits, periodDays: effectiveDays }),
      };
    });
    const unitsSold = items.reduce((sum, item) => sum + item.unitsSold, 0);
    const averageStockUnits = items.reduce((sum, item) => sum + item.averageStockUnits, 0);
    return {
      requestedDays, effectiveDays: round(effectiveDays), from: startAt, to: endAt,
      historyStartDate, historyAvailable: true, historyLimited,
      dataQuality: { complete: untrackedProducts === 0, untrackedProducts },
      summary: {
        unitsSold, averageStockUnits: round(averageStockUnits),
        ...calculateInventoryRotationMetrics({ unitsSold, averageStockUnits, periodDays: effectiveDays }),
      },
      items,
    };
  }

  async listStockMovements({ limit = 50 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
    const rows = await this.queryAll(`
      SELECT id, product_id, product_name, movement_type, quantity_change,
        quantity_before, quantity_after, reason, reference_id, created_at
      FROM inventory_stock_movements
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `, [safeLimit]);
    return rows.map(row => ({
      id: String(row.id),
      productId: row.product_id == null ? null : String(row.product_id),
      productName: String(row.product_name ?? ""),
      type: String(row.movement_type),
      quantityChange: Number(row.quantity_change),
      quantityBefore: Number(row.quantity_before),
      quantityAfter: Number(row.quantity_after),
      reason: String(row.reason ?? ""),
      referenceId: row.reference_id == null ? null : String(row.reference_id),
      createdAt: String(row.created_at),
    }));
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
      INSERT INTO catalog_categories (id, name, slug, template_id, department_id, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        slug = excluded.slug,
        template_id = excluded.template_id,
        department_id = excluded.department_id,
        is_active = excluded.is_active,
        sort_order = excluded.sort_order
    `, [
      String(category.id),
      String(category.name),
      String(category.slug),
      String(category.templateId ?? "general-products"),
      normalizeCatalogDepartmentId(category.departmentId),
      category.isActive === false ? 0 : 1,
      Number.isInteger(category.sortOrder) ? category.sortOrder : 0,
    ]);
    return this.listCategories().then(items => items.find(item => item.id === String(category.id)) ?? null);
  }

  async getCategory(categoryId) {
    const row = await this.queryFirst(
      "SELECT id, name, slug, template_id, department_id, is_active, sort_order FROM catalog_categories WHERE id = ?",
      [String(categoryId)],
    );
    if (!row) return null;
    return {
      id: String(row.id),
      name: row.name,
      slug: row.slug,
      templateId: row.template_id ?? null,
      departmentId: normalizeCatalogDepartmentId(row.department_id ?? null),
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
