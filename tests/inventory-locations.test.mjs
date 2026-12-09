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

test("receipt supports partial quantities and rejects unknown, duplicate and excessive items", () => {
  const planned = [{ productId: "p1", quantity: 4 }, { productId: "p2", quantity: 2 }];
  assert.deepEqual(normalizeInventoryTransferReceipt({ items: null }, planned).items, [
    { productId: "p1", receivedQuantity: 4 }, { productId: "p2", receivedQuantity: 2 },
  ]);
  assert.deepEqual(normalizeInventoryTransferReceipt({
    items: [{ productId: "p1", receivedQuantity: 3 }],
  }, planned).items, [
    { productId: "p1", receivedQuantity: 3 }, { productId: "p2", receivedQuantity: 0 },
  ]);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [{ productId: "p1", receivedQuantity: 5 }],
  }, planned), /rango/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [{ productId: "other", receivedQuantity: 1 }],
  }, planned), /desconocidos/u);
  assert.throws(() => normalizeInventoryTransferReceipt({
    items: [{ productId: "p1", receivedQuantity: 1 }, { productId: "p1", receivedQuantity: 1 }],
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

test("location management remains inside Settings and keeps the eight-button mobile navigation", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
  const settings = html.indexOf('id="admin-panel-settings"');
  const details = html.indexOf('id="admin-locations-panel"');
  const editor = html.indexOf('id="product-editor"');
  const nav = html.slice(html.indexOf('<nav class="admin-nav"'), html.indexOf("</nav>"));
  assert.ok(settings >= 0 && details > settings && editor > details);
  assert.match(html, /admin-locations\.js\?v=/u);
  assert.match(navigation, /"settings"/u);
  assert.doesNotMatch(navigation.slice(0,navigation.indexOf("const panels")), /"locations"/u);
  assert.equal((nav.match(/<button/g) || []).length, 8);
});
