const ORDER_STATUSES = Object.freeze([
  "received",
  "reviewing",
  "awaiting_customer_acceptance",
  "accepted",
  "preparing",
  "in_transit",
  "delivered",
  "completed",
  "cancelled",
  "rejected",
]);

const TRANSITIONS = Object.freeze({
  received: ["reviewing", "cancelled", "rejected"],
  reviewing: ["awaiting_customer_acceptance", "cancelled", "rejected"],
  awaiting_customer_acceptance: ["accepted", "cancelled", "rejected"],
  accepted: ["preparing", "cancelled"],
  preparing: ["in_transit", "delivered", "cancelled"],
  in_transit: ["delivered", "cancelled"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
});

const TERMINAL_STATUSES = new Set(["completed", "cancelled", "rejected"]);
const ACTOR_TYPES = new Set(["customer", "admin", "system"]);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

function requiredText(value, label, maxLength) {
  const normalized = String(value ?? "").trim();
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

function timestamp(clock) {
  const value = typeof clock === "function" ? clock() : new Date();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Order timestamp is invalid");
  return date.toISOString();
}

function normalizeActor(actor = {}) {
  if (!isRecord(actor) || !ACTOR_TYPES.has(actor.type)) {
    throw new TypeError("Event actor type must be customer, admin or system");
  }
  const id = actor.id == null ? null : requiredText(actor.id, "Actor id", 128);
  return { type: actor.type, id };
}

function normalizeEventMetadata(metadata = {}) {
  if (!isRecord(metadata)) throw new TypeError("Event metadata must be an object");
  const serialized = JSON.stringify(metadata);
  if (serialized.length > 4000) throw new TypeError("Event metadata exceeds 4000 characters");
  return JSON.parse(serialized);
}

export function normalizePublicOrderCustomer(input) {
  if (!isRecord(input)) throw new TypeError("Customer details are required for a public order");
  const name = requiredText(input.name, "Customer name", 120).replace(/\s+/gu, " ");
  if (name.length < 2) throw new TypeError("Customer name must contain at least 2 characters");
  const rawPhone = requiredText(input.phone, "Customer phone", 32);
  if (!/^\+?[0-9\s().-]+$/u.test(rawPhone)) throw new TypeError("Customer phone contains invalid characters");
  const digits = rawPhone.replace(/\D/gu, "");
  if (digits.length < 8 || digits.length > 15) throw new TypeError("Customer phone must contain between 8 and 15 digits");
  const phone = (rawPhone.trim().startsWith("+") ? "+" : "") + digits;
  const email = String(input.email ?? "").trim().toLowerCase();
  if (email.length > 160 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))) {
    throw new TypeError("Customer email is invalid");
  }
  const address = String(input.address ?? "").trim().replace(/\s+/gu, " ");
  if (address.length > 250) throw new TypeError("Delivery address must contain at most 250 characters");
  const note = String(input.note ?? "").trim();
  if (note.length > 500) throw new TypeError("Customer note must contain at most 500 characters");
  return { name, phone, email: email || null, address: address || null, note: note || null };
}

export const PUBLIC_ORDER_STATUSES = ORDER_STATUSES;
export const PUBLIC_ORDER_TRANSITIONS = TRANSITIONS;

export function createPublicOrderAggregate(input, {
  idFactory = () => globalThis.crypto.randomUUID(),
  clock = () => new Date(),
} = {}) {
  if (!isRecord(input)) throw new TypeError("Public order input must be an object");
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30) {
    throw new TypeError("A public order must contain between 1 and 30 items");
  }

  const idempotencyKey = requiredText(input.idempotencyKey, "Idempotency key", 128);
  if (idempotencyKey.length < 16) throw new TypeError("Idempotency key must contain at least 16 characters");
  const currencyCode = requiredText(input.currencyCode, "Currency code", 12).toUpperCase();
  if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must be a three-letter ISO-style code");

  const items = input.items.map((raw, index) => {
    if (!isRecord(raw)) throw new TypeError("Order item " + (index + 1) + " must be an object");
    const productId = requiredText(raw.productId, "Product id", 128);
    const productName = requiredText(raw.productName, "Product name", 180);
    const categoryId = raw.categoryId == null ? null : requiredText(raw.categoryId, "Category id", 128);
    const sku = raw.sku == null ? null : requiredText(raw.sku, "SKU", 80);
    const quantity = safeInteger(raw.quantity, "Quantity", { min: 1, max: 20 });
    const unitPriceMinor = safeInteger(raw.unitPriceMinor, "Unit price", { min: 0 });
    const lineTotalMinor = unitPriceMinor * quantity;
    if (!Number.isSafeInteger(lineTotalMinor)) throw new TypeError("Order item total exceeds the safe integer range");
    return {
      id: String(idFactory()),
      productId,
      productName,
      categoryId,
      sku,
      quantity,
      currencyCode,
      unitPriceMinor,
      lineTotalMinor,
    };
  });

  const productIds = items.map(item => item.productId);
  if (new Set(productIds).size !== productIds.length) {
    throw new TypeError("Each product may appear only once in a public order");
  }

  const totalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  if (!Number.isSafeInteger(totalMinor)) throw new TypeError("Order total exceeds the safe integer range");

  const id = requiredText(idFactory(), "Order id", 128);
  const createdAt = timestamp(clock);
  const initialEvent = {
    id: requiredText(idFactory(), "Event id", 128),
    sequence: 1,
    fromStatus: null,
    toStatus: "received",
    actor: { type: "system", id: null },
    reason: "Public order received",
    metadata: {},
    createdAt,
  };

  return {
    id,
    idempotencyKey,
    status: "received",
    currencyCode,
    subtotalMinor: totalMinor,
    totalMinor,
    createdAt,
    updatedAt: createdAt,
    customer: input.customer === undefined ? null : normalizePublicOrderCustomer(input.customer),
    items,
    events: [initialEvent],
  };
}

export function transitionPublicOrder(order, {
  toStatus,
  actor,
  reason = "",
  metadata = {},
} = {}, {
  idFactory = () => globalThis.crypto.randomUUID(),
  clock = () => new Date(),
} = {}) {
  if (!isRecord(order) || !ORDER_STATUSES.includes(order.status)) {
    throw new TypeError("A valid public order aggregate is required");
  }
  if (!ORDER_STATUSES.includes(toStatus)) throw new TypeError("Unknown public order status");
  if (!TRANSITIONS[order.status].includes(toStatus)) {
    throw new TypeError("Invalid public order transition: " + order.status + " -> " + toStatus);
  }
  const normalizedReason = String(reason ?? "").trim();
  if (normalizedReason.length > 500) throw new TypeError("Event reason must contain at most 500 characters");
  const event = {
    id: requiredText(idFactory(), "Event id", 128),
    sequence: order.events.length + 1,
    fromStatus: order.status,
    toStatus,
    actor: normalizeActor(actor),
    reason: normalizedReason,
    metadata: normalizeEventMetadata(metadata),
    createdAt: timestamp(clock),
  };
  return {
    ...order,
    status: toStatus,
    updatedAt: event.createdAt,
    events: [...order.events, event],
  };
}

export function isPublicOrderTerminal(status) {
  if (!ORDER_STATUSES.includes(status)) throw new TypeError("Unknown public order status");
  return TERMINAL_STATUSES.has(status);
}
