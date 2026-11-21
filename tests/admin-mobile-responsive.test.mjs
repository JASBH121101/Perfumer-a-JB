import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const adminScript = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");

test("Admin loads responsive overrides after the base stylesheet", () => {
  const base = html.indexOf("styles.css?v=");
  const responsive = html.indexOf("admin-mobile-pwa.css?v=");
  assert.ok(base >= 0, "base stylesheet is present");
  assert.ok(responsive > base, "responsive overrides load after the base stylesheet");
  assert.match(html, /viewport-fit=cover/);
});

test("Admin layout has tablet and compact-phone breakpoints", () => {
  assert.match(styles, /@media\s*\(max-width:\s*900px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*650px\)/);
  assert.match(styles, /@media\s*\(max-width:\s*380px\)/);
  assert.match(styles, /\.admin-layout\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)/);
  assert.match(styles, /\.form-grid,\s*\.field-grid\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)/);
});

test("Product and sales tables switch to labelled mobile cards", () => {
  assert.match(html, /admin-table-wrap products-table-wrap/);
  assert.match(html, /admin-table-wrap sales-table-wrap/);
  for (const label of ["Producto", "Tipo", "Precio", "Stock", "Ganancia \/ unidad", "Margen bruto", "Estado", "Acciones", "Fecha", "Cantidad", "Venta", "Costo", "Ganancia neta", "Acción"]) {
    assert.ok(adminScript.includes(`data-label="${label}"`), `mobile data label exists: ${label}`);
  }
  assert.match(styles, /\.admin-table-wrap tbody td::before\s*\{\s*content:\s*attr\(data-label\)/);
  assert.match(styles, /\.products-table-wrap tbody td:first-child,[\s\S]*\.products-table-wrap tbody td:last-child/);
});

test("Mobile controls remain touch-friendly and content is not globally clipped", () => {
  assert.match(styles, /\.table-actions button,[\s\S]*min-height:\s*40px/);
  assert.match(styles, /\.admin-actions \.button\s*\{\s*width:\s*100%/);
  assert.doesNotMatch(styles, /(?:html|body)\s*\{[^}]*overflow-x:\s*hidden/s);
});
