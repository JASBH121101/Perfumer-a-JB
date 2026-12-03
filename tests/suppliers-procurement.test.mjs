import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const migration = await read("migrations/0009_suppliers_procurement.sql");
const currencyMigration = await read("migrations/0012_multicurrency_procurement.sql");
const reservationMigration = await read("migrations/0016_procurement_reservations_payment_kinds.sql");
const receiptMigration = await read("migrations/0017_procurement_receipt_date.sql");
const repository = await read("src/platform/postgres-catalog-repository.mjs");
const application = await read("src/application/catalog-application.mjs");
const worker = await read("src/worker/index.mjs");
const html = await read("public/admin/index.html");
const js = await read("public/assets/admin-v2.js");
const css = await read("public/assets/admin-mobile-pwa.css");
const serviceWorker = await read("public/admin/sw.js");
const previewServer = await read("scripts/performance-preview-server.mjs");

test("Migration 0009 creates supplier directory, purchase orders, items and payment history", () => {
  for (const table of ["suppliers", "purchase_orders", "purchase_order_items", "purchase_order_payments"]) {
    assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS " + table, "u"));
  }
  assert.match(migration, /supplier_type[\s\S]*?inspired[\s\S]*?arabic[\s\S]*?designer[\s\S]*?niche/u);
  assert.match(migration, /REFERENCES suppliers\(id\) ON DELETE RESTRICT/u);
  assert.match(migration, /REFERENCES products\(id\) ON DELETE RESTRICT/u);
  assert.match(migration, /'purchase'/u);
  assert.match(migration, /ALTER TABLE inventory_stock_movements/u);
});

test("Migration 0012 backfills historical purchases without inventing rates and adds base-cost snapshots", () => {
  assert.match(currencyMigration, /ADD COLUMN IF NOT EXISTS base_currency_code/u);
  assert.match(currencyMigration, /ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC/u);
  assert.match(currencyMigration, /base_currency_code = currency_code/u);
  assert.match(currencyMigration, /exchange_rate = 1/u);
  assert.match(currencyMigration, /unit_cost_base_minor = unit_cost_minor/u);
  assert.match(currencyMigration, /line_total_base_minor = line_total_minor/u);
});

test("Migration 0016 supports reserved orders and typed supplier payments without changing legacy classification", () => {
  assert.match(reservationMigration, /CHECK \(status IN \('reserved', 'received'\)\)/u);
  assert.match(reservationMigration, /ADD COLUMN IF NOT EXISTS payment_kind TEXT NOT NULL DEFAULT 'installment'/u);
  assert.match(reservationMigration, /'reservation', 'pickup', 'installment'/u);
});

test("Migration 0017 adds a receipt date and only backfills the historical date already available", () => {
  assert.match(receiptMigration, /ADD COLUMN IF NOT EXISTS received_at TEXT/u);
  assert.match(receiptMigration, /SET received_at = purchased_at/u);
  assert.match(receiptMigration, /WHERE status = 'received' AND received_at IS NULL/u);
});

test("Purchase intake atomically inserts lines, increases stock only for received orders and appends an auditable movement", () => {
  assert.match(repository, /async createPurchaseOrder\(order\)/u);
  assert.match(repository, /stock_quantity = p\.stock_quantity \+ i\.quantity/u);
  assert.match(repository, /WHERE p\.id = i\.product_id AND o\.status = 'received'/u);
  assert.match(repository, /purchase_cost_minor = x\.unit_cost_base_minor/u);
  assert.match(repository, /purchase_cost_currency_code = o\.base_currency_code/u);
  assert.match(repository, /base_currency_code, exchange_rate/u);
  assert.match(repository, /unit_cost_base_minor/u);
  assert.match(repository, /'purchase'/u);
  assert.match(repository, /quantity_before, quantity_after/u);
  assert.match(repository, /movement_id: item\.movementId/u);
  assert.match(repository, /product_id: item\.productId/u);
});

test("Receiving a reserved order atomically marks it received, updates stock and appends one movement per item", () => {
  assert.match(repository, /async receivePurchaseOrder\(orderId, receipt\)/u);
  assert.match(repository, /WHERE id = \? AND status = 'reserved'/u);
  assert.match(repository, /SET status = 'received', received_at = \?/u);
  assert.match(repository, /stock_quantity = p\.stock_quantity \+ i\.quantity/u);
  assert.match(repository, /INSERT INTO inventory_stock_movements/u);
  assert.match(repository, /JOIN received_order o ON o\.id = i\.order_id/u);
  assert.match(application, /async receivePurchaseOrder\(orderId, input = \{\}\)/u);
  assert.match(application, /PurchaseStateConflictError/u);
  assert.match(worker, /purchaseReceiveMatch/u);
  assert.match(worker, /application\.receivePurchaseOrder/u);
  assert.match(worker, /purchase_already_received/u);
});

