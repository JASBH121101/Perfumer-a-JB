const ORDER_STATES = Object.freeze([
  "submitted", "reviewing", "awaiting_customer_confirmation", "confirmed",
  "preparing", "ready_for_dispatch", "in_transit", "delivery_issue",
  "delivered", "cancelled", "rejected", "expired",
]);

export const PUBLIC_ORDER_TRANSITIONS = Object.freeze({
  submitted: Object.freeze(["reviewing", "cancelled", "rejected"]),
  reviewing: Object.freeze(["awaiting_customer_confirmation", "cancelled", "rejected"]),
  awaiting_customer_confirmation: Object.freeze(["confirmed", "cancelled", "expired"]),
  confirmed: Object.freeze(["preparing", "cancelled", "expired"]),
  preparing: Object.freeze(["ready_for_dispatch", "cancelled"]),
  ready_for_dispatch: Object.freeze(["in_transit", "delivered", "cancelled"]),
  in_transit: Object.freeze(["delivered", "delivery_issue"]),
  delivery_issue: Object.freeze(["in_transit", "cancelled"]),
  delivered: Object.freeze([]),
  cancelled: Object.freeze([]),
  rejected: Object.freeze([]),
  expired: Object.freeze([]),
});

export class PublicOrderConflictError extends Error {
  constructor(message = "El pedido cambió durante la operación. Actualizá la información y volvé a intentarlo.") {
    super(message);
    this.name = "PublicOrderConflictError";
  }
}

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

function normalizeText(value, label, { required = false, min = 0, max = 500 } = {}) {
  const result = String(value ?? "").trim().replace(/\s+/gu, " ");
  if ((required && result.length < Math.max(1, min)) ||
      (!required && result.length > 0 && result.length < min) ||
      result.length > max) {
    throw new TypeError(label + " no es válido");
  }
  return result;
}

function timestamp(clock) {
  const value = typeof clock === "function" ? clock() : new Date();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("La fecha del pedido no es válida");
  return date.toISOString();
}

function makeId(idFactory) {
  const value = typeof idFactory === "function" ? idFactory() : globalThis.crypto.randomUUID();
  const id = String(value ?? "").trim();
  if (!id || id.length > 128) throw new TypeError("No se pudo generar un identificador válido");
  return id;
}

function createAccessToken() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return globalThis.btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

async function hashAccessToken(token) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function toMinorUnits(value, minorUnit, label) {
  const numeric = Number(value);
  const scale = 10 ** minorUnit;
  const minor = Math.round(numeric * scale);
  if (!Number.isFinite(numeric) || numeric < 0 || !Number.isSafeInteger(minor) ||
      Math.abs(minor / scale - numeric) > 1e-8) {
    throw new TypeError(label + " no es válido para la moneda seleccionada");
  }
  return minor;
}

function normalizeCustomer(input) {
  if (!isObject(input)) throw new TypeError("Los datos del cliente son obligatorios");
  const fullName = normalizeText(input.fullName ?? input.name, "El nombre del cliente", { required: true, min: 2, max: 120 });
  const phone = normalizeText(input.phone, "El teléfono del cliente", { required: true, min: 7, max: 30 });
  const digits = phone.replace(/\D/gu, "");
  if (digits.length < 7 || digits.length > 15 || !/^[+0-9().\s-]+$/u.test(phone)) {
    throw new TypeError("El teléfono del cliente debe contener entre 7 y 15 dígitos");
  }
  const email = normalizeText(input.email, "El correo del cliente", { max: 254 }).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new TypeError("El correo del cliente no es válido");
  }
  return { fullName, phone, email: email || null };
}

function normalizeFulfillment(input) {
  if (!isObject(input)) throw new TypeError("Seleccioná retiro o entrega");
  const method = String(input.method ?? "").trim().toLowerCase();
  if (!["pickup", "delivery"].includes(method)) throw new TypeError("El método de entrega no es válido");
  const address = normalizeText(input.address ?? input.destination, "La dirección de entrega", { max: 240 });
  const notes = normalizeText(input.notes, "Las indicaciones de entrega", { max: 500 });
  if (method === "delivery" && address.length < 5) throw new TypeError("Indicá el destino para coordinar la entrega");
  if (method === "pickup" && address) throw new TypeError("El retiro no debe incluir una dirección de entrega");
  return { method, address: address || null, notes };
}

