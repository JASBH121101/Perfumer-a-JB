import test from "node:test";
import assert from "node:assert/strict";
import {
  createPublicOrderAggregate,
  normalizePublicOrderCustomer,
  isPublicOrderTerminal,
  PUBLIC_ORDER_STATUSES,
  transitionPublicOrder,
} from "../src/domain/public-orders.mjs";

function fixture(overrides = {}) {
  return {
    idempotencyKey: "idem-key-00000001",
    currencyCode: "NIO",
    items: [
      { productId: "p-1", productName: "Producto general", categoryId: "cat-general", sku: "SKU-1", quantity: 2, unitPriceMinor: 12500 },
      { productId: "p-2", productName: "Perfume", categoryId: "cat-perfumes", quantity: 1, unitPriceMinor: 80000 },
    ],
    ...overrides,
  };
}

function create(overrides = {}) {
  let id = 0;
  return createPublicOrderAggregate(fixture(overrides), {
    idFactory: () => "id-" + (++id),
    clock: () => new Date("2026-12-08T18:00:00.000Z"),
  });
}

test("public order aggregate snapshots multicategory items and exact minor-unit totals", () => {
  const order = create();
  assert.equal(order.status, "received");
  assert.equal(order.currencyCode, "NIO");
  assert.equal(order.subtotalMinor, 105000);
  assert.equal(order.totalMinor, 105000);
  assert.equal(order.items[0].categoryId, "cat-general");
  assert.equal(order.items[0].lineTotalMinor, 25000);
  assert.equal(order.events[0].toStatus, "received");
  assert.equal(order.events[0].sequence, 1);
});

test("public order requires a sufficiently long idempotency key", () => {
  assert.throws(() => create({ idempotencyKey: "short" }), /at least 16/u);
});

test("public order rejects invalid currency, missing product snapshots and unsafe prices", () => {
  assert.throws(() => create({ currencyCode: "NIO1" }), /three-letter/u);
  assert.throws(() => create({ items: [{ productId: "p1", quantity: 1, unitPriceMinor: 100 }] }), /Product name/u);
  assert.throws(() => create({ items: [{ productId: "p1", productName: "X", quantity: 1, unitPriceMinor: Number.MAX_SAFE_INTEGER + 1 }] }), /safe integer/u);
});

test("public order rejects duplicate product rows, excessive quantity and too many items", () => {
  assert.throws(() => create({ items: [
    { productId: "p1", productName: "A", quantity: 1, unitPriceMinor: 100 },
    { productId: "p1", productName: "A", quantity: 1, unitPriceMinor: 100 },
  ] }), /only once/u);
  assert.throws(() => create({ items: [{ productId: "p1", productName: "A", quantity: 21, unitPriceMinor: 100 }] }), /between 1 and 20/u);
  assert.throws(() => create({ items: [] }), /between 1 and 30/u);
});

test("order transitions preserve immutable item snapshots and append sequenced events", () => {
  const original = create();
  const reviewing = transitionPublicOrder(original, {
    toStatus: "reviewing", actor: { type: "admin", id: "owner-1" }, reason: "Review availability",
  }, { idFactory: () => "event-2", clock: () => new Date("2026-12-08T18:05:00.000Z") });
  assert.equal(original.status, "received");
  assert.equal(reviewing.status, "reviewing");
  assert.deepEqual(reviewing.items, original.items);
  assert.equal(reviewing.events.length, 2);
  assert.equal(reviewing.events[1].sequence, 2);
  assert.equal(reviewing.events[1].fromStatus, "received");
});

test("order follows the approved review and customer-acceptance path", () => {
  let order = create();
  const path = ["reviewing", "awaiting_customer_acceptance", "accepted", "preparing", "in_transit", "delivered", "completed"];
  for (const [index, toStatus] of path.entries()) {
    order = transitionPublicOrder(order, { toStatus, actor: { type: "admin", id: "owner" } }, {
      idFactory: () => "event-" + (index + 2),
      clock: () => new Date("2026-12-08T18:0" + (index + 1) + ":00.000Z"),
    });
  }
  assert.equal(order.status, "completed");
  assert.equal(isPublicOrderTerminal(order.status), true);
});

test("invalid transitions, terminal-state transitions and unknown states are rejected", () => {
  const order = create();
  assert.throws(() => transitionPublicOrder(order, { toStatus: "preparing", actor: { type: "admin" } }), /Invalid public order transition/u);
  const cancelled = transitionPublicOrder(order, { toStatus: "cancelled", actor: { type: "customer" } }, { idFactory: () => "cancel-event" });
  assert.equal(isPublicOrderTerminal(cancelled.status), true);
  assert.throws(() => transitionPublicOrder(cancelled, { toStatus: "reviewing", actor: { type: "admin" } }), /Invalid public order transition/u);
  assert.throws(() => transitionPublicOrder(order, { toStatus: "made-up", actor: { type: "admin" } }), /Unknown public order status/u);
});

test("event actor, reason and metadata are strictly validated", () => {
  const order = create();
  assert.throws(() => transitionPublicOrder(order, { toStatus: "reviewing", actor: { type: "anonymous" } }), /actor type/u);
  assert.throws(() => transitionPublicOrder(order, { toStatus: "reviewing", actor: { type: "admin" }, reason: "x".repeat(501) }), /500 characters/u);
  assert.throws(() => transitionPublicOrder(order, { toStatus: "reviewing", actor: { type: "admin" }, metadata: [] }), /metadata must be an object/u);
});

test("public order statuses expose the complete controlled lifecycle", () => {
  assert.deepEqual(PUBLIC_ORDER_STATUSES, [
    "received", "reviewing", "awaiting_customer_acceptance", "accepted", "preparing",
    "in_transit", "delivered", "completed", "cancelled", "rejected",
  ]);
});


test("public order customer details are normalized and validated", () => {
  assert.deepEqual(normalizePublicOrderCustomer({
    name: "  Jared   Blanco ",
    phone: "+505 (8888) 7777",
    email: "JARED@example.com",
    address: " Granada, Nicaragua ",
    note: " Entregar por la tarde ",
  }), {
    name: "Jared Blanco",
    phone: "+50588887777",
    email: "jared@example.com",
    address: "Granada, Nicaragua",
    note: "Entregar por la tarde",
  });
  assert.throws(() => normalizePublicOrderCustomer({ name: "J", phone: "123" }), /at least 2 characters/u);
  assert.throws(() => normalizePublicOrderCustomer({ name: "Jared", phone: "abc123" }), /8 and 15 digits/u);
  assert.throws(() => normalizePublicOrderCustomer({ name: "Jared", phone: "+50588887777", email: "bad-email" }), /email is invalid/u);
  assert.throws(() => normalizePublicOrderCustomer({ name: "Jared", phone: "+50588887777", note: "x".repeat(501) }), /500 characters/u);
});
