const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

export const DELIVERY_STATUSES = Object.freeze([
  "quoted", "assigned", "preparing", "dispatched", "attempt_failed",
  "return_pending", "delivered", "returned", "cancelled",
]);

export const DELIVERY_TRANSITIONS = Object.freeze({
  quoted: ["assigned", "preparing", "cancelled"],
  assigned: ["preparing", "cancelled"],
  preparing: ["dispatched", "cancelled"],
  dispatched: ["attempt_failed", "delivered"],
  attempt_failed: ["return_pending"],
  return_pending: ["returned"],
  delivered: [],
  returned: [],
  cancelled: [],
});

const TERMINAL_STATUSES = new Set(["delivered", "returned", "cancelled"]);

export class DeliveryRuleError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "DeliveryRuleError";
    this.code = code;
  }
}

function requiredText(value, label, { min = 1, max = 160 } = {}) {
  const normalized = String(value ?? "").trim().replace(/\\s+/gu, " ");
  if (normalized.length < min || normalized.length > max) {
    throw new TypeError(label + " must contain between " + min + " and " + max + " characters");
  }
  return normalized;
}

function safeInteger(value, label, { min = 0, max = 1000000000000 } = {}) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new TypeError(label + " must be a safe integer between " + min + " and " + max);
  }
  return number;
}

function optionalDays(value, label) {
  if (value == null || value === "") return null;
  return safeInteger(value, label, { min: 0, max: 90 });
}

function timestamp(clock) {
  const value = typeof clock === "function" ? clock() : new Date();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Delivery timestamp is invalid");
  return date.toISOString();
}

export function normalizeDeliveryArea(value) {
  return requiredText(value, "Delivery area", { min: 2, max: 100 });
}

export function normalizeDeliveryZone(input = {}) {
  if (!isRecord(input)) throw new TypeError("Delivery zone must be an object");
  const name = requiredText(input.name, "Delivery zone name", { min: 2, max: 80 });
  if (!Array.isArray(input.coverage) || input.coverage.length < 1 || input.coverage.length > 40) {
    throw new TypeError("A delivery zone must include between 1 and 40 coverage areas");
  }
  const coverage = input.coverage.map(normalizeDeliveryArea);
  const coverageKeys = coverage.map(area => area.toLocaleLowerCase("es-NI"));
  if (new Set(coverageKeys).size !== coverageKeys.length) {
    throw new TypeError("Delivery zone coverage areas must be unique");
  }
  const rawRates = Array.isArray(input.rates) ? input.rates : [];
  if (rawRates.length > 10) throw new TypeError("A delivery zone may define at most 10 currency rates");
  const rates = rawRates.map((rate, index) => {
    if (!isRecord(rate)) throw new TypeError("Delivery rate " + (index + 1) + " must be an object");
    const currencyCode = requiredText(rate.currencyCode, "Currency code", { min: 3, max: 3 }).toUpperCase();
    if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must contain three letters");
    return { currencyCode, amountMinor: safeInteger(rate.amountMinor, "Delivery rate", { min: 0 }) };
  });
  if (new Set(rates.map(rate => rate.currencyCode)).size !== rates.length) {
    throw new TypeError("A delivery zone may define only one rate per currency");
  }
  const notes = String(input.notes ?? "").trim();
  if (notes.length > 500) throw new TypeError("Delivery zone notes must contain at most 500 characters");
  return { name, coverage, rates, active: input.active !== false, notes };
}

export function normalizeDeliveryCarrier(input = {}) {
  if (!isRecord(input)) throw new TypeError("Delivery carrier must be an object");
  const name = requiredText(input.name, "Carrier name", { min: 2, max: 100 });
  const estimatedMinDays = optionalDays(input.estimatedMinDays, "Minimum delivery days");
  const estimatedMaxDays = optionalDays(input.estimatedMaxDays, "Maximum delivery days");
  if ((estimatedMinDays === null) !== (estimatedMaxDays === null) ||
      (estimatedMinDays !== null && estimatedMaxDays < estimatedMinDays)) {
    throw new TypeError("Delivery day range must include valid minimum and maximum values");
  }
  const notes = String(input.notes ?? "").trim();
  if (notes.length > 500) throw new TypeError("Carrier notes must contain at most 500 characters");
  return { name, active: input.active !== false, estimatedMinDays, estimatedMaxDays, notes };
}

