const PROMOTION_TARGET_TYPES = new Set(["product", "category", "commercial_family"]);
const PROMOTION_COMMERCIAL_FAMILIES = Object.freeze(["Árabe", "Diseñador", "Nicho"]);
const PROMOTION_DISCOUNT_TYPES = new Set(["percentage", "fixed_price"]);
const PROMOTION_CURRENCIES = /^[A-Z]{3}$/u;

function normalizeFamilyKey(value) {
  return String(value ?? "").trim().normalize("NFD").replace(/[\\u0300-\\u036f]/gu, "").toLocaleLowerCase("es");
}

export function getProductPromotionFamilyOptions(products) {
  const existing = new Set((Array.isArray(products) ? products : [])
    .map(product => normalizeFamilyKey(product?.attributes?.commercialFamily))
    .filter(Boolean));
  return PROMOTION_COMMERCIAL_FAMILIES.filter(family => existing.has(normalizeFamilyKey(family)));
}

function validDate(value, label) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) throw new TypeError(label + " no es válida.");
  return date.toISOString();
}

export function normalizeProductPromotion(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La promoción debe ser un objeto válido.");
  }
  const id = String(input.id ?? "").trim();
  const name = String(input.name ?? "").trim().replace(/\s+/gu, " ");
  const targetType = String(input.targetType ?? "").trim().toLowerCase();
  let targetId = String(input.targetId ?? "").trim();
  const discountType = String(input.discountType ?? "").trim().toLowerCase();
  const discountValue = Number(input.discountValue);
  if (!/^[a-zA-Z0-9_-]{8,120}$/u.test(id)) throw new TypeError("El identificador de la promoción no es válido.");
  if (name.length < 2 || name.length > 80) throw new TypeError("El nombre debe contener entre 2 y 80 caracteres.");
  if (!PROMOTION_TARGET_TYPES.has(targetType)) throw new TypeError("Seleccioná un producto, tipo de fragancia o categoría.");
  if (targetType === "commercial_family") {
    const selectedFamily = PROMOTION_COMMERCIAL_FAMILIES.find(family => normalizeFamilyKey(family) === normalizeFamilyKey(targetId));
    if (!selectedFamily) throw new TypeError("Seleccioná un tipo de fragancia válido.");
    targetId = selectedFamily;
  }
  if (!targetId || targetId.length > 160) throw new TypeError("Seleccioná el destino de la promoción.");
  if (!PROMOTION_DISCOUNT_TYPES.has(discountType)) throw new TypeError("El tipo de descuento no es válido.");
  if (!Number.isFinite(discountValue) || discountValue <= 0) throw new TypeError("El valor del descuento debe ser mayor que cero.");
  if (discountType === "percentage" && discountValue > 90) throw new TypeError("El descuento porcentual no puede superar el 90%.");
  if (discountType === "fixed_price" && targetType !== "product") {
    throw new TypeError("El precio promocional fijo solo se permite para un producto individual.");
  }
  if (discountType === "fixed_price" && discountValue > 999999999) {
    throw new TypeError("El precio promocional está fuera del rango permitido.");
  }
  const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
  if (discountType === "fixed_price" && !PROMOTION_CURRENCIES.test(currencyCode)) {
    throw new TypeError("Seleccioná una moneda válida para el precio promocional.");
  }
  const startsAt = validDate(input.startsAt, "La fecha de inicio");
  const endsAt = validDate(input.endsAt, "La fecha de finalización");
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    throw new TypeError("La finalización debe ser posterior al inicio.");
  }
  const createdAt = input.createdAt ? validDate(input.createdAt, "La fecha de creación") : null;
  const updatedAt = input.updatedAt ? validDate(input.updatedAt, "La fecha de actualización") : null;
  return Object.freeze({
    id, name, targetType, targetId, discountType, discountValue,
    currencyCode: discountType === "fixed_price" ? currencyCode : "",
    startsAt, endsAt, paused: input.paused === true,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  });
}

export function normalizeProductPromotions(input) {
  if (!Array.isArray(input)) throw new TypeError("La lista de promociones no es válida.");
  if (input.length > 300) throw new TypeError("No se pueden administrar más de 300 promociones.");
  const ids = new Set();
  return input.map(item => {
    const promotion = normalizeProductPromotion(item);
    if (ids.has(promotion.id)) throw new TypeError("Hay promociones con identificadores duplicados.");
    ids.add(promotion.id);
    return promotion;
  });
}

