import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");


test("Admin offers the controlled aromatic profile selector and the storefront shows compact tags", () => {
  const adminHtml = read("public/admin/index.html");
  const admin = read("public/assets/admin-v2.js");
  const storefront = read("public/assets/store.js");
  const detail = read("public/assets/product-detail-page.mjs");
  assert.match(adminHtml, /admin-v2\.js\?v=20261214-phase3-commercial-lines-v1[^"]*aromatic-profiles=20261214-v4&visual-picker=20261214-v1/u);
  assert.match(admin, /aromaticProfiles/);
  assert.match(admin, /aromatic-profile-picker/u);
  assert.match(admin, /aromatic-profile-option/u);
  assert.match(admin, /type="checkbox" name="attribute:aromaticProfiles"/u);
  assert.match(admin, /data-min-selections=/u);
  assert.match(admin, /data-max-selections=/u);
  assert.match(admin, /Podés elegir entre /u);
  assert.match(admin, /Tocá cada etiqueta para seleccionarla/u);
  assert.match(admin, /selectedAromaticProfiles\.length===1/u);
  assert.match(admin, /field\.closest\("\.aromatic-profile-picker"\)/u);
  assert.match(storefront, /catalogTagValues\(attributes\.aromaticProfiles, 4\)/u);
  assert.match(storefront, /catalogTagValues\(attributes\.aromaticProfiles, 4\)/u);
  assert.match(storefront, /product-sensory-family/u);
  assert.match(storefront, /product-key-notes/u);
  assert.match(storefront, /targetGrid\.replaceChildren\(\.\.\.cards\)/u);
  assert.doesNotMatch(storefront, /targetGrid\.innerHTML\s*=/u);
  assert.match(storefront, /openProduct\.addEventListener\("click"/u);
  assert.match(storefront, /aromaticProfiles: "Perfil aromático"/u);
  assert.match(detail, /Array\.isArray\(value\) \? value\.join\(", "\)/u);
});

test("storefront provides an accessible host for MAISON JB commercial fragrance lines", () => {
  const html = read("public/index.html");
  assert.ok(html.includes('id="commercial-line-sections"'));
  assert.ok(html.includes('aria-label="Líneas de perfumería MAISON JB"'));
  assert.ok(html.includes("maison-jb-commercial-lines.css?v=20261214-phase3-commercial-lines-v1&aromatic-profiles=20261214-v3"));
  assert.ok(html.includes("store.js?v=20261215-viewer-lifecycle-cache-v1&commercial-lines=20261214-v1&family-groups=20261214-v1&aromatic-profiles=20261214-v3&safe-cards=20261214-v1&storefront-dom=20261214-v1&lightbox-gestures=20261214-v1"));
});

test("storefront groups classified products in the approved order and keeps legacy products in the general grid", () => {
  const store = read("public/assets/store.js");
  assert.match(store, /const COMMERCIAL_LINE_RENDER_ORDER = Object\.freeze\(\[\s*"essences-privees",\s*"maison-jb-signature",\s*"fragancias"/u);
  assert.match(store, /const classifiedProducts = currentCatalogProducts\.filter\(product =>\s*COMMERCIAL_LINE_RENDER_ORDER\.includes\(product\?\.commercialLine\?\.id\)\s*\)/u);
  assert.match(store, /const generalProducts = currentCatalogProducts\.filter\(product =>\s*!COMMERCIAL_LINE_RENDER_ORDER\.includes\(product\?\.commercialLine\?\.id\)\s*\)/u);
  assert.match(store, /renderCommercialLineSections\(classifiedProducts\)/u);
  assert.match(store, /renderProducts\(generalProducts\)/u);
  assert.match(store, /generalProductGrid\.hidden = true/u);
});

test("product cards do not interpolate catalog data into dynamic HTML sinks", () => {
  const store = read("public/assets/store.js");
  const start = store.indexOf('function renderProducts(products, targetGrid = $("#product-grid"))');
  const end = store.indexOf("\nconst COMMERCIAL_LINE_RENDER_ORDER", start);
  const renderer = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(renderer, /\.innerHTML\s*=/u);
  assert.doesNotMatch(store, /\.innerHTML\s*=/u, "storefront must not assign HTML strings anywhere");
  assert.match(store, /function createCategoryOption\(value, label\)/u);
  assert.match(store, /select\.replaceChildren\(\.\.\.options\)/u);
  assert.match(renderer, /const productName = String\(product\.name \|\| ""\)\.trim\(\)/u);
  assert.match(renderer, /title\.textContent = productName/u);
  assert.match(renderer, /family\.textContent = olfactoryFamily/u);
  assert.match(renderer, /notes\.textContent = keyNotes\.join/u);
  assert.match(renderer, /targetGrid\.replaceChildren\(\.\.\.cards\)/u);
});

test("public line section headings use text nodes and only the approved public metadata", () => {
  const store = read("public/assets/store.js");
  assert.match(store, /title\.textContent = String\(group\.line\.name \|\| ""\)/u);
  assert.match(store, /subtitle\.textContent = String\(group\.line\.subtitle \|\| ""\)/u);
  assert.match(store, /description\.textContent = String\(group\.line\.description\)/u);
  assert.match(store, /section\.setAttribute\("aria-labelledby", title\.id\)/u);
  assert.match(store, /container\.hidden = true/u);
  assert.match(store, /renderCommercialLineSections\(\[\]\)/u);
});

test("commercial line sections split products into their persisted commercial families", () => {
  const store = read("public/assets/store.js");
  assert.match(store, /groupProductsByCommercialFamily\(group\.products\)/u);
  assert.match(store, /familySection\.dataset\.commercialFamily = family\.id/u);
  assert.match(store, /familyHeading\.textContent = family\.label/u);
  assert.match(store, /renderProducts\(family\.products, grid\)/u);
});

test("grouped family cards preserve the shared card behavior and product detail navigation", () => {
  const store = read("public/assets/store.js");
  assert.match(store, /function renderProducts\(products, targetGrid = \$\("#product-grid"\)\)/u);
  assert.match(store, /renderProducts\(family\.products, grid\)/u);
  assert.match(store, /showDetail\(openProduct\.dataset\.product\)/u);
  assert.match(store, /frameProductImages\(targetGrid\)/u);
});

test("product detail identifies each approved MAISON JB commercial line", () => {
  const detail = read("public/assets/product-detail-page.mjs");
  assert.match(detail, /const PUBLIC_COMMERCIAL_LINE_IDS = new Set\([\s\S]*?"essences-privees"[\s\S]*?"maison-jb-signature"[\s\S]*?"fragancias"/u);
  assert.match(detail, /PUBLIC_COMMERCIAL_LINE_IDS\.has\(product\.commercialLine\?\.id\)/u);
  assert.match(detail, /data-commercial-line=/u);
  assert.match(detail, /escapeHtml\(commercialLine\.name \|\| ""\)/u);
});


test("aromatic profiles carry distinct premium color identities in Admin and public cards", () => {
  const admin = read("public/assets/admin-v2.js");
  const adminCss = read("public/assets/admin-mobile-pwa.css");
  const store = read("public/assets/store.js");
  const publicCss = read("public/assets/catalog-experience.css");
  assert.match(admin, /data-profile=/u);
  assert.match(store, /family\.dataset\.profile = catalogTagKey\(olfactoryFamily\)/u);
  for (const key of ["citrico","dulce","amaderado","aromatico","fresco","acuatico","especiado","floral","frutal","avainillado","ambarado","atalcado","cuero","almizclado"]) {
    assert.ok(adminCss.includes('[data-profile="'+key+'"]'), "Admin palette missing: "+key);
    assert.ok(publicCss.includes('.product-sensory-family[data-profile="'+key+'"]'), "Storefront palette missing: "+key);
  }
});