function normalizeRequestedItems(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 20) {
    throw new TypeError("El pedido debe contener entre 1 y 20 productos");
  }
  const seen = new Set();
  return input.map((item, index) => {
    if (!isObject(item)) throw new TypeError("La línea " + (index + 1) + " del pedido no es válida");
    const productId = String(item.productId ?? item.id ?? "").trim();
    if (!productId || productId.length > 128) throw new TypeError("Seleccioná un producto válido");
    if (seen.has(productId)) throw new TypeError("No repitas productos en el mismo pedido");
    seen.add(productId);
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
      throw new TypeError("Cada producto admite una cantidad entre 1 y 20");
    }
    return { productId, quantity };
  });
}

function resolveInventoryPolicy(product, quantity) {
  const attributes = isObject(product.attributes) ? product.attributes : {};
  const mode = String(attributes.availabilityMode ?? "automatic").toLowerCase();
  const availability = String(attributes.availability ?? "").toLowerCase();
  if (availability === "out_of_stock") throw new TypeError("El producto " + product.name + " está marcado como agotado");
  if (availability === "on_order") return "made_to_order";
  const stock = Number(product.stockQuantity ?? 0);
  if (mode === "manual" || mode === "automatic") {
    if (!Number.isSafeInteger(stock) || stock < quantity) {
      throw new TypeError("Las existencias de " + product.name + " no cubren la cantidad solicitada");
    }
    return "tracked";
  }
  throw new TypeError("La disponibilidad de " + product.name + " no está configurada");
}

