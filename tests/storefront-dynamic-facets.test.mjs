import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readShopifyCatalogRoute, buildShopifyCatalogUrl } from "../public/assets/shopify-catalog.mjs";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
const adminHtml = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminCss = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const browserAudit = await readFile(new URL("../scripts/compare-browser-performance.mjs", import.meta.url), "utf8");
const compactFiltersCss = await readFile(new URL("../public/assets/catalog-mobile-compact-filters.css", import.meta.url), "utf8");
const visualRefinementsCss = await readFile(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
const filterErgonomicsCss = await readFile(new URL("../public/assets/catalog-filter-ergonomics.css", import.meta.url), "utf8");
const filterResponsiveCss = await readFile(new URL("../public/assets/catalog-filter-ergonomics-desktop-floor.css", import.meta.url), "utf8");

// The visibility setting is sourced from catalog settings and defaults to automatic.
test("Catalog type and commercial classification facets disappear when only one choice exists", () => {
  assert.match(store, /if \(wrapper\) wrapper\.hidden = activeCategories\.length === 0/u);
  assert.match(store, /if \(wrapper\) wrapper\.hidden = items\.length === 0/u);
  assert.match(store, /function renderCategories\(categories\)/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.match(store, /const categorySelectionCleared = renderCategories/u);
  assert.match(store, /const inspirationSelectionCleared = renderInspirations/u);
  assert.match(store, /const familySelectionCleared = renderFamilyNavigation/u);
  assert.match(store, /if \(categorySelectionCleared \|\| inspirationSelectionCleared \|\| familySelectionCleared \|\| audienceSelectionCleared\)/u);
  assert.match(store, /void loadCatalog\(\{ preserveHistoryScroll \}\)/u);
});

test("Availability selector keeps its label fixed and its options concise", () => {
  assert.match(html, /class="filter-control-label">Disponibilidad<\/span>/u);
  const selector = html.match(/<select id="availability-filter"[\s\S]*?<\/select>/u)?.[0] || "";
  assert.ok(selector);
  assert.match(selector, /<option value="" selected>Todas<\/option>/u);
  assert.match(selector, /<option value="available">Disponible<\/option>/u);
  assert.match(selector, /<option value="on_order">Bajo pedido<\/option>/u);
  assert.match(selector, /<option value="out_of_stock">Agotado<\/option>/u);
  assert.doesNotMatch(selector, /Disponibilidad:/u);
});


test("Mobile independent filters use the new 60px / 58px compact two-column scale", () => {
  assert.match(visualRefinementsCss, /@media \(max-width: 650px\)[\s\S]*?grid-template-columns: repeat\(2,minmax\(0,1fr\)\)/u);
  assert.ok(visualRefinementsCss.includes("grid-template-rows: 12px 40px !important"));
  assert.ok(visualRefinementsCss.includes("min-height: 60px !important"));
  assert.ok(visualRefinementsCss.includes("min-height: 58px !important"));
  assert.ok(visualRefinementsCss.includes("min-height: 39px !important"));
  assert.ok(visualRefinementsCss.includes("height: 60px !important"));
  assert.match(visualRefinementsCss, /search-wrap[\s\S]*?min-height: 42px !important/u);
  assert.ok(visualRefinementsCss.includes("font-size: 12px !important"));
  assert.doesNotMatch(visualRefinementsCss, /min-height: 72px/u);
});

test("Out-of-stock filter is accepted by shared route state and URL serialization", () => {
  const route = readShopifyCatalogRoute("?availability=out_of_stock");
  assert.equal(route.availability, "out_of_stock");
  const url = new URL(buildShopifyCatalogUrl("https://maison-jb.example/", route));
  assert.equal(url.searchParams.get("availability"), "out_of_stock");
});

test("Browser QA opens the mobile drawer and resolves PDF ownership from each preview DOM", () => {
  assert.match(browserAudit, /const openAdminNavigation = async/u);
  assert.match(browserAudit, /await openAdminNavigation\(\);\s*const salesNavigationVisible/u);
  assert.match(browserAudit, /await openAdminNavigation\(\);\s*\/\/ Resolve the PDF navigation owner from each preview's actual DOM/u);
  assert.match(browserAudit, /legacyPdfNavigationExists = await page\.locator\("#admin-nav-pdf"\)\.count\(\) > 0/u);
  assert.match(browserAudit, /catalogNavigationExists = await page\.locator\("#admin-nav-catalog"\)\.count\(\) > 0/u);
  assert.match(browserAudit, /legacyPdfNavigationExists\s*\?\s*"pdf"\s*:\s*catalogNavigationExists\s*\?\s*"catalog"\s*:\s*null/u);
  assert.match(browserAudit, /pdfNavigationOwner === "catalog"/u);
  assert.doesNotMatch(browserAudit, /variant\.name === "candidate" \? "#admin-nav-catalog" : "#admin-nav-pdf"/u);
  assert.match(browserAudit, /pdfNavigationSelector/u);
  assert.match(browserAudit, /dataset\.activeRoute === "catalog"/u);
  assert.match(browserAudit, /dataset\.activeModule === "pdf"/u);
});

test("Admin mobile navigation has an off-canvas toggle and dismissible backdrop", () => {
  assert.match(adminHtml, /id="admin-menu-toggle"/u);
  assert.match(adminHtml, /id="admin-nav-backdrop"/u);
  assert.match(adminHtml, /<nav id="admin-nav"/u);
  assert.match(adminCss, /Admin mobile off-canvas navigation/u);
  assert.match(adminCss, /\.admin-body\.admin-nav-open \.admin-nav/u);
});
