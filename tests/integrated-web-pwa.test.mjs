import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const [
  adminHtml,
  adminJs,
  worker,
  adminAuth,
  application,
  repository,
  stockMigration,
  costMigration,
  catalogSettingsDomain,
  transfer,
  serviceWorker,
  adminSession,
  migration,
  pwaInstall,
  manifestText,
  offlineHtml,
  pwaAudit,
  mobileAudit,
] = await Promise.all([
  read("public/admin/index.html"),
  read("public/assets/admin-v2.js"),
  read("src/worker/index.mjs"),
  read("src/platform/admin-auth.mjs"),
  read("src/application/catalog-application.mjs"),
  Promise.all([
    "src/platform/postgres-catalog-repository.mjs",
    "src/platform/postgres-catalog-mappers.mjs",
    "src/platform/postgres-catalog-operations.mjs",
    "src/platform/postgres-sales-operations.mjs",
    "src/platform/postgres-finance-operations.mjs",
    "src/platform/postgres-procurement-operations.mjs",
    "src/platform/postgres-inventory-operations.mjs",
  ].map(read)).then(parts => parts.join("\\n")),
  read("migrations/0004_inventory_stock_movements.sql"),
  read("migrations/0003_inventory_cost_and_stock.sql"),
  read("src/domain/catalog-settings.mjs"),
  read("public/assets/catalog-transfer.js"),
  read("public/admin/sw.js"),
  read("public/assets/admin-session.js"),
  read("migrations/0005_remembered_admin_sessions.sql"),
  read("public/assets/admin-pwa-install.js"),
  read("public/manifest-admin.json"),
  read("public/admin/offline.html"),
  read("scripts/audit-admin-pwa.mjs"),
  read("scripts/audit-admin-mobile-functional.mjs"),
]);

const manifest = JSON.parse(manifestText);

