import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const js = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const controller = await readFile(new URL("../public/assets/admin-catalog-navigation.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

test("Catalog opens with progressive-disclosure operation cards only", () => {
  const catalogStart = html.indexOf('id="admin-panel-catalog"');
  const catalogEnd = html.indexOf('data-admin-panel="settings"', catalogStart);
  const section = html.slice(catalogStart, catalogEnd);
  assert.ok(catalogStart >= 0 && catalogEnd > catalogStart);
  assert.match(section, /id="catalog-menu"[^>]*class="admin-card catalog-module-menu"/u);
  for (const action of ["products", "new-product", "sale", "suppliers", "bundles", "pdf"]) {
    assert.match(section, new RegExp('data-catalog-open="' + action + '"', "u"));
  }
  assert.match(section, /data-catalog-view="products"[^>]*hidden/u);
  assert.match(section, /data-catalog-view="suppliers"[^>]*hidden/u);
  assert.match(section, /data-catalog-view="bundles"[^>]*hidden/u);
  assert.match(section, /id="commerce-bundle-form"/u);
  assert.match(controller, /action === "bundles"[\s\S]*?setCatalogView\("bundles"\)/u);
  assert.match(section, /id="products-table"/u);
  assert.match(section, /id="category-form"/u);
  assert.match(html, /id="product-editor"/u);
  assert.match(controller, /menu\.hidden = false/u);
  assert.match(controller, /catalogViews\.forEach\(section => \{ section\.hidden = true; \}\)/u);
});

test("Supplier procurement uses one responsive primary heading and retains its live summary", () => {
  const start = html.indexOf('id="catalog-suppliers-view"');
  const end = html.indexOf('id="catalog-bundles-view"', start);
  const section = html.slice(start, end > start ? end : start + 14000);
  const headerStart = section.indexOf('<header class="catalog-subview-heading"');
  const cardStart = section.indexOf('<section class="admin-card procurement-card"', headerStart);
  const primaryHeader = section.slice(headerStart, cardStart);
  assert.match(primaryHeader, /<h2 id="procurement-title">Proveedores y compras<\/h2>/u);
  assert.match(primaryHeader, /<span id="procurement-summary-count" class="muted">—<\/span>/u);
  assert.equal((primaryHeader.match(/<h2\b/gu) || []).length, 1, "Supplier subview must expose one primary heading");
  assert.match(section, /<section class="admin-card procurement-card" aria-labelledby="procurement-title">/u);
  assert.doesNotMatch(section, /class="card-heading procurement-heading"[\s\S]*?<h2 id="procurement-title"/u);
});

test("Supplier operations include a pending-payables entry that reuses the purchase history view", () => {
  for (const operation of ["register", "directory", "purchase", "history"]) {
    assert.match(html, new RegExp('data-supplier-open="' + operation + '"', "u"));
    assert.match(html, new RegExp('data-supplier-view="' + operation + '"[^>]*hidden', "u"));
  }
  assert.match(html, /data-supplier-open="pending"/u);
  assert.doesNotMatch(html, /data-supplier-view="pending"/u);
  for (const id of ["supplier-form", "suppliers-list", "purchase-form", "purchase-history-table", "purchase-history-context"]) {
    assert.match(html, new RegExp('id="' + id + '"', "u"));
  }
  assert.match(controller, /action === "pending" \? "history" : action/u);
  assert.match(controller, /jb:supplier-purchase-filter/u);
  assert.match(js, /\$\("#catalog-suppliers-view"\)\?\.addEventListener\("jb:supplier-purchase-filter"/u);
  assert.match(controller, /data-supplier-back/u);
});

test("Bundle administration belongs to Catalog and retains the existing product component hooks", () => {
  const start = html.indexOf('id="admin-panel-catalog"');
  const end = html.indexOf('id="admin-panel-settings"', start);
  const section = html.slice(start, end);
  assert.match(section, /data-catalog-open="bundles"/u);
  assert.match(section, /id="catalog-bundles-view"[^>]*data-catalog-view="bundles"[^>]*hidden/u);
  for (const id of ["commerce-bundle-form","commerce-bundle-product","commerce-component-options","commerce-bundle-list","commerce-bundles-message"]) {
    assert.equal((section.match(new RegExp('id="' + id + '"',"g"))||[]).length,1,"Catalog owns one bundle hook: "+id);
  }
  assert.match(controller, /action === "bundles"[\s\S]*?setCatalogView\("bundles"\)/u);
});

test("Bundle reads and writes are isolated from Logistics after-sales loading", async () => {
  const commerce = await readFile(new URL("../public/assets/admin-commerce-operations.js", import.meta.url), "utf8");
  const bundleRefresh = commerce.slice(commerce.indexOf("async function refreshBundles"),commerce.indexOf("async function refreshAfterSales"));
  const afterSalesStart = commerce.indexOf("async function refreshAfterSales");
  const afterSalesEnd = commerce.indexOf("\n}", afterSalesStart) + 2;
  const afterSalesRefresh = commerce.slice(afterSalesStart, afterSalesEnd);
  assert.match(bundleRefresh, /Promise\.all\(\[loadProducts\(\),loadBundles\(\)\]\)/u);
  assert.doesNotMatch(bundleRefresh, /loadOrders|loadCases|after-sales/u);
  assert.match(afterSalesRefresh, /Promise\.all\(\[loadOrders\(\),loadCases\(\)\]\)/u);
  assert.doesNotMatch(afterSalesRefresh, /loadProducts|loadBundles|commerce\/bundles/u);
  assert.match(commerce, /const route=event\.detail\?\.route;[\s\S]*?route==="catalog"[\s\S]*?refreshBundles/u);
  assert.match(commerce, /const route=event\.detail\?\.route;[\s\S]*?route==="orders"\|\|route==="logistics"[\s\S]*?refreshAfterSales/u);
  assert.match(commerce, /#commerce-bundles-message/u);
  assert.match(commerce, /#commerce-operations-message/u);
});

test("Catalog menu actions route to the existing modules without replacing their handlers", () => {
  assert.match(controller, /catalog\.querySelector\("#new-product"\)\?\.click\(\)/u);
  assert.match(controller, /\.admin-nav \[data-admin-nav="sales"\]/u);
  assert.match(controller, /sales-entry-details/u);
  assert.match(html, /data-admin-nav="sales"/u);
});

test("Catalog operation cards remain responsive, touch-friendly and keyboard focusable", () => {
  assert.match(styles, /\.catalog-module-card\{[\s\S]*?min-height:82px/u);
  assert.match(styles, /\.catalog-module-card:focus-visible\{outline:2px/u);
  assert.match(styles, /@media\(max-width:650px\)[\s\S]*?catalog-module-grid[\s\S]*?grid-template-columns:minmax\(0,1fr\)/u);
});

test("Catalog section and its supplier dialogs retain balanced semantic section nesting", () => {
  const start = html.indexOf('<section id="admin-panel-catalog"');
  const end = html.indexOf('<section id="admin-panel-settings"', start);
  assert.ok(start >= 0 && end > start, "Catalog module is bounded before Settings");
  const sectionMarkup = html.slice(start, end);
  const stack = [];
  let unexpectedClosures = 0;
  for (const match of sectionMarkup.matchAll(/<\/?section\b[^>]*>/gu)) {
    if (match[0].startsWith("</")) {
      if (!stack.length) unexpectedClosures += 1;
      else stack.pop();
    } else {
      stack.push(match[0].match(/\bid="([^"]+)"/u)?.[1] ?? "(anonymous)");
    }
  }
  assert.equal(unexpectedClosures, 0, "Catalog must not close a section owned by its parent");
  assert.deepEqual(stack, [], "Catalog, procurement views and supplier dialogs must close every section they open");
  assert.ok(sectionMarkup.indexOf('<section id="supplier-profile-dialog"') < sectionMarkup.lastIndexOf("</section>"));
});

test("Catalog and supplier subviews move keyboard focus forward and restore it on back navigation", () => {
  assert.match(controller, /catalogReturnFocus = button/u);
  assert.match(controller, /supplierReturnFocus = button/u);
  assert.match(controller, /focus\(target\?\.querySelector\("\[data-catalog-back\], \[data-product-editor-back\]"\) \|\| target\)/u);
  assert.match(controller, /focus\(target\?\.querySelector\("\[data-supplier-back\], \[data-admin-inline-close\]"\) \|\| target\)/u);
  assert.match(controller, /focus\(catalogReturnFocus \|\| menu\.querySelector\("\[data-catalog-open\]"\)\)/u);
  assert.match(controller, /focus\(supplierReturnFocus \|\| target\?\.querySelector\("\[data-supplier-open\]"\)\)/u);
  assert.match(controller, /jb:admin-supplier-inline-close/u);
  assert.match(controller, /jb:admin-module-change/u);
});
