/**
 * catalog persistence operations.
 * These functions execute with a PostgresCatalogRepository instance as `this`.
 */
import { PRODUCT_SELECT, PUBLIC_SEGMENT_SQL, normalizeCatalogText, escapeLikePattern, publicSegmentFromRows, groupProductRows } from "./postgres-catalog-mappers.mjs";

function slugifyCatalogFacet(value) {
  return normalizeCatalogText(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}
function publicClassificationFromRows(row) {
  const normalized = normalizeCatalogText(row.classification ?? "");
  if (normalized === "inspiracion") return { id: "classification:inspiracion", label: "Inspiraciones" };
  if (normalized === "original") return { id: "classification:original", label: "Originales" };
  return null;
}
const CLASSIFICATION_SQL = "CASE WHEN translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'classification', ''))), 'áéíóúüñ', 'aeiouun') = 'inspiracion' THEN 'classification:inspiracion' WHEN translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'classification', ''))), 'áéíóúüñ', 'aeiouun') = 'original' THEN 'classification:original' ELSE '' END";
const COMMERCIAL_FAMILY_VALUE_SQL = "COALESCE(NULLIF(trim(p.attributes_json::jsonb ->> 'commercialFamily'), ''), '')";
const COMMERCIAL_FAMILY_SQL = "CASE WHEN trim(" + COMMERCIAL_FAMILY_VALUE_SQL + ") <> '' THEN 'family:' || trim(both '-' from regexp_replace(translate(lower(trim(" + COMMERCIAL_FAMILY_VALUE_SQL + ")), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]+', '-', 'g')) ELSE '' END";

export async function getProductRows(filter, values = []) {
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

/** Fetch only the explicitly selected, currently publishable hero products. */
export async function getPublicProductsByIds(ids = []) {
  if (!Array.isArray(ids)) throw new TypeError("Product IDs must be an array");
  const productIds = [...new Set(ids.filter(value => typeof value === "string" && value.trim().length > 0 && value.length <= 160))].slice(0, 8);
  if (!productIds.length) return [];
  const placeholders = productIds.map(() => "?").join(", ");
  return this.getProductRows(
    `p.id IN (${placeholders})
      AND p.status IN ('active', 'published')
      AND (p.catalog_category_id IS NULL OR EXISTS (
        SELECT 1 FROM catalog_categories active_category
        WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
      ))`,
    productIds,
  );
}

export async function getPublicCatalogPage({ filters = {}, pageSize = 12, searchableKeysByCategory = {} } = {}) {
  const query = String(filters.q ?? filters.search ?? "").trim();
  const categoryFilter = String(filters.category ?? "").trim();
  const segmentFilter = String(filters.segment ?? "").trim();
  const productTypeFilter = String(filters.productType ?? filters.product_type ?? "").trim();
  const classificationFilter = String(filters.classification ?? filters.clasificacion ?? "").trim();
  const familyFilter = String(filters.family ?? filters.familia ?? "").trim();
  const audienceFilter = String(filters.audience ?? filters.gender ?? filters.genero ?? "").trim();
  const availabilityFilter = String(filters.availability ?? "").trim();
  if (query.length > 100) throw new TypeError("Search query must contain at most 100 characters");
  if (categoryFilter.length > 100) throw new TypeError("Category filter must contain at most 100 characters");
  if (segmentFilter.length > 100) throw new TypeError("Segment filter must contain at most 100 characters");
  if (productTypeFilter.length > 100) throw new TypeError("Product type filter must contain at most 100 characters");
  if (classificationFilter.length > 100) throw new TypeError("Classification filter must contain at most 100 characters");
  if (familyFilter.length > 100) throw new TypeError("Family filter must contain at most 100 characters");
  if (audienceFilter.length > 100) throw new TypeError("Audience filter must contain at most 100 characters");
  if (availabilityFilter && !["available", "on_order", "out_of_stock"].includes(availabilityFilter)) {
    throw new TypeError("Availability filter must be available, on_order or out_of_stock");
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
    if (category?.id) {
      const scopedRows = await this.queryAll(
        "SELECT id FROM catalog_categories WHERE is_active = 1 AND (id = ? OR parent_category_id = ?)",
        [String(category.id), String(category.id)],
      );
      const availableIds = new Set(categoryIds);
      const scopedIds = [...new Set(scopedRows
        .map(row => String(row.id))
        .filter(id => availableIds.has(id)))];
      if (scopedIds.length) {
        categoryScope += " AND p.catalog_category_id IN (" + scopedIds.map(() => "?").join(", ") + ")";
        categoryValues.push(...scopedIds);
      } else {
        categoryScope += " AND 1 = 0";
      }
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

  const productTypeRows = await this.queryAll(`
    SELECT COALESCE(p.template_category_id, '') AS product_type,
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

  const classificationRows = await this.queryAll("SELECT COALESCE(p.attributes_json::jsonb ->> 'classification', '') AS classification, COUNT(DISTINCT p.id)::integer AS count FROM products p WHERE " + categoryScope + " GROUP BY 1", categoryValues);
  const classificationCounts = new Map();
  for (const row of classificationRows) {
    const classification = publicClassificationFromRows(row);
    const count = Number(row.count ?? 0);
    if (!classification || !Number.isSafeInteger(count) || count < 1) continue;
    const current = classificationCounts.get(classification.id);
    if (current) current.count += count; else classificationCounts.set(classification.id, { ...classification, count });
  }
  const classificationOrder = ["classification:inspiracion", "classification:original"];
  const classifications = [...classificationCounts.values()].sort((a, b) => classificationOrder.indexOf(a.id) - classificationOrder.indexOf(b.id));
  const selectedClassification = classifications.find(item => item.id === classificationFilter)?.id ?? "";
  const familyRows = await this.queryAll("SELECT " + COMMERCIAL_FAMILY_VALUE_SQL + " AS commercial_family, COUNT(DISTINCT p.id)::integer AS count FROM products p WHERE " + categoryScope + " GROUP BY 1", categoryValues);
  const familyCounts = new Map();
  for (const row of familyRows) {
    const label = String(row.commercial_family ?? "").trim();
    const id = "family:" + slugifyCatalogFacet(label);
    const count = Number(row.count ?? 0);
    if (!label || id === "family:" || !Number.isSafeInteger(count) || count < 1) continue;
    const current = familyCounts.get(id);
    if (current) current.count += count; else familyCounts.set(id, { id, label, count });
  }
  const families = [...familyCounts.values()].sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
  const selectedFamily = families.length > 1 ? (families.find(item => item.id === familyFilter)?.id ?? "") : "";
  const AUDIENCE_SQL = "CASE " +
    "WHEN translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'audience', ''))), 'áéíóúüñ', 'aeiouun') IN ('hombre', 'caballero', 'masculino') THEN 'hombre' " +
    "WHEN translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'audience', ''))), 'áéíóúüñ', 'aeiouun') IN ('mujer', 'dama', 'femenino') THEN 'mujer' " +
    "WHEN translate(lower(trim(COALESCE(p.attributes_json::jsonb ->> 'audience', ''))), 'áéíóúüñ', 'aeiouun') = 'unisex' THEN 'unisex' ELSE '' END";
  let audienceFacetScope = categoryScope;
  const audienceFacetValues = [...categoryValues];
  if (selectedProductType) {
    audienceFacetScope += " AND p.template_category_id = ?";
    audienceFacetValues.push(selectedProductType);
  }
  if (selectedClassification) {
    audienceFacetScope += " AND " + CLASSIFICATION_SQL + " = ?";
    audienceFacetValues.push(selectedClassification);
  }
  if (selectedFamily) {
    audienceFacetScope += " AND " + COMMERCIAL_FAMILY_SQL + " = ?";
    audienceFacetValues.push(selectedFamily);
  }
  const audienceRows = await this.queryAll(
    "SELECT " + AUDIENCE_SQL + " AS audience, COUNT(DISTINCT p.id)::integer AS count FROM products p WHERE " + audienceFacetScope + " GROUP BY 1",
    audienceFacetValues,
  );
  const audienceLabels = { hombre: "Hombre", mujer: "Mujer", unisex: "Unisex" };
  const audienceCounts = new Map();
  for (const row of audienceRows) {
    const key = String(row.audience ?? "").trim().toLowerCase();
    const count = Number(row.count ?? 0);
    if (!audienceLabels[key] || !Number.isSafeInteger(count) || count < 1) continue;
    audienceCounts.set(key, (audienceCounts.get(key) ?? 0) + count);
  }
  const audienceOrder = ["hombre", "mujer", "unisex"];
  const audiences = audienceOrder
    .filter(key => audienceCounts.has(key))
    .map(key => ({ id: key, label: audienceLabels[key], count: audienceCounts.get(key) }));
  const selectedAudience = audiences.find(item => item.id === audienceFilter)?.id ?? "";
  let where = categoryScope;
  const values = [...categoryValues];
  if (selectedClassification) { where += " AND " + CLASSIFICATION_SQL + " = ?"; values.push(selectedClassification); }
  if (selectedFamily) { where += " AND " + COMMERCIAL_FAMILY_SQL + " = ?"; values.push(selectedFamily); }
  if (selectedProductType) {
    where += " AND p.template_category_id = ?";
    values.push(selectedProductType);
  }
  if (selectedSegment) {
    where += " AND " + PUBLIC_SEGMENT_SQL + " = ?";
    values.push(selectedSegment);
  }
  if (selectedAudience) {
    where += " AND " + AUDIENCE_SQL + " = ?";
    values.push(selectedAudience);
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
      p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id, p.commercial_line_id,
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
    catalogFacetVisibility: settings.catalogFacetVisibility,
    total,
    page,
    pageSize: safePageSize,
    pages,
    categoryIds,
    segments,
    selectedSegment,
    productTypes,
    selectedProductType,
    classifications,
    selectedClassification,
    families,
    selectedFamily,
    audiences,
    selectedAudience,
    search: query,
  };
}

/**
 * Advisor reads only visible, non-set inventory. This preserves advisor
 * matching semantics while avoiding drafts and products in disabled categories.
 */

export async function listPublicAdvisorProducts() {
  return this.getProductRows(`p.status IN ('active', 'published')
    AND COALESCE(p.product_type, '') <> 'perfume_set'
    AND (p.catalog_category_id IS NULL OR EXISTS (
      SELECT 1 FROM catalog_categories active_category
      WHERE active_category.id = p.catalog_category_id AND active_category.is_active = 1
    ))`);
}

export async function getPublicProductBySlug(slug) {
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

export async function listProducts() {
  return this.getProductRows("1 = 1");
}

export async function getProduct(productId) {
  const rows = await this.getProductRows("p.id = ?", [String(productId)]);
  return rows[0] ?? null;
}

export async function saveProduct(product) {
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
        id, sku, name, slug, template_category_id, catalog_category_id, commercial_line_id,
        product_type, description, status, is_featured, sort_order,
        attributes_json, images_json, tags_json, purchase_cost_minor,
        purchase_cost_currency_code, stock_quantity, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        sku = excluded.sku,
        name = excluded.name,
        slug = excluded.slug,
        template_category_id = excluded.template_category_id,
        catalog_category_id = excluded.catalog_category_id,
        commercial_line_id = excluded.commercial_line_id,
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
      product.commercialLineId ?? null,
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
