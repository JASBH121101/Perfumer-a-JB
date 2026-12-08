import {
  createPublicOrderAggregate,
  normalizePublicOrderCustomer,
  transitionPublicOrder,
  PUBLIC_ORDER_STATUSES,
} from "../domain/public-orders.mjs";
import { resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";

export class PublicOrderProductError extends Error {
  constructor(message = "Uno de los productos ya no está disponible para solicitarse.") {
    super(message);
    this.name = "PublicOrderProductError";
  }
}

function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}
function makeStatement(database, sql, values = []) {
  const statement = database.prepare(sql);
  return values.length ? statement.bind(...values) : statement;
}
function parseObject(value, label) {
  if (value == null || value === "") return {};
  if (typeof value === "object" && !Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw new Error("Stored " + label + " JSON is invalid");
  }
}
function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Public order timestamp is invalid");
  return date.toISOString();
}
function safeInteger(value, label, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new TypeError(label + " must be a safe integer between " + min + " and " + max);
  }
  return number;
}
function orderReference(id) {
  return "JB-" + String(id).replace(/[^a-z0-9]/giu, "").slice(0, 8).toUpperCase();
}

export class PostgresPublicOrderRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }
  async queryAll(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Public order query failed");
    return asRows(result);
  }
  async queryFirst(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).first();
    return result ?? null;
  }

  async createOrder(input = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Public order input must be an object");
    const idempotencyKey = String(input.idempotencyKey ?? "").trim();
    if (idempotencyKey.length < 16 || idempotencyKey.length > 128) throw new TypeError("Idempotency key must contain between 16 and 128 characters");
    const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
    if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must be a three-letter code");
    const customer = normalizePublicOrderCustomer(input.customer);
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) {
      throw new TypeError("A public order must contain between 1 and 20 different products");
    }
    const requestedItems = input.items.map((item, index) => {
      const productId = String(item?.productId ?? "").trim();
      if (!productId || productId.length > 128) throw new TypeError("Product " + (index + 1) + " has an invalid identifier");
      return { productId, quantity: safeInteger(item.quantity, "Quantity", { min: 1, max: 20 }) };
    });
    if (new Set(requestedItems.map(item => item.productId)).size !== requestedItems.length) {
      throw new TypeError("Each product may appear only once in a public order");
    }

    const existing = await this.queryFirst("SELECT id FROM public_orders WHERE idempotency_key = ?", [idempotencyKey]);
    if (existing) return this.getOrder(existing.id);

    const placeholders = requestedItems.map(() => "?").join(", ");
    const rows = await this.queryAll(
      "SELECT p.id, p.sku, p.name, p.catalog_category_id, p.status, p.stock_quantity, p.attributes_json, pp.amount_minor, pp.currency_code, c.minor_unit " +
      "FROM products p INNER JOIN product_prices pp ON pp.product_id = p.id INNER JOIN currencies c ON c.code = pp.currency_code " +
      "WHERE p.id IN (" + placeholders + ") AND p.status IN ('active', 'published') AND pp.currency_code = ?",
      [...requestedItems.map(item => item.productId), currencyCode],
    );
    const products = new Map(rows.map(row => [String(row.id), row]));
    if (products.size !== requestedItems.length) {
      throw new PublicOrderProductError("Uno o más productos ya no están publicados o no tienen precio en la moneda seleccionada.");
    }

    const items = requestedItems.map(requested => {
      const product = products.get(requested.productId);
      const availability = resolveCatalogAvailability({
        attributes: parseObject(product.attributes_json, "product attributes"),
        stockQuantity: product.stock_quantity,
      });
      const stock = Number(product.stock_quantity);
      if (availability === "out_of_stock" || (availability === "available" && Number.isFinite(stock) && stock < requested.quantity)) {
        throw new PublicOrderProductError("No hay existencias suficientes de " + product.name + ". Actualizá el catálogo antes de enviar la solicitud.");
      }
      return {
        productId: String(product.id),
        productName: String(product.name),
        categoryId: product.catalog_category_id ?? null,
        sku: product.sku ?? null,
        quantity: requested.quantity,
        unitPriceMinor: safeInteger(product.amount_minor, "Published unit price"),
      };
    });

    const aggregate = createPublicOrderAggregate({
      idempotencyKey, currencyCode, customer, items,
    }, { idFactory: this.idFactory, clock: this.clock });
    const createdAt = aggregate.createdAt;
    const statements = [
      makeStatement(this.db,
        "INSERT INTO public_orders (id, idempotency_key, status, currency_code, subtotal_minor, total_minor, created_at, updated_at, customer_name, customer_phone, customer_email, delivery_address, customer_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id",
        [aggregate.id, aggregate.idempotencyKey, aggregate.status, aggregate.currencyCode, aggregate.subtotalMinor, aggregate.totalMinor,
          createdAt, createdAt, customer.name, customer.phone, customer.email, customer.address, customer.note]),
      ...aggregate.items.map(item => makeStatement(this.db,
        "INSERT INTO public_order_items (id, order_id, product_id, product_name_snapshot, category_id_snapshot, sku_snapshot, quantity, currency_code, unit_price_minor, line_total_minor, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id = ? AND idempotency_key = ?)",
        [item.id, aggregate.id, item.productId, item.productName, item.categoryId, item.sku, item.quantity, item.currencyCode,
          item.unitPriceMinor, item.lineTotalMinor, createdAt, aggregate.id, aggregate.idempotencyKey])),
      makeStatement(this.db,
        "INSERT INTO public_order_events (id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id = ? AND idempotency_key = ?)",
        [aggregate.events[0].id, aggregate.id, 1, null, "received", "system", null, "Public order received", JSON.stringify({ channel: "storefront" }), createdAt,
          aggregate.id, aggregate.idempotencyKey]),
    ];
    try {
      await this.db.batch(statements, {
        validateResults: results => {
          if (asRows(results[0]).length !== 1) {
            const duplicate = new Error("Duplicate public order idempotency key");
            duplicate.name = "PublicOrderDuplicateError";
            throw duplicate;
          }
          for (let index = 1; index < results.length - 1; index += 1) {
            if (Number(results[index]?.meta?.changes ?? 0) !== 1) throw new Error("Public order item persistence failed");
          }
          if (Number(results.at(-1)?.meta?.changes ?? 0) !== 1) throw new Error("Public order event persistence failed");
        },
      });
    } catch (error) {
      if (error?.name === "PublicOrderDuplicateError") {
        const duplicate = await this.queryFirst("SELECT id FROM public_orders WHERE idempotency_key = ?", [idempotencyKey]);
        if (duplicate) return this.getOrder(duplicate.id);
      }
      throw error;
    }
    return this.getOrder(aggregate.id);
  }

  async getOrder(orderId) {
    const id = String(orderId ?? "").trim();
    if (!id || id.length > 128) throw new TypeError("Order id is required");
    const row = await this.queryFirst(
      "SELECT id, idempotency_key, status, currency_code, subtotal_minor, total_minor, created_at, updated_at, customer_name, customer_phone, customer_email, delivery_address, customer_note FROM public_orders WHERE id = ?",
      [id],
    );
    if (!row) return null;
    const [items, events] = await Promise.all([
      this.queryAll("SELECT oi.id, oi.product_id, oi.product_name_snapshot, oi.category_id_snapshot, oi.sku_snapshot, oi.quantity, oi.currency_code, oi.unit_price_minor, oi.line_total_minor, oi.created_at, c.minor_unit FROM public_order_items oi INNER JOIN currencies c ON c.code = oi.currency_code WHERE oi.order_id = ? ORDER BY oi.created_at ASC, oi.id ASC", [id]),
      this.queryAll("SELECT id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at FROM public_order_events WHERE order_id = ? ORDER BY sequence ASC", [id]),
    ]);
    return {
      id: row.id,
      reference: orderReference(row.id),
      idempotencyKey: row.idempotency_key,
      status: row.status,
      currencyCode: row.currency_code,
      subtotalMinor: Number(row.subtotal_minor),
      totalMinor: Number(row.total_minor),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      customer: {
        name: row.customer_name ?? "",
        phone: row.customer_phone ?? "",
        email: row.customer_email ?? null,
        address: row.delivery_address ?? null,
        note: row.customer_note ?? null,
      },
      items: items.map(item => ({
        id: item.id, productId: item.product_id ?? null, productName: item.product_name_snapshot,
        categoryId: item.category_id_snapshot ?? null, sku: item.sku_snapshot ?? null,
        quantity: Number(item.quantity), currencyCode: item.currency_code, minorUnit: Number(item.minor_unit ?? 2),
        unitPriceMinor: Number(item.unit_price_minor), lineTotalMinor: Number(item.line_total_minor),
      })),
      events: events.map(event => ({
        id: event.id, sequence: Number(event.sequence), fromStatus: event.from_status ?? null,
        toStatus: event.to_status, actor: { type: event.actor_type, id: event.actor_id ?? null },
        reason: event.reason ?? "", metadata: parseObject(event.metadata_json, "order event"),
        createdAt: toIso(event.created_at),
      })),
    };
  }

  async listOrders({ status = null, query = "", limit = 50 } = {}) {
    const normalizedStatus = status == null || status === "" ? null : String(status).trim();
    if (normalizedStatus && !PUBLIC_ORDER_STATUSES.includes(normalizedStatus)) throw new TypeError("Unknown public order status");
    const search = String(query ?? "").trim().replace(/\s+/gu, " ").slice(0, 100);
    const safeLimit = safeInteger(limit, "Order list limit", { min: 1, max: 100 });
    const conditions = []; const values = [];
    if (normalizedStatus) { conditions.push("o.status = ?"); values.push(normalizedStatus); }
    if (search) {
      conditions.push("(o.id ILIKE ? OR o.customer_name ILIKE ? OR o.customer_phone ILIKE ? OR EXISTS (SELECT 1 FROM public_order_items oi WHERE oi.order_id = o.id AND oi.product_name_snapshot ILIKE ?))");
      const term = "%" + search + "%"; values.push(term, term, term, term);
    }
    values.push(safeLimit);
    const rows = await this.queryAll(
      "SELECT o.id, o.status, o.currency_code, c.minor_unit, o.total_minor, o.created_at, o.updated_at, o.customer_name, o.customer_phone, " +
      "(SELECT COUNT(*)::integer FROM public_order_items oi WHERE oi.order_id = o.id) AS item_count, " +
      "(SELECT COALESCE(SUM(oi.quantity), 0)::integer FROM public_order_items oi WHERE oi.order_id = o.id) AS unit_count " +
      "FROM public_orders o INNER JOIN currencies c ON c.code = o.currency_code " +
      (conditions.length ? "WHERE " + conditions.join(" AND ") + " " : "") +
      "ORDER BY o.created_at DESC, o.id DESC LIMIT ?",
      values,
    );
    return rows.map(row => ({
      id: row.id, reference: orderReference(row.id), status: row.status, currencyCode: row.currency_code,
      minorUnit: Number(row.minor_unit ?? 2), totalMinor: Number(row.total_minor),
      createdAt: toIso(row.created_at), updatedAt: toIso(row.updated_at),
      customer: { name: row.customer_name ?? "", phone: row.customer_phone ?? "" },
      itemCount: Number(row.item_count ?? 0), unitCount: Number(row.unit_count ?? 0),
    }));
  }

  async transitionOrder(orderId, input = {}) {
    const current = await this.getOrder(orderId);
    if (!current) return null;
    const transitioned = transitionPublicOrder(current, {
      toStatus: input.toStatus, actor: { type: "admin", id: input.actorId ?? null },
      reason: input.reason ?? "", metadata: { source: "admin-order-inbox" },
    }, { idFactory: this.idFactory, clock: this.clock });
    const event = transitioned.events.at(-1);
    const statements = [
      makeStatement(this.db,
        "UPDATE public_orders SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id",
        [transitioned.status, transitioned.updatedAt, current.id, current.status]),
      makeStatement(this.db,
        "INSERT INTO public_order_events (id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, ?, ?, ?, ?, 'admin', ?, ?, ?::jsonb, ? WHERE EXISTS " +
        "(SELECT 1 FROM public_orders WHERE id = ? AND status = ? AND updated_at = ?)",
        [event.id, current.id, event.sequence, event.fromStatus, event.toStatus, event.actor.id,
          event.reason, JSON.stringify(event.metadata), event.createdAt, current.id, transitioned.status, transitioned.updatedAt]),
    ];
    await this.db.batch(statements, { validateResults: results => {
      if (asRows(results[0]).length !== 1) {
        const conflict = new Error("The order changed before the requested transition could be saved");
        conflict.name = "PublicOrderTransitionConflictError"; throw conflict;
      }
      if (Number(results[1]?.meta?.changes ?? asRows(results[1]).length) !== 1) throw new Error("Order status event persistence failed");
    }});
    return this.getOrder(current.id);
  }

}
