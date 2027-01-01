import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateAvailableLocationStock,
  normalizeBranch,
  normalizeInventoryTransfer,
  normalizeInventoryTransferReceipt,
  normalizeWarehouse,
  transitionInventoryTransfer,
} from "../src/domain/inventory-locations.mjs";

test("branch and warehouse identifiers are normalized and bounded", () => {
  assert.deepEqual(normalizeBranch({
    code: " granada_01 ", name: " Sucursal   Granada ", address: "Centro", phone: "8888",
  }), {
    id: null, code: "GRANADA_01", name: "Sucursal Granada", address: "Centro", phone: "8888", isActive: true,
  });
  assert.equal(normalizeWarehouse({ branchId: "branch-1", code: "main-01", name: "Bodega central" }).code, "MAIN-01");
  assert.throws(() => normalizeBranch({ code: "?", name: "X" }), /Código/u);
  assert.throws(() => normalizeWarehouse({ branchId: "b", code: "?", name: "x" }), TypeError);
});

test("transfer rejects identical warehouses, duplicate products and invalid quantities", () => {
  const transfer = normalizeInventoryTransfer({
    sourceWarehouseId: "w1", destinationWarehouseId: "w2", items: [{ productId: "p1", quantity: 3 }],
  });
  assert.equal(transfer.items[0].quantity, 3);
  assert.throws(() => normalizeInventoryTransfer({
    sourceWarehouseId: "w1", destinationWarehouseId: "w1", items: [{ productId: "p1", quantity: 1 }],
  }), /distinta/u);
  assert.throws(() => normalizeInventoryTransfer({
    sourceWarehouseId: "w1", destinationWarehouseId: "w2",
    items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 2 }],
  }), /duplicados/u);
});

test("location availability subtracts transfer reservations and validates invariants", () => {
  assert.equal(calculateAvailableLocationStock({ quantity: 10, reservedQuantity: 4 }), 6);
  assert.throws(() => calculateAvailableLocationStock({ quantity: 2, reservedQuantity: 3 }), TypeError);
});

test("transfer transitions cannot skip dispatch or repeat terminal actions", () => {
  assert.equal(transitionInventoryTransfer({ status: "draft" }, "in_transit").status, "in_transit");
  assert.equal(transitionInventoryTransfer({ status: "draft" }, "cancelled").status, "cancelled");
  assert.equal(transitionInventoryTransfer({ status: "in_transit" }, "received").status, "received");
  assert.throws(() => transitionInventoryTransfer({ status: "draft" }, "received"), /Transición/u);
  assert.throws(() => transitionInventoryTransfer({ status: "received" }, "received"), /Transición/u);
});

test("receipt reconciles sent, received and missing quantities with a documented reason", () => {
  const planned = [{ productId: "p1", quantity: 4 }, { productId: "p2", quantity: 2 }];
  assert.deepEqual(normalizeInventoryTransferReceipt({ items: null }, planned).items, [
    { productId: "p1", receivedQuantity: 4, missingQuantity: 0, receiptNote: "" },
    { productId: "p2", receivedQuantity: 2, missingQuantity: 0, receiptNote: "" },
  ]);
  assert.deepEqual(normalizeInventoryTransferReceipt({
    items: [
      { productId: "p1", receivedQuantity: 3, missingQuantity: 1, receiptNote: "Una unidad no llegó" },
      { productId: "p2", receivedQuantity: 2, missingQuantity: 0 },
    ],
  }, planned).items, [
    { productId: "p1", receivedQuantity: 3, missingQuantity: 1, receiptNote: "Una unidad no llegó" },
    { productId: "p2", receivedQuantity: 2, missingQuantity: 0, receiptNote: "" },
  ]);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [
      { productId: "p1", receivedQuantity: 3, missingQuantity: 0 },
      { productId: "p2", receivedQuantity: 2, missingQuantity: 0 },
    ],
  }, planned), /conciliar exactamente/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [
      { productId: "p1", receivedQuantity: 3, missingQuantity: 1 },
      { productId: "p2", receivedQuantity: 2, missingQuantity: 0 },
    ],
  }, planned), /motivo/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [{ productId: "p1", receivedQuantity: 5, missingQuantity: 0, receiptNote: "" },
      { productId: "p2", receivedQuantity: 2, missingQuantity: 0 }],
  }, planned), /recibidas y faltantes/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [
      { productId: "other", receivedQuantity: 1, missingQuantity: 0 },
      { productId: "p2", receivedQuantity: 2, missingQuantity: 0 },
    ],
  }, planned), /desconocidos/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [
      { productId: "p1", receivedQuantity: 2, missingQuantity: 2, receiptNote: "Dos unidades faltantes" },
      { productId: "p1", receivedQuantity: 4, missingQuantity: 0, receiptNote: "" },
    ],
  }, planned), /duplicados/u);
});

