import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createPublicOrdersApplication, PUBLIC_ORDER_TRANSITIONS } from "../src/application/public-orders-application.mjs";

function createRepository() {
  const state = {
    products: [
      {
        id: "p1", name: "Santal 33", sku: "S33", status: "published",
        categoryId: "perfumes", productType: "perfume", templateCategoryId: "perfumes",
        prices: { NIO: 1250.5, USD: 34.99 }, price: { currency: "NIO", amount: 1250.5 },
        stockQuantity: 5, attributes: { availabilityMode: "automatic", availability: "available" }
      },
      {
        id: "p2", name: "Producto bajo pedido", status: "published",
        categoryId: "general", productType: "physical_product", prices: { NIO: 450 },
        stockQuantity: 0, attributes: { availabilityMode: "automatic", availability: "on_order" }
      },
      { id: "draft", name: "No publicado", status: "draft", prices: { NIO: 100 }, stockQuantity: 10 }
    ],
    currencies: [{ code: "NIO", minorUnit: 2, enabled: true }, { code: "USD", minorUnit: 2, enabled: true }],
    orders: [],
    events: []
  };
  return {
    state,
    async listProducts() { return structuredClone(state.products); },
    async listEnabledCurrencies() { return structuredClone(state.currencies); },
    async createPublicOrder(order, event) {
      state.orders.push(structuredClone({ ...order, initialEvent: event }));
      state.events.push(structuredClone(event));
      return { id: order.id, status: order.status };
    },
    async findPublicOrderByAccessToken(id, hash) {
      const order = state.orders.find(item => item.id === id && item.accessTokenHash === hash);
      if (!order) return null;
      return {
        id: order.id, status: order.status, currency: order.currency,
        subtotalMinor: order.subtotalMinor, totalMinor: order.totalMinor,
        customerName: "DO NOT RETURN THIS",
        items: order.items.map(item => ({ productName: item.productName, quantity: item.quantity }))
      };
    },
    async transitionPublicOrder({ orderId, expectedStatus, nextStatus, updatedAt, event }) {
      const order = state.orders.find(item => item.id === orderId && item.status === expectedStatus);
      if (!order) return null;
      order.status = nextStatus;
      order.updatedAt = updatedAt;
      state.events.push(structuredClone(event));
      return { id: orderId, status: nextStatus, updatedAt };
    }
  };
}

const validInput = overrides => ({
  currency: "NIO",
  customer: { fullName: "María López", phone: "+505 8888 7777", email: "maria@example.com" },
  fulfillment: { method: "delivery", address: "Granada, Nicaragua", notes: "Entregar por la tarde" },
  items: [{ productId: "p1", quantity: 2 }],
  ...overrides
});

function createApp(repository, overrides = {}) {
  let index = 0;
  return createPublicOrdersApplication({
    repository,
    idFactory: () => "fixture-" + (++index),
    tokenFactory: () => "A".repeat(43),
    tokenHasher: async token => token === "A".repeat(43) ? "a".repeat(64) : "b".repeat(64),
    clock: () => new Date("2026-12-08T20:00:00.000Z"),
    ...overrides
  });
}

test("server resolves prices, validates published products and stores commercial snapshots", async () => {
  const repository = createRepository();
  const result = await createApp(repository).createOrder(validInput({
    items: [{ productId: "p1", quantity: 2, unitPrice: 1, lineTotal: 2, discount: 999999 }]
  }));
  assert.equal(result.status, "submitted");
  assert.equal(result.currency, "NIO");
  assert.equal(result.subtotalMinor, 250100);
  assert.equal(result.items[0].unitPriceMinor, 125050);
  assert.equal(result.items[0].lineTotalMinor, 250100);
  assert.equal(repository.state.orders[0].items[0].productName, "Santal 33");
  assert.equal(repository.state.orders[0].accessTokenHash, "a".repeat(64));
  assert.equal(repository.state.events[0].toStatus, "submitted");
  assert.equal(repository.state.orders[0].totalMinor, null);
});

test("made-to-order items create requests without stock reservation or deduction", async () => {
  const repository = createRepository();
  const result = await createApp(repository).createOrder(validInput({
    items: [{ productId: "p2", quantity: 1 }]
  }));
  assert.equal(result.status, "submitted");
  assert.equal(result.items[0].inventoryPolicy, "made_to_order");
  assert.equal(repository.state.orders[0].items[0].inventoryPolicy, "made_to_order");
  assert.equal(repository.state.products[1].stockQuantity, 0);
});

