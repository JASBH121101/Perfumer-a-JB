import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  DEFAULT_INVENTORY_RESERVATION_TTL_HOURS,
  INVENTORY_RESERVATION_STATUSES,
  calculateReservableStock,
  normalizeInventoryReservationRequest,
  normalizeReturnVerificationReference,
  validateInventoryReservationTransition,
} from "../src/domain/inventory-reservations.mjs";

const migration = readFileSync(new URL("../migrations/0022_inventory_reservations.sql", import.meta.url), "utf8");
const repository = readFileSync(new URL("../src/platform/postgres-inventory-reservation-repository.mjs", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
const preview = readFileSync(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");

test("reservation policy is manual and has no automatic expiry", () => {
  assert.equal(DEFAULT_INVENTORY_RESERVATION_TTL_HOURS, null);
  const request = normalizeInventoryReservationRequest({
    idempotencyKey: "reserve-order-0000001",
  }, { clock: () => new Date("2026-12-08T20:00:00.000Z") });
  assert.equal(request.ttlHours, null);
  assert.equal(request.createdAt, "2026-12-08T20:00:00.000Z");
  assert.equal(request.expiresAt, null);
  assert.throws(() => normalizeInventoryReservationRequest({
    idempotencyKey: "reservation-key-0001", ttlHours: 12,
  }), /released manually/u);
});

test("reservation status transitions require an administrator to release active stock", () => {
  assert.deepEqual(INVENTORY_RESERVATION_STATUSES, [
    "active", "committed", "released", "expired", "return_pending", "restocked",
  ]);
  assert.equal(validateInventoryReservationTransition("active", "committed"), true);
  assert.equal(validateInventoryReservationTransition("active", "released"), true);
  assert.throws(() => validateInventoryReservationTransition("active", "expired"), /Invalid inventory reservation transition/u);
  assert.equal(validateInventoryReservationTransition("committed", "return_pending"), true);
  assert.equal(validateInventoryReservationTransition("return_pending", "restocked"), true);
  assert.throws(() => validateInventoryReservationTransition("active", "restocked"), /Invalid inventory reservation transition/u);
  assert.throws(() => validateInventoryReservationTransition("committed", "committed"), /Invalid inventory reservation transition/u);
});

test("available stock subtracts all active manual reservations without changing physical stock", () => {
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

test("reservation schema makes legacy expiry fields optional", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservations/u);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_reservations_order_unique\s+ON inventory_reservations\(order_id\)/u);
  assert.match(migration, /idempotency_key TEXT NOT NULL UNIQUE/u);
  assert.match(migration, /ttl_hours INTEGER CHECK \(ttl_hours IS NULL OR ttl_hours BETWEEN 1 AND 168\)/u);
  assert.match(migration, /expires_at TIMESTAMPTZ,/u);
  assert.match(migration, /CHECK \(expires_at IS NULL OR expires_at > created_at\)/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservation_items/u);
  assert.match(migration, /product_name_snapshot TEXT NOT NULL/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_reservation_events/u);
  assert.match(migration, /'reservation_commit', 'order_return'/u);
});

test("reservation creation locks products and counts all active stock retentions until manual release", () => {
  assert.match(repository, /SELECT id, status FROM public_orders WHERE id = \? FOR UPDATE/u);
  assert.match(repository, /ORDER BY p\.id FOR UPDATE/u);
  assert.match(repository, /o\.status = 'accepted'/u);
  assert.match(repository, /active_r\.status = 'active'\), 0\)/u);
  assert.doesNotMatch(repository, /expires_at\s*>/u);
  assert.match(repository, /'active', NULL, 0, NULL/u);
  assert.match(repository, /manualReleaseRequired/u);
  assert.match(repository, /this\.db\.batch\(statements/u);
});

test("no repository read or reservation attempt sweeps expired reservations", () => {
  assert.doesNotMatch(repository, /expireDue/u);
  assert.doesNotMatch(worker, /expire-due|expireDue/u);
  assert.doesNotMatch(worker, /\/extend/u);
  assert.match(preview, /expiresAt: null/u);
  assert.doesNotMatch(preview, /expiresAt: new Date\(Date\.now\(\) \+ 12 \* 60 \* 60 \* 1000\)/u);
  assert.doesNotMatch(repository, /async extend\(/u);
  assert.doesNotMatch(repository, /expires_at\s*>/u);
  assert.match(repository, /WHERE id = \? AND status = 'active' RETURNING id/u);
  assert.match(admin, /no vence automáticamente/u);
  assert.match(admin, /Liberar reserva/u);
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

test("owner-only API exposes create, manual release, commit and verified-return operations", () => {
  assert.match(worker, /async function handleAdmin\(request, url, application, database, now, env\) \{\s*const session = await requireAdmin/u);
  for (const route of ["/api/admin/inventory-reservations", "release", "commit", "return-pending", "restock"]) {
    assert.ok(worker.includes(route), "missing route or action " + route);
  }
  assert.ok(worker.includes("reservationOrderMatch"));
  assert.ok(worker.includes("createForOrder"));
  assert.match(worker, /assertSameOrigin\(request, url, env\)/u);
});

test("admin acceptance and reservation are committed in one validated database batch", () => {
  const start = repository.indexOf("async acceptOrderWithReservation");
  const end = repository.indexOf("async listReservations", start);
  assert.ok(start >= 0 && end > start, "Atomic order acceptance method must exist");
  const method = repository.slice(start, end);
  assert.ok(!method.includes("expireDue"));
  assert.ok(method.includes("UPDATE public_orders SET status = 'accepted'"));
  assert.ok(method.includes("INSERT INTO public_order_events"));
  assert.ok(method.includes("INSERT INTO inventory_reservations"));
  assert.ok(method.includes("INSERT INTO inventory_reservation_items"));
  assert.ok(method.includes("await this.db.batch(statements"));
  assert.ok(method.includes("validateResults: results"));
  assert.ok(repository.includes("async getReservationByOrder(orderId)"));
  assert.ok(worker.includes('body.toStatus === "accepted"'));
});

test("delivery lifecycle requires committed stock and safe disposition for cancellations", () => {
  assert.ok(worker.includes('body.toStatus === "delivered" && reservation?.status !== "committed"'));
  assert.ok(worker.includes('body.toStatus === "cancelled" && reservation?.status === "active"'));
  assert.ok(worker.includes('body.toStatus === "cancelled" && reservation?.status === "committed"'));
});


test("order reservation availability subtracts draft transfer holds from aggregate product stock", () => {
  assert.equal((repository.match(/SUM\\(ls\\.reserved_quantity\\)/gu) || []).length, 2);
  assert.match(repository, /inventory_location_stock ls WHERE ls\\.product_id = l\\.product_id/u);
  assert.match(repository, /ORDER BY p\\.id FOR UPDATE/u);
});


test("accepted combo orders reserve component stock after warehouse transfer holds", () => {
  const createOrderReservation = repository.slice(repository.indexOf("async createForOrder"));
  assert.match(createOrderReservation, /COALESCE\\(bc\\.component_product_id,oi\\.product_id\\)/u);
  assert.match(createOrderReservation, /SUM\\(ls\\.reserved_quantity\\)/u);
  assert.match(createOrderReservation, /inventory_location_stock ls WHERE ls\\.product_id=l\\.product_id/u);
});