export function getProductPromotionStatus(promotion, now = new Date()) {
  if (!promotion || typeof promotion !== "object") return "invalid";
  if (promotion.paused === true) return "paused";
  const current = new Date(now).getTime();
  const starts = new Date(promotion.startsAt).getTime();
  const ends = new Date(promotion.endsAt).getTime();
  if (!Number.isFinite(current) || !Number.isFinite(starts) || !Number.isFinite(ends)) return "invalid";
  if (ends <= current) return "expired";
  if (starts > current) return "scheduled";
  return "active";
}

function productMatchesCommercialFamily(product, family) {
  return normalizeFamilyKey(product?.attributes?.commercialFamily) === normalizeFamilyKey(family);
}

function productMatchesCategory(product, categoryId, categories) {
  const byId = new Map((Array.isArray(categories) ? categories : []).map(item => [String(item.id), item]));
  let currentId = String(product.catalogCategoryId ?? product.catalog_category_id ?? product.categoryId ?? "");
  const seen = new Set();
  while (currentId && !seen.has(currentId)) {
    if (currentId === String(categoryId)) return true;
    seen.add(currentId);
    const category = byId.get(currentId);
    currentId = String(category?.parentCategoryId ?? category?.parent_category_id ?? "");
  }
  return false;
}

export function applyProductPromotions(products, promotions, { categories = [], now = new Date() } = {}) {
  const sourceProducts = Array.isArray(products) ? products : [];
  const sourcePromotions = Array.isArray(promotions) ? promotions : [];
  const active = sourcePromotions
    .filter(item => getProductPromotionStatus(item, now) === "active")
    .slice()
    .sort((a, b) =>
      new Date(b.updatedAt || b.startsAt).getTime() - new Date(a.updatedAt || a.startsAt).getTime()
    );
  return sourceProducts.map(product => {
    const productId = String(product.id ?? "");
    // Specificity is deterministic: individual product > commercial family > catalog category.
    const individual = active.find(item => item.targetType === "product" && item.targetId === productId);
    const family = individual ? null : active.find(item =>
      item.targetType === "commercial_family" && productMatchesCommercialFamily(product, item.targetId)
    );
    const category = individual || family ? null : active.find(item =>
      item.targetType === "category" && productMatchesCategory(product, item.targetId, categories)
    );
    const selected = individual || family || category;
    if (!selected) return product;
    const rawPrices = Array.isArray(product.prices)
      ? product.prices
      : product.price && typeof product.price === "object" ? [product.price] : [];
    const prices = rawPrices.flatMap(item => {
      const currency = String(item.currency ?? item.currencyCode ?? "").trim().toUpperCase();
      const regularAmount = Number(item.amount);
      if (!currency || !Number.isFinite(regularAmount) || regularAmount <= 0) return [];
      const matchesCurrency = selected.discountType !== "fixed_price" || selected.currencyCode === currency;
      const amount = selected.discountType === "percentage"
        ? Math.round(regularAmount * (1 - selected.discountValue / 100) * 100) / 100
        : matchesCurrency ? selected.discountValue : regularAmount;
      if (!Number.isFinite(amount) || amount <= 0) return [];
      if (matchesCurrency && amount >= regularAmount) return [];
      const savings = Math.round((regularAmount - amount) * 100) / 100;
      const percentage = savings > 0 ? Math.round(savings / regularAmount * 1000) / 10 : 0;
      return [{ currency, regularAmount, amount, savings, percentage, discounted: savings > 0 }];
    });
    if (!prices.some(item => item.discounted)) return product;
    return {
      ...product,
      promotion: {
        id: selected.id,
        name: selected.name,
        targetType: selected.targetType,
        discountType: selected.discountType,
        discountValue: selected.discountValue,
        currencyCode: selected.currencyCode,
        startsAt: selected.startsAt,
        endsAt: selected.endsAt,
        prices,
      },
    };
  });
}

export function getProductPromotionCurrencyOptions(products) {
  const candidates = [];
  for (const product of Array.isArray(products) ? products : []) {
    const prices = product?.prices;
    if (Array.isArray(prices)) {
      for (const item of prices) candidates.push(item?.currency ?? item?.currencyCode);
    } else if (prices && typeof prices === "object") {
      candidates.push(...Object.keys(prices));
    }
    candidates.push(product?.price?.currency);
  }
  return [...new Set(candidates
    .map(value => String(value ?? "").trim().toUpperCase())
    .filter(value => PROMOTION_CURRENCIES.test(value)))].sort();
}
