import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, js, css, serviceWorker, mobileAudit] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../scripts/audit-admin-mobile-functional.mjs", import.meta.url), "utf8"),
]);

test("Block 1 presents Catalog as a compact operation menu instead of expanding every tool", () => {
  const start = html.indexOf('<section id="admin-panel-catalog"');
  const end = html.indexOf('<section id="admin-panel-settings"', start);
  assert.ok(start >= 0 && end > start, "Catalog module exists");
  const catalog = html.slice(start, end);
  for (const label of [
    "Productos",
    "Nuevo producto",
    "Registrar venta / reventa",
    "Categorías",
    "Proveedores",
    "Registrar compra",
    "Historial de compras",
  ]) assert.ok(catalog.includes(label), "Catalog operation is present: " + label);
  for (const id of [
    "catalog-workspace-products",
    "catalog-workspace-categories",
    "catalog-workspace-suppliers",
    "catalog-workspace-purchase",
    "catalog-workspace-history",
  ]) assert.match(catalog, new RegExp('id="' + id + '"[^>]*hidden', "u"), id + " starts closed");
  assert.match(catalog, /id="new-product"[^>]*aria-controls="product-editor"/u);
  assert.match(catalog, /data-admin-nav="sales" data-open-sale-form/u);
});

test("Block 1 preserves every existing Catalog form, table and operational hook", () => {
  for (const id of [
    "products-table", "product-search", "product-stock-filter", "product-status-filter", "product-sort",
    "category-form", "category-list", "supplier-form", "suppliers-list", "purchase-form",
    "purchase-cart-items", "purchase-history-table", "supplier-profile-dialog", "purchase-payment-dialog",
  ]) assert.ok(html.includes('id="' + id + '"'), "Existing Catalog control remains: " + id);
  assert.match(js, /function initializeProcurement\(\)/u);
  assert.match(js, /function renderProducts\(\)/u);
  assert.match(js, /function initializeCatalogWorkspaces\(\)/u);
});

test("Block 1 opens one requested workspace and returns to the operation menu", () => {
  assert.match(js, /menu\.addEventListener\("click",[\s\S]*?openPanel\(trigger\.dataset\.catalogWorkspaceOpen, trigger\)/u);
  assert.match(js, /const hidePanels = \(\) => \{[\s\S]*?Object\.values\(panels\)\.forEach/u);
  assert.match(js, /catalog\.addEventListener\("click",[\s\S]*?returnToMenu\(\{ restoreFocus: true \}\)/u);
  assert.match(js, /dashboard\?\.addEventListener\("click",[\s\S]*?closest\("\[data-admin-nav\]"\)[\s\S]*?returnToMenu\(\)/u);
  assert.match(js, /dashboard\?\.addEventListener\("jb:admin-module-change"/u);
  assert.match(js, /aria-expanded", "true"/u);
});

test("Block 1 workspace tiles remain compact and responsive on tablet and phone", () => {
  assert.match(css, /\.catalog-workspace-menu\s*\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/u);
  assert.match(css, /@media\(max-width:900px\)\s*\{[\s\S]*?\.catalog-workspace-menu\s*\{[^}]*repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(css, /\.catalog-workspace-panel\[hidden\][\s\S]*?\{[^}]*display:none!important/u);
});

test("Block 2 applies border-box sizing and bounded widths to all Admin form controls", () => {
  const block = css.slice(css.lastIndexOf("/* Blocks 1–2 — modular catalog workspaces"));
  assert.match(block, /\.admin-body,\s*\.admin-body \*,\s*\.admin-body \*::before,\s*\.admin-body \*::after\s*\{\s*box-sizing:border-box/u);
  assert.match(block, /\.admin-body form input:not\(\[type=checkbox\]\)[\s\S]*?width:100%[\s\S]*?min-width:0[\s\S]*?max-width:100%/u);
  assert.match(block, /\.admin-body form textarea\s*\{[^}]*resize:vertical/u);
  assert.match(block, /\.admin-body #product-editor \.product-form-scroll\s*\{[^}]*width:100%/u);
});

test("Block 2 keeps Android visual-viewport handling and independently scrollable product fields", () => {
  assert.match(css, /--admin-visual-viewport-height/u);
  assert.match(js, /window\.visualViewport\?\.addEventListener\("resize",syncAdminVisualViewport/u);
  assert.match(js, /function alignFocusedProductEditorField\(/u);
  assert.match(css, /#product-editor \.product-form-scroll\s*\{[\s\S]*?overflow:auto/u);
  assert.match(css, /#product-editor \.product-form-actions\s*\{[\s\S]*?flex:0 0 auto/u);
});


test("Mobile Admin audit follows the modular Catalog navigation before touching hidden controls", () => {
  assert.match(mobileAudit, /catalog-workspace-menu \[data-catalog-workspace-open="products"\]/u);
  assert.match(mobileAudit, /catalog-workspace-menu \[data-catalog-workspace-open="categories"\]/u);
  assert.match(mobileAudit, /catalog-workspace-products.{0,120}waitFor\(\{state:"visible"/u);
  assert.match(mobileAudit, /catalog-workspace-categories.{0,120}waitFor\(\{state:"visible"/u);
});

test("Block 1–2 versioned assets and Admin shell cache are refreshed", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261130-admin-workspaces-forms-v1/u);
  assert.match(html, /admin-v2\.js\?v=20261130-admin-workspaces-forms-v1/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v43/u);
  assert.match(serviceWorker, /filter\(key=>key\.startsWith\("perfumeria-jb-admin-shell-"\)&&key!==CACHE_NAME\)/u);
});
