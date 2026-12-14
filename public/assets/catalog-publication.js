const PUBLIC_STATUSES = new Set(["active", "published"]);

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es")
    .trim();
}

export function slugifyCatalogValue(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
}

export function isCatalogProductPublic(product) {
  return Boolean(product && PUBLIC_STATUSES.has(String(product.status ?? "")));
}

/**
 * Canonicalize availability values used by older imports and Admin forms.
 * Unknown non-empty values stay unknown; they must never imply "Disponible".
 */
export function normalizeCatalogAvailability(value) {
  const normalized = normalizeText(value).replace(/[\s-]+/gu, "_");
  if (["on_order", "bajo_pedido", "por_encargo", "pedido"].includes(normalized)) return "on_order";
  if (["out_of_stock", "agotado", "sin_stock", "unavailable"].includes(normalized)) return "out_of_stock";
  if (["available", "disponible", "in_stock", "en_stock"].includes(normalized)) return "available";
  return normalized ? "unknown" : "";
}

/**
 * A single availability rule for storefront channels and generated catalogues.
 * An explicit "on_order" flag takes precedence; otherwise recorded stock is
 * authoritative. Stock quantities and purchase costs are never returned.
 */
export function resolveCatalogAvailability(product) {
  const attributes = product?.attributes && typeof product.attributes === "object"
    ? product.attributes : {};
  const rawAvailability = attributes.availability ?? product?.availability;
  const explicit = normalizeCatalogAvailability(rawAvailability);
  const mode = String(attributes.availabilityMode ?? "").trim().toLowerCase();
  const rawQuantity = product?.stockQuantity ?? product?.stock_quantity;
  const hasQuantity = rawQuantity !== undefined && rawQuantity !== null && rawQuantity !== "";
  const quantity = hasQuantity ? Number(rawQuantity) : null;
  const validQuantity = Number.isFinite(quantity) && quantity >= 0;

  // Preserve an explicit manual override. Legacy "Bajo pedido" and
  // "Agotado" values remain manual until the owner opts into automation.
  const legacyManual = !mode && (explicit === "on_order" || explicit === "out_of_stock");
  if (mode === "manual" || legacyManual) {
    if (explicit === "on_order" || explicit === "out_of_stock") return explicit;
    if (explicit === "available" && validQuantity && quantity > 0) return "available";
    if (explicit === "available" && validQuantity && quantity === 0) return "on_order";
    return explicit === "available" ? "available" : "unknown";
  }

  // Automatic mode derives the customer-facing status from real stock.
  if (validQuantity) return quantity > 0 ? "available" : "on_order";
  if (explicit === "available" || explicit === "on_order" || explicit === "out_of_stock") return explicit;
  return String(rawAvailability ?? "").trim() ? "unknown" : "available";
}

function addCollection(collections, value) {
  if (!value || typeof value !== "object") return;
  const id = String(value.id ?? "").trim();
  const name = String(value.name ?? "").trim();
  if (!id || !name || collections.some(item => item.id === id)) return;
  collections.push({ id, name, kind: value.kind, slug: value.slug ?? "" });
}

/** Returns stable collection references attached to one public product. */
export function getCatalogProductCollections(product, category = null) {
  const collections = [];
  if (category && (category.id != null || category.slug || category.name)) {
    const slug = slugifyCatalogValue(category.slug || category.name || category.id);
    if (slug) addCollection(collections, {
      id: "category:" + slug,
      name: category.name || category.slug || String(category.id),
      kind: "category",
      slug,
    });
  }

  const attributes = product?.attributes && typeof product.attributes === "object"
    ? product.attributes : {};
  const classification = String(attributes.classification ?? "").trim();
  const classificationSlug = slugifyCatalogValue(classification);
  const family = String(attributes.commercialFamily ?? "").trim();
  const familySlug = slugifyCatalogValue(family);
  const normalizedClassification = normalizeText(classification);

  // Match the established public facet precedence so every product reference
  // resolves to a collection in the same channel-neutral index.
  if (normalizedClassification === "generico") {
    addCollection(collections, {
      id: "classification:generico", name: "Genéricos", kind: "classification", slug: "generico",
    });
  } else if (familySlug) {
    const familyLabel = family === "Árabe" ? "Árabes" : family === "Diseñador" ? "Diseñadores" : family;
    addCollection(collections, {
      id: "family:" + familySlug,
      name: familyLabel,
      kind: "family",
      slug: familySlug,
    });
  } else if (classificationSlug) {
    const label = normalizedClassification === "inspiracion" ? "Inspiraciones"
      : normalizedClassification === "original" ? "Originales" : classification;
    addCollection(collections, {
      id: "classification:" + classificationSlug,
      name: label,
      kind: "classification",
      slug: classificationSlug,
    });
  }

  return collections;
}

/**
 * Shared, channel-neutral publication fields. Call after the product has
 * passed the channel's public-field allowlist and active-category checks.
 */
export function projectCatalogPublication(product, { category = null } = {}) {
  const collections = getCatalogProductCollections(product, category);
  return {
    availability: resolveCatalogAvailability(product),
    collectionIds: collections.map(item => item.id),
  };
}

/**
 * Builds the navigable collection index from already-authorized public
 * category and facet data. It does not query inventory or expose stock.
 */
export function buildCatalogCollectionIndex({ categories = [], segments = [], products = [] } = {}) {
  const collections = [];
  for (const category of Array.isArray(categories) ? categories : []) {
    if (!category || category.isActive === false || category.is_active === false || category.active === false) continue;
    const slug = slugifyCatalogValue(category.slug || category.name || category.id);
    if (!slug) continue;
    addCollection(collections, {
      id: "category:" + slug,
      name: category.name || category.slug || String(category.id),
      kind: "category",
      slug,
    });
  }
  for (const segment of Array.isArray(segments) ? segments : []) {
    if (!segment || !segment.id || !segment.label) continue;
    const kind = String(segment.id).startsWith("family:") ? "family" : "classification";
    const slug = String(segment.id).includes(":") ? String(segment.id).slice(String(segment.id).indexOf(":") + 1) : "";
    addCollection(collections, {
      id: String(segment.id),
      name: segment.label,
      kind,
      slug,
    });
  }
  for (const product of Array.isArray(products) ? products : []) {
    const category = product && (product.categoryId != null || product.categoryName || product.categorySlug)
      ? { id: product.categoryId, name: product.categoryName, slug: product.categorySlug }
      : null;
    for (const reference of getCatalogProductCollections(product, category)) {
      addCollection(collections, reference);
    }
  }
  const order = { category: 0, classification: 1, family: 2 };
  return collections.sort((a, b) =>
    (order[a.kind] ?? 9) - (order[b.kind] ?? 9) ||
    a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
  );
}
