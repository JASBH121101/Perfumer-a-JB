import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readShopifyCatalogRoute, buildShopifyCatalogUrl } from "../public/assets/shopify-catalog.mjs";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminCss = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const browserAudit = await readFile(new URL("../scripts/compare-browser-performance.mjs", import.meta.url), "utf8");

// The visibility setting is sourced from catalog settings and defaults to automatic.
test("Catalog type and commercial classification facets disappear when only one choice exists", () => {
  assert.match(store, /wrapper\.hidden = options\.length < requiredOptions/u);
  assert.match(store, /if \(options\.length < requiredOptions\) \{/u);
  assert.match(store, /const nextSegment = options\.length >= minimumOptions && isCurrentAvailable/u);
  assert.match(store, /const nextProductType = options\.length >= minimumOptions && options\.some/u);
  assert.match(store, /const productTypeSelectionCleared = renderProductTypeNavigation\(data\.productTypes \|\| \[\]\)/u);
  assert.match(store, /const classificationSelectionCleared = renderClassificationNavigation\(data\.classifications \|\| \[\]\)/u);
  assert.match(store, /const familySelectionCleared = renderFamilyNavigation\(data\.families \|\| \[\]\)/u);
  assert.match(store, /if \(productTypeSelectionCleared \|\| classificationSelectionCleared \|\| familySelectionCleared\)/u);
  assert.match(store, /void loadCatalog\(\{ preserveHistoryScroll \}\)/u);
});

test("Availability selector keeps its label fixed and its options concise", () => {
  assert.match(html, /class="availability-filter-label">Disponibilidad:<\/span>/u);
  const selector = html.match(/<select id="availability-filter"[\s\S]*?<\/select>/u)?.[0] || "";
  assert.ok(selector);
  assert.match(selector, /<option value="">Toda<\/option>/u);
  assert.match(selector, /<option value="available">Disponible<\/option>/u);
  assert.match(selector, /<option value="on_order">Bajo pedido<\/option>/u);
  assert.match(selector, /<option value="out_of_stock">Agotado<\/option>/u);
  assert.doesNotMatch(selector, /Disponibilidad:/u);
});

test("Out-of-stock filter is accepted by shared route state and URL serialization", () => {
  const route = readShopifyCatalogRoute("?availability=out_of_stock");
  assert.equal(route.availability, "out_of_stock");
  const url = new URL(buildShopifyCatalogUrl("https://maison-jb.example/", route));
  assert.equal(url.searchParams.get("availability"), "out_of_stock");
});

test("Browser QA opens the mobile drawer before checking role-based module visibility", () => {
  assert.match(browserAudit, /const openAdminNavigation = async/u);
  assert.match(browserAudit, /await openAdminNavigation\(\);\s*const salesNavigationVisible/u);
  assert.match(browserAudit, /await openAdminNavigation\(\);\s*const pdfNavigationVisible/u);
});

test("Admin mobile navigation has an off-canvas toggle and dismissible backdrop", () => {
  assert.match(adminHtml, /id="admin-menu-toggle"/u);
  assert.match(adminHtml, /id="admin-nav-backdrop"/u);
  assert.match(adminHtml, /<nav id="admin-nav"/u);
  assert.match(adminCss, /Admin mobile off-canvas navigation/u);
  assert.match(adminCss, /\.admin-body\.admin-nav-open \.admin-nav/u);
});
