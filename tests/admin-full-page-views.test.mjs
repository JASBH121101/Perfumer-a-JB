import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const [html, catalogNavigation, adminJs, styles, serviceWorker] = await Promise.all([
  read("public/admin/index.html"),
  read("public/assets/admin-catalog-navigation.js"),
  read("public/assets/admin-v2.js"),
  read("public/assets/admin-full-page-views.css"),
  read("public/admin/sw.js")
]);
test("Product creation and editing are a complete Catalog view, not a modal", () => {
  const start = html.indexOf('<section id="product-editor"');
  assert.ok(start >= 0);
  const opening = html.slice(start, html.indexOf(">", start) + 1);
  assert.match(opening, /data-catalog-view="product-editor"/u);
  assert.match(opening, /role="region"/u);
  assert.doesNotMatch(opening, /aria-modal|role="dialog"/u);
  assert.doesNotMatch(html, /aria-haspopup="dialog"/u);
  assert.match(html, /data-product-editor-back/u);
});
test("Catalog navigation mounts and routes the product editor as a first-class subview", () => {
  assert.match(catalogNavigation, /const productEditor = dashboard\?\.querySelector\("#product-editor"\)/u);
  assert.match(catalogNavigation, /catalog\.append\(productEditor\)/u);
  assert.match(catalogNavigation, /jb:admin-product-editor-open/u);
  assert.match(catalogNavigation, /jb:admin-product-editor-close/u);
  assert.match(catalogNavigation, /jb:admin-product-review-open/u);
  assert.match(catalogNavigation, /jb:admin-product-review-close/u);
  assert.match(catalogNavigation, /setCatalogView\("product-editor"\)/u);
  assert.match(catalogNavigation, /setCatalogView\("products"\)/u);
});
test("Editor opening and return preserve form lifecycle and history behavior", () => {
  assert.match(adminJs, /jb:admin-product-editor-open/u);
  assert.match(adminJs, /jb:admin-product-editor-close/u);
  assert.match(adminJs, /jb:admin-product-review-open/u);
  assert.match(adminJs, /jb:admin-product-review-close/u);
  assert.match(adminJs, /getClientRects\(\)\.length/u);
  assert.match(adminJs, /history\.pushState\(\{\.\.\.history\.state,jbProductEditor:true\}/u);
  assert.match(adminJs, /history\.back\(\)/u);
  assert.match(adminJs, /discardNewProductImages\(\)/u);
  assert.doesNotMatch(adminJs, /const focusable=\[\.\.\.editor\.querySelectorAll/u);
  const saveStart = adminJs.indexOf('if(!saveResult?.success)throw new Error("El servidor no confirmó el guardado del producto.");');
  const saveEnd = adminJs.indexOf('}catch(error){', saveStart);
  assert.ok(saveStart >= 0 && saveEnd > saveStart, "The successful product-save path must remain auditable.");
  const successfulSavePath = adminJs.slice(saveStart, saveEnd);
  assert.match(successfulSavePath, /\$\("#product-editor"\)\.hidden=true;\$\("#dashboard"\)\?\.dispatchEvent\(new CustomEvent\("jb:admin-product-editor-close"\)\)/u);
});
test("Product editor uses normal page flow on desktop and mobile", () => {
  assert.match(styles, /position: relative !important/u);
  assert.match(styles, /height: auto !important/u);
  assert.match(styles, /max-height: none !important/u);
  assert.match(styles, /overflow: visible !important/u);
  assert.match(styles, /product-form-actions[\s\S]*?position: static !important/u);
  assert.match(styles, /@media \(max-width: 650px\)/u);
  assert.match(styles, /#dashboard::after\s*\{[\s\S]*?display: none !important/u);
  assert.match(styles, /box-shadow: none !important/u);
  assert.match(adminJs, /function ensureProductEditorFocusedFieldVisible\(\)/u);
  assert.match(adminJs, /document\.scrollingElement\|\|document\.documentElement/u);
  assert.match(adminJs, /visualViewport\?\.addEventListener\("resize",scheduleProductEditorFocusViewportSync/u);
  assert.match(adminJs, /document\.addEventListener\("focusin"/u);
  assert.doesNotMatch(adminJs, /scroller\.scrollTop\s*[+]?=/u);
});
test("Auxiliary operational panels are page regions, not dialog overlays", () => {
  for (const id of ["operating-expense-payment-dialog","credit-payment-dialog","admin-record-review-dialog","customer-profile-dialog","pdf-design-dialog","supplier-profile-dialog","purchase-receive-dialog","purchase-payment-dialog"]) {
    const opening = html.match(new RegExp('<section id="' + id + '"[^>]*>', "u"))?.[0] || "";
    assert.ok(opening, "Missing operational view " + id);
    assert.match(opening, /role="region"/u);
    assert.doesNotMatch(opening, /aria-modal|role="dialog"/u);
  }
  assert.doesNotMatch(html, /<dialog\b|role="dialog"|aria-modal="true"/u);
  const review = html.match(/<section id="admin-record-review-dialog"[^>]*>/u)?.[0] || "";
  assert.match(review, /data-catalog-view="product-review"/u);
});
test("Back controls communicate navigation instead of closing floating windows", () => {
  for (const id of ["operating-expense-payment-close","credit-payment-close","customer-profile-close","pdf-design-cancel-top","supplier-profile-close","purchase-receive-close","purchase-payment-close","cancel-editor"]) assert.ok(html.includes('id="' + id + '"'));
  assert.match(html, /← Volver/u);
  assert.match(html, /Volver a productos/u);
});
test("Mobile quick-create audit follows full-page Catalog routing and restores Products on return", async () => {
  const mobileAudit = await read("scripts/audit-admin-mobile-functional.mjs");
  assert.match(mobileAudit, /quickCreateEditor\.getAttribute\("role"\),"region"/u);
  assert.match(mobileAudit, /data-catalog-view"\),"product-editor"/u);
  assert.match(mobileAudit, /catalog-products-view"\)\.isVisible\(\),false/u);
  assert.match(mobileAudit, /catalog-products-view"\)\.waitFor\(\{state:"visible",timeout:5000\}\)/u);
  const quickCreateStart = mobileAudit.indexOf('await page.locator("#admin-quick-new-product").click();');
  const quickCreateEnd = mobileAudit.indexOf('await page.waitForFunction(()=>document.querySelector(".admin-nav")', quickCreateStart);
  assert.ok(quickCreateStart >= 0 && quickCreateEnd > quickCreateStart, "The mobile quick-create route must be explicitly auditable.");
  const quickCreateFlow = mobileAudit.slice(quickCreateStart, quickCreateEnd);
  assert.ok(quickCreateFlow.indexOf('quickCreateEditor.waitFor({state:"visible"') < quickCreateFlow.indexOf('catalog-products-view").waitFor({state:"visible"'),
    "The dedicated editor page must open before Products is restored on Back.");
});

test("PWA offline shell precaches and refreshes the full-page stylesheet", () => {
  assert.match(html, /admin-full-page-views\.css\?v=20261225-full-page-views-v3/u);
  assert.match(serviceWorker, /"\/assets\/admin-full-page-views.css"/u);
  assert.match(serviceWorker, /cache\.delete\("\/assets\/admin-full-page-views.css"\)/u);
  assert.match(serviceWorker, /cache\.addAll\(STATIC_ASSETS\.filter\(asset=>asset!==analyticsAsset\)\)/u);
});
