import {
  createPublicOrderPayment,
} from "../domain/public-order-payments.mjs";

export class PublicOrderPaymentConflictError extends Error {
  constructor(message = "El saldo del pedido cambió. Actualizá el detalle antes de registrar el pago.") {
    super(message);
    this.name = "PublicOrderPaymentConflictError";
  }
}

function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}
function statement(database, sql, values = []) {
  const query = database.prepare(sql);
  return values.length ? query.bind(...values) : query;
}
function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Payment timestamp is invalid");
  return date.toISOString();
}
function requiredId(value) {
  const id = String(value ?? "").trim();
  if (!id || id.length > 128) throw new TypeError("Order id is required");
  return id;
}
function normalizeActor(actor = {}) {
  if (!actor || actor.type !== "admin") throw new TypeError("Payment actor must be an authenticated administrator");
  const id = actor.id == null ? null : String(actor.id).trim().slice(0, 128) || null;
  return { type: "admin", id };
}
function dateRange({ from, to } = {}) {
  const valid = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
    Number.isFinite(Date.parse(value + "T00:00:00.000Z")) &&
    new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) === value;
  const end = to || new Date().toISOString().slice(0, 10);
  const start = from || end;
  if (!valid(start) || !valid(end) || start > end) throw new TypeError("A valid payment reconciliation date range is required");
  const days = (Date.parse(end + "T00:00:00.000Z") - Date.parse(start + "T00:00:00.000Z")) / 86400000;
  if (days > 366) throw new TypeError("Payment reconciliation range cannot exceed 367 days");
  return {
    from: start,
    to: end,
    toExclusive: new Date(Date.parse(end + "T00:00:00.000Z") + 86400000).toISOString(),
  };
}

export class PostgresPublicOrderPaymentRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async queryAll(sql, values = []) {
    const result = await statement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Public order payment query failed");
    return asRows(result);
  }
  async queryFirst(sql, values = []) {
    const result = await statement(this.db, sql, values).first();
    return result ?? null;
  }

  async getOrderPayments(orderId) {
    const id = requiredId(orderId);
    const order = await this.queryFirst(
      "SELECT id, status, currency_code, total_minor FROM public_orders WHERE id = ?",
      [id],
    );
    if (!order) return null;
    const [delivery, payments, currency] = await Promise.all([
      this.queryFirst("SELECT quoted_fee_minor FROM order_deliveries WHERE order_id = ?", [id]),
      this.queryAll(
        "SELECT id, receipt_reference, amount_minor, currency_code, payment_method, external_reference, note, received_at, status, voided_at, void_reason, created_by " +
        "FROM public_order_payments WHERE order_id = ? ORDER BY received_at ASC, id ASC",
        [id],
      ),
      this.queryFirst("SELECT minor_unit FROM currencies WHERE code = ?", [order.currency_code]),
    ]);
    const totalDueMinor = Number(order.total_minor) + Number(delivery?.quoted_fee_minor ?? 0);
    const paidMinor = payments.filter(item => item.status === "received")
      .reduce((sum, item) => sum + Number(item.amount_minor), 0);
    if (!Number.isSafeInteger(totalDueMinor) || !Number.isSafeInteger(paidMinor)) {
      throw new Error("Payment totals exceed the safe integer range");
    }
    return {
      summary: {
        currencyCode: order.currency_code,
        minorUnit: Number(currency?.minor_unit ?? 2),
        subtotalMinor: Number(order.total_minor),
        deliveryMinor: Number(delivery?.quoted_fee_minor ?? 0),
        totalDueMinor,
        paidMinor,
        balanceMinor: Math.max(0, totalDueMinor - paidMinor),
      },
      payments: payments.map(item => ({
        id: item.id,
        receiptReference: item.receipt_reference,
        amountMinor: Number(item.amount_minor),
        currencyCode: item.currency_code,
        paymentMethod: item.payment_method,
        reference: item.external_reference ?? null,
        note: item.note ?? null,
        receivedAt: toIso(item.received_at),
        status: item.status,
        voidedAt: item.voided_at ? toIso(item.voided_at) : null,
        voidReason: item.void_reason ?? null,
        createdBy: item.created_by ?? null,
      })),
    };
  }

  async registerPayment(orderId, input = {}, { actor } = {}) {
    const id = requiredId(orderId);
    const normalizedActor = normalizeActor(actor);
    const orderSnapshot = await this.queryFirst(
      "SELECT id, status, currency_code FROM public_orders WHERE id = ?",
      [id],
    );
    if (!orderSnapshot) return null;
    const payment = createPublicOrderPayment({
      ...input,
      orderId: id,
      currencyCode: input.currencyCode || orderSnapshot.currency_code,
    }, { idFactory: this.idFactory, clock: this.clock });
    if (payment.currencyCode !== orderSnapshot.currency_code) {
      throw new TypeError("Payment currency must match the accepted order currency; no implicit conversion is allowed");
    }
    const eventId = String(this.idFactory());
    const statements = [
      statement(this.db,
        "SELECT id, status, currency_code, total_minor FROM public_orders WHERE id = ? FOR UPDATE",
        [id]),
      statement(this.db,
        "SELECT quoted_fee_minor, status, delivery_method FROM order_deliveries WHERE order_id = ?",
        [id]),
      statement(this.db,
        "SELECT COALESCE(SUM(amount_minor), 0)::bigint AS paid_minor FROM public_order_payments WHERE order_id = ? AND status = 'received'",
        [id]),
      statement(this.db,
        "INSERT INTO public_order_payments " +
        "(id, order_id, receipt_reference, amount_minor, currency_code, payment_method, external_reference, note, received_at, status, created_by, created_at) " +
        "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, 'received', ?, ? " +
        "WHERE EXISTS (SELECT 1 FROM public_orders o WHERE o.id = ? AND o.currency_code = ? " +
        "AND o.status IN ('accepted', 'preparing', 'in_transit', 'delivered', 'completed')) " +
        "AND ? <= (SELECT o.total_minor + COALESCE((SELECT d.quoted_fee_minor FROM order_deliveries d WHERE d.order_id = o.id), 0) - " +
        "(SELECT COALESCE(SUM(p.amount_minor), 0) FROM public_order_payments p WHERE p.order_id = o.id AND p.status = 'received') " +
        "FROM public_orders o WHERE o.id = ?) " +
        "AND (? <> 'cash_on_delivery' OR EXISTS (SELECT 1 FROM order_deliveries d WHERE d.order_id = ? AND d.status = 'delivered')) RETURNING id",
        [payment.id, id, payment.receiptReference, payment.amountMinor, payment.currencyCode,
          payment.paymentMethod, payment.reference, payment.note, payment.receivedAt,
          normalizedActor.id, payment.createdAt, id, payment.currencyCode, payment.amountMinor, id, payment.paymentMethod, id]),
      statement(this.db,
        "INSERT INTO public_order_payment_events " +
        "(id, payment_id, order_id, sequence, event_type, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, p.id, p.order_id, 1, 'received', 'admin', ?, ?, '{}'::jsonb, ? " +
        "FROM public_order_payments p WHERE p.id = ? RETURNING id",
        [eventId, normalizedActor.id, "Pago registrado desde la bandeja de pedidos", payment.createdAt, payment.id]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const order = asRows(results[0])[0];
        if (!order) throw new PublicOrderPaymentConflictError("El pedido ya no existe.");
        if (!["accepted", "preparing", "in_transit", "delivered", "completed"].includes(order.status)) {
          throw new PublicOrderPaymentConflictError("Solo se pueden registrar pagos después de que el cliente confirme el pedido.");
        }
        if (order.currency_code !== payment.currencyCode) {
          throw new PublicOrderPaymentConflictError("La moneda del pedido cambió. No se registró el pago.");
        }
        const delivery = asRows(results[1])[0];
        if (payment.paymentMethod === "cash_on_delivery" && delivery?.status !== "delivered") {
          throw new PublicOrderPaymentConflictError("La contraentrega solo se puede registrar después de completar la entrega y recibir el dinero.");
        }
        const paidMinor = Number(asRows(results[2])[0]?.paid_minor ?? 0);
        const dueMinor = Number(order.total_minor) + Number(delivery?.quoted_fee_minor ?? 0);
        if (!Number.isSafeInteger(dueMinor) || !Number.isSafeInteger(paidMinor) ||
            payment.amountMinor > dueMinor - paidMinor) {
          throw new PublicOrderPaymentConflictError("El pago supera el saldo pendiente del pedido.");
        }
        if (asRows(results[3]).length !== 1 || asRows(results[4]).length !== 1) {
          throw new PublicOrderPaymentConflictError();
        }
      },
    });
    return this.getOrderPayments(id);
  }

  async getReconciliation({ from, to } = {}) {
    const range = dateRange({ from, to });
    const grouped = await this.queryAll(
      "SELECT p.currency_code, c.minor_unit, p.payment_method, COUNT(*)::integer AS payment_count, " +
      "COALESCE(SUM(p.amount_minor), 0)::bigint AS amount_minor " +
      "FROM public_order_payments p INNER JOIN currencies c ON c.code = p.currency_code " +
      "WHERE p.status = 'received' AND p.received_at >= ? AND p.received_at < ? " +
      "GROUP BY p.currency_code, c.minor_unit, p.payment_method " +
      "ORDER BY p.currency_code, p.payment_method",
      [range.from + "T00:00:00.000Z", range.toExclusive],
    );
    const total = await this.queryFirst(
      "SELECT COUNT(*)::integer AS payment_count, COALESCE(SUM(amount_minor), 0)::bigint AS amount_minor " +
      "FROM public_order_payments WHERE status = 'received' AND received_at >= ? AND received_at < ?",
      [range.from + "T00:00:00.000Z", range.toExclusive],
    );
    return {
      from: range.from,
      to: range.to,
      paymentCount: Number(total?.payment_count ?? 0),
      rows: grouped.map(row => ({
        currencyCode: row.currency_code,
        minorUnit: Number(row.minor_unit ?? 2),
        paymentMethod: row.payment_method,
        paymentCount: Number(row.payment_count),
        amountMinor: Number(row.amount_minor),
      })),
    };
  }
}
