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


test("customer order history returns event timeline with status, actor type and timestamp", async () => {
  const observed = [];
  const database = {
    prepare(sql) {
      let values = [];
      return {
        bind(...next) { values = next; return this; },
        async first() {
          if (sql.includes("FROM customers")) return { phone: "+50588880000", email: "ana@example.test" };
          return null;
        },
        async all() {
          observed.push({ sql, values });
          if (sql.includes("FROM public_orders")) return { success: true, results: [{
            id: "order-1", status: "preparing", currency_code: "NIO", total_minor: 25000,
            created_at: "2026-12-11T10:00:00.000Z", delivery_address: "Granada",
          }] };
          if (sql.includes("FROM public_order_events")) return { success: true, results: [
            { order_id: "order-1", sequence: 1, to_status: "received", actor_type: "system", created_at: "2026-12-11T10:00:00.000Z" },
            { order_id: "order-1", sequence: 2, to_status: "preparing", actor_type: "admin", created_at: "2026-12-11T11:00:00.000Z" },
          ] };
          return { success: true, results: [] };
        },
      };
    },
    async batch() { return { success: true }; },
  };
  const repository = new PostgresCustomerEngagementRepository(database);
  const orders = await repository.listCustomerOrders("customer-1");
  assert.equal(observed.some(item => /FROM public_order_events/u.test(item.sql)), true);
  assert.deepEqual(orders[0].events, [
    { sequence: 1, status: "received", actorType: "system", createdAt: "2026-12-11T10:00:00.000Z" },
    { sequence: 2, status: "preparing", actorType: "admin", createdAt: "2026-12-11T11:00:00.000Z" },
  ]);
});