export function resolveDeliveryQuote(input = {}, { zone = null, carrier = null, orderCurrencyCode } = {}) {
  if (!isRecord(input)) throw new TypeError("Delivery quote must be an object");
  const deliveryMethod = input.deliveryMethod ?? "delivery";
  if (!["delivery", "pickup"].includes(deliveryMethod)) {
    throw new TypeError("Delivery method must be delivery or pickup");
  }
  if (input.manualQuote !== undefined && typeof input.manualQuote !== "boolean") {
    throw new TypeError("Manual quote flag must be a boolean");
  }
  const currencyCode = requiredText(orderCurrencyCode, "Order currency", { min: 3, max: 3 }).toUpperCase();
  if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Order currency is invalid");
  const destinationArea = deliveryMethod === "pickup"
    ? "Recogida en punto acordado"
    : normalizeDeliveryArea(input.destinationArea);
  let quotedFeeMinor = 0;
  let zoneId = null;
  let zoneNameSnapshot = deliveryMethod === "pickup" ? "Recogida" : "Cotización manual";
  let manualQuote = deliveryMethod === "delivery" && input.manualQuote === true;

  if (deliveryMethod === "delivery" && !manualQuote) {
    if (!zone) throw new DeliveryRuleError("delivery_zone_required", "Seleccioná una zona activa o prepará una cotización manual.");
    if (!zone.active) throw new DeliveryRuleError("delivery_zone_inactive", "La zona seleccionada está desactivada; prepará una cotización manual.");
    const coverage = zone.coverage.map(area => area.toLocaleLowerCase("es-NI"));
    if (!coverage.includes(destinationArea.toLocaleLowerCase("es-NI"))) {
      throw new DeliveryRuleError("delivery_manual_quote_required", "El destino no está cubierto por esta zona; se requiere una cotización manual.");
    }
    const rate = zone.rates.find(item => item.currencyCode === currencyCode);
    if (!rate) throw new DeliveryRuleError("delivery_manual_quote_required", "La zona no tiene tarifa en la moneda del pedido; se requiere una cotización manual.");
    quotedFeeMinor = rate.amountMinor;
    zoneId = zone.id ?? null;
    zoneNameSnapshot = zone.name;
  } else if (deliveryMethod === "delivery") {
    quotedFeeMinor = safeInteger(input.quotedFeeMinor, "Manual delivery quote", { min: 0 });
    const reason = requiredText(input.manualQuoteReason, "Manual quote reason", { min: 3, max: 500 });
    input = { ...input, manualQuoteReason: reason };
    if (zone?.active && zone.coverage.some(area => area.toLocaleLowerCase("es-NI") === destinationArea.toLocaleLowerCase("es-NI"))) {
      zoneId = zone.id ?? null;
      zoneNameSnapshot = zone.name;
    }
  }

  if (carrier && !carrier.active) {
    throw new DeliveryRuleError("delivery_carrier_inactive", "El operador seleccionado está desactivado.");
  }
  const carrierId = carrier?.id ?? null;
  const carrierNameSnapshot = carrier?.name ?? null;
  return {
    deliveryMethod,
    destinationArea,
    currencyCode,
    quotedFeeMinor,
    zoneId,
    zoneNameSnapshot,
    carrierId,
    carrierNameSnapshot,
    estimatedMinDays: deliveryMethod === "pickup" ? null : (carrier?.estimatedMinDays ?? null),
    estimatedMaxDays: deliveryMethod === "pickup" ? null : (carrier?.estimatedMaxDays ?? null),
    manualQuote,
    manualQuoteReason: manualQuote ? input.manualQuoteReason : "",
  };
}

function normalizeActor(actor = {}) {
  if (!isRecord(actor) || !["admin", "system"].includes(actor.type)) {
    throw new TypeError("Delivery event actor must be admin or system");
  }
  const id = actor.id == null ? null : requiredText(actor.id, "Actor id", { max: 128 });
  return { type: actor.type, id };
}

export function transitionDelivery(delivery, {
  toStatus,
  actor,
  reason = "",
  publicMessage = "",
  isPublic = false,
  metadata = {},
} = {}, {
  idFactory = () => globalThis.crypto.randomUUID(),
  clock = () => new Date(),
} = {}) {
  if (!isRecord(delivery) || !DELIVERY_STATUSES.includes(delivery.status)) {
    throw new TypeError("A valid delivery record is required");
  }
  if (!DELIVERY_STATUSES.includes(toStatus)) throw new TypeError("Unknown delivery status");
  const allowedTransitions = [...DELIVERY_TRANSITIONS[delivery.status]];
  if (delivery.deliveryMethod === "pickup" && delivery.status === "preparing") {
    allowedTransitions.push("delivered");
  }
  if (!allowedTransitions.includes(toStatus)) {
    throw new TypeError("Invalid delivery transition: " + delivery.status + " -> " + toStatus);
  }
  const normalizedReason = String(reason ?? "").trim();
  const normalizedPublicMessage = String(publicMessage ?? "").trim();
  if (normalizedReason.length > 500 || normalizedPublicMessage.length > 240) {
    throw new TypeError("Delivery event text exceeds its allowed length");
  }
  if (isPublic && !normalizedPublicMessage) {
    throw new TypeError("A public delivery event requires a safe public message");
  }
  if (isPublic && (
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/iu.test(normalizedPublicMessage) ||
    /(?:\\+?\\d[\\s().-]*){8,15}/u.test(normalizedPublicMessage)
  )) {
    throw new TypeError("Public delivery messages must not contain phone numbers or email addresses");
  }
  if (typeof isPublic !== "boolean") {
    throw new TypeError("Public event visibility must be a boolean");
  }
  if (!isRecord(metadata) || JSON.stringify(metadata).length > 2000) {
    throw new TypeError("Delivery metadata must be an object under 2000 characters");
  }
  const event = {
    id: requiredText(idFactory(), "Delivery event id", { max: 128 }),
    sequence: Number(delivery.events?.length ?? 0) + 1,
    fromStatus: delivery.status,
    toStatus,
    actor: normalizeActor(actor),
    reason: normalizedReason,
    publicMessage: normalizedPublicMessage,
    isPublic: Boolean(isPublic),
    metadata: JSON.parse(JSON.stringify(metadata)),
    createdAt: timestamp(clock),
  };
  return {
    ...delivery,
    status: toStatus,
    updatedAt: event.createdAt,
    events: [...(delivery.events || []), event],
  };
}

export function isDeliveryTerminal(status) {
  if (!DELIVERY_STATUSES.includes(status)) throw new TypeError("Unknown delivery status");
  return TERMINAL_STATUSES.has(status);
}