test("Worker protects location endpoints behind administrator session and same-origin mutations", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  for (const route of [
    'pathname === "/api/admin/locations/branches"',
    'pathname === "/api/admin/locations/warehouses"',
    'pathname === "/api/admin/locations/stock"',
    'pathname === "/api/admin/locations/transfers"',
    "locationTransferActionMatch && request.method === \"POST\"",
  ]) assert.ok(source.includes(route), "Missing location endpoint: " + route);
  assert.match(source, /new PostgresInventoryLocationsRepository\(database/u);
  assert.match(source, /requireAdmin\(request, database, now\)/u);
  assert.match(source, /assertSameOrigin\(request, url, env\)/u);
});


test("location database migration preserves physical stock and keeps transfer reservations separate", async () => {
  const { readFile } = await import("node:fs/promises");
  const migration = await readFile(new URL("../migrations/0030_branches_warehouses_inventory.sql", import.meta.url), "utf8");
  const locationSync = migration.slice(
    migration.indexOf("CREATE OR REPLACE FUNCTION jb_sync_product_stock_from_locations"),
    migration.indexOf("CREATE OR REPLACE FUNCTION jb_sync_product_stock_to_primary_location"),
  );
  const productSync = migration.slice(
    migration.indexOf("CREATE OR REPLACE FUNCTION jb_sync_product_stock_to_primary_location"),
    migration.indexOf("DROP TRIGGER IF EXISTS"),
  );
  assert.match(locationSync, /SUM\(quantity\)/u);
  assert.doesNotMatch(locationSync, /SUM\(quantity\s*-\s*reserved_quantity\)/u);
  assert.match(productSync, /SUM\(quantity\)/u);
  assert.match(migration, /AFTER INSERT OR UPDATE OF quantity, reserved_quantity ON inventory_location_stock/u);
  assert.match(migration, /AFTER INSERT OR UPDATE OF stock_quantity ON products/u);
});

