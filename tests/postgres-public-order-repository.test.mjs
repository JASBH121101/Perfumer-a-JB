import test from "node:test";
import assert from "node:assert/strict";
import {
  PostgresPublicOrderRepository,
  PublicOrderConflictError,
  PublicOrderStockError,
} from "../src/platform/postgres-public-order-repository.mjs";

function product(id, {
  name = "Amber Night",
  stock = 10,
  priceMinor = 80000,
  availability = "automatic",
} = {}) {
  return {
    id,
    sku: "SKU-" + id,
    name,
    slug: id,
    status: "published",
    product_type: "perfume",
    catalog_category_id: null,
    category_is_active: 1,
    stock_quantity: stock,
    attributes_json: JSON.stringify(availability === "manual" ? { availability: "on_order", availabilityMode: "manual" } : {}),
    currency_code: "NIO",
    amount_minor: priceMinor,
    minor_unit: 2,
  };
}

class FakeDatabase {
  constructor(products, { lockedProducts = null } = {}) {
    this.products = products;
    this.lockedProducts = lockedProducts || products;
    this.orders = [];
    this.items = [];
    this.events = [];
    this.batchCount = 0;
  }

  prepare(sql) {
    const database = this;
    let values = [];
    return {
      sql,
      bind(...parameters) { values = parameters; return this; },
      async all() { return { success: true, results: await database.query(sql, values) }; },
      async first() { return (await database.query(sql, values))[0] ?? null; },
      async run() { return { success: true, meta: { changes: 0 }, results: [] }; },
      get values() { return values; },
    };
  }

  async query(sql, values) {
    if (sql.includes("FROM products p")) return this.products.filter(row => values.slice(1).includes(row.id) || values.includes(row.id));
    if (sql.includes("FROM public_order_items")) {
      const orderId = values[0];
      return this.items.filter(item => item.order_id === orderId).map(item => ({ ...item, minor_unit: 2 }));
    }
    if (sql.includes("request_fingerprint") && sql.includes("WHERE idempotency_key")) {
      const order = this.orders.find(item => item.idempotency_key === values[0]);
      return order ? [{ id: order.id, request_fingerprint: order.request_fingerprint }] : [];
    }
    if (sql.includes("SELECT id FROM public_orders WHERE idempotency_key")) {
      const order = this.orders.find(item => item.idempotency_key === values[0]);
      return order ? [{ id: order.id }] : [];
    }
    if (sql.includes("SELECT id, public_reference, status")) {
      const order = this.orders.find(item => item.id === values[0]);
      return order ? [order] : [];
    }
    if (sql.includes("SELECT request_fingerprint FROM public_orders WHERE id")) {
      const order = this.orders.find(item => item.id === values[0]);
      return order ? [{ request_fingerprint: order.request_fingerprint }] : [];
    }
    return [];
  }

  async batch(statements, { validateResults } = {}) {
    this.batchCount += 1;
    const pendingOrders = [];
    const pendingItems = [];
    const pendingEvents = [];
    const results = [];

    for (const statement of statements) {
      const sql = statement.sql;
      const values = statement.values || [];
      if (sql.includes("SELECT id, request_fingerprint FROM public_orders") && sql.includes("FOR UPDATE")) {
        const order = this.orders.find(item => item.idempotency_key === values[0]);
        results.push({ success: true, results: order ? [{ id: order.id, request_fingerprint: order.request_fingerprint }] : [] });
      } else if (sql.includes("FROM products p") && sql.includes("FOR UPDATE OF p")) {
        results.push({ success: true, results: this.lockedProducts.map(row => ({ ...row })) });
      } else if (sql.startsWith("INSERT INTO public_orders")) {
        const row = {
          id: values[0],
          idempotency_key: values[1],
          request_fingerprint: values[2],
          public_reference: values[3],
          status: "received",
          currency_code: values[4],
          subtotal_minor: values[5],
          total_minor: values[6],
          customer_name: values[7],
          customer_phone: values[8],
          customer_email: values[9],
          customer_note: values[10],
          customer_privacy_consent_at: values[11],
          customer_privacy_notice_version: values[12],
          created_at: values[13],
          updated_at: values[14],
        };
        const duplicate = this.orders.some(item => item.idempotency_key === row.idempotency_key);
        if (!duplicate) pendingOrders.push(row);
        results.push({ success: true, results: duplicate ? [] : [{ id: row.id }] });
      } else if (sql.startsWith("INSERT INTO public_order_items")) {
        pendingItems.push({
          id: values[0], order_id: values[12], product_id: values[1],
          product_name_snapshot: values[2], product_slug_snapshot: values[3],
          category_id_snapshot: values[4], sku_snapshot: values[5],
          availability_snapshot: values[6], quantity: values[7],
          currency_code: values[8], unit_price_minor: values[9],
          line_total_minor: values[10], created_at: values[11],
        });
        results.push({ success: true, results: [{ id: values[0] }] });
      } else if (sql.startsWith("INSERT INTO public_order_events")) {
        pendingEvents.push({
          id: values[0], order_id: values[2], sequence: 1,
          from_status: null, to_status: "received", actor_type: "system",
          reason: "Public order request received", created_at: values[1],
        });
        results.push({ success: true, results: [{ id: values[0] }] });
      } else {
        results.push({ success: true, results: [] });
      }
    }

    if (typeof validateResults === "function") await validateResults(results);
    this.orders.push(...pendingOrders);
    this.items.push(...pendingItems);
    this.events.push(...pendingEvents);
    return results;
  }
}

