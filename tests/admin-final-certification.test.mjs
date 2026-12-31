import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, styles, worker, workflow] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8"),
]);

test("final Admin certification preserves all fourteen logical routes and existing physical panels", () => {
  for (const route of ["home","catalog","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) {
    assert.match(html, new RegExp('data-admin-nav="' + route + '"'), "navigation route exists: " + route);
  }
  for (const panel of ["home","sales","orders","catalog","credits","expenses","pdf","settings","security","creative"]) {
    assert.match(html, new RegExp('data-admin-panel="' + panel + '"'), "physical panel exists: " + panel);
  }
  assert.match(html, /data-catalog-open="pdf"/u);
  assert.match(html, /data-operation-view="security-menu"/u);
  assert.match(html, /data-operation-view="credit-menu"/u);
});

test("in-person sales and public storefront orders remain separate workflows", () => {
  assert.match(html, /id="sale-form"/u);
  assert.match(html, /id="sales-table"/u);
  assert.match(html, /data-admin-panel="sales"/u);
  assert.match(html, /data-admin-panel="orders"/u);
  assert.match(html, /id="public-orders-refresh"/u);
  assert.match(html, /admin-public-orders\.js/u);
});

test("inventory controls and audit trails remain connected to Admin", () => {
  for (const id of [
    "product-stock-filter",
    "inventory-stock-alerts",
    "stock-movements-table",
    "inventory-rotation-table",
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), "inventory control remains available: " + id);
  }
});

test("mobile Admin shell keeps responsive assets and the current PWA cache generation", () => {
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(styles, /@media\s*\(max-width:\s*650px\)/u);
  assert.match(styles, /@media\s*\(min-width:\s*651px\)\s*and\s*\(max-width:\s*900px\)/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v126/u);
  assert.match(worker, /"\/assets\/admin-mobile-pwa\.css"/u);
});

test("JB Expert QA includes the integrated mobile and responsive Admin certification", () => {
  assert.match(workflow, /node --test tests\/\*\.test\.mjs/u);
  assert.match(workflow, /Matriz responsive de las dieciséis rutas Admin/u);
  assert.match(workflow, /Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión/u);
  assert.match(workflow, /Auditoría PWA instalable y fallback offline — Admin/u);
});
