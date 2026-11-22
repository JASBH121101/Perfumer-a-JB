import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Operational Admin modules keep product, inventory and sales controls available", () => {
  for (const id of [
    "admin-panel-catalog",
    "new-product",
    "products-table",
    "category-form",
    "category-list",
    "product-editor",
    "product-form",
    "product-image-gallery",
    "admin-panel-sales",
    "sales-summary-cards",
    "sale-form",
    "sales-table",
    "sales-period"
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), "operational control remains: " + id);
  }
});

test("Block 3 compact styles target catalog, product editor and sales instead of global cards", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 3 — compact operational views"));
  assert.ok(block.length > 0, "Block 3 styles are present");
  assert.match(block, /@media\(min-width:651px\)/u);
  assert.ok(block.includes('.admin-module[data-admin-panel="catalog"] .products-table-wrap td'));
  assert.ok(block.includes('#product-editor .product-form'));
  assert.ok(block.includes('.admin-module[data-admin-panel="sales"] .sales-metrics article'));
  assert.doesNotMatch(block, /(^|\n)\s*\.admin-card\s*\{/u, "global card styles are not overridden");
});

test("Admin style URL and PWA cache version refresh the compact operational shell", () => {
  assert.match(html, /styles\.css\?v=20261122-dashboard-compact-v2/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v16/u);
});

test("Block 3 leaves the Admin data module and existing handlers in place", () => {
  assert.match(html, /admin-v2\.js\?v=20261122-remember-me-v2/u);
  assert.match(html, /id="category-form"[^>]*class="inline-form"/u);
  assert.match(html, /id="sale-form"[^>]*class="form-grid"/u);
  assert.match(html, /id="product-form"[^>]*class="product-form"/u);
});
