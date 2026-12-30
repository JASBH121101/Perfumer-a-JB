import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const migration = await read("migrations/0009_suppliers_procurement.sql");
const currencyMigration = await read("migrations/0012_multicurrency_procurement.sql");
const provisionalPurchaseMigration = await read("migrations/0047_unlinked_purchase_order_items.sql");
const repository = (await Promise.all([
  "src/platform/postgres-catalog-repository.mjs",
  "src/platform/postgres-procurement-operations.mjs",
  "src/platform/postgres-inventory-operations.mjs",
  "src/platform/postgres-sales-operations.mjs",
  "src/platform/postgres-finance-operations.mjs",
].map(read))).join("\n");
const application = (await Promise.all([
  read("src/application/catalog-application.mjs"),
  read("src/application/catalog-application-procurement.mjs"),
])).join("\n");
const worker = await read("src/worker/index.mjs");
const html = await read("public/admin/index.html");
const js = await read("public/assets/admin-v2.js");
const supplierNavigation = await read("public/assets/admin-catalog-navigation.js");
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

test("Provisional procurement migration makes the purchase-item catalog link nullable", () => {
  assert.match(provisionalPurchaseMigration, /ALTER COLUMN product_id DROP NOT NULL/u);
  assert.match(provisionalPurchaseMigration, /reserved purchase line awaits catalog registration/u);
});

test("Purchase intake supports existing, provisional and mixed product lines", () => {
  assert.match(html, /id="purchase-line-mode"/u);
  assert.match(html, /id="purchase-new-product-name"/u);
  assert.match(html, /id="purchase-receive-items"/u);
  assert.match(js, /productId:product\?String\(product\.id\):null/u);
  assert.match(js, /productLinks:Array\.from/u);
  assert.match(application, /Los productos nuevos deben quedar pendientes de recepción/u);
  assert.match(application, /Antes de recibir, vinculá cada producto nuevo/u);
  assert.match(repository, /SET product_id = m\.product_id/u);
  assert.match(repository, /purchase_item_id text, product_id text, movement_id text/u);
});

test("Purchase intake atomically inserts lines, increases stock and appends an auditable movement", () => {
  assert.match(repository, /async function createPurchaseOrder\(order\)/u);
  assert.match(repository, /stock_quantity = p\.stock_quantity \+ i\.quantity/u);
  assert.match(repository, /purchase_cost_minor = x\.unit_cost_base_minor/u);
  assert.match(repository, /purchase_cost_currency_code = o\.base_currency_code/u);
  assert.match(repository, /base_currency_code, exchange_rate/u);
  assert.match(repository, /unit_cost_base_minor/u);
  assert.match(repository, /'purchase'/u);
  assert.match(repository, /quantity_before, quantity_after/u);
  assert.match(repository, /movement_id: item\.movementId/u);
  assert.match(repository, /product_id: item\.productId/u);
});

test("Supplier payments update the payable balance and retain a dated payment ledger", () => {
  assert.match(repository, /async function registerPurchasePayment\(orderId, payment\)/u);
  assert.match(repository, /paid_minor = paid_minor \+ \?, balance_minor = balance_minor - \?/u);
  assert.match(repository, /INSERT INTO purchase_order_payments/u);
  assert.match(application, /async registerPurchasePayment\(orderId, input\)/u);
  assert.match(application, /numeric > order\.balance/u);
});

test("Pending supplier debts are filtered in PostgreSQL and older purchases are fetched directly by ID", () => {
  assert.match(repository, /filters\.push\("po\.balance_minor > 0"\)/u);
  assert.match(repository, /filters\.push\("po\.id = \?"\)/u);
  assert.match(repository, /COALESCE\(po\.due_date, po\.purchased_at\)/u);
  assert.match(application, /repository\.listPurchases\(\{ purchaseId: id, limit: 1 \}\)/u);
  assert.match(worker, /url\.searchParams\.get\("pendingOnly"\)/u);
  assert.match(worker, /application\.listPurchases\(\{ supplierId, limit, pendingOnly \}\)/u);
});

