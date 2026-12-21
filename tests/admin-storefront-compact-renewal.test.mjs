import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [adminHtml, adminUx, adminPwa, storefrontHtml, storefrontFilters, analyticsUi, analyticsRepository, plan] = await Promise.all([
  read("../public/admin/index.html"),
  read("../public/assets/admin-mobile-ux.css"),
  read("../public/assets/admin-mobile-pwa.css"),
  read("../public/index.html"),
  read("../public/assets/catalog-filter-ergonomics.css"),
  read("../public/assets/jb-analytics-admin.js"),
  read("../src/platform/postgres-analytics-repository.mjs"),
  read("../docs/MAISON-JB-ADMIN-STOREFRONT-CONSOLIDATION.md"),
]);

test("Admin keeps one navigation element and compacts its mobile drawer without shrinking touch targets", () => {
  assert.equal((adminHtml.match(/<nav id="admin-nav" class="admin-nav"/g) || []).length, 1);
  assert.match(adminUx, /@media\(max-width:900px\)[\s\S]*?\.admin-body \.admin-nav\{[\s\S]*?width:min\(276px,calc\(100vw - 40px\)\)/u);
  assert.match(adminUx, /\.admin-body \.admin-nav button\{[\s\S]*?min-height:44px/u);
  assert.match(adminPwa, /admin-nav-backdrop[\s\S]*?admin-nav\{position:fixed/u);
  assert.match(adminUx, /admin-menu-toggle/u);
});

test("Admin forms, categories, lists and cards share a compact but readable density", () => {
  assert.match(adminUx, /form\.stack-form\{[\s\S]*?gap:10px/u);
  assert.match(adminUx, /form\.form-grid :is\(input[^\{]+min-height:40px/u);
  assert.match(adminUx, /\.admin-module \.category-list-row__controls[\s\S]*?min-height:34px/u);
  assert.match(adminUx, /\.admin-module :is\(\.admin-card,\.stat-card,\.admin-table-wrap/u);
  assert.match(adminHtml, /id="category-list"/u);
  assert.match(adminHtml, /id="category-form"/u);
});

test("Analytics uses existing data-backed KPI, bar, funnel and procurement renderers rather than a parallel chart engine", () => {
  assert.match(analyticsUi, /renderBars\(/u);
  assert.match(analyticsUi, /renderFunnel\(/u);
  assert.match(analyticsUi, /renderProducts\(/u);
  assert.match(analyticsUi, /jb-analytics-track/u);
  assert.match(analyticsRepository, /registered_sales/u);
  assert.match(analyticsRepository, /registered_units/u);
  assert.match(analyticsRepository, /procurement/u);
  assert.match(adminUx, /\.jb-analytics-track\{[\s\S]*?linear-gradient\(90deg,#7D263A,#D4AF37\)/u);
});

test("Public catalog keeps the four semantic filters and readable two-column mobile layout", () => {
  for (const id of ["inspiration-filter-wrap", "category-filter-wrap", "family-navigation", "availability-filter-wrap"]) {
    assert.ok(storefrontHtml.includes('id="' + id + '"'), "Storefront keeps " + id);
  }
  assert.match(storefrontFilters, /@media\(max-width:650px\)[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(storefrontFilters, /grid-template-rows:13px 40px/u);
  assert.match(storefrontFilters, /min-height:40px!important/u);
  assert.match(storefrontFilters, /@media\(max-width:360px\)/u);
  assert.match(storefrontFilters, /product-card\{[\s\S]*?border-radius:12px/u);
});

test("Admin and storefront serve the consolidated visual layer through refreshed asset URLs", () => {
  assert.match(adminHtml, /admin-mobile-ux\.css[^"]*master-compact=20261221-v1/u);
  assert.match(storefrontHtml, /catalog-filter-ergonomics\.css[^"]*storefront-density=20261221-v1/u);
  assert.match(plan, /PR #446 is the canonical/u);
  assert.match(plan, /13 módulos/u);
  assert.match(plan, /No se inventan datos/u);
});

test("The consolidation plan preserves legacy route and permission migration as a tested step", () => {
  assert.match(plan, /permissionForAdminRoute/u);
  assert.match(plan, /canAccessAdminSecurityRoute/u);
  assert.match(plan, /compatibilidad temporal/u);
  assert.match(plan, /Worker, RBAC, base de datos, API, precios/u);
});
