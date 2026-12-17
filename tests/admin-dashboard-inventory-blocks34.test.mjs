import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const js = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Block 3 keeps priority KPIs and stock alerts visible while collapsing secondary analysis", () => {
  const homeStart=html.indexOf('<section id="admin-panel-home"');
  const catalogStart=html.indexOf('<section id="admin-panel-catalog"',homeStart);
  const home=html.slice(homeStart,catalogStart);
  for (const id of ["stat-products","stat-published","stat-drafts","inventory-stock-alerts","inventory-summary-cards","inventory-type-chart","inventory-capital-chart","inventory-audience-chart","stock-movements-table"]) {
    assert.ok(home.includes('id="' + id + '"'), "Dashboard data remains present: " + id);
  }
  assert.match(home, /id="inventory-insights" class="admin-card admin-home-insights" hidden/u);
  assert.match(home, /id="stock-movement-details" class="admin-card stock-movement-history" hidden/u);
  assert.doesNotMatch(home, /<details[^>]*\sopen(?:\s|>)/u, "Secondary dashboard sections are collapsed by default");
  assert.match(home, /id="inventory-stock-alerts-title"/u);
});

test("Block 3 keeps the financial inventory value visible at zero and hides it without finance permission", () => {
  assert.match(html, /class="admin-card inventory-dashboard"[^>]*data-financial-only hidden/u);
  assert.match(js, /const card=host\.closest\("\.inventory-dashboard"\)/u);
  assert.match(js, /if\(!canReadFinancialData\)\{host\.innerHTML="";if\(card\)card\.hidden=true;return;\}/u);
  assert.match(js, /if\(card\)card\.hidden=false/u);
  assert.match(js, /host\.closest\("\.inventory-type-card"\)/u);
  assert.match(js, /host\.closest\("\.inventory-audience-card"\)/u);
  assert.match(js, /host\.closest\("\.inventory-capital-card"\)/u);
  assert.match(js, /Valor actual del inventario/u);
  assert.match(js, /group\.unvaluedProducts\.map\(item=>escapeHtml\(item\.name\)/u);
  assert.match(js, /details\.hidden=entries\.length===0/u);
  assert.match(js, /syncDashboardInsightsVisibility\(\)/u);
  assert.match(css, /\.admin-home-details-summary/u);
  assert.match(css, /\.inventory-dashboard\[hidden\][\s\S]*?display:none!important/u);
});

test("Block 4 exposes local product search, stock/publication filters and practical sorting", () => {
  const start=html.indexOf('<div class="product-list-toolbar"');
  const end=html.indexOf('id="product-list-summary"',start);
  const toolbar=html.slice(start,end);
  for (const id of ["product-search","product-stock-filter","product-status-filter","product-sort"]) {
    assert.ok(toolbar.includes('id="' + id + '"'), "Product toolbar keeps " + id);
  }
  assert.match(toolbar, /value="available"/u);
  assert.match(toolbar, /value="low"/u);
  assert.match(toolbar, /value="out"/u);
  assert.match(toolbar, /value="published"/u);
  assert.match(toolbar, /value="draft"/u);
  assert.match(html, /id="product-list-summary"/u);
  assert.match(js, /function getVisibleProducts\(\)/u);
  assert.match(js, /function normalizeProductSearch\(/u);
  assert.match(js, /getProductTypeLabel\(product\.productType\)/u);
  assert.match(js, /control\.addEventListener\(selector==="#product-search"\?"input":"change",renderProducts\)/u);
});

test("Block 4 uses the configured low-stock threshold and keeps currency-aware economics untouched", () => {
  assert.match(js, /data\.settings\?\.stockLowThreshold/u);
  assert.match(js, /stockFilter==="available"&&stock<=0/u);
  assert.match(js, /stockFilter==="low"&&\(stock<=0\|\|stock>threshold\)/u);
  assert.match(js, /getProductUnitEconomics\(product\)/u);
  assert.match(js, /formatPrices\(product\)/u);
  assert.match(js, /getVisibleProducts\(\)/u);
  assert.match(js, /No hay productos que coincidan con esos filtros/u);
  assert.match(js, /data-edit=/u);
  assert.match(js, /data-delete=/u);
});

test("Blocks 3 and 4 compact details, search controls and product identity on mobile", () => {
  const block=css.slice(css.lastIndexOf("/* Block 3 — dashboard hierarchy"));
  assert.ok(block.length>0);
  assert.match(block, /\.admin-home-chart-grid\s*\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(block, /\.product-list-toolbar\s*\{[\s\S]*?grid-template-columns:minmax\(180px,1.8fr\)/u);
  assert.match(block, /\.product-list-thumbnail/u);
  assert.match(block, /\.product-stock-state\.is-out/u);
  assert.match(block, /@media\(max-width:650px\)/u);
  assert.match(block, /@media\(max-width:380px\)/u);
});

test("Admin asset URLs and PWA shell cache point to the new dashboard/inventory block", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(html, /admin-v2\.js\?v=20261216-multi-occasion-picker-v1&jbae-autofill=20261217-research-evidence-v1&jbae-local-cache=20261217-b2-local-cache-v1&product-photo-roles=20261214-v1&saved-photo-review=20261213-v5/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v104/u);
});

test("Block 4 keeps all product search and filter controls at touch-friendly height", () => {
  const block=css.slice(css.lastIndexOf("/* Block 3 — dashboard hierarchy"));
  assert.match(block, /\.product-list-toolbar input,[\s\S]*?min-height:44px/u);
  assert.match(block, /\.product-list-toolbar input:focus-visible,[\s\S]*?outline:2px solid/u);
});
