import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [adminCss, feedback, feedbackCss, security, promotions, html, serviceWorker, catalogSettingsAudit, adminJs, mobilePwaCss, responsiveAudit] = await Promise.all([
  readFile(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-feedback.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-feedback.css", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-security-management.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-promotions.js", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../scripts/audit-admin-catalog-settings.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8"),
]);

test("Mobile product catalogue overrides the later 590px desktop minimum width", () => {
  const desktopWidth = adminCss.lastIndexOf("#admin-panel-catalog .products-compact-table{min-width:590px}");
  const mobileGuard = adminCss.lastIndexOf("#admin-panel-catalog .products-table-wrap .products-compact-table {");
  assert.ok(desktopWidth >= 0, "desktop table width remains explicit");
  assert.ok(mobileGuard > desktopWidth, "mobile override must follow the desktop width declaration");
  const mobileBlock = adminCss.slice(mobileGuard, adminCss.indexOf("\n  }", mobileGuard) + 4);
  assert.match(mobileBlock, /min-width:\s*0\s*!important/u);
  assert.match(adminCss.slice(mobileGuard), /grid-template-areas:\s*"product product"\s*"price status"\s*"stock stock"\s*"actions actions"/u);
});

test("Admin success and error toasts both fade after 4.5 seconds", () => {
  assert.equal((feedback.match(/setTimeout\(\(\) => removeToast\(record\), 4500\)/gu) || []).length, 2);
  assert.doesNotMatch(feedback, /type === "error" \? 9000 : 5600/u);
});

test("Security audit and backups load only when the security section is opened", () => {
  assert.doesNotMatch(security, /if \(allowed\) void loadSecurityData\(\)/u);
  assert.match(security, /event\.detail\?\.module === "security"[\s\S]*?loadSecurityData\(\)/u);
  assert.match(security, /Promise\.allSettled\(/u);
  assert.match(security, /No se pudo cargar la bitácora:/u);
  assert.match(security, /No se pudieron cargar los respaldos:/u);
});

test("Promotion target selector explains when there are no active categories or products", () => {
  assert.match(promotions, /No hay categorías activas/u);
  assert.match(promotions, /No hay productos disponibles/u);
  assert.match(promotions, /select\.disabled = entries\.length === 0/u);
});

test("Admin asset URLs and PWA cache namespace refresh the audited modules", () => {
  assert.match(html, /maison-jb-admin-compact\.css\?v=20261231-integral-mobile-layout-v1/u);
  assert.match(html, /admin-feedback\.js\?v=20261231-feedback-45s-v1/u);
  assert.match(html, /admin-security-management\.js\?v=20261231-security-lazy-independent-v1/u);
  assert.match(html, /admin-promotions\.js\?v=20261231-promotion-empty-state-v1/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v126/u);
  for (const file of ["admin-security-management.js", "admin-feedback.js", "admin-promotions.js"]) {
    assert.ok(serviceWorker.includes('cache.delete("/assets/' + file + '")'), "stale PWA module is removed: " + file);
  }
});

test("Mobile catalog filters no longer stick over the product actions", () => {
  const stickyRule = adminCss.lastIndexOf("#admin-panel-catalog .product-list-toolbar--compact{position:sticky");
  const mobileFix = adminCss.lastIndexOf("#admin-panel-catalog .product-list-toolbar--compact {");
  assert.ok(stickyRule >= 0, "desktop sticky toolbar styling remains available");
  assert.ok(mobileFix > stickyRule, "phone override comes after desktop styling");
  assert.match(adminCss.slice(mobileFix), /position:\s*static\s*!important/u);
});

test("Transient feedback cannot intercept taps outside its close control", () => {
  const toastRule = feedbackCss.match(/\.admin-feedback-toast\s*\{([^}]*)\}/su)?.[1] || "";
  const dismissRule = feedbackCss.match(/\.admin-feedback-toast-dismiss\s*\{([^}]*)\}/su)?.[1] || "";
  assert.match(toastRule, /pointer-events:\s*none/u);
  assert.doesNotMatch(toastRule, /pointer-events:\s*auto/u);
  assert.match(dismissRule, /pointer-events:\s*auto/u);
});

test("Catalog settings audit waits for the form's own successful confirmation", () => {
  assert.match(catalogSettingsAudit, /page\.waitForFunction\(\(\) => document\.querySelector\("#catalog-settings-message"\)\?\.textContent\?\.trim\(\) === "Configuración del catálogo guardada\."/u);
  assert.match(catalogSettingsAudit, /page\.locator\("#catalog-settings-message"\)\.waitFor\(\{ state: "visible"/u);
});

test("Mobile product filters expose and wire a close action inside the fixed filter panel", () => {
  assert.match(html, /data-close-product-filters/u);
  assert.match(adminCss, /\.product-advanced-filters__close\s*\{/u);
  assert.match(adminJs, /\$\("#admin-panel-catalog"\)\?\.addEventListener\("click"/u);
  assert.match(adminJs, /closeButton\.closest\("details\.product-advanced-filters"\)/u);
});

test("Admin modules scroll below the sticky mobile header", () => {
  assert.match(mobilePwaCss, /\.admin-body \.admin-module\s*\{scroll-margin-top:\s*calc\(66px \+ 16px\);\}/u);
  assert.match(html, /admin-mobile-pwa\.css\?[^"]*module-scroll-offset=20261231-v1/u);
});

test("Catalog category audit uses Organization and then returns to Catalog for product checks", () => {
  assert.match(catalogSettingsAudit, /clickAdminNavigation\("organization", page\)[\s\S]*?#category-form/u);
  assert.match(catalogSettingsAudit, /clickAdminNavigation\("catalog", page\)[\s\S]*?#new-product/u);
  assert.match(catalogSettingsAudit, /closest\("\[data-admin-panel\]"\)\?\.dataset\.adminPanel/u);
});

test("Responsive audit closes the mobile navigation drawer and taps the catalog back control in a safe viewport", () => {
  assert.match(responsiveAudit, /!document\.body\.classList\.contains\("admin-nav-open"\)/u);
  assert.match(responsiveAudit, /scrollIntoView\(\{[\s\S]*?block:"center"/u);
  assert.match(responsiveAudit, /await catalogBackButton\.click\(\)/u);
});
