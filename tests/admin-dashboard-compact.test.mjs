import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Dashboard retains all existing metrics, alerts, charts and movement history", () => {
  for (const id of [
    "stat-products",
    "stat-published",
    "stat-drafts",
    "inventory-stock-alerts",
    "inventory-summary-cards",
    "inventory-type-chart",
    "inventory-capital-chart",
    "inventory-audience-chart",
    "stock-movements-table"
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), "dashboard host remains: " + id);
  }
});

test("Inventory charts share a responsive dashboard grid", () => {
  const start = html.indexOf('<div class="admin-home-chart-grid">');
  const end = html.indexOf("</div>", html.indexOf('id="inventory-capital-chart"'));
  assert.ok(start >= 0, "chart grid wrapper exists");
  assert.ok(end > start, "chart grid wrapper closes after both chart hosts");
  const grid = html.slice(start, end);
  assert.match(grid, /inventory-type-chart/);
  assert.match(grid, /inventory-capital-chart/);
  assert.match(html, /Inventario por público objetivo/);
  assert.match(html, /Dama, Caballero o Unisex/);
});

test("Dashboard receives compact desktop and mobile layout rules", () => {
  assert.match(styles, /\.admin-home-dashboard\s*\{[\s\S]*?gap:\s*12px/);
  assert.match(styles, /\.admin-home-chart-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\s*\(max-width:\s*650px\)[\s\S]*?\.admin-home-dashboard \.inventory-kpi-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/);
});

test("Dashboard PWA shell cache is bumped to prevent stale layout assets", () => {
  assert.match(worker, /perfumeria-jb-admin-shell-v119/);
});
