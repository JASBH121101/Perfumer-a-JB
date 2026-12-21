import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [adminHtml, adminUx, adminPwa, storefrontHtml, storefrontFilters, analyticsUi, analyticsRepository, plan] = await Promise.all([
  read("../public/admin/index.html"),
  Promise.all([read("../public/assets/admin-mobile-ux.css"), read("../public/assets/admin-mobile-ux-category-hierarchy.css")]).then(parts => parts.join("\n")),
  Promise.all([read("../public/assets/admin-mobile-pwa.css"), read("../public/assets/admin-mobile-pwa-navigation.css")]).then(parts => parts.join("\n")),
  read("../public/index.html"),
  Promise.all([read("../public/assets/catalog-filter-ergonomics.css"), read("../public/assets/catalog-filter-ergonomics-desktop-floor.css")]).then(parts => parts.join("\n")),
  read("../public/assets/jb-analytics-admin.js"),
  read("../src/platform/postgres-analytics-repository.mjs"),
  read("../docs/MAISON-JB-ADMIN-STOREFRONT-CONSOLIDATION.md"),
]);

test("Admin keeps one navigation element and a compact, usable mobile drawer", () => {
  assert.equal((adminHtml.match(/<nav id="admin-nav" class="admin-nav"/g) || []).length, 1);
  assert.ok(adminHtml.includes('id="admin-menu-toggle"'));
  assert.ok(adminPwa.includes("Admin mobile off-canvas navigation"));
  assert.ok(adminPwa.includes(".admin-body.admin-nav-open .admin-nav"));
  assert.ok(adminUx.includes("width:min(276px,calc(100vw - 40px))"));
  assert.ok(adminUx.includes("min-height:44px;"));
});

test("Admin forms, categories, lists and cards use the compact density layer", () => {
  assert.ok(adminUx.includes(".admin-body .admin-module form.stack-form"));
  assert.ok(adminUx.includes(".admin-body #product-editor .product-form-scroll"));
  assert.ok(adminUx.includes("min-height:44px;"), "Product editor retains 44px mobile controls");
  assert.ok(adminUx.includes(".admin-body .admin-module form.form-grid"));
  assert.ok(adminUx.includes("min-height:40px;"));
  assert.ok(adminUx.includes(".admin-body .admin-module .category-list-row__controls"));
  assert.ok(adminUx.includes("min-height:34px;"));
  assert.ok(adminUx.includes(".admin-body .admin-module :is(.admin-card,.stat-card,.admin-table-wrap"));
  assert.ok(adminHtml.includes('id="category-list"'));
  assert.ok(adminHtml.includes('id="category-form"'));
});

test("Analytics reuses existing data-backed KPI, bars, funnel, products and procurement renderers", () => {
  assert.match(analyticsUi, /renderBars\(/u);
  assert.match(analyticsUi, /renderFunnel\(/u);
  assert.match(analyticsUi, /renderProducts\(/u);
  assert.ok(analyticsUi.includes("jb-analytics-track"));
  assert.ok(analyticsRepository.includes("registered_sales"));
  assert.ok(analyticsRepository.includes("registered_units"));
  assert.ok(adminUx.includes("linear-gradient(90deg,#7D263A,#D4AF37)"));
});

test("Public catalog keeps semantic filters and readable two-column mobile layout", () => {
  for (const id of ["inspiration-filter-wrap", "category-filter-wrap", "family-navigation", "availability-filter-wrap"]) {
    assert.ok(storefrontHtml.includes('id="' + id + '"'), "Storefront keeps " + id);
  }
  assert.ok(storefrontFilters.includes("grid-template-columns:repeat(2,minmax(0,1fr))"));
  assert.ok(storefrontFilters.includes("grid-template-rows:13px 40px"));
  assert.ok(storefrontFilters.includes("min-height:40px!important"));
  assert.ok(storefrontFilters.includes("@media(max-width:360px)"));
  assert.ok(storefrontFilters.includes("border-radius:12px"));
});

test("Admin and storefront load the unified visual layers and preserve the consolidation plan", () => {
  assert.match(adminHtml, /admin-mobile-ux\.css[^"]*master-compact=20261221-v1/u);
  assert.match(storefrontHtml, /catalog-filter-ergonomics\.css[^"]*storefront-density=20261221-v1/u);
  assert.ok(plan.includes("PR #446"));
  assert.ok(plan.includes("Logística y posventa"));
  assert.ok(plan.includes("Seguridad y usuarios"));
  assert.ok(plan.includes("Reportes y analítica"));
  assert.ok(plan.includes("No se inventan datos"));
});

test("The consolidation plan retains legacy route and permission migration as a tested prerequisite", () => {
  assert.ok(plan.includes("permissionForAdminRoute"));
  assert.ok(plan.includes("canAccessAdminSecurityRoute"));
  assert.ok(plan.includes("compatibilidad temporal"));
  assert.ok(plan.includes("el Worker mantiene la autorización existente `catalog.write`"));
});
