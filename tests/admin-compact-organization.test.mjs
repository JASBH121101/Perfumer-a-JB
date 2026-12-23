import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const styles = [
  readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  readFileSync(new URL("../public/assets/admin-mobile-pwa-navigation.css", import.meta.url), "utf8"),
].join("\n");
const adminMobileStyles = [
  readFileSync(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8"),
  readFileSync(new URL("../public/assets/admin-mobile-ux-category-hierarchy.css", import.meta.url), "utf8"),
].join("\n");
const worker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Admin main navigation follows the operational priority order", () => {
  const navStart = html.indexOf('<nav id="admin-nav" class="admin-nav"');
  const navEnd = html.indexOf("</nav>", navStart);
  const nav = html.slice(navStart, navEnd);
  const keys = [...nav.matchAll(/data-admin-nav="([^"]+)"/gu)].map(match => match[1]);
  assert.deepEqual(keys, ["home", "catalog", "purchases", "inventory", "sales", "orders", "logistics", "customers", "credits", "finance", "reports", "settings", "security", "creative"]);
});

test("Admin operation cards keep their main labels without redundant subtitles", () => {
  const cards = [...html.matchAll(/<button\b[^>]*class="[^"]*\bcatalog-module-card\b[^"]*"[^>]*>[\s\S]*?<\/button>/gu)];
  assert.ok(cards.length > 0);
  assert.ok(cards.every(match => !/<small>/u.test(match[0])));
  assert.doesNotMatch(html, /Elegí qué querés administrar\./u);
  assert.doesNotMatch(html, /Cada categoría reúne los controles relacionados\./u);
});

test("Name directories expose search, relevant filters and A-Z/Z-A ordering", () => {
  for (const id of [
    "product-search", "product-sort", "customers-search", "customers-status-filter", "customers-sort",
    "suppliers-search", "suppliers-type-filter", "suppliers-status-filter", "suppliers-sort",
    "category-search", "category-status-filter", "category-sort"
  ]) assert.match(html, new RegExp('id="' + id + '"', "u"));
  assert.match(html, /value="name-desc">Nombre Z–A/u);
  assert.match(script, /function normalizeProductSearch\(/u);
  assert.match(script, /statusFilter\s*===?\s*"active"/u);
  assert.match(script, /sort\s*===?\s*"name-desc"/u);
  assert.match(script, /category-search/u);
});

test("category administration exposes an optional parent selector and a persisted parent route", () => {
  assert.match(html, /id="category-parent" name="parentCategoryId"/u);
  assert.match(script, /data-category-parent/u);
  assert.match(script, /\/parent/u);
  assert.match(script, /parentCategoryId/);
  assert.match(script, /Categoría principal/u);
});

test("Category hierarchy row controls become a three-column compact grid on mobile", () => {
  assert.match(adminMobileStyles, /category-list-row__controls\{[\s\S]*?grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\) 38px/u);
  assert.match(adminMobileStyles, /category-list-row__controls select\{[\s\S]*?max-width:none/u);
  assert.match(html, /category-hierarchy=20261221-v1/u);
});

test("Directory filter controls remain compact and responsive on mobile", () => {
  assert.match(styles, /\.admin-list-toolbar/u);
  assert.match(styles, /grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(styles, /\.admin-list-search/u);
});

test("Admin assets and PWA shell invalidate the previous cached interface", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(html, /admin-v2\.js\?v=20261221-stock-only-sales-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v118/u);
});


test("mobile category creation keeps Add on one line and refreshes the Admin shell", () => {
  assert.match(adminMobileStyles, /#category-form[\\s\\S]*?grid-template-columns:\\s*repeat\\(2,\\s*minmax\\(0,\\s*1fr\\)\\)/u);
  assert.match(adminMobileStyles, /#category-form > button\\[type="submit"\\][\\s\\S]*?white-space: nowrap !important;/u);
  assert.match(adminMobileStyles, /\\.admin-body :is\\(button, \\.button\\)[\\s\\S]*?word-break: normal !important;[\\s\\S]*?overflow-wrap: normal !important;/u);
  assert.match(html, /button-wrap=20261223-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v118/u);
  assert.ok(worker.includes('await cache.delete("/assets/admin-mobile-ux-category-hierarchy.css")'));
});
