import test from "node:test";
import assert from "node:assert/strict";
import { PostgresPublicOrderRepository, PublicOrderProductError } from "../src/platform/postgres-public-order-repository.mjs";

class FakeDatabase {
  constructor(products = [], { activeBundles = [], bundleComponents = [] } = {}) {
    this.products = products;
    this.activeBundles = activeBundles;
    this.bundleComponents = bundleComponents;
    this.orders = [];
    this.items = [];
    this.events = [];
  }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      sql,
      bind(...args) { values = args; return this; },
      get values() { return values; },
      async first() { return database.first(sql, values); },
      async all() { return { success: true, results: database.all(sql, values) }; },
      async run() { return database.run(sql, values); },
    };
  }
  first(sql, values) {
    if (sql.includes("FROM public_orders WHERE idempotency_key")) {
      const row = this.orders.find(entry => entry.idempotency_key === values[0]);
      return row ? { id: row.id, customer_account_id: row.customer_account_id ?? null } : null;
    }
    if (sql.includes("FROM public_orders o LEFT JOIN currencies") && sql.includes("WHERE o.id = ?")) {
      const row = this.orders.find(entry => entry.id === values[0]);
      return row ? { ...row, minor_unit: 2 } : null;
    }
    if (sql.includes("FROM public_orders WHERE id = ?")) {
      return this.orders.find(row => row.id === values[0]) || null;
    }
    return null;
  }
  all(sql, values) {
    if (sql.includes("FROM product_bundles WHERE is_active=TRUE")) {
      const ids = values.map(String);
      return this.activeBundles.filter(row => ids.includes(String(row.bundle_product_id)));
    }
    if (sql.includes("FROM product_bundle_components bc JOIN products p")) {
      const ids = values.map(String);
      return this.bundleComponents.filter(row => ids.includes(String(row.bundle_id)));
    }
    if (sql.includes("FROM products p INNER JOIN product_prices")) {
      const ids = values.slice(0, -1).map(String);
      const currency = values.at(-1);
      return this.products.filter(row => ids.includes(String(row.id)) && row.currency_code === currency && ["active", "published"].includes(row.status));
    }
    if (sql.includes("FROM public_order_items oi INNER JOIN currencies")) {
      return this.items.filter(row => row.order_id === values[0]).map(row => ({ ...row, minor_unit: 2 }));
    }
    if (sql.includes("FROM public_order_events WHERE order_id")) {
      return this.events.filter(row => row.order_id === values[0]);
    }
    if (sql.includes("FROM public_orders o LEFT JOIN currencies")) {
      const status = sql.includes("WHERE o.status = ?") ? values[0] : null;
      const limit = values.at(-1);
      return this.orders.filter(row => !status || row.status === status).slice(0, limit).map(row => ({
        ...row, minor_unit: 2,
        item_count: this.items.filter(item => item.order_id === row.id).length,
        unit_count: this.items.filter(item => item.order_id === row.id).reduce((sum, item) => sum + Number(item.quantity), 0),
      }));
    }
    return [];
  }
  async run(sql, values) {
    if (sql.startsWith("SELECT id, status FROM public_orders")) {
      const row = this.orders.find(order => order.id === values[0]);
      return { success: true, meta: { changes: row ? 1 : 0 }, results: row ? [{ id: row.id, status: row.status }] : [] };
    }
    if (sql.startsWith("UPDATE public_orders SET status")) {
      const row = this.orders.find(order => order.id === values[2] && order.status === values[3]);
      if (!row) return { success: true, meta: { changes: 0 }, results: [] };
      row.status = values[0];
      row.updated_at = values[1];
      return { success: true, meta: { changes: 1 }, results: [{ id: row.id }] };
    }
    if (sql.startsWith("INSERT INTO public_orders")) {
      if (this.orders.some(row => row.idempotency_key === values[1])) {
        return { success: true, meta: { changes: 0 }, results: [] };
      }
      const row = {
        id: values[0], idempotency_key: values[1], status: values[2], currency_code: values[3],
        subtotal_minor: values[4], total_minor: values[5], created_at: values[6], updated_at: values[7],
        customer_name: values[8], customer_phone: values[9], customer_email: values[10],
        delivery_address: values[11], customer_note: values[12], payment_method: values[13], customer_account_id: values[14] ?? null,
      };
      this.orders.push(row);
      return { success: true, meta: { changes: 1 }, results: [{ id: row.id }] };
    }
    if (sql.startsWith("INSERT INTO public_order_items")) {
      const row = {
        id: values[0], order_id: values[1], product_id: values[2], product_name_snapshot: values[3],
        category_id_snapshot: values[4], sku_snapshot: values[5], quantity: values[6],
        currency_code: values[7], unit_price_minor: values[8], line_total_minor: values[9], created_at: values[10],
      };
      if (!this.orders.some(order => order.id === values[1] && order.idempotency_key === values[12])) {
        return { success: true, meta: { changes: 0 }, results: [] };
      }
      this.items.push(row);
      return { success: true, meta: { changes: 1 }, results: [] };
    }
    if (sql.startsWith("INSERT INTO public_order_events")) {
      const row = {
        id: values[0], order_id: values[1], sequence: values[2], from_status: values[3],
        to_status: values[4], actor_type: values[5], actor_id: values[6], reason: values[7],
        metadata_json: values[8], created_at: values[9],
      };
      this.events.push(row);
      return { success: true, meta: { changes: 1 }, results: [{ id: row.id }] };
    }
    return { success: true, meta: { changes: 1 }, results: [] };
  }
  async batch(statements, { validateResults } = {}) {
    const snapshot = {
      orders: structuredClone(this.orders),
      items: structuredClone(this.items),
      events: structuredClone(this.events),
    };
    try {
      const results = [];
      for (const statement of statements) results.push(await this.run(statement.sql, statement.values || []));
      if (typeof validateResults === "function") await validateResults(results);
      return results;
    } catch (error) {
      this.orders = snapshot.orders;
      this.items = snapshot.items;
      this.events = snapshot.events;
      throw error;
    }
  }
}