test("Supplier pending navigation reuses the payment history view and server-side pending query", () => {
  assert.match(html, /data-supplier-open="pending"/u);
  assert.match(js, /api\("\/api\/admin\/purchases\?pendingOnly=true&limit=200"\)/u);
  assert.match(js, /purchaseHistoryMode==="pending"\?pendingPurchases:purchases/u);
  assert.match(js, /Registrar abono/u);
  assert.match(supplierNavigation, /action === "pending" \? "history" : action/u);
  assert.match(supplierNavigation, /jb:supplier-purchase-filter/u);
});

test("Inventory intelligence combines recent physical sales and excludes historical sales", () => {
  assert.match(repository, /async function getInventoryIntelligence/u);
  assert.match(repository, /o\.is_historical = 0/u);
  assert.match(repository, /units_30d/u);
  assert.match(repository, /coverageDays/u);
  assert.match(repository, /suggestedReorder/u);
  assert.ok(repository.includes("calculateInventoryReplenishment({ stock, unitsSold: units30d })"));
  assert.equal(repository.includes("Math.max(threshold * 2"), false);
  assert.match(repository, /reorderCoverageDays/u);
  assert.match(html, /Meta de 14 días con ventas de los últimos 30/u);
  assert.match(js, /Reposición · 14 días/u);
  assert.match(repository, /last_supplier_name/u);
});

