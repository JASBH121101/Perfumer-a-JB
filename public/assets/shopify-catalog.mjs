const ROUTE_COLLECTION_PATTERN = /^(?:category|classification|family|curated):[a-z0-9-]+$/u;

export function readShopifyCatalogRoute(search = "") {
  const params = new URLSearchParams(String(search || ""));
  const requestedCollection = String(params.get("coleccion") || "").trim();
  let category = String(params.get("categoria") || params.get("category") || "").trim();
  let segment = String(params.get("segment") || "").trim();
  const productType = String(params.get("tipo") || params.get("productType") || "").trim().slice(0, 100);
  const classification = String(params.get("clasificacion") || params.get("classification") || "").trim().slice(0, 100);
  const family = String(params.get("familia") || params.get("family") || "").trim().slice(0, 100);
  const audience = String(params.get("genero") || params.get("audience") || params.get("gender") || "").trim().toLowerCase().slice(0, 20);
  const requestedDepartment = String(params.get("department") || params.get("departamento") || "").trim().toLowerCase();
  const department = ["beauty", "fashion", "lifestyle"].includes(requestedDepartment) ? requestedDepartment : "";

  if (requestedCollection.startsWith("category:")) {
    category = requestedCollection.slice("category:".length);
    segment = "";
  } else if (requestedCollection.startsWith("curated:")) {
    // Curated collection IDs are resolved server-side against the owner's allowlisted collection definitions.
    segment = "";
  } else if (requestedCollection && ROUTE_COLLECTION_PATTERN.test(requestedCollection)) {
    segment = requestedCollection;
  }

  const pageValue = Number(params.get("page"));
  return {
    page: Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1,
    query: String(params.get("q") || "").slice(0, 100),
    availability: ["available", "on_order", "out_of_stock"].includes(String(params.get("availability") || "").trim()) ? String(params.get("availability")).trim() : "",
    department,
    category,
    segment,
    productType,
    classification,
    family,
    audience: ["hombre", "mujer", "unisex"].includes(audience) ? audience : "",
    collection: requestedCollection || (segment || (category ? "category:" + category : "")),
    productSlug: String(params.get("producto") || "").trim().slice(0, 160),
    pages: 1,
  };
}

export function hasShopifyCatalogRouteChanged(previous = {}, next = {}) {
  return ["page", "query", "category", "segment", "productType", "classification", "family", "audience", "collection", "availability", "department"].some(key =>
    String(previous[key] ?? "") !== String(next[key] ?? "")
  );
}

export function buildShopifyCatalogUrl(currentUrl, state = {}) {
  const url = new URL(String(currentUrl));
  for (const key of ["category", "segment", "productType", "tipo", "classification", "clasificacion", "family", "familia", "audience", "gender", "genero", "categoria", "coleccion", "q", "page", "producto", "availability", "department", "departamento"]) {
    url.searchParams.delete(key);
  }

  const collection = String(state.collection || state.segment ||
    (state.category ? "category:" + state.category : ""));
  if (collection.startsWith("category:")) {
    url.searchParams.set("coleccion", collection);
  } else {
    if (state.category) url.searchParams.set("categoria", String(state.category));
    if (collection) url.searchParams.set("coleccion", collection);
  }
  if (state.productType) url.searchParams.set("productType", String(state.productType).slice(0, 100));
  if (state.classification) url.searchParams.set("clasificacion", String(state.classification).slice(0, 100));
  if (state.family) url.searchParams.set("familia", String(state.family).slice(0, 100));
  if (["hombre", "mujer", "unisex"].includes(String(state.audience || "").toLowerCase())) url.searchParams.set("genero", String(state.audience).toLowerCase());
  if (state.department && ["beauty", "fashion", "lifestyle"].includes(state.department)) url.searchParams.set("department", state.department);
  if (state.query) url.searchParams.set("q", String(state.query).slice(0, 100));
  if (["available", "on_order", "out_of_stock"].includes(state.availability)) url.searchParams.set("availability", state.availability);
  if (Number.isSafeInteger(Number(state.page)) && Number(state.page) > 1) {
    url.searchParams.set("page", String(Number(state.page)));
  }
  if (state.productSlug) url.searchParams.set("producto", String(state.productSlug).slice(0, 160));
  return url.href;
}

export function buildShopifyProductShareUrl(currentUrl, slug) {
  const productSlug = String(slug ?? "").trim();
  if (!productSlug || productSlug.length > 160) {
    throw new TypeError("Product slug must contain between 1 and 160 characters");
  }
  const url = new URL(String(currentUrl));
  url.searchParams.set("producto", productSlug);
  return url.href;
}