export function createPublicOrdersApplication({
  repository,
  clock = () => new Date(),
  idFactory,
  tokenFactory = createAccessToken,
  tokenHasher = hashAccessToken,
} = {}) {
  if (!repository || typeof repository.listProducts !== "function" ||
      typeof repository.listEnabledCurrencies !== "function" ||
      typeof repository.createPublicOrder !== "function" ||
      typeof repository.findPublicOrderByAccessToken !== "function" ||
      typeof repository.transitionPublicOrder !== "function") {
    throw new TypeError("A public orders repository is required");
  }

  return Object.freeze({
    async createOrder(input) {
      if (!isObject(input)) throw new TypeError("Los datos del pedido no son válidos");
      const customer = normalizeCustomer(input.customer);
      const fulfillment = normalizeFulfillment(input.fulfillment);
      const requestedItems = normalizeRequestedItems(input.items);
      const currency = String(input.currency ?? "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/u.test(currency)) throw new TypeError("Seleccioná una moneda válida");

      const [products, currencies] = await Promise.all([
        repository.listProducts(),
        repository.listEnabledCurrencies(),
      ]);
      const currencyDefinition = currencies.find(item => item.code === currency && item.enabled !== false);
      if (!currencyDefinition) throw new TypeError("La moneda seleccionada no está habilitada");
      const minorUnit = Number.isInteger(currencyDefinition.minorUnit) ? currencyDefinition.minorUnit : 2;
      const byId = new Map(products.map(product => [String(product.id), product]));
      const createdAt = timestamp(clock);
      let subtotalMinor = 0;

      const items = requestedItems.map((requested, index) => {
        const product = byId.get(requested.productId);
        if (!product || String(product.status).toLowerCase() !== "published") {
          throw new TypeError("Uno de los productos ya no está disponible en el catálogo");
        }
        const prices = isObject(product.prices) ? product.prices : {};
        const price = prices[currency] ?? (product.price?.currency === currency ? product.price.amount : undefined);
        if (price === undefined || price === null) throw new TypeError("El producto " + product.name + " no tiene precio en " + currency);
        const unitPriceMinor = toMinorUnits(price, minorUnit, "El precio de " + product.name);
        const lineTotalMinor = unitPriceMinor * requested.quantity;
        if (!Number.isSafeInteger(lineTotalMinor) || !Number.isSafeInteger(subtotalMinor + lineTotalMinor)) {
          throw new TypeError("El total del pedido supera el límite permitido");
        }
        subtotalMinor += lineTotalMinor;
        return {
          id: makeId(idFactory),
          productId: String(product.id),
          productName: normalizeText(product.name, "El nombre del producto", { required: true, min: 1, max: 160 }),
          sku: normalizeText(product.sku, "El SKU", { max: 80 }) || null,
          categoryName: normalizeText(product.categoryName ?? product.categoryId, "La categoría", { max: 120 }) || null,
          templateId: normalizeText(product.templateId ?? product.templateCategoryId, "La plantilla", { max: 80 }) || null,
          productType: normalizeText(product.productType, "El tipo de producto", { max: 80 }) || null,
          quantity: requested.quantity,
          currency,
          unitPriceMinor,
          lineTotalMinor,
          inventoryPolicy: resolveInventoryPolicy(product, requested.quantity),
          createdAt,
        };
      });

      const accessToken = String(await tokenFactory());
      if (!/^[A-Za-z0-9_-]{32,128}$/u.test(accessToken)) throw new TypeError("No se pudo generar una credencial de consulta segura");
      const accessTokenHash = String(await tokenHasher(accessToken));
      if (!/^[a-f0-9]{64}$/u.test(accessTokenHash)) throw new TypeError("No se pudo proteger la credencial de consulta");

      const order = {
        id: makeId(idFactory),
        accessTokenHash,
        status: "submitted",
        customer,
        fulfillment,
        currency,
        subtotalMinor,
        deliveryFeeMinor: null,
        totalMinor: null,
        createdAt,
        updatedAt: createdAt,
        items,
      };
      const initialEvent = {
        id: makeId(idFactory),
        orderId: order.id,
        eventType: "order.submitted",
        fromStatus: null,
        toStatus: "submitted",
        actorType: "customer",
        actorId: null,
        metadata: { itemCount: items.length, subtotalMinor, currency },
        createdAt,
      };

      await repository.createPublicOrder(order, initialEvent);
      return {
        id: order.id,
        status: order.status,
        accessToken,
        currency,
        subtotalMinor,
        items: items.map(item => ({
          productName: item.productName,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          lineTotalMinor: item.lineTotalMinor,
          inventoryPolicy: item.inventoryPolicy,
        })),
        createdAt,
      };
    },

    async getPublicStatus(orderId, accessToken) {
      const id = String(orderId ?? "").trim();
      const token = String(accessToken ?? "").trim();
      if (!id || id.length > 128 || !/^[A-Za-z0-9_-]{32,128}$/u.test(token)) return null;
      const accessTokenHash = String(await tokenHasher(token));
      if (!/^[a-f0-9]{64}$/u.test(accessTokenHash)) return null;
      return repository.findPublicOrderByAccessToken(id, accessTokenHash);
    },

    async transitionOrder(orderId, { expectedStatus, nextStatus, actorType = "admin", actorId = null, note = "" } = {}) {
      const id = String(orderId ?? "").trim();
      const from = String(expectedStatus ?? "").trim();
      const to = String(nextStatus ?? "").trim();
      if (!id || id.length > 128 || !ORDER_STATES.includes(from) || !ORDER_STATES.includes(to)) {
        throw new TypeError("El cambio de estado del pedido no es válido");
      }
      if (!PUBLIC_ORDER_TRANSITIONS[from].includes(to)) {
        throw new TypeError("La transición de " + from + " a " + to + " no está permitida");
      }
      if (!["admin", "system", "customer"].includes(actorType)) throw new TypeError("El actor del evento no es válido");
      const normalizedNote = normalizeText(note, "La nota del evento", { max: 300 });
      const createdAt = timestamp(clock);
      const event = {
        id: makeId(idFactory),
        orderId: id,
        eventType: "order.status_changed",
        fromStatus: from,
        toStatus: to,
        actorType,
        actorId: actorId == null ? null : String(actorId).slice(0, 128),
        metadata: normalizedNote ? { note: normalizedNote } : {},
        createdAt,
      };
      const updated = await repository.transitionPublicOrder({
        orderId: id,
        expectedStatus: from,
        nextStatus: to,
        updatedAt: createdAt,
        event,
      });
      if (!updated) throw new PublicOrderConflictError();
      return updated;
    },
  });
}

export { ORDER_STATES as PUBLIC_ORDER_STATES };
