import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminScript = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("finance rate audit displays Spanish event names and Nicaragua-localized dates", () => {
  assert.match(adminScript, /formatFinanceEventDate\(row\.date\)/u);
  for (const label of [
    "Factura de venta",
    "Cobro de venta",
    "Factura de compra",
    "Pago a proveedor",
    "Gasto operativo",
  ]) assert.ok(adminScript.includes(label), "Missing Spanish event label: " + label);
  assert.match(adminScript, /Monto en moneda original/u);
  assert.match(adminScript, /Operaciones agrupadas/u);
  assert.doesNotMatch(adminScript, /escapeHtml\(row\.date\)/u);
});

test("admin loads the segmented date helper and refreshed PWA assets", () => {
  assert.match(adminScript, /admin-date-format\.js\?v=20261204-date-segments-v1/u);
  assert.match(adminHtml, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(adminHtml, /admin-v2\.js\?v=20261216-multi-occasion-picker-v1&jbae-autofill=20261217-research-evidence-v1&jbae-local-cache=20261217-b2-local-cache-v1&product-photo-roles=20261214-v1&saved-photo-review=20261213-v5/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v104/u);
});