function submission(overrides = {}) {
  return {
    idempotencyKey: "jb-order-request-20261208-0001",
    currencyCode: "NIO",
    items: [
      { productId: "p-amber", quantity: 2, unitPriceMinor: 1 },
      { productId: "p-yara", quantity: 1, unitPriceMinor: 1 },
    ],
    customer: {
      name: "Cliente QA",
      phone: "+505 8777 6666",
      email: "qa@example.com",
      note: "Confirmar disponibilidad",
      consent: true,
    },
    ...overrides,
  };
}

test("public request snapshots server prices, availability and customer consent in one transaction", async () => {
  const database = new FakeDatabase([
    product("p-amber", { stock: 8, priceMinor: 80000 }),
    product("p-yara", { name: "Yara Candy", stock: 0, priceMinor: 75000 }),
  ]);
  const repository = new PostgresPublicOrderRepository(database, {
    clock: () => new Date("2026-12-08T21:00:00.000Z"),
  });

  const result = await repository.createFromPublicRequest(submission());
  assert.equal(result.created, true);
  assert.match(result.order.reference, /^JB-20261208-/u);
  assert.equal(result.order.status, "received");
  assert.equal(result.order.currencyCode, "NIO");
  assert.equal(result.order.totalMinor, 235000);
  assert.equal(result.order.items[0].unitPriceMinor, 80000, "browser-supplied price must be ignored");
  assert.equal(result.order.items[1].unitPriceMinor, 75000);
  assert.equal(result.order.items[1].availability, "on_order");
  assert.equal(database.orders.length, 1);
  assert.equal(database.items.length, 2);
  assert.equal(database.events.length, 1);
  assert.equal(database.orders[0].customer_privacy_consent_at, "2026-12-08T21:00:00.000Z");
  assert.equal(database.batchCount, 1);
});

test("same idempotency key returns the existing public reference without a second insert", async () => {
  const database = new FakeDatabase([product("p-amber")]);
  const repository = new PostgresPublicOrderRepository(database);
  const first = await repository.createFromPublicRequest(submission({
    items: [{ productId: "p-amber", quantity: 1 }],
  }));
  const second = await repository.createFromPublicRequest(submission({
    items: [{ productId: "p-amber", quantity: 1 }],
  }));

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.order.id, first.order.id);
  assert.equal(second.order.reference, first.order.reference);
  assert.equal(database.orders.length, 1);
  assert.equal(database.items.length, 1);
});

test("reusing an idempotency key with a different customer or request conflicts", async () => {
  const database = new FakeDatabase([product("p-amber")]);
  const repository = new PostgresPublicOrderRepository(database);
  await repository.createFromPublicRequest(submission({
    items: [{ productId: "p-amber", quantity: 1 }],
  }));

  await assert.rejects(
    repository.createFromPublicRequest(submission({
      items: [{ productId: "p-amber", quantity: 1 }],
      customer: { ...submission().customer, phone: "+505 8666 5555" },
    })),
    PublicOrderConflictError,
  );
  assert.equal(database.orders.length, 1);
});

test("stock or catalog changes while creating the request roll back all inserts", async () => {
  const initial = product("p-amber", { stock: 8 });
  const changed = product("p-amber", { stock: 0 });
  const database = new FakeDatabase([initial], { lockedProducts: [changed] });
  const repository = new PostgresPublicOrderRepository(database);

  await assert.rejects(
    repository.createFromPublicRequest(submission({
      items: [{ productId: "p-amber", quantity: 2 }],
    })),
    PublicOrderConflictError,
  );
  assert.equal(database.orders.length, 0);
  assert.equal(database.items.length, 0);
  assert.equal(database.events.length, 0);
});

test("available product with insufficient stock is rejected without a write", async () => {
  const database = new FakeDatabase([product("p-amber", { stock: 1 })]);
  const repository = new PostgresPublicOrderRepository(database);

  await assert.rejects(
    repository.createFromPublicRequest(submission({
      items: [{ productId: "p-amber", quantity: 2 }],
    })),
    PublicOrderStockError,
  );
  assert.equal(database.batchCount, 0);
  assert.equal(database.orders.length, 0);
});