test("unpublished products, disabled currencies and out-of-stock products are rejected", async () => {
  const repository = createRepository();
  const app = createApp(repository);
  await assert.rejects(() => app.createOrder(validInput({ items: [{ productId: "draft", quantity: 1 }] })), /ya no está disponible/u);
  await assert.rejects(() => app.createOrder(validInput({ currency: "EUR" })), /no está habilitada/u);
  repository.state.products[0].attributes = { availabilityMode: "manual", availability: "out_of_stock" };
  await assert.rejects(() => app.createOrder(validInput()), /agotado/u);
  repository.state.products[0].attributes = { availabilityMode: "automatic", availability: "available" };
  repository.state.products[0].stockQuantity = 1;
  await assert.rejects(() => app.createOrder(validInput()), /no cubren/u);
  assert.equal(repository.state.orders.length, 0);
});

test("customer and fulfillment data are validated before persistence", async () => {
  const repository = createRepository();
  const app = createApp(repository);
  await assert.rejects(() => app.createOrder(validInput({ customer: { fullName: "A", phone: "1234567" } })), /nombre del cliente/u);
  await assert.rejects(() => app.createOrder(validInput({ customer: { fullName: "María López", phone: "123" } })), /teléfono/u);
  await assert.rejects(() => app.createOrder(validInput({ fulfillment: { method: "delivery", address: "" } })), /destino/u);
  await assert.rejects(() => app.createOrder(validInput({ fulfillment: { method: "pickup", address: "Granada" } })), /no debe incluir/u);
  assert.equal(repository.state.orders.length, 0);
});

test("status lookup requires the access token and exposes no customer PII", async () => {
  const repository = createRepository();
  const app = createApp(repository);
  const created = await app.createOrder(validInput());
  const visible = await app.getPublicStatus(created.id, created.accessToken);
  assert.equal(visible.id, created.id);
  assert.equal(visible.status, "submitted");
  assert.equal(Object.hasOwn(visible, "customerName"), false);
  assert.equal(await app.getPublicStatus(created.id, "B".repeat(43)), null);
  assert.equal(await app.getPublicStatus("missing", created.accessToken), null);
});

test("state transition graph rejects skipped and terminal-state transitions", async () => {
  const repository = createRepository();
  const app = createApp(repository);
  const order = await app.createOrder(validInput());
  const reviewing = await app.transitionOrder(order.id, {
    expectedStatus: "submitted", nextStatus: "reviewing", actorType: "admin", actorId: "owner-1"
  });
  assert.equal(reviewing.status, "reviewing");
  assert.equal(repository.state.events.at(-1).fromStatus, "submitted");
  await assert.rejects(() => app.transitionOrder(order.id, {
    expectedStatus: "reviewing", nextStatus: "delivered"
  }), /no está permitida/u);
  await assert.rejects(() => app.transitionOrder(order.id, {
    expectedStatus: "submitted", nextStatus: "cancelled"
  }), /cambió durante la operación/u);
  assert.equal(PUBLIC_ORDER_TRANSITIONS.delivered.length, 0);
});

test("migration is additive and constrains token hashes, item totals and events", async () => {
  const sql = await readFile(new URL("../migrations/0021_public_orders.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public_orders/u);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public_order_items/u);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public_order_events/u);
  assert.match(sql, /access_token_hash TEXT NOT NULL UNIQUE/u);
  assert.match(sql, /line_total_minor = unit_price_minor \* quantity/u);
  assert.match(sql, /jsonb_typeof\(metadata_json::jsonb\) = 'object'/u);
  assert.match(sql, /ON DELETE SET NULL/u);
  assert.doesNotMatch(sql, /\b(DROP TABLE|TRUNCATE|DELETE FROM)\b/iu);
});

test("Worker exposes rate-limited public order creation and token-protected status routes", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const limiter = await readFile(new URL("../src/worker/security-guard.mjs", import.meta.url), "utf8");
  assert.match(worker, /\/api\/public\/orders/u);
  assert.match(worker, /PublicOrderConflictError/u);
  assert.match(worker, /checkPublicOrderRateLimit/u);
  assert.match(limiter, /order-submit/u);
  assert.match(limiter, /order-status/u);
});
