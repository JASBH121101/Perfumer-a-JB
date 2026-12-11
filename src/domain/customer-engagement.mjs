const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const ID = /^[A-Za-z0-9._:-]{1,128}$/u;

function text(value, label, min, max) {
  const result = String(value ?? "").trim().replace(/\s+/gu, " ");
  if (result.length < min || result.length > max) throw new TypeError(label + " debe contener entre " + min + " y " + max + " caracteres");
  return result;
}
function safeInteger(value, label, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const result = Number(value);
  if (!Number.isSafeInteger(result) || result < min || result > max) throw new TypeError(label + " no es válido");
  return result;
}
function isoDate(value, label) {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(label + " no es una fecha válida");
  return date.toISOString();
}
function identifier(value, label) {
  const result = String(value ?? "").trim();
  if (!ID.test(result)) throw new TypeError(label + " no es válido");
  return result;
}

const CUSTOMER_USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/u;

export function normalizeCustomerUsername(value) {
  const username = String(value ?? "").trim().toLowerCase();
  if (!CUSTOMER_USERNAME.test(username)) {
    throw new TypeError("El usuario debe tener entre 3 y 32 caracteres: letras, números, punto, guion o guion bajo.");
  }
  return username;
}

export function normalizeCustomerAccount(input) {
  if (!isRecord(input)) throw new TypeError("Los datos de la cuenta no son válidos");
  const id = identifier(input.id, "El identificador de la cuenta");
  const customerId = identifier(input.customerId, "El cliente");
  const username = normalizeCustomerUsername(input.username);
  const email = String(input.email ?? "").trim().toLowerCase();
  if (email.length > 160 || !EMAIL.test(email)) throw new TypeError("El correo electrónico no es válido");
  if (typeof input.password !== "string" || input.password.length < 10 || input.password.length > 128) {
    throw new TypeError("La contraseña debe contener entre 10 y 128 caracteres");
  }
  return { id, customerId, username, email, password: input.password };
}

export function normalizeReviewSubmission(input, { verifiedPurchase = false } = {}) {
  if (!isRecord(input)) throw new TypeError("La reseña no es válida");
  if (verifiedPurchase !== true) throw new TypeError("Solo se permite reseñar productos comprados y entregados");
  const customerId = identifier(input.customerId, "El cliente");
  const productId = identifier(input.productId, "El producto");
  const orderId = identifier(input.orderId, "El pedido");
  const rating = safeInteger(input.rating, "La calificación", 1, 5);
  const title = String(input.title ?? "").trim().replace(/\s+/gu, " ");
  if (title.length > 120) throw new TypeError("El título admite hasta 120 caracteres");
  const body = String(input.body ?? "").trim();
  if (body.length < 10 || body.length > 1500) throw new TypeError("La reseña debe contener entre 10 y 1500 caracteres");
  return { id: input.id == null ? null : identifier(input.id, "El identificador de la reseña"), customerId, productId, orderId, rating, title, body, status: "pending" };
}

export function transitionReviewModeration(review, { status, actorId, note = "" } = {}, { now = new Date() } = {}) {
  if (!isRecord(review) || review.status !== "pending") throw new TypeError("Solo se pueden moderar reseñas pendientes");
  if (!["approved", "rejected"].includes(status)) throw new TypeError("El estado debe ser aprobado o rechazado");
  const moderator = identifier(actorId, "El moderador");
  const moderationNote = String(note ?? "").trim();
  if (moderationNote.length > 500) throw new TypeError("La nota de moderación admite hasta 500 caracteres");
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("La fecha de moderación no es válida");
  return { ...review, status, moderatedBy: moderator, moderatedAt: date.toISOString(), moderationNote, updatedAt: date.toISOString() };
}

export function normalizeFavorite(input) {
  if (!isRecord(input)) throw new TypeError("El favorito no es válido");
  return { customerId: identifier(input.customerId, "El cliente"), productId: identifier(input.productId, "El producto") };
}

