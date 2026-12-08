import {
  normalizeDeliveryCarrier,
  normalizeDeliveryZone,
  resolveDeliveryQuote,
  transitionDelivery,
} from "../domain/order-deliveries.mjs";
import { PostgresPublicOrderRepository } from "./postgres-public-order-repository.mjs";

export class DeliveryConflictError extends Error {
  constructor(message = "La entrega cambió mientras se procesaba. Actualizá la información e intentá nuevamente.") {
    super(message);
    this.name = "DeliveryConflictError";
  }
}

function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}
function makeStatement(database, sql, values = []) {
  const statement = database.prepare(sql);
  return values.length ? statement.bind(...values) : statement;
}
function parseArray(value, label) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value ?? "[]");
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  throw new Error("Stored " + label + " JSON is invalid");
}
function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Delivery timestamp is invalid");
  return date.toISOString();
}
function requiredId(value, label = "Delivery id") {
  const id = String(value ?? "").trim();
  if (!id || id.length > 128) throw new TypeError(label + " is required");
  return id;
}
function deliveryRow(row, events = []) {
  return {
    id: row.id,
    orderId: row.order_id,
    trackingReference: row.tracking_reference,
    deliveryMethod: row.delivery_method,
    destinationArea: row.destination_area,
    zoneId: row.zone_id ?? null,
    zoneNameSnapshot: row.zone_name_snapshot,
    carrierId: row.carrier_id ?? null,
    carrierNameSnapshot: row.carrier_name_snapshot ?? null,
    currencyCode: row.currency_code,
    quotedFeeMinor: Number(row.quoted_fee_minor),
    estimatedMinDays: row.estimated_min_days == null ? null : Number(row.estimated_min_days),
    estimatedMaxDays: row.estimated_max_days == null ? null : Number(row.estimated_max_days),
    manualQuote: Boolean(row.manual_quote),
    status: row.status,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    dispatchedAt: row.dispatched_at ? toIso(row.dispatched_at) : null,
    deliveredAt: row.delivered_at ? toIso(row.delivered_at) : null,
    events,
  };
}

export class PostgresOrderDeliveryRepository {
  constructor(database, {
    clock = () => new Date(),
    idFactory = () => globalThis.crypto.randomUUID(),
    trackingFactory = () => globalThis.crypto.randomUUID().replace(/-/gu, "").toUpperCase(),
  } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
    this.trackingFactory = trackingFactory;
  }

