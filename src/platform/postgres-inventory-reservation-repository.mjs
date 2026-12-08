import {
  normalizeInventoryReservationExtension,
  normalizeInventoryReservationReason,
  normalizeInventoryReservationRequest,
  normalizeReturnVerificationReference,
  validateInventoryReservationTransition,
} from "../domain/inventory-reservations.mjs";
import { transitionPublicOrder } from "../domain/public-orders.mjs";
import { PostgresPublicOrderRepository } from "./postgres-public-order-repository.mjs";

export class InventoryReservationConflictError extends Error {
  constructor(message = "La reserva cambió o ya no admite esta operación.") {
    super(message);
    this.name = "InventoryReservationConflictError";
  }
}

export class InventoryReservationStockError extends Error {
  constructor(message = "No hay existencias disponibles suficientes para reservar todos los productos del pedido.") {
    super(message);
    this.name = "InventoryReservationStockError";
  }
}

function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Reservation timestamp is invalid");
  return date.toISOString();
}

function makeStatement(database, sql, values = []) {
  const statement = database.prepare(sql);
  return values.length ? statement.bind(...values) : statement;
}

function requiredId(value, label = "Reservation id") {
  const id = String(value ?? "").trim();
  if (!id || id.length > 128) throw new TypeError(label + " is required");
  return id;
}

