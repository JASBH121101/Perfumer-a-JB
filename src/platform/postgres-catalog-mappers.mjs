/**
 * Pure mapping and SQL projection helpers shared by PostgreSQL domain adapters.
 */
export const PRODUCT_SELECT = `
  SELECT
    p.id, p.sku, p.name, p.slug, p.template_category_id, p.catalog_category_id, p.commercial_line_id,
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

export function parseJson(value, fallback, label) {
  if (value == null || value === "") return fallback;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error("Stored " + label + " JSON is invalid");
  }
}

export function asBoolean(value) {
  return value === true || value === 1;
}

export function normalizeCatalogText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es").trim();
}

export function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/gu, match => "\\" + match);
}

export function slugifyCatalogSegment(value) {
  return normalizeCatalogText(value).replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "");
}

export function publicProductTypeFromRows(row) {
  const type = String(row?.product_type ?? "").trim();
  if (!type) return null;
  const normalized = normalizeCatalogText(type).replace(/[\s-]+/gu, "_");
  if (["perfume", "fragrance", "traditional_attar", "concentrated_perfume_oil",
    "attar_labelled_perfume_oil", "attar_oil", "travel_spray", "manufacturer_sample"].includes(normalized)) {
    return { id: "perfumes", label: "Perfumes / Fragancias" };
  }
  if (["body_mist", "body_spray"].includes(normalized)) return { id: "body-mist", label: "Body mist" };
  if (["perfume_set", "set"].includes(normalized)) return { id: "sets", label: "Sets" };
  if (normalized === "decant") return { id: "decants", label: "Decants" };
  return null;
}

export function publicSegmentFromRows(row) {
  const classification = String(row.classification ?? "").trim();
  const family = String(row.commercial_family ?? "").trim();
  const normalizedClassification = normalizeCatalogText(classification);
  if (normalizedClassification === "generico") {
    return { id: "classification:generico", label: "Genéricos" };
  }
  if (family) {
    const familyLabel = family === "Árabe" ? "Árabes" : family === "Diseñador" ? "Diseñadores" : family;
    return { id: "family:" + slugifyCatalogSegment(family), label: familyLabel };
  }
  if (normalizedClassification === "inspiracion") {
    return { id: "classification:inspiracion", label: "Inspiraciones" };
  }
  if (!classification) return null;
  const label = normalizedClassification === "original" ? "Originales"
    : normalizedClassification === "generico" ? "Genéricos"
    : classification;
  return { id: "classification:" + slugifyCatalogSegment(classification), label };
}

export const PUBLIC_SEGMENT_SQL = (() => {
  const normalize = expression => `translate(lower(trim(${expression})), 'áéíóúüñ', 'aeiouun')`;
  const slug = expression => `trim(both '-' from regexp_replace(${normalize(expression)}, '[^a-z0-9]+', '-', 'g'))`;
  const classification = "COALESCE(p.attributes_json::jsonb ->> 'classification', '')";
  const family = "COALESCE(p.attributes_json::jsonb ->> 'commercialFamily', '')";
  return `CASE
    WHEN ${normalize(classification)} = 'generico' THEN 'classification:generico'
    WHEN trim(${family}) <> '' THEN 'family:' || ${slug(family)}
    WHEN ${normalize(classification)} = 'inspiracion' THEN 'classification:inspiracion'
    WHEN trim(${classification}) <> '' THEN 'classification:' || ${slug(classification)}
    ELSE ''
  END`;
})();

export function groupProductRows(rows, primaryCurrency = "USD") {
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
        commercialLineId: row.commercial_line_id ?? null,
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

