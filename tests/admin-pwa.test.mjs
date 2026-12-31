import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../public/manifest-admin.json", import.meta.url), "utf8"));
const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminJs = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const catalogPdf = await readFile(new URL("../public/assets/catalog-pdf.js", import.meta.url), "utf8");
const adminPushJs = await readFile(new URL("../public/assets/admin-push-notifications.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const installScript = await readFile(new URL("../public/assets/admin-pwa-install.js", import.meta.url), "utf8");
const offlineHtml = await readFile(new URL("../public/admin/offline.html", import.meta.url), "utf8");
const pwaAudit = await readFile(new URL("../scripts/audit-admin-pwa.mjs", import.meta.url), "utf8");
const appleTouchIcon = await readFile(new URL("../public/assets/pwa-admin-apple-touch-icon.png", import.meta.url));

test("Admin manifest defines a standalone application and app-scoped entry point", () => {
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/admin/?source=pwa");
  assert.equal(manifest.scope, "/admin/");
  assert.equal(manifest.name, "MAISON JB — Administración");
  assert.ok(manifest.icons.some(icon => icon.purpose === "any" && icon.type === "image/svg+xml"));
  assert.ok(manifest.icons.some(icon => icon.purpose === "maskable" && icon.type === "image/svg+xml"));
  assert.ok(manifest.icons.some(icon => icon.sizes === "192x192" && icon.type === "image/png" && icon.src.startsWith("data:image/png;base64,")));
  assert.ok(manifest.icons.some(icon => icon.sizes === "512x512" && icon.type === "image/png" && icon.src.startsWith("data:image/png;base64,")));
  assert.match(adminHtml, /<link rel="manifest" href="\.\.\/manifest-admin\.json">/);
  assert.match(adminHtml, /viewport-fit=cover/);
  assert.match(adminHtml, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(adminHtml, /apple-touch-icon" href="\.\.\/assets\/pwa-admin-apple-touch-icon\.png" sizes="180x180" type="image\/png"/);
});

test("iOS home-screen icon is a valid 180x180 PNG with standalone web-app metadata", () => {
  assert.equal(appleTouchIcon.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.equal(appleTouchIcon.readUInt32BE(16), 180);
  assert.equal(appleTouchIcon.readUInt32BE(20), 180);
  assert.match(adminHtml, /name="apple-mobile-web-app-capable" content="yes"/);
});

test("Service worker precaches only the static app shell and offline explanation", () => {
  assert.match(worker, /perfumeria-jb-admin-shell-v126/);
  assert.match(worker, /const OFFLINE_PAGE="\/admin\/offline\.html"/);
  assert.match(worker, /"\/manifest-admin\.json"/);
  assert.match(worker, /"\/assets\/admin-pwa-install\.js"/);
  assert.ok(worker.includes('"/assets/admin-push-notifications.js"'));
  assert.ok(worker.includes('"/assets/admin-push-notifications.css"'));
  assert.match(worker, /addEventListener\("push"/);
  assert.match(worker, /addEventListener\("notificationclick"/);
  assert.match(worker, /"\/assets\/admin-v2\.js"/);
  assert.ok(worker.includes('"/assets/admin-auth-watchdog.js"'));
  const staticAssets = worker.match(/const STATIC_ASSETS=\[([\s\S]*?)\];/)?.[1] ?? "";
  assert.ok(!staticAssets.includes('"/assets/admin-auth-ui.js"'));
  assert.ok(worker.includes('if(url.pathname==="/assets/admin-auth-ui.js")return;'));
  assert.ok(worker.includes('"/assets/admin-fragrance-assistant.mjs"'));
  assert.ok(worker.includes('"/assets/maison-jb-admin-compact.css"'));
  assert.ok(worker.includes('"/assets/jbae-research-cache.mjs"'));
  assert.match(worker, /"\/assets\/admin-session\.js"/);
  assert.match(worker, /"\/assets\/admin-date-format\.js"/);
  assert.ok(worker.includes('"/assets/inventory-metrics.js"'));
  assert.match(worker, /"\/assets\/catalog-transfer\.js"/);
  assert.match(worker, /"\/assets\/catalog-pdf\.js"/);
  assert.match(worker, /"\/assets\/catalog-publication\.js"/);
  assert.match(worker, /"\/assets\/catalog-share-qr\.js"/);
  assert.match(worker, /"\/assets\/qrcode-generator\.js"/);
  assert.match(worker, /"\/assets\/catalog-sharing\.css"/);
  assert.match(worker, /"\/assets\/campaign-templates\.js"/);
  assert.match(adminHtml, /admin-v2\.js\?[^"]*forms=20261218-unified-v1/u);
  assert.match(adminHtml, /jbae-indexeddb=20261217-b2-cache-v2/u);
  assert.match(adminHtml, /catalog-share-qr\.js\?v=20261203-treinta-catalog-v1/u);
  assert.match(adminHtml, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(adminJs, /catalog-pdf\.js\?v=20261222-audience-terminology-v1/u);
  assert.match(catalogPdf, /campaign-templates\.js\?v=20261216-maison-jb-flat-gold-v1/u);
  assert.ok(adminJs.includes("admin-session.js?v=20261122-remember-me-v2"));
  assert.match(worker, /"\/assets\/pwa-admin-apple-touch-icon\.png"/);
  assert.match(worker, /cache\.addAll\(STATIC_ASSETS\)/);
  assert.match(staticAssets, /"\/assets\/customer-loyalty\.css"/u);
  assert.match(staticAssets, /"\/assets\/customer-loyalty\.mjs"/u);
  assert.match(worker, /self\.skipWaiting\(\)/);
  assert.match(worker, /self\.clients\.claim\(\)/);
});

test("Service worker never caches API responses or authenticated Admin HTML", () => {
  assert.match(worker, /request\.method!=="GET"\|\|url\.origin!==self\.location\.origin/);
  assert.match(worker, /if\(url\.pathname\.startsWith\("\/api\/"\)\)return/);
  assert.match(worker, /Keep the authenticated Admin document network-only/);
  assert.match(worker, /fetch\(request\)\.catch\(async\(\)=>/);
  assert.doesNotMatch(worker, /cache\.put\(request,\s*response\.clone\(\)\)\s*;?\s*\}\s*\);[\s\S]*?url\.pathname\.startsWith\("\/api/);
});

test("Offline fallback is static, private-data-free and offers a retry path", () => {
  assert.match(offlineHtml, /data-offline-state="true"/);
  assert.match(offlineHtml, /Necesitás conexión para continuar/);
  assert.match(offlineHtml, /no guarda sesiones ni respuestas de la API/);
  assert.match(offlineHtml, /href="\.\//);
  assert.doesNotMatch(offlineHtml, /<script\b/i);
  assert.doesNotMatch(offlineHtml, /input\b|password|token|bootstrap-data/i);
});

test("Install UI supports the current Web Install API and the beforeinstallprompt fallback", () => {
  assert.match(adminHtml, /data-admin-pwa-install/);
  assert.match(adminHtml, /data-admin-pwa-status/);
  assert.match(adminHtml, /data-admin-pwa-ios-help/);
  assert.match(installScript, /Navigator\.prototype\.install/);
  assert.match(installScript, /navigator\.install\(\)/);
  assert.match(installScript, /beforeinstallprompt/);
  assert.match(installScript, /appinstalled/);
  assert.match(installScript, /display-mode: standalone/);
  assert.match(installScript, /navigator\.standalone/);
});

test("Service worker registration uses an explicit Admin-only absolute scope", () => {
  assert.match(installScript, /navigator\.serviceWorker\.register\(\"\/admin\/sw\.js\",\{scope:\"\/admin\/\",updateViaCache:\"none\"\}\)/);
  assert.match(installScript, /registration\.update\(\)/,
    "Admin checks for an updated PWA worker when opened");
  assert.match(installScript, /controllerchange/);
  assert.match(installScript, /window\.location\.reload\(\)/,
    "An already-open PWA reloads once after the new worker takes control");
  assert.match(manifest.start_url, /^\/admin\//);
  assert.equal(manifest.scope, "/admin/");
});

test("Install UI communicates dismissed and failed native prompt states", () => {
  assert.match(installScript, /La instalación no se completó/);
  assert.match(installScript, /La instalación fue cancelada/);
  assert.match(installScript, /No se pudo iniciar la instalación/);
  assert.match(installScript, /removeAttribute\("aria-disabled"\)/);
});


test("PWA audit contract checks the product editor is suspended during inline review", () => {
  assert.match(pwaAudit, /Product editor must be suspended while its full-page review is active/u);
});

test("Admin PWA keeps a usable login surface visible while session discovery is pending", () => {
  assert.match(adminHtml, /<section id="login-panel" class="login-panel">/u);
  assert.doesNotMatch(adminHtml, /<section id="login-panel" class="login-panel" hidden>/u);
  assert.match(adminHtml, /Preparando el acceso seguro/u);
  assert.ok(adminHtml.includes("admin-auth-watchdog.js"));
  assert.match(adminJs, /const existingToken = readAdminSessionToken\(\);/u);
  assert.match(adminJs, /timeoutMs: 10000/u);
  assert.match(adminJs, /new AbortController\(\)/u);
  assert.match(adminJs, /no respondió en /u);
});


test("Modern install audit emulates a fresh, non-standalone browser deterministically", () => {
  assert.ok(pwaAudit.includes('Object.defineProperty(window,"matchMedia"'));
  assert.ok(pwaAudit.includes('Object.defineProperty(window.navigator,"standalone",{configurable:true,value:false})'));
  assert.ok(pwaAudit.includes('Object.defineProperty(window.navigator,"install",{configurable:true,value:install})'));
  assert.ok(pwaAudit.includes("Modern install test environment is not a fresh installable browser"));
  assert.ok(pwaAudit.includes('modernPage.locator("#login-panel").waitFor({state:"visible",timeout:10000})'));
  assert.ok(pwaAudit.includes('sessionStorage.getItem("jb_session_token")'));
  assert.ok(pwaAudit.includes("Modern install flow authenticates through the visible login form"));
});


test("Admin PWA notification center is mounted with per-device Push controls", () => {
  assert.match(adminHtml, /admin-push-notifications\.css\?v=20261227-admin-push-v2/u);
  assert.match(adminHtml, /admin-push-notifications\.js\?v=20261227-admin-push-v2/u);
  assert.match(adminPushJs, /data-admin-notifications-open/u);
  assert.match(adminPushJs, /data-admin-push-enable/u);
  assert.match(adminPushJs, /data-admin-push-test/u);
  assert.match(adminPushJs, /data-admin-push-disable/u);
  assert.match(adminPushJs, /Las alertas no muestran datos privados/u);
});

test("Admin Push stylesheet and controller use the same release cache key", () => {
  const cssVersion = adminHtml.match(/admin-push-notifications\.css\?v=([^"]+)/u)?.[1];
  const jsVersion = adminHtml.match(/admin-push-notifications\.js\?v=([^"]+)/u)?.[1];
  assert.equal(cssVersion, "20261227-admin-push-v2");
  assert.equal(jsVersion, cssVersion, "Push stylesheet and controller must ship as one release");
  assert.match(worker, /const CACHE_NAME="perfumeria-jb-admin-shell-v126"/u);
  assert.doesNotMatch(worker, /const CACHE_NAME="perfumeria-jb-admin-shell-v121"/u);
});