test("Supplier payments update the payable balance and retain a dated payment ledger", () => {
  assert.match(repository, /async registerPurchasePayment\(orderId, payment\)/u);
  assert.match(repository, /paid_minor = paid_minor \+ \?, balance_minor = balance_minor - \?/u);
  assert.match(repository, /INSERT INTO purchase_order_payments/u);
  assert.match(repository, /payment_kind/u);
  assert.match(application, /async registerPurchasePayment\(orderId, input\)/u);
  assert.match(application, /numeric > order\.balance/u);
  assert.match(application, /initialPaymentKind/u);
  assert.match(application, /paymentKind/u);
});

test("Inventory intelligence combines recent physical sales and excludes historical sales", () => {
  assert.match(repository, /async getInventoryIntelligence/u);
  assert.match(repository, /o\.is_historical = 0/u);
  assert.match(repository, /units_30d/u);
  assert.match(repository, /coverageDays/u);
  assert.match(repository, /suggestedReorder/u);
  assert.ok(repository.includes("calculateInventoryReplenishment({ stock, unitsSold: units30d })"));
  assert.equal(repository.includes("Math.max(threshold * 2"), false);
  assert.match(repository, /reorderCoverageDays/u);
  assert.match(html, /Objetivo de 14 días, basado en ventas de los últimos 30/u);
  assert.match(js, /Reposición · 14 días/u);
  assert.match(repository, /last_supplier_name/u);
});