export class PostgresInventoryReservationRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  now() {
    return toIso(this.clock());
  }

  async queryAll(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Reservation query failed");
    return asRows(result);
  }

  async queryFirst(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).first();
    return result ?? null;
  }

  async getReservation(reservationId) {
    await this.expireDue();
    const id = requiredId(reservationId);
    const row = await this.queryFirst(
      "SELECT id, order_id, idempotency_key, status, ttl_hours, extension_count, expires_at, committed_at, released_at, return_pending_at, restocked_at, reason, created_at, updated_at FROM inventory_reservations WHERE id = ?",
      [id],
    );
    if (!row) return null;
    const [items, events] = await Promise.all([
      this.queryAll(
        "SELECT id, product_id, product_name_snapshot, sku_snapshot, quantity, created_at FROM inventory_reservation_items WHERE reservation_id = ? ORDER BY product_name_snapshot ASC, product_id ASC",
        [id],
      ),
      this.queryAll(
        "SELECT id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at FROM inventory_reservation_events WHERE reservation_id = ? ORDER BY sequence ASC",
        [id],
      ),
    ]);
    return {
      id: row.id,
      orderId: row.order_id,
      idempotencyKey: row.idempotency_key,
      status: row.status,
      ttlHours: Number(row.ttl_hours),
      extensionCount: Number(row.extension_count),
      expiresAt: toIso(row.expires_at),
      committedAt: row.committed_at ? toIso(row.committed_at) : null,
      releasedAt: row.released_at ? toIso(row.released_at) : null,
      returnPendingAt: row.return_pending_at ? toIso(row.return_pending_at) : null,
      restockedAt: row.restocked_at ? toIso(row.restocked_at) : null,
      reason: row.reason ?? "",
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      items: items.map(item => ({
        id: item.id,
        productId: item.product_id,
        productName: item.product_name_snapshot,
        sku: item.sku_snapshot ?? null,
        quantity: Number(item.quantity),
        createdAt: toIso(item.created_at),
      })),
      events: events.map(event => ({
        id: event.id,
        sequence: Number(event.sequence),
        type: event.event_type,
        fromStatus: event.from_status ?? null,
        toStatus: event.to_status,
        actor: { type: event.actor_type, id: event.actor_id ?? null },
        reason: event.reason ?? "",
        metadata: typeof event.metadata_json === "string" ? JSON.parse(event.metadata_json) : (event.metadata_json ?? {}),
        createdAt: toIso(event.created_at),
      })),
    };
  }

  async getReservationByOrder(orderId) {
    await this.expireDue();
    const order = requiredId(orderId, "Order id");
    const row = await this.queryFirst("SELECT id FROM inventory_reservations WHERE order_id = ?", [order]);
    return row ? this.getReservation(row.id) : null;
  }

  async acceptOrderWithReservation(orderId, {
    actor = { type: "admin", id: null },
    reason = "Public order accepted and inventory reserved",
    metadata = {},
  } = {}) {
    await this.expireDue();
    const order = requiredId(orderId, "Order id");
    const orderRepository = new PostgresPublicOrderRepository(this.db, {
      clock: this.clock,
      idFactory: this.idFactory,
    });
    const current = await orderRepository.getOrder(order);
    if (!current) throw new InventoryReservationConflictError("El pedido no existe.");
    if (current.status === "accepted") {
      const existing = await this.getReservationByOrder(order);
      if (existing && existing.status === "active" && new Date(existing.expiresAt).getTime() > new Date(this.now()).getTime()) {
        return { order: current, reservation: existing };
      }
      throw new InventoryReservationConflictError("El pedido ya fue aceptado, pero no tiene una reserva activa reutilizable.");
    }
    const next = transitionPublicOrder(current, {
      toStatus: "accepted",
      actor,
      reason,
      metadata,
    }, { idFactory: this.idFactory, clock: this.clock });
    const orderEvent = next.events.at(-1);
    const request = normalizeInventoryReservationRequest({
      idempotencyKey: "order-" + order + "-accepted-v1",
    }, { clock: this.clock });
    const reservationId = requiredId(this.idFactory());
    const reservationEventId = requiredId(this.idFactory());
    const now = request.createdAt;
    const expiresAt = request.expiresAt;
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM public_orders WHERE id = ? FOR UPDATE", [order]),
      makeStatement(this.db,
        "SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM public_order_items WHERE order_id = ? AND product_id IS NOT NULL) ORDER BY p.id FOR UPDATE",
        [order]),
      makeStatement(this.db,
        "SELECT id, idempotency_key, status, expires_at FROM inventory_reservations WHERE order_id = ? FOR UPDATE",
        [order]),
      makeStatement(this.db,
        "UPDATE public_orders SET status = 'accepted', updated_at = ? WHERE id = ? AND status = 'awaiting_customer_acceptance' RETURNING id",
        [now, order]),
      makeStatement(this.db,
        "INSERT INTO public_order_events (id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ? FROM public_orders o WHERE o.id = ? AND o.status = 'accepted' AND o.updated_at = ? " +
        "AND NOT EXISTS (SELECT 1 FROM public_order_events e WHERE e.order_id = o.id AND e.sequence = ?) RETURNING id",
        [orderEvent.id, order, orderEvent.sequence, orderEvent.fromStatus, orderEvent.toStatus, orderEvent.actor.type,
          orderEvent.actor.id, orderEvent.reason, JSON.stringify(orderEvent.metadata), orderEvent.createdAt,
          order, now, orderEvent.sequence]),
      makeStatement(this.db,
        "WITH order_lines AS (SELECT product_id, SUM(quantity)::integer AS quantity FROM public_order_items WHERE order_id = ? GROUP BY product_id), " +
        "availability AS (SELECT l.product_id, l.quantity, p.id AS existing_product_id, COALESCE(p.stock_quantity, 0) - " +
        "COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri JOIN inventory_reservations active_r ON active_r.id = ri.reservation_id " +
        "WHERE ri.product_id = l.product_id AND active_r.status = 'active' AND active_r.expires_at > ?), 0) AS available_quantity " +
        "FROM order_lines l LEFT JOIN products p ON p.id = l.product_id) " +
        "INSERT INTO inventory_reservations (id, order_id, idempotency_key, status, ttl_hours, extension_count, expires_at, reason, created_at, updated_at) " +
        "SELECT ?, o.id, ?, 'active', ?, 0, ?, ?, ?, ? FROM public_orders o WHERE o.id = ? AND o.status = 'accepted' " +
        "AND NOT EXISTS (SELECT 1 FROM inventory_reservations WHERE order_id = o.id) AND EXISTS (SELECT 1 FROM availability) " +
        "AND NOT EXISTS (SELECT 1 FROM availability WHERE existing_product_id IS NULL OR available_quantity < quantity) " +
        "ON CONFLICT DO NOTHING RETURNING id",
        [order, now, reservationId, request.idempotencyKey, request.ttlHours, expiresAt, reason, now, now, order]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_items (id, reservation_id, product_id, product_name_snapshot, sku_snapshot, quantity, created_at) " +
        "SELECT 'reservation-item-' || md5(r.id || ':' || oi.product_id), r.id, oi.product_id, oi.product_name_snapshot, oi.sku_snapshot, SUM(oi.quantity)::integer, ? " +
        "FROM inventory_reservations r JOIN public_order_items oi ON oi.order_id = r.order_id WHERE r.order_id = ? " +
        "AND NOT EXISTS (SELECT 1 FROM inventory_reservation_items existing_i WHERE existing_i.reservation_id = r.id) " +
        "GROUP BY r.id, oi.product_id, oi.product_name_snapshot, oi.sku_snapshot ON CONFLICT (reservation_id, product_id) DO NOTHING RETURNING product_id",
        [now, order]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, r.id, 1, 'created', NULL, 'active', 'admin', ?, ?, jsonb_build_object('ttlHours', r.ttl_hours), ? " +
        "FROM inventory_reservations r WHERE r.order_id = ? AND NOT EXISTS (SELECT 1 FROM inventory_reservation_events e WHERE e.reservation_id = r.id) RETURNING id",
        [reservationEventId, actor.id ?? null, reason, now, order]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const lockedOrder = asRows(results[0])[0];
        if (!lockedOrder || lockedOrder.status !== "awaiting_customer_acceptance") {
          throw new InventoryReservationConflictError("Solo se pueden aceptar pedidos pendientes de confirmación.");
        }
        if (asRows(results[2]).length) {
          throw new InventoryReservationConflictError("Este pedido ya tiene una reserva asociada.");
        }
        const productRows = asRows(results[1]);
        if (!productRows.length) throw new InventoryReservationStockError("El pedido no tiene productos reservables.");
        if (asRows(results[3]).length !== 1 || asRows(results[4]).length !== 1) {
          throw new InventoryReservationConflictError("El pedido cambió durante la aceptación; no se creó la reserva.");
        }
        if (asRows(results[5]).length !== 1) throw new InventoryReservationStockError();
        if (asRows(results[6]).length !== productRows.length) {
          throw new InventoryReservationStockError("No se pudieron reservar todas las líneas del pedido.");
        }
        if (asRows(results[7]).length !== 1) throw new InventoryReservationConflictError("No se pudo registrar el evento de reserva.");
      },
    });
    const [updatedOrder, reservation] = await Promise.all([
      orderRepository.getOrder(order),
      this.getReservationByOrder(order),
    ]);
    if (!reservation) throw new InventoryReservationConflictError("No se encontró la reserva creada para el pedido.");
    return { order: updatedOrder, reservation };
  }

  async listReservations({ limit = 50, status = null } = {}) {
    await this.expireDue();
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
    const allowed = new Set(["active", "committed", "released", "expired", "return_pending", "restocked"]);
    if (status != null && !allowed.has(String(status))) throw new TypeError("Unknown inventory reservation status");
    const rows = await this.queryAll(
      "SELECT r.id, r.order_id, r.status, r.expires_at, r.created_at, r.updated_at, COUNT(i.id)::integer AS item_count, COALESCE(SUM(i.quantity), 0)::integer AS unit_count FROM inventory_reservations r LEFT JOIN inventory_reservation_items i ON i.reservation_id = r.id WHERE (CAST(? AS TEXT) IS NULL OR r.status = ?) GROUP BY r.id ORDER BY r.created_at DESC, r.id DESC LIMIT ?",
      [status, status, safeLimit],
    );
    return rows.map(row => ({
      id: row.id,
      orderId: row.order_id,
      status: row.status,
      expiresAt: toIso(row.expires_at),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      itemCount: Number(row.item_count),
      unitCount: Number(row.unit_count),
    }));
  }

  async createForOrder(orderId, input = {}) {
    await this.expireDue();
    const order = requiredId(orderId, "Order id");
    const request = normalizeInventoryReservationRequest(input, { clock: this.clock });
    const reservationId = requiredId(this.idFactory());
    const eventId = requiredId(this.idFactory());
    const now = request.createdAt;
    const expiresAt = request.expiresAt;
    const statements = [
      makeStatement(this.db,
        "SELECT id, status FROM public_orders WHERE id = ? FOR UPDATE",
        [order]),
      makeStatement(this.db,
        "SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM public_order_items WHERE order_id = ? AND product_id IS NOT NULL) ORDER BY p.id FOR UPDATE",
        [order]),
      makeStatement(this.db,
        "SELECT id, idempotency_key, status, expires_at FROM inventory_reservations WHERE order_id = ? FOR UPDATE",
        [order]),
      makeStatement(this.db,
        "WITH order_lines AS (SELECT product_id, SUM(quantity)::integer AS quantity FROM public_order_items WHERE order_id = ? GROUP BY product_id), availability AS (SELECT l.product_id, l.quantity, p.id AS existing_product_id, COALESCE(p.stock_quantity, 0) - COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri JOIN inventory_reservations active_r ON active_r.id = ri.reservation_id WHERE ri.product_id = l.product_id AND active_r.status = 'active' AND active_r.expires_at > ?), 0) AS available_quantity FROM order_lines l LEFT JOIN products p ON p.id = l.product_id) INSERT INTO inventory_reservations (id, order_id, idempotency_key, status, ttl_hours, extension_count, expires_at, reason, created_at, updated_at) SELECT ?, o.id, ?, 'active', ?, 0, ?, '', ?, ? FROM public_orders o WHERE o.id = ? AND o.status = 'accepted' AND NOT EXISTS (SELECT 1 FROM inventory_reservations WHERE order_id = o.id) AND EXISTS (SELECT 1 FROM availability) AND NOT EXISTS (SELECT 1 FROM availability WHERE existing_product_id IS NULL OR available_quantity < quantity) ON CONFLICT DO NOTHING RETURNING id",
        [order, now, reservationId, request.idempotencyKey, request.ttlHours, expiresAt, now, now, order]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_items (id, reservation_id, product_id, product_name_snapshot, sku_snapshot, quantity, created_at) SELECT 'reservation-item-' || md5(r.id || ':' || oi.product_id), r.id, oi.product_id, oi.product_name_snapshot, oi.sku_snapshot, SUM(oi.quantity)::integer, ? FROM inventory_reservations r JOIN public_order_items oi ON oi.order_id = r.order_id WHERE r.order_id = ? AND NOT EXISTS (SELECT 1 FROM inventory_reservation_items existing_i WHERE existing_i.reservation_id = r.id) GROUP BY r.id, oi.product_id, oi.product_name_snapshot, oi.sku_snapshot ON CONFLICT (reservation_id, product_id) DO NOTHING",
        [now, order]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) SELECT ?, r.id, 1, 'created', NULL, 'active', 'admin', ?, 'Inventory reserved for accepted order', jsonb_build_object('ttlHours', r.ttl_hours), ? FROM inventory_reservations r WHERE r.order_id = ? AND NOT EXISTS (SELECT 1 FROM inventory_reservation_events e WHERE e.reservation_id = r.id)",
        [eventId, null, now, order]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const orderRows = asRows(results[0]);
        if (!orderRows.length) throw new InventoryReservationConflictError("El pedido no existe o todavía no está aceptado.");
        if (orderRows[0].status !== "accepted") throw new InventoryReservationConflictError("Solo se puede reservar inventario para pedidos aceptados.");
        const existing = asRows(results[2])[0];
        if (existing) {
          if (existing.idempotency_key !== request.idempotencyKey) {
            throw new InventoryReservationConflictError("Este pedido ya tiene una reserva con otra clave de idempotencia.");
          }
          if (existing.status !== "active" || new Date(existing.expires_at).getTime() <= new Date(now).getTime()) {
            throw new InventoryReservationConflictError("La reserva existente ya no está activa; no se puede reutilizar.");
          }
          return;
        }
        const productRows = asRows(results[1]);
        if (!productRows.length) throw new InventoryReservationStockError("El pedido no tiene productos de inventario reservables.");
        if (asRows(results[3]).length !== 1) {
          throw new InventoryReservationStockError();
        }
      },
    });
    const created = await this.queryFirst("SELECT id FROM inventory_reservations WHERE order_id = ?", [order]);
    if (!created) throw new InventoryReservationConflictError("No fue posible crear la reserva del pedido.");
    return this.getReservation(created.id);
  }

  async extend(reservationId, input = {}) {
    const id = requiredId(reservationId);
    const extension = normalizeInventoryReservationExtension(input);
    const now = this.now();
    const eventId = requiredId(this.idFactory());
    const statements = [
      makeStatement(this.db, "SELECT id, status, expires_at, extension_count FROM inventory_reservations WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db,
        "UPDATE inventory_reservations SET expires_at = expires_at + (? * INTERVAL '1 hour'), extension_count = extension_count + 1, reason = ?, updated_at = ? WHERE id = ? AND status = 'active' AND expires_at > ? AND extension_count = 0 RETURNING id",
        [extension.extensionHours, extension.reason, now, id, now]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) SELECT ?, r.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = r.id), 'extended', 'active', 'active', 'admin', NULL, ?, jsonb_build_object('extensionHours', ?), ? FROM inventory_reservations r WHERE r.id = ? AND r.extension_count = 1 AND r.updated_at = ?",
        [eventId, extension.reason, extension.extensionHours, now, id, now]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const row = asRows(results[0])[0];
        if (!row) throw new InventoryReservationConflictError("La reserva no existe.");
        if (row.status !== "active" || new Date(row.expires_at).getTime() <= new Date(now).getTime()) {
          throw new InventoryReservationConflictError("Solo se puede extender una reserva activa que todavía no venció.");
        }
        if (Number(row.extension_count) >= 1 || asRows(results[1]).length !== 1) {
          throw new InventoryReservationConflictError("La reserva ya fue extendida o no admite otra extensión.");
        }
      },
    });
    return this.getReservation(id);
  }

  async release(reservationId, { reason = "Reservation released by administrator" } = {}) {
    const id = requiredId(reservationId);
    const normalizedReason = normalizeInventoryReservationReason(reason);
    const now = this.now();
    const eventId = requiredId(this.idFactory());
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM inventory_reservations WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db,
        "UPDATE inventory_reservations SET status = 'released', released_at = ?, reason = ?, updated_at = ? WHERE id = ? AND status = 'active' AND expires_at > ? RETURNING id",
        [now, normalizedReason, now, id, now]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, reason, created_at) SELECT ?, r.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = r.id), 'released', 'active', 'released', 'admin', ?, ? FROM inventory_reservations r WHERE r.id = ? AND r.status = 'released' AND r.updated_at = ?",
        [eventId, normalizedReason, now, id, now]),
    ];
    await this.db.batch(statements, { validateResults: results => {
      const row = asRows(results[0])[0];
      if (!row) throw new InventoryReservationConflictError("La reserva no existe.");
      validateInventoryReservationTransition(row.status, "released");
      if (!asRows(results[1]).length) throw new InventoryReservationConflictError("La reserva ya venció o dejó de estar activa.");
    } });
    return this.getReservation(id);
  }

  async commit(reservationId, { reason = "Inventory committed for order preparation" } = {}) {
    const id = requiredId(reservationId);
    const normalizedReason = normalizeInventoryReservationReason(reason);
    const now = this.now();
    const eventId = requiredId(this.idFactory());
    const lockRows = "SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM inventory_reservation_items WHERE reservation_id = ?) ORDER BY p.id FOR UPDATE";
    const statements = [
      makeStatement(this.db, "SELECT id, order_id, status, expires_at FROM inventory_reservations WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db, lockRows, [id]),
      makeStatement(this.db,
        "UPDATE inventory_reservations SET status = 'committed', committed_at = ?, reason = ?, updated_at = ? WHERE id = ? AND status = 'active' AND expires_at > ? RETURNING id",
        [now, normalizedReason, now, id, now]),
      makeStatement(this.db,
        "WITH required AS (SELECT product_id, SUM(quantity)::integer AS quantity FROM inventory_reservation_items WHERE reservation_id = ? GROUP BY product_id), changed AS (UPDATE products p SET stock_quantity = p.stock_quantity - required.quantity, updated_at = ? FROM required WHERE p.id = required.product_id AND p.stock_quantity >= required.quantity RETURNING p.id, p.name, p.stock_quantity AS quantity_after, required.quantity), movement AS (INSERT INTO inventory_stock_movements (id, product_id, product_name, movement_type, quantity_change, quantity_before, quantity_after, reason, reference_id, created_at) SELECT 'reservation-commit-' || md5(? || ':' || changed.id), changed.id, changed.name, 'reservation_commit', -changed.quantity, changed.quantity_after + changed.quantity, changed.quantity_after, ?, ?, ? FROM changed RETURNING product_id) SELECT product_id FROM movement",
        [id, now, id, normalizedReason || "Reserva comprometida para preparación", id, now]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, reason, created_at) SELECT ?, r.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = r.id), 'committed', 'active', 'committed', 'admin', ?, ? FROM inventory_reservations r WHERE r.id = ? AND r.status = 'committed' AND r.updated_at = ?",
        [eventId, normalizedReason, now, id, now]),
    ];
    await this.db.batch(statements, { validateResults: results => {
      const row = asRows(results[0])[0];
      if (!row) throw new InventoryReservationConflictError("La reserva no existe.");
      validateInventoryReservationTransition(row.status, "committed");
      if (new Date(row.expires_at).getTime() <= new Date(now).getTime()) {
        throw new InventoryReservationConflictError("La reserva expiró antes de comprometer el inventario.");
      }
      const requiredCount = asRows(results[1]).length;
      if (!requiredCount || asRows(results[2]).length !== 1) {
        throw new InventoryReservationConflictError("La reserva ya no está activa.");
      }
      if (asRows(results[3]).length !== requiredCount) {
        throw new InventoryReservationStockError("El inventario cambió; no se descontó parcialmente ninguna unidad.");
      }
    } });
    return this.getReservation(id);
  }

  async markReturnPending(reservationId, { reason = "Delivery failed; stock awaits physical return verification" } = {}) {
    const id = requiredId(reservationId);
    const normalizedReason = normalizeInventoryReservationReason(reason);
    const now = this.now();
    const eventId = requiredId(this.idFactory());
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM inventory_reservations WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db,
        "UPDATE inventory_reservations SET status = 'return_pending', return_pending_at = ?, reason = ?, updated_at = ? WHERE id = ? AND status = 'committed' RETURNING id",
        [now, normalizedReason, now, id]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, reason, created_at) SELECT ?, r.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = r.id), 'return_pending', 'committed', 'return_pending', 'admin', ?, ? FROM inventory_reservations r WHERE r.id = ? AND r.status = 'return_pending' AND r.updated_at = ?",
        [eventId, normalizedReason, now, id, now]),
    ];
    await this.db.batch(statements, { validateResults: results => {
      const row = asRows(results[0])[0];
      if (!row) throw new InventoryReservationConflictError("La reserva no existe.");
      validateInventoryReservationTransition(row.status, "return_pending");
      if (!asRows(results[1]).length) throw new InventoryReservationConflictError("Solo una reserva comprometida puede esperar una devolución física.");
    } });
    return this.getReservation(id);
  }

  async restockReturned(reservationId, {
    verificationReference,
    reason = "Returned units physically verified and restocked",
  } = {}) {
    const id = requiredId(reservationId);
    const verification = normalizeReturnVerificationReference(verificationReference);
    const normalizedReason = normalizeInventoryReservationReason(reason);
    const now = this.now();
    const eventId = requiredId(this.idFactory());
    const lockRows = "SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM inventory_reservation_items WHERE reservation_id = ?) ORDER BY p.id FOR UPDATE";
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM inventory_reservations WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db, lockRows, [id]),
      makeStatement(this.db,
        "UPDATE inventory_reservations SET status = 'restocked', restocked_at = ?, reason = ?, updated_at = ? WHERE id = ? AND status = 'return_pending' RETURNING id",
        [now, normalizedReason, now, id]),
      makeStatement(this.db,
        "WITH returned AS (SELECT product_id, SUM(quantity)::integer AS quantity FROM inventory_reservation_items WHERE reservation_id = ? GROUP BY product_id), changed AS (UPDATE products p SET stock_quantity = p.stock_quantity + returned.quantity, updated_at = ? FROM returned WHERE p.id = returned.product_id AND p.stock_quantity + returned.quantity <= 1000000 RETURNING p.id, p.name, p.stock_quantity AS quantity_after, returned.quantity), movement AS (INSERT INTO inventory_stock_movements (id, product_id, product_name, movement_type, quantity_change, quantity_before, quantity_after, reason, reference_id, created_at) SELECT 'order-return-' || md5(? || ':' || changed.id), changed.id, changed.name, 'order_return', changed.quantity, changed.quantity_after - changed.quantity, changed.quantity_after, ?, ?, ? FROM changed RETURNING product_id) SELECT product_id FROM movement",
        [id, now, id, normalizedReason, id, now]),
      makeStatement(this.db,
        "INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, reason, metadata_json, created_at) SELECT ?, r.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = r.id), 'restocked', 'return_pending', 'restocked', 'admin', ?, jsonb_build_object('verificationReference', ?), ? FROM inventory_reservations r WHERE r.id = ? AND r.status = 'restocked' AND r.updated_at = ?",
        [eventId, normalizedReason, verification, now, id, now]),
    ];
    await this.db.batch(statements, { validateResults: results => {
      const row = asRows(results[0])[0];
      if (!row) throw new InventoryReservationConflictError("La reserva no existe.");
      validateInventoryReservationTransition(row.status, "restocked");
      const productCount = asRows(results[1]).length;
      if (!productCount || asRows(results[2]).length !== 1) {
        throw new InventoryReservationConflictError("La devolución no está pendiente de verificación física.");
      }
      if (asRows(results[3]).length !== productCount) {
        throw new InventoryReservationStockError("La devolución excede el límite de stock; no se modificó parcialmente el inventario.");
      }
    } });
    return this.getReservation(id);
  }

  async expireDue() {
    const now = this.now();
    const statement = makeStatement(this.db,
      "WITH expired AS (UPDATE inventory_reservations SET status = 'expired', reason = 'Reservation expired automatically', updated_at = ? WHERE status = 'active' AND expires_at <= ? RETURNING id), events AS (INSERT INTO inventory_reservation_events (id, reservation_id, sequence, event_type, from_status, to_status, actor_type, reason, created_at) SELECT 'reservation-expired-' || md5(expired.id || ':' || ?), expired.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM inventory_reservation_events WHERE reservation_id = expired.id), 'expired', 'active', 'expired', 'system', 'Reservation expired automatically', ? FROM expired RETURNING reservation_id) SELECT id FROM expired",
      [now, now, now, now]);
    const result = await statement.all();
    return { expiredCount: asRows(result).length, expiredAt: now };
  }
}
