import {
  createPublicOrderAggregate,
  normalizePublicOrderCustomer,
  transitionPublicOrder,
  PUBLIC_ORDER_STATUSES,
} from "../domain/public-orders.mjs";
import { resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";
import { normalizePromotion, calculatePromotionDiscount } from "../domain/customer-engagement.mjs";

export class PublicOrderConflictError extends Error {
  constructor(message = "El pedido cambió mientras se procesaba. Actualizá la bandeja e intentá nuevamente.") {
    super(message);
    this.name = "PublicOrderConflictError";
  }
}

export class PromotionUsageConflictError extends Error {
  constructor(message = "El cupón ya no está disponible o alcanzó su límite de usos.") {
    super(message);
    this.name = "PromotionUsageConflictError";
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
    let promotion = null;
    let promotionCustomerId = null;
    let discountMinor = 0;
    const promotionCode = String(input.promotionCode ?? "").trim().toUpperCase();
    if (promotionCode) {
      if (!/^[A-Z0-9_-]{3,32}$/u.test(promotionCode)) throw new TypeError("El código promocional no es válido.");
      const promotionRow = await this.queryFirst("SELECT *, updated_at::text AS updated_at_snapshot FROM promotions WHERE upper(code)=? LIMIT 1", [promotionCode]);
      if (!promotionRow) throw new TypeError("El código promocional no existe o no está disponible.");
      const jsonArray = value => {
        if (Array.isArray(value)) return value;
        if (typeof value !== "string" || !value.trim()) return [];
        try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; }
        catch { throw new Error("Stored promotion scope JSON is invalid"); }
      };
      promotion = normalizePromotion({
        id: promotionRow.id,
        code: promotionRow.code,
        description: promotionRow.description,
        discountType: promotionRow.discount_type,
        discountBasisPoints: promotionRow.discount_basis_points == null ? null : Number(promotionRow.discount_basis_points),
        discountAmountMinor: promotionRow.discount_amount_minor == null ? null : Number(promotionRow.discount_amount_minor),
        currencyCode: promotionRow.currency_code,
        minimumSubtotalMinor: Number(promotionRow.minimum_subtotal_minor ?? 0),
        startsAt: promotionRow.starts_at ? toIso(promotionRow.starts_at) : null,
        endsAt: promotionRow.ends_at ? toIso(promotionRow.ends_at) : null,
        usageLimit: promotionRow.usage_limit == null ? null : Number(promotionRow.usage_limit),
        perCustomerLimit: promotionRow.per_customer_limit == null ? null : Number(promotionRow.per_customer_limit),
        usageCount: Number(promotionRow.usage_count ?? 0),
        productIds: jsonArray(promotionRow.product_ids),
        categoryIds: jsonArray(promotionRow.category_ids),
        isActive: promotionRow.is_active === true || promotionRow.is_active === 1,
        createdAt: toIso(promotionRow.created_at),
      }, { now: this.clock(), idFactory: this.idFactory });
      const eligibleItems = items.filter(item =>
        (!promotion.productIds.length && !promotion.categoryIds.length) ||
        promotion.productIds.includes(item.productId) ||
        (item.categoryId && promotion.categoryIds.includes(String(item.categoryId)))
      );
      const eligibleSubtotalMinor = eligibleItems.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0);
      if (!eligibleItems.length) throw new TypeError("Este cupón no aplica a los productos de tu pedido.");
      if (promotion.perCustomerLimit != null) {
        const matchedCustomer = await this.queryFirst(
          "SELECT id FROM customers WHERE is_active=1 AND ((?<>'' AND phone=?) OR (?<>'' AND lower(email)=lower(?))) ORDER BY id ASC LIMIT 1",
          [customer.phone ?? "", customer.phone ?? "", customer.email ?? "", customer.email ?? ""],
        );
        promotionCustomerId = matchedCustomer?.id == null ? null : String(matchedCustomer.id);
        if (!promotionCustomerId) throw new TypeError("Este cupón tiene un límite por cliente. Registrate o iniciá sesión para utilizarlo.");
      } else {
        const matchedCustomer = await this.queryFirst(
          "SELECT id FROM customers WHERE is_active=1 AND ((?<>'' AND phone=?) OR (?<>'' AND lower(email)=lower(?))) ORDER BY id ASC LIMIT 1",
          [customer.phone ?? "", customer.phone ?? "", customer.email ?? "", customer.email ?? ""],
        );
        promotionCustomerId = matchedCustomer?.id == null ? null : String(matchedCustomer.id);
      }
      let customerUsageCount = 0;
      if (promotionCustomerId) {
        const usage = await this.queryFirst(
          "SELECT COUNT(*)::integer AS total FROM promotion_redemptions WHERE promotion_id=? AND customer_id=?",
          [promotion.id, promotionCustomerId],
        );
        customerUsageCount = Number(usage?.total ?? 0);
      }
      const evaluation = calculatePromotionDiscount(promotion, {
        subtotalMinor: aggregate.subtotalMinor,
        eligibleSubtotalMinor,
        currencyCode,
        now: this.clock(),
        usageCount: Number(promotionRow.usage_count ?? 0),
        customerUsageCount,
      });
      if (!evaluation.eligible) {
        const reasons = {
          inactive: "Este cupón está desactivado.",
          not_started: "Este cupón todavía no está vigente.",
          expired: "Este cupón ya expiró.",
          usage_limit: "Este cupón alcanzó su límite global de usos.",
          customer_limit: "Ya alcanzaste el máximo de usos de este cupón.",
          currency_mismatch: "Este cupón no aplica a la moneda del pedido.",
          minimum_subtotal: "Tu pedido no alcanza el mínimo requerido para este cupón.",
        };
        throw new TypeError(reasons[evaluation.reason] || "Este cupón no se puede aplicar al pedido.");
      }
      discountMinor = evaluation.discountMinor;
      if (discountMinor < 1) throw new TypeError("El cupón no genera descuento para este pedido.");
    }
    const totalMinor = aggregate.subtotalMinor - discountMinor;
    if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) throw new TypeError("El total del pedido no es válido.");
    const statements = [];
    if (promotion) {
      statements.push(makeStatement(this.db,
        "SELECT id FROM promotions WHERE id=? FOR UPDATE",
        [promotion.id]));
      statements.push(makeStatement(this.db,
        "UPDATE promotions SET usage_count=usage_count+1, updated_at=? WHERE id=? AND updated_at=? AND is_active=TRUE " +
        "AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>?) " +
        "AND (usage_limit IS NULL OR usage_count<usage_limit) " +
        "AND (per_customer_limit IS NULL OR (?<>'' AND (SELECT COUNT(*) FROM promotion_redemptions r WHERE r.promotion_id=promotions.id AND r.customer_id=?)<per_customer_limit)) RETURNING id",
        [createdAt,promotion.id,promotionRow.updated_at_snapshot,createdAt,createdAt,promotionCustomerId ?? "",promotionCustomerId ?? ""]));
    }
    statements.push(makeStatement(this.db,
      "INSERT INTO public_orders (id, idempotency_key, status, currency_code, subtotal_minor, total_minor, discount_minor, promotion_id, promotion_code, created_at, updated_at, customer_name, customer_phone, customer_email, delivery_address, customer_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id",
      [aggregate.id, aggregate.idempotencyKey, aggregate.status, aggregate.currencyCode, aggregate.subtotalMinor, totalMinor,
        discountMinor, promotion?.id ?? null, promotion?.code ?? null, createdAt, createdAt,
        customer.name, customer.phone, customer.email, customer.address, customer.note]));
    statements.push(...aggregate.items.map(item => makeStatement(this.db,
      "INSERT INTO public_order_items (id, order_id, product_id, product_name_snapshot, category_id_snapshot, sku_snapshot, quantity, currency_code, unit_price_minor, line_total_minor, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id = ? AND idempotency_key = ?)",
      [item.id, aggregate.id, item.productId, item.productName, item.categoryId, item.sku, item.quantity, item.currencyCode,
        item.unitPriceMinor, item.lineTotalMinor, createdAt, aggregate.id, aggregate.idempotencyKey])));
    statements.push(makeStatement(this.db,
      "INSERT INTO public_order_events (id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id = ? AND idempotency_key = ?)",
      [aggregate.events[0].id, aggregate.id, 1, null, "received", "system", null, "Public order received", JSON.stringify({ channel: "storefront" }), createdAt,
        aggregate.id, aggregate.idempotencyKey]));
    if (promotion) {
      statements.push(makeStatement(this.db,
        "INSERT INTO promotion_redemptions (id,promotion_id,customer_id,public_order_id,currency_code,discount_minor,created_at) " +
        "SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM public_orders WHERE id=? AND idempotency_key=? AND promotion_id=?) RETURNING id",
        [String(this.idFactory()),promotion.id,promotionCustomerId,aggregate.id,currencyCode,discountMinor,createdAt,
          aggregate.id,aggregate.idempotencyKey,promotion.id]));
    }
    try {
      await this.db.batch(statements, {
        validateResults: results => {
          let index = 0;
          if (promotion) {
            if (asRows(results[index]).length !== 1) throw new PromotionUsageConflictError("La promoción fue modificada o eliminada mientras se procesaba el pedido.");
            index += 1;
            if (asRows(results[index]).length !== 1) throw new PromotionUsageConflictError();
            index += 1;
          }
          if (asRows(results[index]).length !== 1) {
            const duplicate = new Error("Duplicate public order idempotency key");
            duplicate.name = "PublicOrderDuplicateError";
            throw duplicate;
          }
          index += 1;
          for (let itemIndex = 0; itemIndex < aggregate.items.length; itemIndex += 1, index += 1) {
            if (Number(results[index]?.meta?.changes ?? 0) !== 1) throw new Error("Public order item persistence failed");
          }
          if (Number(results[index]?.meta?.changes ?? 0) !== 1) throw new Error("Public order event persistence failed");
          index += 1;
          if (promotion && asRows(results[index]).length !== 1) throw new Error("Promotion redemption persistence failed");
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
    let sql = "SELECT o.id, o.status, o.currency_code, COALESCE(c.minor_unit, 2) AS minor_unit, o.total_minor, o.created_at, o.updated_at, o.customer_name, o.customer_phone, " +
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
      "SELECT o.id, o.idempotency_key, o.status, o.currency_code, COALESCE(c.minor_unit, 2) AS minor_unit, o.subtotal_minor, o.total_minor, o.discount_minor, o.promotion_id, o.promotion_code, o.created_at, o.updated_at, o.customer_name, o.customer_phone, o.customer_email, o.delivery_address, o.customer_note FROM public_orders o LEFT JOIN currencies c ON c.code = o.currency_code WHERE o.id = ?",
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
      minorUnit: Number(row.minor_unit ?? 2),
      subtotalMinor: Number(row.subtotal_minor),
      totalMinor: Number(row.total_minor),
      discountMinor: Number(row.discount_minor ?? 0),
      promotionId: row.promotion_id ?? null,
      promotionCode: row.promotion_code ?? null,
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