function product(overrides = {}) {
  return {
    id: "product-1", sku: "JB-001", name: "Amber Night", catalog_category_id: "cat-1",
    status: "published", stock_quantity: 5, attributes_json: JSON.stringify({ availabilityMode: "automatic" }),
    amount_minor: 12500, currency_code: "NIO", minor_unit: 2,
    ...overrides,
  };
}
function request(overrides = {}) {
  return {
    idempotencyKey: "jb-order-idempotency-001",
    currencyCode: "NIO",
    paymentMethod: "transfer",
    customer: { name: "Jared Blanco", phone: "+505 8888 7777" },
    items: [{ productId: "product-1", quantity: 2, unitPriceMinor: 1 }],
    ...overrides,
  };
}

test("public order persistence snapshots server prices and customer details in one transaction", async () => {
  const db = new FakeDatabase([product()]);
  let id = 0;
  const repository = new PostgresPublicOrderRepository(db, {
    idFactory: () => "order-id-" + (++id),
    clock: () => new Date("2026-12-08T21:00:00.000Z"),
  });
  const order = await repository.createOrder(request());
  assert.equal(order.status, "received");
  assert.equal(order.paymentMethod, "transfer");
  assert.equal(order.totalMinor, 25000, "Client-supplied price must be ignored");
  assert.equal(order.items[0].unitPriceMinor, 12500);
  assert.equal(order.items[0].quantity, 2);
  assert.equal(order.customer.phone, "+50588887777");
  assert.equal(order.events.length, 1);
  assert.equal(db.orders.length, 1);
  assert.equal(db.items.length, 1);
  assert.equal(db.events.length, 1);
});

test("public order idempotency returns the original persisted request without duplicates", async () => {
  const db = new FakeDatabase([product()]);
  let id = 0;
  const repository = new PostgresPublicOrderRepository(db, { idFactory: () => "order-id-" + (++id) });
  const first = await repository.createOrder(request());
  const retry = await repository.createOrder(request());
  assert.equal(retry.id, first.id);
  assert.equal(db.orders.length, 1);
  assert.equal(db.items.length, 1);
  assert.equal(db.events.length, 1);
});

test("public orders link only to the account resolved by the authenticated Worker session", async () => {
  const db = new FakeDatabase([product()]);
  const repository = new PostgresPublicOrderRepository(db);
  const order = await repository.createOrder(request({ customerAccountId: "untrusted-body-account" }), {
    customerAccountId: "account-authenticated-1",
  });
  assert.equal(db.orders[0].customer_account_id, "account-authenticated-1");
  assert.equal(order.id, db.orders[0].id);
  const retry = await repository.createOrder(request({ customerAccountId: "untrusted-body-account" }), {
    customerAccountId: "account-authenticated-1",
  });
  assert.equal(retry.id, order.id);
  await assert.rejects(
    repository.createOrder(request(), { customerAccountId: "account-other-2" }),
    /otra sesión de cliente/u,
  );
  await assert.rejects(
    repository.createOrder(request(), {}),
    /otra sesión de cliente/u,
  );
});

test("public order rejects unpublished, unavailable and insufficient-stock products", async () => {
  const unpublished = new FakeDatabase([product({ status: "draft" })]);
  const repository = new PostgresPublicOrderRepository(unpublished);
  await assert.rejects(repository.createOrder(request()), PublicOrderProductError);

  const outOfStock = new FakeDatabase([product({
    stock_quantity: 0,
    attributes_json: JSON.stringify({ availabilityMode: "manual", availability: "out_of_stock" }),
  })]);
  await assert.rejects(new PostgresPublicOrderRepository(outOfStock).createOrder(request()), PublicOrderProductError);

  const insufficient = new FakeDatabase([product({ stock_quantity: 1 })]);
  await assert.rejects(new PostgresPublicOrderRepository(insufficient).createOrder(request()), PublicOrderProductError);
});

