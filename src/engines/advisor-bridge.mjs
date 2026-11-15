const ADVISOR_PRODUCT_TYPES = new Set([
  "perfume", "body_mist", "body_spray", "traditional_attar",
  "concentrated_perfume_oil", "attar_labelled_perfume_oil", "body_oil",
  "lotion_cream", "decant", "manufacturer_sample", "travel_spray",
  "attar_oil", "body_lotion",
]);

/**
 * Maps a Perfumería JB catalog record to the public JB Advisor Engine
 * fragrance contract. Values are preserved; currencies are never converted.
 */
export function toAdvisorCandidate(product) {
  if (!product || typeof product !== "object" || Array.isArray(product)) {
    throw new TypeError("Catalog product must be an object");
  }
  if (typeof product.id !== "string" || !product.id.trim() ||
      typeof product.name !== "string" || !product.name.trim()) {
    throw new TypeError("Advisor candidate requires id and name");
  }
  if (!ADVISOR_PRODUCT_TYPES.has(product.productType)) {
    throw new TypeError("Unsupported Advisor fragrance productType: " + product.productType);
  }
  const attributes = product.attributes && typeof product.attributes === "object" &&
    !Array.isArray(product.attributes) ? { ...product.attributes } : {};
  if (product.price && typeof product.price === "object" &&
      Number.isFinite(product.price.amount) && typeof product.price.currency === "string") {
    const currency = product.price.currency.toUpperCase();
    if (currency === "USD" && attributes.priceUSD === undefined) {
      attributes.priceUSD = product.price.amount;
    } else if (currency === "NIO" && attributes.priceNIO === undefined) {
      attributes.priceNIO = product.price.amount;
    }
  }
  return {
    id: product.id,
    name: product.name,
    productType: product.productType,
    attributes,
    ...(product.brandName ? { brand: product.brandName } : {}),
    ...(product.brandId ? { brandId: product.brandId } : {}),
    ...(product.categoryId ? { categoryId: product.categoryId } : {}),
  };
}

/**
 * Runs JB Advisor Engine only when the host supplies a real AdvisorCore
 * instance. The engine itself is not copied or modified in this repository.
 */
export function requestFragranceAdvice({
  advisor,
  products,
  customerMessage,
  preferences,
  profile,
  minimumScoredCoverage,
} = {}) {
  if (!advisor || typeof advisor.advise !== "function") {
    throw new TypeError("A JB Advisor Engine instance with advise() is required");
  }
  if (!Array.isArray(products)) throw new TypeError("products must be an array");
  const candidates = products
    .filter(product =>
      ["active", "published"].includes(product?.status ?? "active") &&
      product?.productType !== "perfume_set"
    )
    .map(toAdvisorCandidate);
  if (candidates.length < 2 || candidates.length > 4) {
    throw new TypeError("JB Advisor Engine requires 2 to 4 active fragrance candidates");
  }
  const request = { domain: "fragrance", products: candidates };
  if (customerMessage) request.customerMessage = customerMessage;
  if (preferences) request.preferences = preferences;
  if (profile) request.profile = profile;
  if (minimumScoredCoverage !== undefined) {
    request.minimumScoredCoverage = minimumScoredCoverage;
  }
  return advisor.advise(request);
}

export function getAdvisorBridgeInfo() {
  return Object.freeze({
    engineId: "JBAE",
    integration: "dependency-injected",
    domain: "fragrance",
    currencies: ["USD", "NIO"],
    currencyConversion: false,
    candidatesPerRequest: Object.freeze({ minimum: 2, maximum: 4 }),
  });
}