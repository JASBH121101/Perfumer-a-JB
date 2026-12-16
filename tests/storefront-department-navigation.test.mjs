import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("public storefront exposes independent type, classification and commercial-family navigation", async () => {
  const html = await read("public/index.html");
  const store = await read("public/assets/store.js");
  const styles = await read("public/assets/catalog-visual-polish.css");
  assert.ok(html.includes('id="department-navigation"'));
  assert.ok(html.includes('id="product-type-navigation"'));
  assert.ok(html.includes('id="classification-navigation"'));
  assert.ok(html.includes('id="family-navigation"'));
  assert.ok(html.includes('id="collection-navigation"'));
  assert.match(store, /function renderDepartmentNavigation\(departments\)/u);
  assert.match(store, /function renderProductTypeNavigation\(types\)/u);
  assert.match(store, /function renderClassificationNavigation\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.match(store, /params\.set\("productType", state\.productType\)/u);
  assert.match(store, /params\.set\("classification", state\.classification\)/u);
  assert.match(store, /params\.set\("family", state\.family\)/u);
  assert.match(styles, /\.catalog-facet-navigation/u);
  assert.match(styles, /\.catalog-filter-chip\.is-active/u);
  assert.match(styles, /@media\(max-width:640px\)/u);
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
  assert.match(admin, /curatedCollections:Array\.isArray\(current\.curatedCollections\)\?current\.curatedCollections:\[\]/u);
  assert.match(admin, /Los productos permanecen en el catálogo/u);
});

test("public API and SQL repository accept only scoped department and product filters", async () => {
  const worker = await read("src/worker/index.mjs");
  const repository = (await Promise.all([
    "src/platform/postgres-catalog-repository.mjs",
    "src/platform/postgres-catalog-operations.mjs",
  ].map(read))).join("\n");
  const application = await read("src/application/catalog-application.mjs");
  assert.match(worker, /department: url\.searchParams\.get\("department"\)/u);
  assert.match(worker, /collection: url\.searchParams\.get\("collection"\)/u);
  assert.match(worker, /classification: url\.searchParams\.get\("classification"\) \|\| url\.searchParams\.get\("clasificacion"\)/u);
  assert.match(worker, /family: url\.searchParams\.get\("family"\) \|\| url\.searchParams\.get\("familia"\)/u);
  assert.match(application, /departmentCategoryIds/u);
  assert.match(application, /templateTypeLabels/u);
  assert.match(repository, /p\.catalog_category_id IN \(/u);
  assert.match(repository, /p\.id IN \(/u);
  assert.match(repository, /p\.template_category_id = \?/u);
  assert.match(repository, /commercialFamily/u);
  assert.match(repository, /categoryValues\.push\(\.\.\.productIds\)/u);
});
