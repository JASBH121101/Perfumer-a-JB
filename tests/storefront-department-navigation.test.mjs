import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("public storefront exposes independent origin, category, classification and availability filters", async () => {
  const html = await read("public/index.html");
  const store = await read("public/assets/store.js");
  const styles = await read("public/assets/catalog-visual-polish.css");
  for (const id of ["inspiration-filter-wrap", "category-filter-wrap", "family-navigation", "availability-filter-wrap"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing independent filter wrapper: " + id);
  }
  for (const id of ["inspiration-filter", "category-filter", "family-filter", "availability-filter"]) {
    assert.ok(html.includes('id="' + id + '"'), "Missing filter control: " + id);
  }
  assert.match(store, /function renderCategories\(categories\)/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.match(store, /const categorySelectionCleared = renderCategories/u);
  assert.match(store, /const inspirationSelectionCleared = renderInspirations/u);
  assert.match(store, /const familySelectionCleared = renderFamilyNavigation/u);
  assert.match(store, /params\.set\("category", state\.category\)/u);
  assert.match(store, /params\.set\("classification", state\.classification\)/u);
  assert.match(store, /params\.set\("family", state\.family\)/u);
  assert.match(styles, /\.filter-select-wrap/u);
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

test("catalog mobile navigation audit validates separate aromatic-profile chips", async () => {
  const audit = await read("scripts/audit-catalog-product-navigation.mjs");
  const storefront = await read("public/assets/store.js");
  assert.match(audit, /aromaticProfiles:\s*\["Amaderado",\s*"Especiado",\s*"Gourmand"\]/u);
  assert.match(audit, /product-sensory-profile__label/u);
  assert.match(audit, /profileLabelText === "Perfil aromático"/u);
  assert.match(audit, /profileChipCount >= 3/u);
  assert.match(audit, /profileChipTexts\.includes\("Gourmand"\)/u);
  assert.match(audit, /profileGeometry\.labelFullRow/u);
  assert.match(audit, /profileGeometry\.columnGap === "12px"/u);
  assert.match(audit, /profileGeometry\.rowGap === "9px"/u);
  assert.match(audit, /profileGeometry\.labelToChipGap >= 5/u);
  assert.match(audit, /minimumSameRowChipGap/u);
  assert.match(audit, /desktopProfileGeometry\.columnGap === "12px"/u);
  assert.match(audit, /desktopProfileGeometry\.rowGap === "9px"/u);
  assert.match(audit, /Desktop product cards render separated aromatic-profile chips/u);
  assert.match(audit, /profileChipBorderWidth === "1px"/u);
  assert.match(audit, /compactCardGeometry\.statusStripJustifyContent === "center"/u);
  assert.match(audit, /compactCardGeometry\.statusStripAlignItems === "center"/u);
  assert.match(audit, /compactCardGeometry\.availabilityTextAlign === "center"/u);
  assert.match(storefront, /profileLabel\.textContent = "Perfil aromático"/u);
  assert.match(storefront, /tag\.className = "product-sensory-family"/u);
  assert.doesNotMatch(audit, /familyLineCount\s*>=\s*2/u);
});