test("Worker exposes authenticated supplier, purchase and inventory intelligence endpoints", () => {
  for (const route of [
    "/api/admin/suppliers",
    "/api/admin/purchases",
    "/api/admin/inventory/intelligence",
    "purchasePaymentMatch",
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

test("Purchase history displays the escaped supplier invoice/reference", () => {
  const purchases = js.slice(js.indexOf("function renderPurchases()"),js.indexOf("async function refreshProcurement()"));
  assert.match(purchases, /const invoiceReference=item\.invoiceNumber\?/u);
  assert.match(purchases, /purchase-invoice-number/u);
  assert.match(purchases, /escapeHtml\(item\.invoiceNumber\)/u);
  assert.match(purchases, /invoiceReference\+detail/u);
});

test("Purchase conversion UI displays exchange rate and inventory base total", () => {
  assert.match(html, /id="purchase-fx-summary"/u);
  assert.match(html, /id="purchase-base-total"/u);
  assert.match(js, /purchaseConversion\(currency\)/u);
  assert.match(js, /convertPurchaseAmount\(total,String\(currency\)\.toUpperCase\(\)\)/u);
  assert.match(js, /lastPurchaseCurrency\|\|item\.currency/u);
  assert.match(js, /Configurá la tasa \$\/C\$ en Ajustes/u);
});

test("Synthetic procurement audit exercises a cross-currency purchase without production writes", async () => {
  const audit = await read("scripts/audit-admin-catalog-settings.mjs");
  assert.match(audit, /__qa\/seed-procurement/u);
  assert.match(audit, /purchase-fx-summary/u);
  assert.match(audit, /purchase-base-total/u);
  assert.match(audit, /USD supplier invoice is preserved while C\$ base inventory cost/u);
  assert.match(previewServer, /__qa\/seed-procurement/u);
  assert.match(previewServer, /pathname === "\/api\/admin\/purchases"/u);
  assert.match(previewServer, /const pendingOnly = url\.searchParams\.get\("pendingOnly"\) === "true"/u);
  assert.match(previewServer, /request\.method === "POST" && pathname === "\/api\/admin\/purchases"/u);
  assert.match(audit, /data-supplier-open="pending"/u);
  assert.match(audit, /pendingBeforePayment\.purchases\.every\(item => Number\(item\.balance\) > 0\)/u);
  assert.match(serviceWorker, /cache\.delete\("\/assets\/admin-catalog-navigation\.js"\)/u);
});

test("Admin includes supplier directory, purchase intake, supplier dossier and payment dialog", () => {
  for (const id of [
    "supplier-form", "suppliers-list", "purchase-form", "purchase-cart-items",
    "purchase-history-table", "purchase-payables-summary", "supplier-profile-dialog", "purchase-payment-dialog"
  ]) assert.ok(html.includes('id="' + id + '"'), "Admin includes " + id);
  assert.match(html, /Proveedores y compras/u);
  assert.match(html, /Registrar compra y entrada de stock/u);
  assert.match(html, /Registrar compra \/ reabastecimiento/u);
  assert.match(html, /Cuentas pendientes/u);
});

test("Admin connects procurement to its logical route and keeps PDF under Catalog", () => {
  for (const route of [
    "/api/admin/suppliers", "/api/admin/purchases",
    "/api/admin/inventory/intelligence"
  ]) assert.ok(js.includes(route), "Admin calls " + route);
  assert.match(js, /refreshProcurement\(\)/u);
  assert.match(js, /refreshInventoryIntelligence\(\)/u);
  for (const route of ["home","catalog","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security"]) {
    assert.match(html, new RegExp('data-admin-nav="' + route + '"'));
  }
  assert.match(html, /data-catalog-open="pdf"/u);
  assert.doesNotMatch(html.slice(html.indexOf('<nav id="admin-nav"'),html.indexOf("</nav>")),/data-admin-nav="pdf"/u);
});

test("Purchases route splits inventory reads from supplier and payable permissions", async () => {
  const staff = await read("public/assets/admin-staff-management.js");
  const start = js.indexOf("async function refresh()");
  const end = js.indexOf("function supplierCurrencyOptions",start);
  const bootstrap = js.slice(start,end);
  const procurementStart = js.indexOf("async function refreshProcurement()");
  const procurementEnd = js.indexOf("async function refreshInventoryIntelligence()",procurementStart);
  const procurementRefresh = js.slice(procurementStart,procurementEnd);
  assert.match(staff, /getAdminRouteAccess\(user\)/u);
  assert.match(staff, /canAccessAdminPanel\(routeAccess, panelKey\)/u);
  assert.match(staff, /dashboard\.dataset\.canReadProcurement = has\("procurement\.read"\)/u);
  assert.match(staff, /dashboard\.dataset\.canWriteProcurement = has\("procurement\.write"\)/u);
  assert.match(staff, /action === "pending" \? !canReadProcurement/u);
  assert.match(staff, /action === "history" \? !canReadInventory/u);
  assert.match(bootstrap, /initializeProcurement\(\)/u);
  assert.doesNotMatch(bootstrap, /refreshProcurement\(\)\.catch/u);
  assert.match(procurementRefresh, /canReadProcurement\?api\("\/api\/admin\/suppliers"\)/u);
  assert.match(procurementRefresh, /canReadInventory\?api\("\/api\/admin\/purchases\?limit=100"\)/u);
  assert.match(procurementRefresh, /canReadProcurement\?api\("\/api\/admin\/purchases\?pendingOnly=true&limit=200"\)/u);
  assert.match(js, /addEventListener\("jb:admin-route-change"[\s\S]*?event\.detail\?\.route==="purchases"\) loadForPurchasesRoute\(\)/u);
  assert.match(js, /const loadForPurchasesRoute[\s\S]*?dataset\.activeRoute==="purchases"[\s\S]*?refreshProcurement/u);
  const purchases = js.slice(js.indexOf("function renderPurchases()"),js.indexOf("async function refreshProcurement()"));
  assert.match(purchases, /canWriteInventory[\s\S]*?data-purchase-receive/u);
  assert.match(purchases, /canReadProcurement[\s\S]*?financialCells/u);
  assert.match(purchases, /canReadProcurement[\s\S]*?purchase-payment-open/u);
  assert.match(html, /data-admin-nav="purchases"/u);
});

test("Mobile procurement controls remain compact and touch-friendly", () => {
  assert.match(css, /\.procurement-form input,[\s\S]*?min-height:42px/u);
  assert.match(css, /@media\(max-width:650px\)/u);
  assert.match(css, /\.supplier-list-actions button\{min-height:40px/u);
  assert.match(css, /\.purchase-add-action button\{width:100%;min-height:44px/u);
});

test("Mobile functional QA starts unauthenticated and obtains its session through the Admin login form", async () => {
  const audit = await read("scripts/audit-admin-mobile-functional.mjs");
  assert.equal(audit.includes('sessionStorage.setItem("jb_session_token", "synthetic-qa-session")'), false);
  assert.ok(audit.includes("Wrong-Password-123!"));
  assert.ok(audit.includes('data-visibility-target="login-secret"'));
  assert.ok(audit.includes("Synthetic-Password-123!"));
  assert.ok(audit.includes("visible Admin login form before opening the dashboard"));
  assert.ok(audit.includes("Authenticated session survives reload and is revalidated through /api/auth/me"));
});

test("Synthetic preview permits only no-data Admin GET fixtures without a session", async () => {
  const preview = await read("scripts/performance-preview-server.mjs");
  assert.match(preview, /function isSyntheticReadOnlyAdminRequest\(request, pathname\)/u);
  assert.match(preview, /if \(request\.method !== "GET"\) return false/u);
  for (const route of [
    "/api/admin/analytics/dashboard",
    "/api/admin/suppliers",
    "/api/admin/purchases",
    "/api/admin/inventory/intelligence",
    "/api/admin/finance/reconciliation",
  ]) {
    assert.ok(preview.includes('pathname === "' + route + '"'), "Read-only fixture includes " + route);
  }
  assert.match(preview, /!isSyntheticReadOnlyAdminRequest\(request, pathname\)/u);
  assert.match(preview, /if \(pathname\.startsWith\("\/api\/admin\/"\) &&\s*!isSyntheticAdminRequest\(request\)\s*&&\s*!isSyntheticReadOnlyAdminRequest/u);
  assert.match(preview, /if \(request\.method !== "GET"\) return false[\s\S]*?pathname === "\/api\/admin\/analytics\/dashboard"/u);
  assert.match(preview, /if \(pathname === "\/api\/admin\/analytics\/dashboard"\)[\s\S]*?dashboard: \{/u);
  assert.match(preview, /whatsappClicks: 0/u);
  assert.match(preview, /key: "whatsappClicks", label: "Clics a WhatsApp"/u);
  assert.doesNotMatch(preview, /whatsappInquiries|Consultas por WhatsApp/u);
  for (const privacyFlag of ["storesIpAddresses: false", "storesRawUserAgents: false", "storesFullReferrerUrls: false", "usesPreciseGps: false"]) {
    assert.ok(preview.includes(privacyFlag), "Synthetic analytics fixture preserves privacy flag " + privacyFlag);
  }
});

test("Synthetic performance preview server passes Node.js syntax validation", () => {
  const path = new URL("../scripts/performance-preview-server.mjs", import.meta.url);
  const result = spawnSync(process.execPath, ["--check", path.pathname], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout || "Preview server syntax check failed");
});

test("Admin assets and PWA shell cache are versioned for the new modules", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(html, /admin-v2\.js\?[^"]*forms=20261218-unified-v1/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v123/u);
});


test("Synthetic catalog settings audit enters receipt dates through visible segments", async () => {
  const audit = await read("scripts/audit-admin-catalog-settings.mjs");
  assert.match(audit, /const fillDateSegments = async \(scope, selector, value\)/u);
  assert.match(audit, /fillDateSegments\(page, "#purchase-receive-date", receiptDateInput\)/u);
  assert.doesNotMatch(audit, /page\.locator\("#purchase-receive-date"\)\.fill/u);
});
