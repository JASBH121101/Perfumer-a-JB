// New public-order ledger entries are limited to bank transfer and cash on delivery.
// Historical cash records remain readable in the database but cannot be newly entered here.
const PAYMENT_METHODS = Object.freeze(["transfer", "cash_on_delivery"]);
const PAYMENT_METHOD_SET = new Set(PAYMENT_METHODS);

function requiredText(value, label, maxLength, { optional = false } = {}) {
  const normalized = String(value ?? "").trim();
  if (!normalized && optional) return null;
  if (!normalized || normalized.length > maxLength) {
    throw new TypeError(label + " is required and must contain at most " + maxLength + " characters");
  }
  return normalized;
}

function safeInteger(value, label, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new TypeError(label + " must be a safe integer between " + min + " and " + max);
  }
  return number;
}

function isoTimestamp(value, label) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(label + " is invalid");
  return date.toISOString();
}

export function normalizePublicOrderPayment(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Payment details must be an object");
  }
  const amountMinor = safeInteger(input.amountMinor, "Payment amount", { min: 1 });
  const currencyCode = requiredText(input.currencyCode, "Currency code", 3).toUpperCase();
  if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must contain three letters");
  const paymentMethod = requiredText(input.paymentMethod, "Payment method", 20).toLowerCase();
  if (!PAYMENT_METHOD_SET.has(paymentMethod)) throw new TypeError("Unsupported payment method");
  const reference = requiredText(input.reference, "Payment reference", 120, { optional: true });
  const note = requiredText(input.note, "Payment note", 500, { optional: true });
  const receivedAt = input.receivedAt == null || input.receivedAt === ""
    ? null
    : isoTimestamp(input.receivedAt, "Payment received date");
  return { amountMinor, currencyCode, paymentMethod, reference, note, receivedAt };
}

export function createPublicOrderPayment(input, {
  idFactory = () => globalThis.crypto.randomUUID(),
  clock = () => new Date(),
} = {}) {
  const normalized = normalizePublicOrderPayment(input);
  const orderId = requiredText(input.orderId, "Order id", 128);
  const createdAt = isoTimestamp(typeof clock === "function" ? clock() : clock, "Payment timestamp");
  const receivedAt = normalized.receivedAt || createdAt;
  const id = requiredText(idFactory(), "Payment id", 128);
  const suffix = requiredText(idFactory(), "Receipt identifier", 128).replace(/[^a-z0-9]/giu, "").slice(0, 12).toUpperCase();
  if (suffix.length < 8) throw new TypeError("Receipt identifier is too short");
  const datePart = receivedAt.slice(0, 10).replace(/-/gu, "");
  return {
    id,
    orderId,
    receiptReference: "JB-PAY-" + datePart + "-" + suffix,
    ...normalized,
    receivedAt,
    status: "received",
    createdAt,
  };
}

export const PUBLIC_ORDER_PAYMENT_METHODS = PAYMENT_METHODS;
