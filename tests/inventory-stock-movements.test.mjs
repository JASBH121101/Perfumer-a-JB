import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../migrations/0004_inventory_stock_movements.sql", import.meta.url), "utf8");
const integrityMigration = readFileSync(new URL("../migrations/0011_inventory_movement_integrity.sql", import.meta.url), "utf8");
const repository = [
  "../src/platform/postgres-catalog-repository.mjs",
  "../src/platform/postgres-catalog-operations.mjs",
  "../src/platform/postgres-sales-operations.mjs",
  "../src/platform/postgres-procurement-operations.mjs",
  "../src/platform/postgres-inventory-operations.mjs",
  "../src/platform/postgres-finance-operations.mjs",
  "../src/platform/postgres-catalog-mappers.mjs",
].map(path => readFileSync(new URL(path, import.meta.url), "utf8")).join("\n");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminJs = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const previewServer = readFileSync(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");

test("stock movement ledger preserves quantity snapshots and product-name history", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS inventory_stock_movements/u);
  assert.match(migration, /product_id TEXT REFERENCES products\(id\) ON DELETE SET NULL/u);
  assert.match(migration, /product_name TEXT NOT NULL/u);
  assert.match(migration, /quantity_change INTEGER NOT NULL CHECK \(quantity_change <> 0\)/u);
  assert.match(migration, /quantity_after = quantity_before \+ quantity_change/u);
  for (const type of ["initial", "adjustment", "sale", "sale_reversal", "product_removed"]) {
    assert.ok(migration.includes("'" + type + "'"), "missing movement type " + type);
  }
  assert.match(migration, /idx_stock_movements_product_created/u);
  assert.match(migration, /idx_stock_movements_created/u);
  assert.match(migration, /stock-backfill-/u);
  assert.match(migration, /Saldo inicial al habilitar el historial de inventario/u);
});

test("stock changes are written atomically with product, sale, reversal and product-removal operations", () => {
  assert.match(repository, /WITH previous AS MATERIALIZED/u);
  assert.match(repository, /INSERT INTO inventory_stock_movements/u);
  assert.match(repository, /'sale_reversal'/u);
  assert.match(repository, /'product_removed'/u);
  assert.match(repository, /async listStockMovements/u);
  assert.match(repository, /Stock movement reason must contain at most 180 characters/u);
});

test("stock movement history is exposed only through the authenticated admin router and shown in the panel", () => {
  assert.match(worker, /pathname === "\/api\/admin\/stock-movements" && request\.method === "GET"/u);
  assert.match(adminHtml, /id="stock-movements-table"/u);
  assert.match(adminHtml, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(adminJs, /api\("\/api\/admin\/stock-movements"\)/u);
  assert.match(previewServer, /syntheticStockMovements/u);
  assert.match(previewServer, /syntheticSales/u);
  assert.match(previewServer, /recordSyntheticStockMovement/u);
  assert.match(previewServer, /sale_reversal/u);
  assert.match(adminJs, /name="stockMovementReason"/u);
  const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v[0-9]+/u);
});

test("Admin exposes a selectable inventory-turnover report with quality warnings", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const js = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /id="inventory-rotation-days"/u);
  assert.match(html, /id="inventory-rotation-summary"/u);
  assert.match(html, /id="inventory-rotation-table"/u);
  assert.match(js, /refreshInventoryRotation/u);
  assert.match(js, /historyLimited/u);
});


test("purchase stock movements are allowed and opening snapshots start when tracking is enabled", () => {
  assert.match(repository, /'purchase'/u);
  assert.match(integrityMigration, /'purchase'/u);
  assert.match(integrityMigration, /DROP CONSTRAINT IF EXISTS inventory_stock_movements_movement_type_check/u);
  assert.match(integrityMigration, /SET created_at = CURRENT_TIMESTAMP::text/u);
  assert.match(integrityMigration, /id LIKE 'stock-backfill-%'/u);
  assert.match(integrityMigration, /fecha de inicio corregida/u);
});