test("Concurrent supplier payment balance changes return HTTP 409 instead of an internal error", () => {
  assert.match(application, /PurchasePaymentConflictError/u);
  assert.match(repository, /if \(!result\?\.id\) return null/u);
  assert.match(worker, /error instanceof PurchasePaymentConflictError[\s\S]*?HttpError\(409, "purchase_payment_conflict"/u);
  assert.match(previewServer, /sendJson\(response, 409,[\s\S]*?purchase_payment_conflict/u);
});

test("Worker exposes authenticated supplier, purchase and inventory intelligence endpoints", () => {
  for (const route of [
    "/api/admin/suppliers",
    "/api/admin/purchases",
    "/api/admin/inventory/intelligence",
    "purchasePaymentMatch",
    "purchaseReceiveMatch",
    "supplierProfileMatch"
  ]) assert.ok(worker.includes(route), "Worker route includes " + route);
  assert.match(worker, /application\.createPurchaseOrder/u);
  assert.match(worker, /application\.registerPurchasePayment/u);
  assert.match(worker, /application\.getInventoryIntelligence/u);
});

test("Purchase supplier selection synchronizes invoice currency and conversion preview", () => {
  assert.match(js, /function syncPurchaseSupplier\(\)/u);
  assert.match(js, /currency\.value=supplier\.currencyCode/u);
  assert.match(js, /currency\.disabled=true/u);
  assert.match(js, /syncPurchaseProductOptions\(\);\s*renderPurchaseCart\(\);/u);
  assert.match(js, /syncPurchaseSupplier\(\)/u);
});

test("Purchase conversion UI displays exchange rate and inventory base total", () => {
  assert.match(html, /id="purchase-fx-summary"/u);
  assert.match(html, /id="purchase-base-total"/u);
  assert.match(js, /purchaseConversion\(currency\)/u);
  assert.match(js, /convertPurchaseAmount\(total,String\(currency\)\.toUpperCase\(\)\)/u);
  assert.match(js, /lastPurchaseCurrency\|\|item\.currency/u);
  assert.match(js, /Configurá la tasa USD\/NIO en Ajustes/u);
});

test("Synthetic procurement audit covers stale supplier payment conflicts", async () => {
  const audit = await read("scripts/audit-admin-catalog-settings.mjs");
  assert.match(audit, /Stale supplier payment returns HTTP 409 without a second balance deduction or payment record/u);
  assert.match(audit, /staleStatus, 409/u);
  assert.match(audit, /paymentCount, 2/u);
});

test("Synthetic procurement audit exercises a cross-currency purchase without production writes", async () => {
  const audit = await read("scripts/audit-admin-catalog-settings.mjs");
  assert.match(audit, /__qa\/seed-procurement/u);
  assert.match(audit, /purchase-fx-summary/u);
  assert.match(audit, /purchase-base-total/u);
  assert.match(audit, /USD supplier invoice is preserved while C\$ base inventory cost/u);
  assert.match(previewServer, /__qa\/seed-procurement/u);
  assert.match(previewServer, /pathname === "\/api\/admin\/purchases"/u);
  assert.match(previewServer, /request\.method === "POST" && pathname === "\/api\/admin\/purchases"/u);
  assert.match(previewServer, /syntheticPurchaseReceiveMatch/u);
  assert.match(previewServer, /purchase\.status !== "reserved"/u);
  assert.match(previewServer, /status = "received"/u);
});

test("Admin includes supplier directory, purchase intake, supplier dossier and payment dialog", () => {
  for (const id of [
    "supplier-form", "suppliers-list", "purchase-form", "purchase-cart-items",
    "purchase-history-table", "purchase-payables-summary", "supplier-profile-dialog", "purchase-payment-dialog",
    "purchase-receive-dialog", "purchase-receive-form", "purchase-receive-date"
  ]) assert.ok(html.includes('id="' + id + '"'), "Admin includes " + id);
  assert.match(html, /Proveedores y compras/u);
  assert.match(html, /Registrar compra y entrada de stock/u);
  assert.match(html, /id="purchase-status"/u);
  assert.match(html, /id="purchase-initial-payment-kind"/u);
  assert.match(html, /id="purchase-payment-kind"/u);
  assert.match(js, /Apartada · pendiente de retiro/u);
  assert.match(js, /paymentKindLabels/u);
  assert.match(js, /data-purchase-receive/u);
  assert.match(js, /\/receive/u);
  assert.match(js, /Registrar recepción/u);
  assert.match(css, /purchase-history-actions/u);
  assert.match(previewServer, /status === "reserved"/u);
  assert.match(previewServer, /paymentKind/u);
});

test("Admin wires procurement operations and inventory intelligence without adding navigation tabs", () => {
  for (const route of [
    "/api/admin/suppliers", "/api/admin/purchases",
    "/api/admin/inventory/intelligence"
  ]) assert.ok(js.includes(route), "Admin calls " + route);
  assert.match(js, /refreshProcurement\(\)/u);
  assert.match(js, /refreshInventoryIntelligence\(\)/u);
  assert.match(html, /data-admin-nav="home"/u);
  assert.match(html, /data-admin-nav="catalog"/u);
  assert.match(html, /data-admin-nav="sales"/u);
  assert.match(html, /data-admin-nav="credits"/u);
  assert.match(html, /data-admin-nav="pdf"/u);
  assert.match(html, /data-admin-nav="settings"/u);
});

test("Mobile procurement controls remain compact and touch-friendly", () => {
  assert.match(css, /\.procurement-form input,[\s\S]*?min-height:42px/u);
  assert.match(css, /@media\(max-width:650px\)/u);
  assert.match(css, /\.supplier-list-actions button\{min-height:40px/u);
  assert.match(css, /\.purchase-add-action button\{width:100%;min-height:44px/u);
});

test("Mobile functional QA seeds the synthetic owner session before first Admin reads", async () => {
  const audit = await read("scripts/audit-admin-mobile-functional.mjs");
  assert.match(audit, /sessionStorage\.setItem\("jb_session_token", "synthetic-qa-session"\)/u);
  assert.match(audit, /initialSyntheticSession/u);
  assert.match(audit, /Synthetic owner session must exist before Admin makes authenticated supplier\/procurement reads/u);
});

test("Synthetic preview permits only no-data Admin GET fixtures without a session", async () => {
  const preview = await read("scripts/performance-preview-server.mjs");
  assert.match(preview, /function isSyntheticReadOnlyAdminRequest\(request, pathname\)/u);
  assert.match(preview, /if \(request\.method !== "GET"\) return false/u);
  for (const route of [
    "/api/admin/suppliers",
    "/api/admin/purchases",
    "/api/admin/inventory/intelligence",
    "/api/admin/finance/reconciliation",
  ]) {
    assert.ok(preview.includes('pathname === "' + route + '"'), "Read-only fixture includes " + route);
  }
  assert.match(preview, /!isSyntheticReadOnlyAdminRequest\(request, pathname\)/u);
  assert.match(preview, /if \(pathname\.startsWith\("\/api\/admin\/"\) &&\s*!isSyntheticAdminRequest\(request\)\s*&&\s*!isSyntheticReadOnlyAdminRequest/u);
  assert.match(preview, /if \(request\.method !== "GET"\) return false[\s\S]*?pathname === "\/api\/admin\/finance\/reconciliation"/u);
});

test("Synthetic performance preview server passes Node.js syntax validation", () => {
  const path = new URL("../scripts/performance-preview-server.mjs", import.meta.url);
  const result = spawnSync(process.execPath, ["--check", path.pathname], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout || "Preview server syntax check failed");
});

test("Admin assets and PWA shell cache are versioned for the new modules", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261202-hybrid-payments-v1/u);
  assert.match(html, /admin-v2\.js\?v=20261203-procurement-reservations-v2/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v62/u);
});