test("location management belongs to Inventory and opens through the 14-route navigation", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
  const operations = await readFile(new URL("../public/assets/admin-operations-navigation.js", import.meta.url), "utf8");
  const inventory = html.indexOf('data-operation-view="inventory"');
  const details = html.indexOf('id="admin-locations-panel"');
  const editor = html.indexOf('id="product-editor"');
  const nav = html.slice(html.indexOf('<nav id="admin-nav" class="admin-nav"'), html.indexOf("</nav>"));
  assert.ok(inventory >= 0 && details > inventory && editor > details);
  assert.match(html, /data-admin-nav="inventory"/u);
  assert.match(html, /data-admin-surface-open="locations"/u);
  assert.match(html, /admin-locations\.js\?v=/u);
  assert.match(navigation, /inventory: \{ panel: "home", owner: "home", operationView: "inventory" \}/u);
  assert.match(operations, /#admin-panel-home \[data-operation-view="inventory"\]/u);
  assert.equal((nav.match(/data-admin-nav="/g) || []).length, 16);
  assert.match(nav, /data-admin-nav-logout/u);
  assert.equal((nav.match(/<button/g) || []).length, 17);
});


test("repository persists partial receipt discrepancies inside one validated transaction", async () => {
  const {
    PostgresInventoryLocationsRepository,
    InventoryLocationConflictError,
  } = await import("../src/platform/postgres-inventory-locations-repository.mjs");
  const firstRow = {
    id: "transfer-1", status: "in_transit",
    source_warehouse_id: "warehouse-a", destination_warehouse_id: "warehouse-b",
    received_by: null,
  };
  const plannedRows = [
    { product_id: "product-1", quantity: 4, received_quantity: 0, missing_quantity: 0, receipt_note: "" },
  ];
  const database = createInventoryMockDatabase({
    first: firstRow,
    all: [{ results: plannedRows }, { results: [] }],
    batchResults: [
      { results: [{ id: "product-1" }] },
      { meta: { changes: 1 } },
      { meta: { changes: 1 } },
      { meta: { changes: 1 } },
    ],
  });
  const repository = new PostgresInventoryLocationsRepository(database, {
    clock: () => new Date("2026-12-09T17:00:00.000Z"),
    idFactory: () => "generated-id",
  });
  await repository.transitionTransfer("transfer-1", "received", {
    actorId: "admin-1",
    receivedItems: [{
      productId: "product-1", receivedQuantity: 3,
      missingQuantity: 1, receiptNote: "Una unidad no llegó",
    }],
  });
  assert.equal(database.batchCalls.length, 1);
  const queries = database.batchCalls[0];
  assert.equal(queries.length, 4);
  assert.match(queries[2].sql, /missing_quantity=\?,receipt_note=\?/u);
  assert.deepEqual(queries[2].values.slice(0, 3), [3, 1, "Una unidad no llegó"]);
});

test("repository rejects a concurrent dispatch when a reserved stock row changed", async () => {
  const { PostgresInventoryLocationsRepository, InventoryLocationStockError } =
    await import("../src/platform/postgres-inventory-locations-repository.mjs");
  const database = createInventoryMockDatabase({
    first: {
      id: "transfer-2", status: "draft",
      source_warehouse_id: "warehouse-a", destination_warehouse_id: "warehouse-b",
      received_by: null,
    },
    all: [{ results: [{ product_id: "product-1", quantity: 2, received_quantity: 0 }] }],
    batchResults: [
      { results: [{ id: "product-1" }] },
      { meta: { changes: 0 } },
      { meta: { changes: 1 } },
    ],
  });
  const repository = new PostgresInventoryLocationsRepository(database);
  await assert.rejects(
    repository.transitionTransfer("transfer-2", "in_transit"),
    InventoryLocationStockError,
  );
  assert.equal(database.batchCalls.length, 1);
});

test("repository rolls back a transfer when one reservation cannot be made", async () => {
  const { PostgresInventoryLocationsRepository, InventoryLocationStockError } =
    await import("../src/platform/postgres-inventory-locations-repository.mjs");
  const database = createInventoryMockDatabase({
    all: [{ results: [] }],
    batchResults: [
      { results: [{ id: "product-1" }] },
      { meta: { changes: 1 } },
      { meta: { changes: 1 } },
      { meta: { changes: 0 } },
    ],
  });
  const repository = new PostgresInventoryLocationsRepository(database, {
    idFactory: () => "transfer-3",
    clock: () => new Date("2026-12-09T17:00:00.000Z"),
  });
  await assert.rejects(repository.createTransfer({
    sourceWarehouseId: "warehouse-a",
    destinationWarehouseId: "warehouse-b",
    items: [{ productId: "product-1", quantity: 2 }],
  }), InventoryLocationStockError);
  assert.equal(database.batchCalls.length, 1);
});

test("locations UI is wired to the authenticated Worker endpoints and requires shortage notes", async () => {
  const { readFile } = await import("node:fs/promises");
  const [html, uiSource] = await Promise.all([
    readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
    readFile(new URL("../public/assets/admin-locations.js", import.meta.url), "utf8"),
  ]);
  for (const id of [
    "admin-locations-panel", "location-branch-form", "location-warehouse-form",
    "location-stock-body", "location-transfer-form", "location-transfers",
  ]) assert.ok(html.includes('id="' + id + '"'), "Missing locations UI element: " + id);
  assert.match(html, /admin-locations\.js/u);
  assert.match(uiSource, /\/api\/admin\/locations\/branches/u);
  assert.match(uiSource, /\/api\/admin\/locations\/transfers/u);
  assert.match(uiSource, /Motivo del faltante/u);
  assert.match(uiSource, /missingQuantity/u);
});

function createInventoryMockDatabase({
  first = null,
  all = [],
  batchResults = null,
} = {}) {
  let firstIndex = 0;
  let allIndex = 0;
  const firstRow = Array.isArray(first) ? first[0] ?? null : first;
  const database = {
    batchCalls: [],
    prepare(sql) {
      const query = { sql, values: [] };
      query.bind = (...values) => { query.values = values; return query; };
      query.first = async () => firstIndex++ === 0 ? firstRow : null;
      query.all = async () => all[allIndex++] ?? { results: [] };
      query.run = async () => ({ meta: { changes: 1 } });
      return query;
    },
    async batch(statements, options = {}) {
      this.batchCalls.push(statements);
      const results = batchResults ?? statements.map(() => ({ meta: { changes: 1 } }));
      options.validateResults?.(results);
      return results;
    },
  };
  return database;
}


test("Inventory location workspace keeps read access separate from inventory write actions", async () => {
  const { readFile } = await import("node:fs/promises");
  const ui = await readFile(new URL("../public/assets/admin-locations.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(html, /id="admin-locations-panel"/u);
  assert.match(ui, /dashboard\?\.dataset\.canWriteInventory === "true"/u);
  assert.match(ui, /#location-branch-form[\s\S]*?#location-warehouse-form[\s\S]*?#location-transfer-form/u);
  assert.match(ui, /if \(canWrite && transfer\.status === "draft"\)/u);
  assert.match(ui, /else if \(canWrite && transfer\.status === "in_transit"\)/u);
  assert.match(ui, /jb:admin-permissions-ready/u);
  assert.match(ui, /api\("\/api\/admin\/locations\/branches"\)/u);
});

test("location transfers lock products and account for both active orders and transfer holds", async () => {
  const { readFile } = await import("node:fs/promises");
  const repository = await readFile(new URL("../src/platform/postgres-inventory-locations-repository.mjs", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0030_branches_warehouses_inventory.sql", import.meta.url), "utf8");
  assert.match(repository, /SELECT p\.id FROM products p WHERE p\.id IN \([\s\S]*?ORDER BY p\.id FOR UPDATE/u);
  assert.match(repository, /active_r\.status='active'/u);
  assert.match(repository, /SUM\(other\.reserved_quantity\)/u);
  assert.match(repository, /SUM\(s\.quantity-s\.reserved_quantity\) OVER/u);
  assert.match(migration, /IF pg_trigger_depth\(\) > 1 THEN/u);
  assert.match(migration, /physical_total < active_sales_reserved \+ transfer_reserved/u);
  assert.match(migration, /Aggregate product stock cannot be reduced without consuming reserved location stock/u);
});

test("legacy product stock reductions are allocated across locations without consuming reserved stock", async () => {
  const { readFile } = await import("node:fs/promises");
  const migration = await readFile(new URL("../migrations/0030_branches_warehouses_inventory.sql", import.meta.url), "utf8");
  assert.match(migration, /stock_delta := NEW\.stock_quantity::BIGINT - current_total/u);
  assert.match(migration, /ORDER BY CASE WHEN warehouse_id = primary_warehouse THEN 0 ELSE 1 END, warehouse_id/u);
  assert.match(migration, /quantity::BIGINT - location_row\.reserved_quantity::BIGINT/u);
  assert.match(migration, /active_sales_reserved \+ transfer_reserved/u);
});