  now() {
    const value = this.clock();
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) throw new TypeError("Delivery timestamp is invalid");
    return date.toISOString();
  }

  async queryAll(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Delivery query failed");
    return asRows(result);
  }

  async queryFirst(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).first();
    return result ?? null;
  }

  async getZone(zoneId) {
    const id = requiredId(zoneId, "Delivery zone id");
    const row = await this.queryFirst(
      "SELECT id, name, coverage_json, active, notes, created_at, updated_at FROM delivery_zones WHERE id = ?",
      [id],
    );
    if (!row) return null;
    const rates = await this.queryAll(
      "SELECT currency_code, amount_minor FROM delivery_zone_rates WHERE zone_id = ? ORDER BY currency_code",
      [id],
    );
    return {
      id: row.id,
      ...normalizeDeliveryZone({
        name: row.name,
        coverage: parseArray(row.coverage_json, "delivery zone coverage"),
        active: row.active,
        notes: row.notes,
        rates: rates.map(rate => ({ currencyCode: rate.currency_code, amountMinor: Number(rate.amount_minor) })),
      }),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    };
  }

  async listZones({ includeInactive = true } = {}) {
    const rows = await this.queryAll(
      "SELECT id, name, coverage_json, active, notes, created_at, updated_at FROM delivery_zones " +
      (includeInactive ? "" : "WHERE active = TRUE ") +
      "ORDER BY active DESC, name ASC",
    );
    if (!rows.length) return [];
    const ids = rows.map(row => row.id);
    const placeholders = ids.map(() => "?").join(", ");
    const rates = await this.queryAll(
      "SELECT zone_id, currency_code, amount_minor FROM delivery_zone_rates WHERE zone_id IN (" + placeholders + ") ORDER BY currency_code",
      ids,
    );
    const ratesByZone = new Map();
    for (const rate of rates) {
      const list = ratesByZone.get(rate.zone_id) || [];
      list.push({ currencyCode: rate.currency_code, amountMinor: Number(rate.amount_minor) });
      ratesByZone.set(rate.zone_id, list);
    }
    return rows.map(row => ({
      id: row.id,
      ...normalizeDeliveryZone({
        name: row.name,
        coverage: parseArray(row.coverage_json, "delivery zone coverage"),
        active: row.active,
        notes: row.notes,
        rates: ratesByZone.get(row.id) || [],
      }),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));
  }

  async saveZone(input = {}) {
    const zone = normalizeDeliveryZone(input);
    const id = input.id == null ? requiredId(this.idFactory()) : requiredId(input.id, "Delivery zone id");
    const now = this.now();
    const statements = [
      makeStatement(this.db,
        "INSERT INTO delivery_zones (id, name, coverage_json, active, notes, created_at, updated_at) VALUES (?, ?, ?::jsonb, ?, ?, ?, ?) " +
        "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, coverage_json = EXCLUDED.coverage_json, active = EXCLUDED.active, notes = EXCLUDED.notes, updated_at = EXCLUDED.updated_at RETURNING id",
        [id, zone.name, JSON.stringify(zone.coverage), zone.active, zone.notes, now, now]),
      makeStatement(this.db, "DELETE FROM delivery_zone_rates WHERE zone_id = ?", [id]),
      ...zone.rates.map(rate => makeStatement(this.db,
        "INSERT INTO delivery_zone_rates (zone_id, currency_code, amount_minor, updated_at) VALUES (?, ?, ?, ?) RETURNING zone_id",
        [id, rate.currencyCode, rate.amountMinor, now])),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        if (asRows(results[0]).length !== 1) throw new Error("Delivery zone was not saved");
        for (let index = 2; index < results.length; index += 1) {
          if (asRows(results[index]).length !== 1) throw new Error("Delivery zone rate was not saved");
        }
      },
    });
    return this.getZone(id);
  }

  async getCarrier(carrierId) {
    const id = requiredId(carrierId, "Carrier id");
    const row = await this.queryFirst(
      "SELECT id, name, active, estimated_min_days, estimated_max_days, notes, created_at, updated_at FROM delivery_carriers WHERE id = ?",
      [id],
    );
    if (!row) return null;
    return {
      id: row.id,
      ...normalizeDeliveryCarrier({
        name: row.name,
        active: row.active,
        estimatedMinDays: row.estimated_min_days,
        estimatedMaxDays: row.estimated_max_days,
        notes: row.notes,
      }),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    };
  }

  async listCarriers({ includeInactive = true } = {}) {
    const rows = await this.queryAll(
      "SELECT id, name, active, estimated_min_days, estimated_max_days, notes, created_at, updated_at FROM delivery_carriers " +
      (includeInactive ? "" : "WHERE active = TRUE ") +
      "ORDER BY active DESC, name ASC",
    );
    return rows.map(row => ({
      id: row.id,
      ...normalizeDeliveryCarrier({
        name: row.name,
        active: row.active,
        estimatedMinDays: row.estimated_min_days,
        estimatedMaxDays: row.estimated_max_days,
        notes: row.notes,
      }),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));
  }

  async saveCarrier(input = {}) {
    const carrier = normalizeDeliveryCarrier(input);
    const id = input.id == null ? requiredId(this.idFactory()) : requiredId(input.id, "Carrier id");
    const now = this.now();
    const result = await makeStatement(this.db,
      "INSERT INTO delivery_carriers (id, name, active, estimated_min_days, estimated_max_days, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, active = EXCLUDED.active, estimated_min_days = EXCLUDED.estimated_min_days, estimated_max_days = EXCLUDED.estimated_max_days, notes = EXCLUDED.notes, updated_at = EXCLUDED.updated_at RETURNING id",
      [id, carrier.name, carrier.active, carrier.estimatedMinDays, carrier.estimatedMaxDays, carrier.notes, now, now],
    ).all();
    if (asRows(result).length !== 1) throw new Error("Delivery carrier was not saved");
    return this.getCarrier(id);
  }

  async getByOrder(orderId) {
    const id = requiredId(orderId, "Order id");
    const row = await this.queryFirst(
      "SELECT id, order_id, tracking_reference, delivery_method, destination_area, zone_id, zone_name_snapshot, carrier_id, carrier_name_snapshot, currency_code, quoted_fee_minor, estimated_min_days, estimated_max_days, manual_quote, status, created_at, updated_at, dispatched_at, delivered_at FROM order_deliveries WHERE order_id = ?",
      [id],
    );
    if (!row) return null;
    const events = await this.queryAll(
      "SELECT id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, public_message, is_public, metadata_json, created_at FROM delivery_events WHERE delivery_id = ? ORDER BY sequence ASC",
      [row.id],
    );
    return deliveryRow(row, events.map(event => ({
      id: event.id,
      sequence: Number(event.sequence),
      type: event.event_type,
      fromStatus: event.from_status ?? null,
      toStatus: event.to_status,
      actor: { type: event.actor_type, id: event.actor_id ?? null },
      reason: event.reason ?? "",
      publicMessage: event.public_message ?? "",
      isPublic: Boolean(event.is_public),
      metadata: typeof event.metadata_json === "string" ? JSON.parse(event.metadata_json) : (event.metadata_json ?? {}),
      createdAt: toIso(event.created_at),
    })));
  }

  async createQuote(orderId, input = {}, { actor = { type: "admin", id: null } } = {}) {
    const id = requiredId(orderId, "Order id");
    const order = await new PostgresPublicOrderRepository(this.db, { clock: this.clock }).getOrder(id);
    if (!order) return null;
    if (!["received", "reviewing"].includes(order.status)) {
      throw new DeliveryConflictError("La cotización debe prepararse antes de que el cliente acepte el pedido.");
    }
    const zone = input.zoneId ? await this.getZone(input.zoneId) : null;
    const carrier = input.carrierId ? await this.getCarrier(input.carrierId) : null;
    if (input.zoneId && !zone) throw new TypeError("Delivery zone not found");
    if (input.carrierId && !carrier) throw new TypeError("Delivery carrier not found");
    const quote = resolveDeliveryQuote(input, { zone, carrier, orderCurrencyCode: order.currencyCode });
    const existing = await this.queryFirst(
      "SELECT id, tracking_reference, status FROM order_deliveries WHERE order_id = ?",
      [id],
    );
    if (existing && !["quoted", "assigned"].includes(existing.status)) {
      throw new DeliveryConflictError("La entrega ya avanzó y su cotización quedó bloqueada.");
    }
    const deliveryId = existing?.id ?? requiredId(this.idFactory());
    const trackingReference = existing?.tracking_reference ?? requiredId(this.trackingFactory(), "Tracking reference");
    if (!/^[A-F0-9]{32}$/u.test(trackingReference)) throw new TypeError("Tracking reference must contain 32 hexadecimal characters");
    const now = this.now();
    const status = quote.carrierId ? "assigned" : "quoted";
    const eventId = requiredId(this.idFactory(), "Delivery event id");
    const reason = quote.manualQuote ? input.manualQuoteReason : "Tarifa configurada para la zona y moneda del pedido";
    const statements = [
      makeStatement(this.db,
        "INSERT INTO order_deliveries (id, order_id, tracking_reference, delivery_method, destination_area, zone_id, zone_name_snapshot, carrier_id, carrier_name_snapshot, currency_code, quoted_fee_minor, estimated_min_days, estimated_max_days, manual_quote, status, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT (order_id) DO UPDATE SET delivery_method = EXCLUDED.delivery_method, destination_area = EXCLUDED.destination_area, zone_id = EXCLUDED.zone_id, zone_name_snapshot = EXCLUDED.zone_name_snapshot, carrier_id = EXCLUDED.carrier_id, carrier_name_snapshot = EXCLUDED.carrier_name_snapshot, currency_code = EXCLUDED.currency_code, quoted_fee_minor = EXCLUDED.quoted_fee_minor, estimated_min_days = EXCLUDED.estimated_min_days, estimated_max_days = EXCLUDED.estimated_max_days, manual_quote = EXCLUDED.manual_quote, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at WHERE order_deliveries.status IN ('quoted', 'assigned') RETURNING id",
        [deliveryId, id, trackingReference, quote.deliveryMethod, quote.destinationArea, quote.zoneId, quote.zoneNameSnapshot, quote.carrierId,
          quote.carrierNameSnapshot, quote.currencyCode, quote.quotedFeeMinor, quote.estimatedMinDays, quote.estimatedMaxDays, quote.manualQuote, status, now, now]),
      makeStatement(this.db,
        "INSERT INTO delivery_events (id, delivery_id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, public_message, is_public, metadata_json, created_at) " +
        "SELECT ?, d.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM delivery_events WHERE delivery_id = d.id), ?, ?, ?, ?, ?, ?, 'La cotización de entrega está lista.', TRUE, jsonb_build_object('manualQuote', ?), ? " +
        "FROM order_deliveries d WHERE d.id = ? RETURNING id",
        [eventId, status, existing?.status ?? null, status, actor.type, actor.id, reason, quote.manualQuote, now, deliveryId]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        if (asRows(results[0]).length !== 1 || asRows(results[1]).length !== 1) {
          throw new DeliveryConflictError("No se pudo guardar la cotización de entrega.");
        }
      },
    });
    return this.getByOrder(id);
  }

  async transition(deliveryId, input = {}, { actor = { type: "admin", id: null } } = {}) {
    const id = requiredId(deliveryId);
    const current = await this.queryFirst(
      "SELECT id, order_id, tracking_reference, delivery_method, destination_area, zone_id, zone_name_snapshot, carrier_id, carrier_name_snapshot, currency_code, quoted_fee_minor, estimated_min_days, estimated_max_days, manual_quote, status, created_at, updated_at, dispatched_at, delivered_at FROM order_deliveries WHERE id = ?",
      [id],
    );
    if (!current) return null;
    const existing = await this.getByOrder(current.order_id);
    const next = transitionDelivery(existing, input, { idFactory: this.idFactory, clock: this.clock });
    const event = next.events.at(-1);
    const statements = [
      makeStatement(this.db, "SELECT id, status FROM order_deliveries WHERE id = ? FOR UPDATE", [id]),
      makeStatement(this.db,
        "UPDATE order_deliveries SET status = ?, updated_at = ?, dispatched_at = CASE WHEN ? = 'dispatched' THEN ? ELSE dispatched_at END, delivered_at = CASE WHEN ? = 'delivered' THEN ? ELSE delivered_at END WHERE id = ? AND status = ? RETURNING id",
        [next.status, event.createdAt, next.status, event.createdAt, next.status, event.createdAt, id, current.status]),
      makeStatement(this.db,
        "INSERT INTO delivery_events (id, delivery_id, sequence, event_type, from_status, to_status, actor_type, actor_id, reason, public_message, is_public, metadata_json, created_at) " +
        "SELECT ?, d.id, (SELECT COALESCE(MAX(sequence), 0) + 1 FROM delivery_events WHERE delivery_id = d.id), ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ? " +
        "FROM order_deliveries d WHERE d.id = ? AND d.status = ? RETURNING id",
        [event.id, event.toStatus, event.fromStatus, event.toStatus, event.actor.type, event.actor.id, event.reason,
          event.publicMessage, event.isPublic, JSON.stringify(event.metadata), event.createdAt, id, next.status]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const locked = asRows(results[0])[0];
        if (!locked || locked.status !== current.status || asRows(results[1]).length !== 1 || asRows(results[2]).length !== 1) {
          throw new DeliveryConflictError();
        }
      },
    });
    return this.getByOrder(current.order_id);
  }

  async getByTrackingReference(reference) {
    const token = String(reference ?? "").trim().toUpperCase();
    if (!/^[A-F0-9]{32}$/u.test(token)) return null;
    const row = await this.queryFirst(
      "SELECT tracking_reference, status, zone_name_snapshot, carrier_name_snapshot, currency_code, quoted_fee_minor, estimated_min_days, estimated_max_days, updated_at FROM order_deliveries WHERE tracking_reference = ?",
      [token],
    );
    if (!row) return null;
    const events = await this.queryAll(
      "SELECT event_type, public_message, created_at FROM delivery_events WHERE delivery_id = (SELECT id FROM order_deliveries WHERE tracking_reference = ?) AND is_public = TRUE ORDER BY sequence ASC",
      [token],
    );
    return {
      trackingReference: row.tracking_reference,
      status: row.status,
      zone: row.zone_name_snapshot,
      carrier: row.carrier_name_snapshot,
      currencyCode: row.currency_code,
      quotedFeeMinor: Number(row.quoted_fee_minor),
      estimatedMinDays: row.estimated_min_days == null ? null : Number(row.estimated_min_days),
      estimatedMaxDays: row.estimated_max_days == null ? null : Number(row.estimated_max_days),
      updatedAt: toIso(row.updated_at),
      events: events.map(event => ({
        status: event.event_type,
        message: event.public_message,
        createdAt: toIso(event.created_at),
      })),
    };
  }
}
