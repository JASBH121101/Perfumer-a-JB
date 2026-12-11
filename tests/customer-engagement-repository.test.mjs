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
  assert.match(observed.sql, /a\\.username=\\?/u);
  assert.deepEqual(observed.values, ["steven_01"]);
  assert.deepEqual(account, {
    id: "account-1", customerId: "customer-1", username: "steven_01",
    email: "steven@example.test", passwordHash: "pbkdf2$hash",
    fullName: "Steven Blanco", phone: "+50500000000",
  });
});
