import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_INVENTORY_RESERVATION_TTL_HOURS,
  calculateReservableStock,
  normalizeInventoryReservationExtension,
  normalizeInventoryReservationRequest,
  normalizeReturnVerificationReference,
  validateInventoryReservationTransition,
} from "../src/domain/inventory-reservations.mjs";

const migration = readFileSync(new URL("../migrations/0022_inventory_reservations.sql", import.meta.url), "utf8");
const repository = readFileSync(new URL("../src/platform/postgres-inventory-reservation-repository.mjs", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");

test("reservation defaults to a configurable 12-hour lease and normalizes UTC expiry", () => {
  assert.equal(DEFAULT_INVENTORY_RESERVATION_TTL_HOURS, 12);
  const request = normalizeInventoryReservationRequest({
    idempotencyKey: "reserve-order-0000001",
  }, { clock: () => new Date("2026-12-08T20:00:00.000Z") });
  assert.equal(request.ttlHours, 12);
  assert.equal(request.createdAt, "2026-12-08T20:00:00.000Z");
  assert.equal(request.expiresAt, "2026-12-09T08:00:00.000Z");
});

test("reservation rejects short idempotency keys and TTL values outside the allowed range", () => {
  assert.throws(() => normalizeInventoryReservationRequest({ idempotencyKey: "short" }), /Idempotency key/u);
  assert.throws(() => normalizeInventoryReservationRequest({ idempotencyKey: "reservation-key-0001", ttlHours: 0 }), /TTL hours/u);
  assert.throws(() => normalizeInventoryReservationRequest({ idempotencyKey: "reservation-key-0001", ttlHours: 169 }), /TTL hours/u);
});

test("available stock subtracts active reservations without changing physical stock", () => {
  assert.deepEqual(calculateReservableStock({
    stockQuantity: 10, activeReservedQuantity: 4, requestedQuantity: 6,
  }), {
    physicalStock: 10, activeReservedQuantity: 4, availableQuantity: 6,
    requestedQuantity: 6, canReserve: true,
  });
  assert.equal(calculateReservableStock({
    stockQuantity: 10, activeReservedQuantity: 8, requestedQuantity: 3,
  }).canReserve, false);
  assert.throws(() => calculateReservableStock({
    stockQuantity: -1, activeReservedQuantity: 0, requestedQuantity: 1,
  }), /Physical stock/u);
});

test("reservation lifecycle prohibits double commit and unverified return restock", () => {
  assert.equal(validateInventoryReservationTransition("active", "committed"), true);
  assert.equal(validateInventoryReservationTransition("committed", "return_pending"), true);
  assert.equal(validateInventoryReservationTransition("return_pending", "restocked"), true);
  assert.throws(() => validateInventoryReservationTransition("active", "restocked"), /Invalid inventory reservation transition/u);
  assert.throws(() => validateInventoryReservationTransition("committed", "committed"), /Invalid inventory reservation transition/u);
});

test("reservation extension and return verification are validated", () => {
  assert.deepEqual(normalizeInventoryReservationExtension({ extensionHours: 24, reason: "Customer confirmed" }), {
    extensionHours: 24, reason: "Customer confirmed",
  });
  assert.throws(() => normalizeInventoryReservationExtension({ extensionHours: 73 }), /extension hours/u);
  assert.equal(normalizeReturnVerificationReference("RETURN-2026-001"), "RETURN-2026-001");
  assert.throws(() => normalizeReturnVerificationReference("x"), /verification reference/u);
});

test("schema models order reservations, item snapshots, audit events and stock ledger movements", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservations/u);
  assert.match(migration, /order_id TEXT NOT NULL UNIQUE REFERENCES public_orders\(id\) ON DELETE RESTRICT/u);
  assert.match(migration, /idempotency_key TEXT NOT NULL UNIQUE/u);
  assert.match(migration, /expires_at TIMESTAMPTZ NOT NULL/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservation_items/u);
  assert.match(migration, /product_name_snapshot TEXT NOT NULL/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservation_events/u);
  assert.match(migration, /extension_count SMALLINT NOT NULL DEFAULT 0 CHECK \(extension_count BETWEEN 0 AND 1\)/u);
  assert.match(migration, /'reservation_commit', 'order_return'/u);
});

test("reservation creation locks order and products, checks accepted state and active reserved stock", () => {
  assert.match(repository, /SELECT id, status FROM public_orders WHERE id = \? FOR UPDATE/u);
  assert.match(repository, /ORDER BY p\.id FOR UPDATE/u);
  assert.match(repository, /o\.status = 'accepted'/u);
  assert.match(repository, /active_r\.status = 'active' AND active_r\.expires_at > \?/u);
  assert.match(repository, /available_quantity < quantity/u);
  assert.match(repository, /this\.db\.batch\(statements/u);
});

test("commit and verified return update physical stock and its movement ledger atomically", () => {
  assert.match(repository, /stock_quantity = p\.stock_quantity - required\.quantity/u);
  assert.match(repository, /'reservation_commit'/u);
  assert.match(repository, /stock_quantity = p\.stock_quantity \+ returned\.quantity/u);
  assert.match(repository, /'order_return'/u);
  assert.match(repository, /normalizeReturnVerificationReference/u);
  assert.match(repository, /status = 'return_pending'/u);
  assert.match(repository, /verificationReference/u);
});

test("owner-only API exposes reserve, extend, release, commit, expiry and verified-return operations", () => {
  assert.match(worker, /async function handleAdmin\(request, url, application, database, now, env\) \{\s*const session = await requireAdmin/u);
  for (const route of [
    "/api/admin/inventory-reservations",
    "/api/admin/inventory-reservations/expire-due",
    "extend", "release", "commit", "return-pending", "restock",
  ]) assert.ok(worker.includes(route), "missing route or action " + route);
  assert.ok(worker.includes("reservationOrderMatch"));
  assert.ok(worker.includes("createForOrder"));
  assert.match(worker, /assertSameOrigin\(request, url, env\)/u);
});

test("expired reservations are swept opportunistically on reservation reads and new reservation attempts", () => {
  assert.equal(repository.split("await this.expireDue();").length - 1, 4);
  assert.ok(repository.includes("active_r.status = 'active' AND active_r.expires_at > ?"));
  assert.ok(worker.includes("/api/admin/inventory-reservations/expire-due"));
});


test("admin acceptance and inventory reservation are committed in one validated database batch", () => {
  const start = repository.indexOf("async acceptOrderWithReservation");
  const end = repository.indexOf("async listReservations", start);
  assert.ok(start >= 0 && end > start, "Atomic order acceptance method must exist");
  const method = repository.slice(start, end);
  assert.ok(method.includes("await this.expireDue();"));
  assert.ok(method.includes("UPDATE public_orders SET status = 'accepted'"));
  assert.ok(method.includes("INSERT INTO public_order_events"));
  assert.ok(method.includes("INSERT INTO inventory_reservations"));
  assert.ok(method.includes("INSERT INTO inventory_reservation_items"));
  assert.ok(method.includes("await this.db.batch(statements"));
  assert.ok(method.includes("validateResults: results"));
  assert.ok(repository.includes("async getReservationByOrder(orderId)"));
  assert.ok(worker.includes("body.toStatus === \"accepted\""));
});

test("order delivery requires committed stock and cancellation requires safe reservation disposition", () => {
  assert.ok(worker.includes('body.toStatus === "delivered" && reservation?.status !== "committed"'));
  assert.ok(worker.includes('body.toStatus === "cancelled" && reservation?.status === "active"'));
  assert.ok(worker.includes('body.toStatus === "cancelled" && reservation?.status === "committed"'));
});