test("public order accepts explicit on-order products without pretending to reserve stock", async () => {
  const db = new FakeDatabase([product({
    stock_quantity: 0,
    attributes_json: JSON.stringify({ availabilityMode: "manual", availability: "on_order" }),
  })]);
  const repository = new PostgresPublicOrderRepository(db);
  const order = await repository.createOrder(request());
  assert.equal(order.status, "received");
  assert.equal(db.orders.length, 1);
  assert.equal(db.products[0].stock_quantity, 0);
});

test("public combo orders use component stock after active reservations", async () => {
  const productRow = product({ id:"bundle-product",sku:"DUO-1",name:"Dúo JB",stock_quantity:0 });
  const config = {
    activeBundles:[{bundle_id:"bundle-1",bundle_product_id:"bundle-product"}],
    bundleComponents:[{
      bundle_id:"bundle-1",component_product_id:"component-1",quantity:2,
      stock_quantity:5,reserved_quantity:1,
    }],
  };
  const db = new FakeDatabase([productRow],config);
  const order = await new PostgresPublicOrderRepository(db).createOrder(request({
    items:[{productId:"bundle-product",quantity:2}],
  }));
  assert.equal(order.items[0].productId,"bundle-product");
  assert.equal(db.orders.length,1);

  const insufficient = new FakeDatabase([productRow],config);
  await assert.rejects(
    new PostgresPublicOrderRepository(insufficient).createOrder(request({
      items:[{productId:"bundle-product",quantity:3}],
    })),
    PublicOrderProductError,
  );
  assert.equal(insufficient.orders.length,0);
});

test("public order accepts only transfer or cash on delivery as a payment preference", async () => {
  const db = new FakeDatabase([product()]);
  const repository = new PostgresPublicOrderRepository(db);
  const cod = await repository.createOrder(request({ paymentMethod: "cash_on_delivery" }));
  assert.equal(cod.paymentMethod, "cash_on_delivery");
  await assert.rejects(repository.createOrder(request({
    idempotencyKey: "jb-order-idempotency-002", paymentMethod: "cash",
  })), /only transfer or cash on delivery/u);
  await assert.rejects(repository.createOrder(request({
    idempotencyKey: "jb-order-idempotency-003", paymentMethod: "card",
  })), /only transfer or cash on delivery/u);
});

test("public order rejects invalid customer data and unsupported currency before persistence", async () => {
  const db = new FakeDatabase([product()]);
  const repository = new PostgresPublicOrderRepository(db);
  await assert.rejects(repository.createOrder(request({
    customer: { name: "Jared", phone: "123" },
  })), TypeError);
  await assert.rejects(repository.createOrder(request({ currencyCode: "EUR" })), PublicOrderProductError);
  assert.equal(db.orders.length, 0);
});


test("customer-details migration enforces normalized phone and bounded contact fields", async () => {
  const { readFile } = await import("node:fs/promises");
  const migration = await readFile(new URL("../migrations/0023_public_order_customer_details.sql", import.meta.url), "utf8");
  assert.match(migration, /customer_name TEXT/u);
  assert.match(migration, /customer_phone TEXT/u);
  assert.ok(migration.includes("customer_phone ~") && migration.includes("[0-9]{8,15}"));
  assert.match(migration, /delivery_address TEXT/u);
  assert.match(migration, /customer_note TEXT/u);
});


test("public order inbox lists filtered requests with currency precision", async () => {
  const db = new FakeDatabase([product()]);
  const repository = new PostgresPublicOrderRepository(db, { idFactory: () => "order-list-1" });
  const order = await repository.createOrder(request());
  const listed = await repository.listOrders({ status: "received", limit: 20 });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, order.id);
  assert.equal(listed[0].reference, order.reference);
  assert.equal(listed[0].minorUnit, 2);
  assert.equal(listed[0].unitCount, 2);
  assert.deepEqual(await repository.listOrders({ status: "completed" }), []);
});

test("public order status transitions append an audited event and reject invalid transitions", async () => {
  const db = new FakeDatabase([product()]);
  let id = 0;
  const repository = new PostgresPublicOrderRepository(db, {
    idFactory: () => "transition-id-" + (++id),
    clock: () => new Date("2026-12-08T21:10:00.000Z"),
  });
  const created = await repository.createOrder(request());
  const updated = await repository.transitionOrder(created.id, {
    toStatus: "reviewing",
    actor: { type: "admin", id: null },
    reason: "Verificar disponibilidad y datos de contacto",
  });
  assert.equal(updated.status, "reviewing");
  assert.equal(updated.events.length, 2);
  assert.equal(updated.events[1].fromStatus, "received");
  assert.equal(updated.events[1].toStatus, "reviewing");
  await assert.rejects(repository.transitionOrder(created.id, {
    toStatus: "delivered",
    actor: { type: "admin", id: null },
    reason: "Invalid direct delivery",
  }), TypeError);
  assert.equal(db.orders[0].status, "reviewing");
});