export function normalizePromotion(input, { idFactory = () => globalThis.crypto.randomUUID(), now = new Date() } = {}) {
  if (!isRecord(input)) throw new TypeError("La promoción no es válida");
  const code = text(input.code, "El código", 3, 32).toUpperCase().replace(/\s+/gu, "");
  if (!/^[A-Z0-9_-]+$/u.test(code)) throw new TypeError("El código solo admite letras, números, guion y guion bajo");
  const discountType = String(input.discountType ?? "");
  if (!["percentage", "fixed"].includes(discountType)) throw new TypeError("El tipo de descuento no es válido");
  const discountBasisPoints = discountType === "percentage" ? safeInteger(input.discountBasisPoints, "El porcentaje", 1, 9000) : null;
  const discountAmountMinor = discountType === "fixed" ? safeInteger(input.discountAmountMinor, "El descuento fijo", 1) : null;
  const currencyCode = discountType === "fixed" ? String(input.currencyCode ?? "").trim().toUpperCase() : null;
  if (discountType === "fixed" && !/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("La moneda del descuento fijo no es válida");
  const startsAt = isoDate(input.startsAt, "El inicio");
  const endsAt = isoDate(input.endsAt, "El final");
  if (startsAt && endsAt && startsAt >= endsAt) throw new TypeError("La fecha final debe ser posterior al inicio");
  const productIds = [...new Set((Array.isArray(input.productIds) ? input.productIds : []).map((v) => identifier(v, "El producto"))) ];
  const categoryIds = [...new Set((Array.isArray(input.categoryIds) ? input.categoryIds : []).map((v) => identifier(v, "La categoría"))) ];
  if (productIds.length > 100 || categoryIds.length > 100) throw new TypeError("La promoción admite hasta 100 productos y 100 categorías");
  const current = new Date(now);
  if (!Number.isFinite(current.getTime())) throw new TypeError("La fecha actual no es válida");
  return {
    id: input.id ? identifier(input.id, "El identificador") : String(idFactory()),
    code,
    description: String(input.description ?? "").trim().slice(0, 300),
    discountType,
    discountBasisPoints,
    discountAmountMinor,
    currencyCode,
    minimumSubtotalMinor: safeInteger(input.minimumSubtotalMinor ?? 0, "El mínimo de compra"),
    startsAt,
    endsAt,
    usageLimit: input.usageLimit == null ? null : safeInteger(input.usageLimit, "El límite global", 1, 1000000),
    perCustomerLimit: input.perCustomerLimit == null ? null : safeInteger(input.perCustomerLimit, "El límite por cliente", 1, 1000),
    productIds,
    categoryIds,
    isActive: input.isActive === true,
    createdAt: input.createdAt ? isoDate(input.createdAt, "La creación") : current.toISOString(),
    updatedAt: current.toISOString(),
  };
}

export function calculatePromotionDiscount(promotion, {
  subtotalMinor, eligibleSubtotalMinor = subtotalMinor, currencyCode,
  now = new Date(), usageCount = 0, customerUsageCount = 0,
} = {}) {
  if (!isRecord(promotion)) throw new TypeError("La promoción no es válida");
  const subtotal = safeInteger(subtotalMinor, "El subtotal");
  const eligibleSubtotal = safeInteger(eligibleSubtotalMinor, "El subtotal elegible");
  const totalUses = safeInteger(usageCount, "Los usos acumulados");
  const customerUses = safeInteger(customerUsageCount, "Los usos del cliente");
  const current = new Date(now);
  if (!Number.isFinite(current.getTime())) throw new TypeError("La fecha actual no es válida");
  const code = String(promotion.code ?? "");
  const reject = reason => ({ eligible: false, discountMinor: 0, code, reason });
  if (!promotion.isActive) return reject("inactive");
  if (promotion.startsAt && current < new Date(promotion.startsAt)) return reject("not_started");
  if (promotion.endsAt && current >= new Date(promotion.endsAt)) return reject("expired");
  if (promotion.usageLimit != null && totalUses >= Number(promotion.usageLimit)) return reject("usage_limit");
  if (promotion.perCustomerLimit != null && customerUses >= Number(promotion.perCustomerLimit)) return reject("customer_limit");
  if (subtotal < Number(promotion.minimumSubtotalMinor ?? 0)) return reject("minimum_subtotal");
  if (eligibleSubtotal > subtotal) throw new TypeError("El subtotal elegible no puede superar el total");
  if (promotion.discountType === "fixed" && String(currencyCode).toUpperCase() !== String(promotion.currencyCode).toUpperCase()) return reject("currency_mismatch");
  let discountMinor = promotion.discountType === "percentage"
    ? Math.floor(eligibleSubtotal * Number(promotion.discountBasisPoints) / 10000)
    : Number(promotion.discountAmountMinor);
  discountMinor = Math.max(0, Math.min(eligibleSubtotal, safeInteger(discountMinor, "El descuento")));
  return { eligible: true, discountMinor, code, reason: null };
}


export function normalizeCustomerAddress(input) {
  if (!isRecord(input)) throw new TypeError("Los datos de la dirección no son válidos");
  const optional = (value, label, max) => {
    const result = String(value ?? "").trim().replace(/\s+/gu, " ");
    if (result.length > max) throw new TypeError(label + " admite hasta " + max + " caracteres");
    return result;
  };
  const id = input.id == null || input.id === ""
    ? null
    : identifier(input.id, "El identificador de la dirección");
  return {
    ...(id ? { id } : {}),
    label: text(input.label, "La etiqueta", 2, 60),
    department: text(input.department, "El departamento", 2, 80),
    municipality: text(input.municipality, "El municipio", 2, 80),
    neighborhood: optional(input.neighborhood, "El barrio", 100),
    residential: optional(input.residential, "La residencial", 100),
    addressLine: text(input.addressLine, "La dirección", 3, 300),
    references: optional(input.references, "Las referencias", 300),
    isDefault: input.isDefault === true,
  };
}
