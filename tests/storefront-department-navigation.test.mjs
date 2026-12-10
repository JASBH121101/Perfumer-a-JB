import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("public storefront exposes department and collection navigation landmarks", async () => {
  const html = await read("public/index.html");
  const store = await read("public/assets/store.js");
  const styles = await read("public/assets/catalog-visual-polish.css");
  assert.ok(html.includes('id="department-navigation"'));
  assert.ok(html.includes('id="product-type-navigation"'));
  assert.ok(html.includes('id="classification-navigation"'));
  assert.ok(html.includes('id="family-navigation"'));
  assert.ok(html.includes('id="collection-navigation"'));
  assert.match(store, /function renderDepartmentNavigation\(departments\)/u);
  assert.match(store, /if \(items\.length < 2\)/u);
  assert.match(store, /renderProductTypeNavigation\(data\.productTypes \|\| \[\]\)/u);
  assert.match(store, /renderClassificationNavigation\(data\.classifications \|\| \[\]\)/u);
  assert.match(store, /renderFamilyNavigation\(data\.families \|\| \[\]\)/u);
  assert.match(store, /state\.family = state\.family === item\.id \? "" : item\.id/u);
  assert.match(store, /params\.set\("family", state\.family\)/u);
  assert.match(store, /state\.department = id/u);
  assert.match(store, /state\.productType = state\.productType === item\.id \? "" : item\.id/u);
  assert.match(store, /state\.classification = state\.classification === item\.id \? "" : item\.id/u);
  assert.match(styles, /background:#5A0D1C;\s*color:#F6F2E9/u);
  assert.match(styles, /background:#F6F2E9;\s*color:#1E1E1E/u);
  assert.match(styles, /@media\(max-width:650px\)/u);
});

test("isolated visual preview supplies real dynamic facet fixtures for Chromium", async () => {
  const preview = await read("scripts/performance-preview-server.mjs");
  assert.match(preview, /departments:\s*\[\.\.\.departmentsById\.values\(\)\]/u);
  assert.match(preview, /productTypes,/u);
  assert.match(preview, /classifications,/u);
  assert.match(preview, /families,/u);
  assert.match(preview, /selectedFamily:/u);
  assert.match(preview, /classification:inspiracion/u);
  assert.match(preview, /rawClassification === "original"/u);
  assert.match(preview, /templateId: category\.templateId/u);
});

test("catalog navigation audit covers product type, classification and family facets together", async () => {
  const audit = await read("scripts/audit-catalog-product-navigation.mjs");
  assert.match(audit, /product-type-navigation/u);
  assert.match(audit, /classification-navigation/u);
  assert.match(audit, /family-navigation/u);
  assert.match(audit, /familia/);
  assert.match(audit, /Back to catalog restores search, product type, classification, family/u);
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
  assert.match(worker, /productType: url\.searchParams\.get\("productType"\)/u);
  assert.match(worker, /classification: url\.searchParams\.get\("classification"\)/u);
  assert.match(worker, /family: url\.searchParams\.get\("family"\)/u);
  assert.match(repository, /PUBLIC_CLASSIFICATION_SQL/u);
  assert.match(repository, /PUBLIC_FAMILY_SQL/u);
  assert.match(repository, /p\.template_category_id = \?/u);
  assert.match(worker, /collection: url\.searchParams\.get\("collection"\)/u);
  assert.match(application, /departmentCategoryIds/u);
  assert.match(application, /productIds: curatedCollection\?\.productIds/u);
  assert.match(repository, /p\.catalog_category_id IN \(/u);
  assert.match(repository, /p\.id IN \(/u);
  assert.match(repository, /categoryValues\.push\(\.\.\.productIds\)/u);
});
