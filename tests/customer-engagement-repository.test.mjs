import test from "node:test";
import assert from "node:assert/strict";
import { PostgresCustomerEngagementRepository } from "../src/platform/postgres-customer-engagement-repository.mjs";

test("public product reviews return only approved reviews for active customers", async () => {
  const observed = { sql: "", values: [] };
  const database = {
    prepare(sql) {
      let values = [];
      return {
        bind(...next) { values = next; return this; },
        async all() {
          observed.sql = sql;
          observed.values = values;
          return {
            success: true,
            results: [{
              id: "review-approved-1",
              rating: 5,
              title: "Excelente",
              body: "Fragancia muy agradable y duradera.",
              created_at: "2026-12-09T10:00:00.000Z",
              full_name: "Ana María López",
            }],
          };
        },
      };
    },
    async batch() { return { success: true }; },
  };

  const repository = new PostgresCustomerEngagementRepository(database, {
    clock: () => new Date("2026-12-09T12:00:00.000Z"),
  });
  const reviews = await repository.listPublicReviews("product-42");

  assert.match(observed.sql, /r\.status='approved'/u);
  assert.match(observed.sql, /c\.is_active=1/u);
  assert.deepEqual(observed.values, ["product-42", 30]);
  assert.deepEqual(reviews, [{
    id: "review-approved-1",
    rating: 5,
    title: "Excelente",
    body: "Fragancia muy agradable y duradera.",
    customerName: "Ana",
    createdAt: "2026-12-09T10:00:00.000Z",
  }]);
});


test("customer accounts can be retrieved by normalized username", async () => {
  const observed = { sql: "", values: [] };
  const database = {
    prepare(sql) {
      let values = [];
      return {
        bind(...next) { values = next; return this; },
        async first() {
          observed.sql = sql;
          observed.values = values;
          return {
            id: "account-1", customer_id: "customer-1", username: "steven_01",
            email: "steven@example.test", password_hash: "pbkdf2$hash",
            full_name: "Steven Blanco", phone: "+50500000000",
          };
        },
      };
    },
    async batch() { return { success: true }; },
  };
  const repository = new PostgresCustomerEngagementRepository(database);
  const account = await repository.getAccountByUsername(" Steven_01 ");
  assert.match(observed.sql, /a\.username=\?/u);
  assert.deepEqual(observed.values, ["steven_01"]);
  assert.deepEqual(account, {
    id: "account-1", customerId: "customer-1", username: "steven_01",
    email: "steven@example.test", passwordHash: "pbkdf2$hash",
    fullName: "Steven Blanco", phone: "+50500000000",
  });
});

test("customer order history includes ordered status events and a separate payment state", async () => {
  const repository = new PostgresCustomerEngagementRepository({
    prepare() { return { bind() { return this; }, async first() { return null; }, async all() { return { success: true, results: [] }; } }; },
    async batch() { return { success: true }; },
  });
  const observed = { sql: "", values: [] };
  repository.all = async (sql, values = []) => {
    if (sql.includes("FROM public_orders")) { observed.sql = sql; observed.values = values; }
    if (sql.includes("FROM public_orders")) return [{ id: "order-1", status: "preparing", currency_code: "NIO", total_minor: 120000, created_at: "2026-12-11T10:00:00.000Z", delivery_address: "Granada" }];
    if (sql.includes("FROM public_order_items")) return [{ order_id: "order-1", product_name_snapshot: "Yara Candy", quantity: 1, unit_price_minor: 120000, line_total_minor: 120000, currency_code: "NIO" }];
    if (sql.includes("FROM public_order_payments")) return [{ order_id: "order-1", receipt_reference: "JB-PAY-20261211-ABC12345", amount_minor: 50000, currency_code: "NIO", payment_method: "transfer", external_reference: "REF-123", received_at: "2026-12-11T10:30:00.000Z", status: "received", void_reason: null }];
    if (sql.includes("FROM order_deliveries")) return [{ order_id: "order-1", status: "pending", delivery_method: "delivery", quoted_fee_minor: 5000 }];
    if (sql.includes("FROM public_order_events")) return [
      { order_id: "order-1", sequence: 1, from_status: null, to_status: "received", reason: "Solicitud recibida", created_at: "2026-12-11T10:00:00.000Z" },
      { order_id: "order-1", sequence: 2, from_status: "received", to_status: "preparing", reason: "Preparación autorizada", created_at: "2026-12-11T11:00:00.000Z" },
    ];
    return [];
  };
  const orders = await repository.listCustomerOrders("account-1");
  assert.match(observed.sql, /WHERE po\.customer_account_id=\?/u);
  assert.deepEqual(observed.values, ["account-1", 50]);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].paymentStatus, "partial");
  assert.equal(orders[0].paidMinor, 50000);
  assert.equal(orders[0].balanceMinor, 75000);
  assert.deepEqual(orders[0].statusEvents.map(event => event.toStatus), ["received", "preparing"]);
  assert.equal("reason" in orders[0].statusEvents[1], false);
});

test("verified customer purchases require exact authenticated account ownership", async () => {
  const repository = new PostgresCustomerEngagementRepository({
    prepare(sql) {
      return {
        bind(...values) { this.values = values; observed.sql = sql; observed.values = values; return this; },
        async first() { return { id: "order-1" }; },
      };
    },
    async batch() { return { success: true }; },
  });
  const observed = { sql: "", values: [] };
  assert.equal(await repository.hasVerifiedPurchase("account-1", "product-1", "order-1"), true);
  assert.match(observed.sql, /po\.customer_account_id=\?/u);
  assert.doesNotMatch(observed.sql, /customer_phone|customer_email|FROM customers/u);
  assert.deepEqual(observed.values, ["account-1", "order-1", "product-1"]);
});

test("customer order account exposes only published delivery events, never internal notes", async () => {
  const repository = new PostgresCustomerEngagementRepository({
    prepare() { return { bind() { return this; }, async first() { return null; }, async all() { return { success: true, results: [] }; } }; },
    async batch() { return { success: true }; },
  });
  const observedQueries = [];
  repository.all = async (sql) => {
    observedQueries.push(sql);
    if (sql.includes("FROM public_orders")) return [{ id: "order-1", status: "in_transit", currency_code: "NIO", total_minor: 120000, created_at: "2026-12-11T10:00:00.000Z", delivery_address: "Granada" }];
    if (sql.includes("FROM order_deliveries")) return [{ id: "delivery-1", order_id: "order-1", tracking_reference: "A".repeat(32), status: "dispatched", delivery_method: "delivery", quoted_fee_minor: 5000, carrier_name_snapshot: "Mensajería JB", updated_at: "2026-12-11T11:00:00.000Z" }];
    if (sql.includes("FROM delivery_events")) return [{ delivery_id: "delivery-1", sequence: 2, to_status: "dispatched", public_message: "Tu pedido va en camino.", created_at: "2026-12-11T11:00:00.000Z" }];
    return [];
  };
  const orders = await repository.listCustomerOrders("account-1");
  assert.match(observedQueries.find(sql => sql.includes("FROM public_orders")), /WHERE po\.customer_account_id=\?/u);
  assert.match(observedQueries.find(sql => sql.includes("FROM delivery_events")), /is_public=TRUE/u);
  assert.equal(orders[0].delivery.status, "dispatched");
  assert.equal(orders[0].delivery.trackingReference, "A".repeat(32));
  assert.deepEqual(orders[0].delivery.events, [{
    sequence: 2, status: "dispatched", message: "Tu pedido va en camino.", createdAt: "2026-12-11T11:00:00.000Z",
  }]);
});