test("Block 1 + 2: Web Admin product create/edit/delete contract remains connected end to end", () => {
  assert.match(adminHtml, /id="new-product"/u);
  assert.match(adminHtml, /id="product-editor"[^>]*role="dialog"/u);
  assert.match(adminHtml, /id="product-form"/u);
  assert.match(adminHtml, /id="cancel-editor"/u);
  assert.match(worker, /async function handleAdmin\(request, url, application, database, now, env\)\s*\{\s*const session = await requireAdmin/u);
  assert.match(worker, /pathname === "\/api\/admin\/products" && request\.method === "POST"/u);
  assert.match(worker, /productMatch && request\.method === "PUT"/u);
  assert.match(worker, /productMatch && request\.method === "DELETE"/u);
  assert.match(application, /async createProduct\(input, options = \{\}\)/u);
  assert.match(application, /async updateProduct\(productId, input, options = \{\}\)/u);
  assert.match(application, /async deleteProduct\(productId\)/u);
  assert.match(mobileAudit, /newProductButton\.click\(\)/u);
  assert.match(mobileAudit, /Successful product creation must use the synthetic owner session/u);
  assert.match(mobileAudit, /Successful product update must use the synthetic owner session/u);
  assert.match(mobileAudit, /Successful product deletion must use the synthetic owner session/u);
});

test("Block 3: inventory, sales and stock movement ledger stay connected and atomic", () => {
  assert.match(costMigration, /stock_quantity/u);
  assert.match(costMigration, /purchase_cost_minor/u);
  assert.match(stockMigration, /CREATE TABLE IF NOT EXISTS inventory_stock_movements/u);
  for (const movementType of ["initial", "adjustment", "sale", "sale_reversal", "product_removed"]) {
    assert.ok(stockMigration.includes("'" + movementType + "'"), "Missing stock movement type " + movementType);
  }
  assert.match(repository, /INSERT INTO inventory_stock_movements/u);
  assert.match(repository, /WITH updated AS/u);
  assert.match(repository, /'sale_reversal'/u);
  assert.match(repository, /async function listStockMovements/u);
  assert.match(repository, /async function deleteSale\(saleId\)/u);
  assert.match(application, /async createSale\(input\)/u);
  assert.match(application, /async deleteSale\(saleId\)/u);
  assert.match(worker, /pathname === "\/api\/admin\/sales" && request\.method === "POST"/u);
  assert.match(worker, /pathname === "\/api\/admin\/stock-movements" && request\.method === "GET"/u);
  assert.match(adminHtml, /id="stock-movements-table"/u);
});

test("Block 4: catalog preferences and storefront settings are part of the same Admin contract", () => {
  assert.match(adminHtml, /id="catalog-settings-form"/u);
  assert.match(adminHtml, /id="catalog-primary-currency"/u);
  assert.match(adminHtml, /id="catalog-photos-enabled"/u);
  assert.match(adminHtml, /id="inventory-low-stock-threshold"/u);
  assert.match(catalogSettingsDomain, /primaryCurrency/u);
  assert.match(catalogSettingsDomain, /photosEnabled/u);
  assert.match(catalogSettingsDomain, /stockLowThreshold/u);
  assert.match(repository, /stockLowThreshold/u);
  assert.match(application, /async updateCatalogSettings\(input\)/u);
  assert.match(worker, /pathname === "\/api\/admin\/catalog-settings" && request\.method === "PUT"/u);
  assert.match(adminJs, /catalog-settings-form/u);
});

test("Block 5: PDF and full-fidelity JSON/CSV transfer use one shared browser contract", () => {
  assert.match(adminHtml, /id="preview-pdf"/u);
  assert.match(adminHtml, /id="export-pdf"/u);
  assert.match(adminHtml, /id="export-json"/u);
  assert.match(adminHtml, /id="export-csv"/u);
  assert.match(adminHtml, /id="verify-catalog-backup"/u);
  assert.match(adminJs, /loadCatalogPdfModule/u);
  assert.match(adminJs, /loadCatalogTransferModule/u);
  for (const exportName of ["exportCatalogJSON", "exportProductsCSV", "importCatalogJSON", "importProductsCSV"]) {
    assert.ok(transfer.includes("export function " + exportName), "Missing shared transfer API " + exportName);
  }
  assert.match(transfer, /pricesJson/u);
  assert.match(transfer, /purchaseCostCurrencyCode/u);
  assert.match(transfer, /stockQuantity/u);
  assert.match(transfer, /imagesJson/u);
});

test("Admin sessions enforce a ten-minute server-side idle timeout while supporting local remembered tokens", () => {
  assert.ok(adminHtml.includes('id="login-remember-me"'));
  assert.ok(adminHtml.includes('id="remember-session-setting"'));
  assert.ok(adminHtml.includes("10 minutos sin actividad"));
  assert.ok(adminHtml.includes('id="passkey-login-button"'));
  assert.ok(adminHtml.includes('id="passkey-register-button"'));
  assert.ok(adminJs.includes("isAdminSessionRemembered"));
  assert.ok(adminJs.includes("switchAdminSessionPersistence(token, enabled)"));
  assert.ok(adminJs.includes("/api/auth/remember"));
  assert.ok(adminAuth.includes("export const SESSION_TTL_SECONDS = 10 * 60;"));
  assert.ok(adminAuth.includes("s.last_seen_at > ?"));
  assert.ok(adminAuth.includes("const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();"));
  assert.ok(!adminAuth.includes("persistent ? null :"));
  assert.ok(worker.includes("updateAdminSessionPersistence(database, current.tokenHash, body.rememberMe, now)"));
  assert.ok(worker.includes("/api/auth/activity"));
  assert.ok(worker.includes("touchAdminSession(database, current.tokenHash, now)"));
  assert.ok(worker.includes("verifyAdminPasskeyAuthentication"));
  assert.ok(adminSession.includes("jb_remember_admin_session"));
  assert.ok(adminSession.includes("jb_remembered_session_token"));
  assert.ok(adminSession.includes("sessionStorage"));
  assert.ok(adminSession.includes("localStorage"));
  assert.ok(adminSession.includes('SESSION_TOKEN_KEY = "jb_session_token"'));
  assert.ok(!/(?:PASSWORD|USERNAME)_KEY/u.test(adminSession));
  const rememberLoginStart = adminHtml.indexOf('id="login-remember-me"');
  const rememberLoginEnd = adminHtml.indexOf('<button class="button button-dark" type="submit">Iniciar sesión</button>', rememberLoginStart);
  const rememberLoginCopy = rememberLoginStart >= 0 && rememberLoginEnd >= 0
    ? adminHtml.slice(rememberLoginStart, rememberLoginEnd + '<button class="button button-dark" type="submit">Iniciar sesión</button>'.length)
    : "";
  assert.ok(rememberLoginCopy.includes("Recordar mi sesión en este dispositivo"));
  assert.ok(rememberLoginCopy.includes("10 minutos sin actividad"));
  assert.doesNotMatch(rememberLoginCopy, /30 días|12 horas/u);
  assert.ok(!adminAuth.includes("REMEMBERED_SESSION_TTL_SECONDS"));
  assert.match(migration, /DROP NOT NULL/u);
});

test("PWA security boundary: Admin scope, offline shell and authentication modules stay isolated", () => {
  assert.equal(manifest.scope, "/admin/");
  assert.equal(manifest.start_url, "/admin/?source=pwa");
  assert.match(pwaInstall, /register\("\/admin\/sw\.js",\{scope:"\/admin\/"\}\)/u);
  assert.ok(serviceWorker.includes('"/assets/admin-v2.js"'));
  assert.ok(serviceWorker.includes('"/assets/inventory-metrics.js"'));
  assert.ok(serviceWorker.includes('"/assets/admin-session.js"'));
  assert.ok(serviceWorker.includes('"/assets/admin-passkeys.js"'));
  assert.ok(serviceWorker.includes('"/assets/admin-inactivity.js"'));
  assert.ok(serviceWorker.includes('"/assets/catalog-transfer.js"'));
  assert.ok(serviceWorker.includes('if(url.pathname.startsWith("/api/"))return'));
  assert.ok(serviceWorker.includes("Keep the authenticated Admin document network-only"));
  assert.doesNotMatch(serviceWorker, /cache\.put\(request,[\s\S]{0,150}\/api\//u);
  assert.match(offlineHtml, /data-offline-state="true"/u);
  assert.match(offlineHtml, /no guarda sesiones ni respuestas de la API/u);
  assert.doesNotMatch(offlineHtml, /<script\b|password|sessionToken|bootstrap-data/iu);
  assert.match(pwaAudit, /Standalone PWA successfully creates a synthetic product/u);
  assert.match(pwaAudit, /Offline navigation serves static fallback only/u);
  assert.match(pwaAudit, /API is not served from offline cache/u);
});

test("All state-changing Admin routes require an owner session and same-origin protection", () => {
  const adminHandler = worker.slice(
    worker.indexOf("async function handleAdmin("),
    worker.indexOf("\nasync function handleRequest("),
  );
  assert.ok(adminHandler.length > 0, "Admin router must be locatable");
  assert.match(adminHandler, /const session = await requireAdmin\(request, database, now\)/u);
  for (const route of [
    'pathname === "/api/admin/catalog-settings" && request.method === "PUT"',
    'pathname === "/api/admin/storefront-settings" && request.method === "PUT"',
    'pathname === "/api/admin/products" && request.method === "POST"',
    'categoryDepartmentMatch && request.method === "PATCH"',
    'pathname === "/api/admin/sales" && request.method === "POST"',
  ]) {
    const index = adminHandler.indexOf(route);
    assert.ok(index >= 0, "Missing protected mutation route: " + route);
    const guard = adminHandler.indexOf("assertSameOrigin(request, url, env)", index);
    const nextRoute = adminHandler.indexOf("\n  if (", index + route.length);
    assert.ok(guard > index && (nextRoute < 0 || guard < nextRoute), "Mutation route must assert the allowed origin before writing: " + route);
  }
  assert.match(adminHandler, /departmentId must be a known department or null/u);
  assert.match(worker, /A valid owner session is required/u);
});



test("Block 4 stock alert module is connected to dashboard and cache version is updated", () => {
  assert.match(adminHtml, /id="inventory-stock-alerts"/u);
  assert.match(adminJs, /buildInventoryStockAlerts\(data\.products, data\.settings\?\.stockLowThreshold \?\? 3\)/u);
  assert.match(adminJs, /renderInventoryStockAlerts\(\)/u);
  assert.match(adminJs, /data\.settings\?\.stockLowThreshold \?\? 3/u);
  assert.match(adminHtml, /Alerta naranja de stock bajo/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v84/u);
});


test("Inventory audience chart uses catalog audience and the stock-weighted breakdown", () => {
  assert.match(adminHtml, /id="inventory-audience-chart"/u);
  assert.match(adminHtml, /Inventario por género/u);
  assert.match(adminJs, /buildInventoryAudienceBreakdown\(data\.products\)/u);
  assert.match(adminJs, /renderInventoryAudienceChart\(\)/u);
  assert.match(adminJs, /\["audience","Público objetivo","select",\["Mujer","Hombre","Unisex"\]\]/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v84/u);
});

test("Block 3 capital chart preserves currency separation and renders its investment breakdown", () => {
  assert.match(adminHtml, /id="inventory-capital-chart"/u);
  assert.match(adminJs, /buildInventoryCapitalByType\(data\.products\)/u);
  assert.match(adminJs, /renderInventoryCapitalChart\(\)/u);
  assert.match(adminJs, /formatMoney\(segment\.investment, group\.currency\)/u);
  assert.match(adminHtml, /Cada moneda se presenta por separado/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v84/u);
});
