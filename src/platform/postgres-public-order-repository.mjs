import {
  createPublicOrderAggregate,
  normalizePublicOrderCustomer,
  transitionPublicOrder,
  PUBLIC_ORDER_STATUSES,
} from "../domain/public-orders.mjs";
import { resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";

export class PublicOrderOwnershipConflictError extends Error {
  constructor(message = "La solicitud ya está asociada a otra sesión de cliente.") {
    super(message);
    this.name = "PublicOrderOwnershipConflictError";
  }
}

export class PublicOrderConflictError extends Error {
  constructor(message = "El pedido cambió mientras se procesaba. Actualizá la bandeja e intentá nuevamente.") {
    super(message);
    this.name = "PublicOrderConflictError";
  }
}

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

  async createOrder(input = {}, { customerAccountId = null } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Public order input must be an object");
    const idempotencyKey = String(input.idempotencyKey ?? "").trim();
    if (idempotencyKey.length < 16 || idempotencyKey.length > 128) throw new TypeError("Idempotency key must contain between 16 and 128 characters");
    const currencyCode = String(input.currencyCode ?? "").trim().toUpperCase();
    if (!/^[A-Z]{3}$/u.test(currencyCode)) throw new TypeError("Currency code must be a three-letter code");
    const paymentMethod = input.paymentMethod == null || input.paymentMethod === ""
      ? null
      : String(input.paymentMethod).trim().toLowerCase();
    if (paymentMethod !== null && !["transfer", "cash_on_delivery"].includes(paymentMethod)) {
      throw new TypeError("Public orders accept only transfer or cash on delivery as a payment preference");
    }
    const normalizedCustomerAccountId = customerAccountId == null || customerAccountId === ""
      ? null
      : String(customerAccountId).trim();
    if (normalizedCustomerAccountId && normalizedCustomerAccountId.length > 128) {
      throw new TypeError("Customer account identifier is invalid");
    }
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

    const existing = await this.queryFirst("SELECT id, customer_account_id FROM public_orders WHERE idempotency_key = ?", [idempotencyKey]);
    if (existing) {
      const existingAccountId = existing.customer_account_id == null ? null : String(existing.customer_account_id);
      if (existingAccountId !== normalizedCustomerAccountId) throw new PublicOrderOwnershipConflictError();
      return this.getOrder(existing.id);
    }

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
    const requestedProductIds = requestedItems.map(item => item.productId);
    const activeBundles = await this.queryAll(
      "SELECT id AS bundle_id,bundle_product_id FROM product_bundles WHERE is_active=TRUE AND bundle_product_id IN (" +
        requestedProductIds.map(() => "?").join(",") + ")",
      requestedProductIds,
    );
    const activeBundleByProduct = new Map(activeBundles.map(bundle => [String(bundle.bundle_product_id),String(bundle.bundle_id)]));
    const bundleIds = [...activeBundleByProduct.values()];
    for (const [productId, product] of products) product.bundle_id = activeBundleByProduct.get(productId) ?? null;
    const bundleComponents = bundleIds.length ? await this.queryAll(
      "SELECT bc.bundle_id,bc.component_product_id,bc.quantity,p.stock_quantity," +
      "COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri " +
      "JOIN inventory_reservations ar ON ar.id=ri.reservation_id WHERE ri.product_id=p.id AND ar.status='active'),0) AS reserved_quantity " +
      "FROM product_bundle_components bc JOIN products p ON p.id=bc.component_product_id " +
      "WHERE bc.bundle_id IN (" + bundleIds.map(() => "?").join(",") + ")",
      bundleIds,
    ) : [];
    const componentsByBundle = new Map();
    for (const component of bundleComponents) {
      const key = String(component.bundle_id);
      if (!componentsByBundle.has(key)) componentsByBundle.set(key, []);
      componentsByBundle.get(key).push({
        quantity:Number(component.quantity),
        available:Math.max(0,Number(component.stock_quantity??0)-Number(component.reserved_quantity??0)),
      });
    }

    const items = requestedItems.map(requested => {
      const product = products.get(requested.productId);
      if (product.bundle_id) {
        const components = componentsByBundle.get(String(product.bundle_id)) ?? [];
        if (!components.length) {
          throw new PublicOrderProductError("El combo " + product.name + " no tiene componentes activos configurados.");
        }
        const availableCombos = Math.min(...components.map(component => Math.floor(component.available / component.quantity)));
        if (availableCombos < requested.quantity) {
          throw new PublicOrderProductError("No hay existencias suficientes de los componentes para armar " + product.name + ".");
        }
      } else {
        const availability = resolveCatalogAvailability({
          attributes: parseObject(product.attributes_json, "product attributes"),
          stockQuantity: product.stock_quantity,
        });
        const stock = Number(product.stock_quantity);
        if (availability === "out_of_stock" || (availability === "available" && Number.isFinite(stock) && stock < requested.quantity)) {
          throw new PublicOrderProductError("No hay existencias suficientes de " + product.name + ". Actualizá el catálogo antes de enviar la solicitud.");
        }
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
        "INSERT INTO public_orders (id, idempotency_key, status, currency_code, subtotal_minor, total_minor, created_at, updated_at, customer_name, customer_phone, customer_email, delivery_address, customer_note, payment_method, customer_account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id",
        [aggregate.id, aggregate.idempotencyKey, aggregate.status, aggregate.currencyCode, aggregate.subtotalMinor, aggregate.totalMinor,
          createdAt, createdAt, customer.name, customer.phone, customer.email, customer.address, customer.note, paymentMethod, normalizedCustomerAccountId]),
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

  async listOrders({ limit = 50, status = null } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
    if (status != null && !PUBLIC_ORDER_STATUSES.includes(String(status))) {
      throw new TypeError("Unknown public order status");
    }
    const values = [];
    let sql = "SELECT o.id, o.status, o.currency_code, o.payment_method, COALESCE(c.minor_unit, 2) AS minor_unit, o.total_minor, o.created_at, o.updated_at, o.customer_name, o.customer_phone, " +
      "(SELECT COUNT(*) FROM public_order_items i WHERE i.order_id = o.id) AS item_count, " +
      "(SELECT COALESCE(SUM(i.quantity), 0) FROM public_order_items i WHERE i.order_id = o.id) AS unit_count " +
      "FROM public_orders o LEFT JOIN currencies c ON c.code = o.currency_code";
    if (status != null) {
      sql += " WHERE o.status = ?";
      values.push(String(status));
    }
    sql += " ORDER BY o.created_at DESC, o.id DESC LIMIT ?";
    values.push(safeLimit);
    const rows = await this.queryAll(sql, values);
    return rows.map(row => ({
      id: row.id,
      reference: orderReference(row.id),
      status: row.status,
      currencyCode: row.currency_code,
      paymentMethod: row.payment_method ?? null,
      minorUnit: Number(row.minor_unit ?? 2),
      totalMinor: Number(row.total_minor),
      itemCount: Number(row.item_count),
      unitCount: Number(row.unit_count),
      customer: { name: row.customer_name ?? "", phone: row.customer_phone ?? "" },
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));
  }

  async transitionOrder(orderId, input = {}) {
    const id = String(orderId ?? "").trim();
    if (!id || id.length > 128) throw new TypeError("Order id is required");
    const current = await this.getOrder(id);
    if (!current) return null;
    const next = transitionPublicOrder(current, input, {
      idFactory: this.idFactory,
      clock: this.clock,
    });
    const event = next.events.at(-1);
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM public_orders WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db,
        "UPDATE public_orders SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id",
        [next.status, event.createdAt, id, current.status]),
      makeStatement(this.db,
        "INSERT INTO public_order_events (id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id = ? AND status = ? AND updated_at = ?) " +
        "AND NOT EXISTS (SELECT 1 FROM public_order_events WHERE order_id = ? AND sequence = ?) RETURNING id",
        [event.id, id, event.sequence, event.fromStatus, event.toStatus, event.actor.type, event.actor.id, event.reason,
          JSON.stringify(event.metadata), event.createdAt, id, next.status, event.createdAt, id, event.sequence]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const locked = asRows(results[0])[0];
        if (!locked) throw new PublicOrderConflictError("El pedido no existe.");
        if (locked.status !== current.status || asRows(results[1]).length !== 1 || asRows(results[2]).length !== 1) {
          throw new PublicOrderConflictError("El pedido cambió mientras se actualizaba. Actualizá la bandeja.");
        }
      },
    });
    return this.getOrder(id);
  }

  async getOrder(orderId) {
    const id = String(orderId ?? "").trim();
    if (!id || id.length > 128) throw new TypeError("Order id is required");
    const row = await this.queryFirst(
      "SELECT o.id, o.idempotency_key, o.status, o.currency_code, o.payment_method, COALESCE(c.minor_unit, 2) AS minor_unit, o.subtotal_minor, o.total_minor, o.created_at, o.updated_at, o.customer_name, o.customer_phone, o.customer_email, o.delivery_address, o.customer_note FROM public_orders o LEFT JOIN currencies c ON c.code = o.currency_code WHERE o.id = ?",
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
      paymentMethod: row.payment_method ?? null,
      minorUnit: Number(row.minor_unit ?? 2),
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
}
