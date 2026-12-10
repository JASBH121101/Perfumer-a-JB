import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("public storefront exposes department and collection navigation landmarks", async () => {
  const html = await read("public/index.html");
  const store = await read("public/assets/store.js");
  const styles = await read("public/assets/catalog-visual-polish.css");
  assert.ok(html.includes('id="department-navigation"'));
  assert.ok(html.includes('id="collection-navigation"'));
  assert.match(store, /function renderDepartmentNavigation\(departments\)/u);
  assert.match(store, /renderDepartmentNavigation\(data\.departments \|\| \[\]\)/u);
  assert.match(store, /state\.department = id/u);
  assert.match(store, /nav\.hidden = items\.length <= 1/u);
  assert.match(store, /params\.set\("department", state\.department\)/u);
  assert.ok(html.includes('id="product-type-navigation"'));
  assert.ok(html.includes('id="classification-navigation"'));
  assert.match(store, /renderProductTypeNavigation\(data\.productTypes \|\| \[\]\)/u);
  assert.match(store, /renderClassificationNavigation\(data\.classifications \|\| \[\]\)/u);
  assert.match(styles, /\.department-nav-link/u);
  assert.match(styles, /@media\(max-width:650px\)/u);
});

test("isolated Chromium preview exposes live-like product and classification facets without one-department navigation", async () => {
  const preview = await read("scripts/performance-preview-server.mjs");
  assert.match(preview, /templateCategoryId: "perfumes"/u);
  assert.match(preview, /templateCategoryId: "body-mist"/u);
  assert.match(preview, /productTypes,/u);
  assert.match(preview, /classifications,/u);
  assert.match(preview, /departments: \[\{ id: "beauty", label: "BEAUTY" \}\]/u);
  assert.match(preview, /classificationFacetProducts/u);
  assert.match(preview, /requestedProductType/u);
  assert.match(preview, /templateCategoryId: _templateCategoryId/u,
    "internal template identifiers are stripped from preview product objects");
});

test("Admin can create, edit and remove curated collections without deleting products", async () => {
  const html = await read("public/admin/index.html");
  const admin = await read("public/assets/admin-v2.js");
  assert.ok(html.includes('id="curated-collection-form"'));
  assert.ok(html.includes('id="curated-collection-products"'));
  assert.ok(html.includes('id="curated-collections-list"'));
  assert.match(admin, /function renderCuratedCollections\(\)/u);
  assert.match(admin, /data-curated-edit/u);
  assert.match(admin, /data-curated-delete/u);
  assert.match(admin, /curatedCollections: data\.settings\?\.storefront\?\.curatedCollections/u);
  assert.match(admin, /Los productos permanecen en el catálogo/u);
});

test("public API and SQL repository accept only scoped department and product filters", async () => {
  const worker = await read("src/worker/index.mjs");
  const repository = await read("src/platform/postgres-catalog-repository.mjs");
  const application = await read("src/application/catalog-application.mjs");
  assert.match(worker, /department: url\.searchParams\.get\("department"\)/u);
  assert.match(worker, /collection: url\.searchParams\.get\("collection"\)/u);
  assert.match(application, /departmentCategoryIds/u);
  assert.match(application, /productIds: curatedCollection\?\.productIds/u);
  assert.match(repository, /p\.catalog_category_id IN \(/u);
  assert.match(repository, /p\.id IN \(/u);
  assert.match(repository, /categoryValues\.push\(\.\.\.productIds\)/u);
});
