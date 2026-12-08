export const DEFAULT_INVENTORY_RESERVATION_TTL_HOURS = 12;
export const MAX_INVENTORY_RESERVATION_TTL_HOURS = 168;
export const MAX_INVENTORY_RESERVATION_EXTENSION_HOURS = 72;

export const INVENTORY_RESERVATION_STATUSES = Object.freeze([
  "active", "committed", "released", "expired", "return_pending", "restocked",
]);

const TRANSITIONS = Object.freeze({
  active: ["committed", "released", "expired"],
  committed: ["return_pending"],
  return_pending: ["restocked"],
  released: [],
  expired: [],
  restocked: [],
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requiredText(value, label, minLength = 1, maxLength = 128) {
  const normalized = String(value ?? "").trim();
  if (normalized.length < minLength || normalized.length > maxLength) {
    throw new TypeError(label + " must contain between " + minLength + " and " + maxLength + " characters");
  }
  return normalized;
}

function safeInteger(value, label, min, max) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new TypeError(label + " must be an integer between " + min + " and " + max);
  }
  return number;
}

export function normalizeInventoryReservationRequest(input, {
  idempotencyKey,
  clock = () => new Date(),
} = {}) {
  if (!isRecord(input)) throw new TypeError("Reservation input must be an object");
  const key = requiredText(input.idempotencyKey ?? idempotencyKey, "Idempotency key", 16, 128);
  const ttlHours = input.ttlHours === undefined
    ? DEFAULT_INVENTORY_RESERVATION_TTL_HOURS
    : safeInteger(input.ttlHours, "Reservation TTL hours", 1, MAX_INVENTORY_RESERVATION_TTL_HOURS);
  const value = typeof clock === "function" ? clock() : clock;
  const now = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(now.getTime())) throw new TypeError("Reservation timestamp is invalid");
  const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);
  return {
    idempotencyKey: key,
    ttlHours,
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export function normalizeInventoryReservationExtension(input = {}) {
  if (!isRecord(input)) throw new TypeError("Reservation extension input must be an object");
  return {
    extensionHours: input.extensionHours === undefined
      ? 12
      : safeInteger(input.extensionHours, "Reservation extension hours", 1, MAX_INVENTORY_RESERVATION_EXTENSION_HOURS),
    reason: normalizeInventoryReservationReason(input.reason, "Reason"),
  };
}

export function validateInventoryReservationTransition(fromStatus, toStatus) {
  if (!INVENTORY_RESERVATION_STATUSES.includes(fromStatus) ||
      !INVENTORY_RESERVATION_STATUSES.includes(toStatus)) {
    throw new TypeError("Unknown inventory reservation status");
  }
  if (!TRANSITIONS[fromStatus].includes(toStatus)) {
    throw new TypeError("Invalid inventory reservation transition: " + fromStatus + " -> " + toStatus);
  }
  return true;
}

export function calculateReservableStock({
  stockQuantity,
  activeReservedQuantity = 0,
  requestedQuantity = 0,
} = {}) {
  const stock = safeInteger(stockQuantity, "Physical stock", 0, 1000000);
  const reserved = safeInteger(activeReservedQuantity, "Active reserved quantity", 0, 1000000);
  const requested = safeInteger(requestedQuantity, "Requested quantity", 0, 1000000);
  const available = Math.max(0, stock - reserved);
  return {
    physicalStock: stock,
    activeReservedQuantity: reserved,
    availableQuantity: available,
    requestedQuantity: requested,
    canReserve: requested > 0 && available >= requested,
  };
}

export function normalizeInventoryReservationReason(value, label = "Reason") {
  const reason = String(value ?? "").trim();
  if (reason.length > 500) throw new TypeError(label + " must contain at most 500 characters");
  return reason;
}

export function normalizeReturnVerificationReference(value) {
  return requiredText(value, "Return verification reference", 3, 160);
}
