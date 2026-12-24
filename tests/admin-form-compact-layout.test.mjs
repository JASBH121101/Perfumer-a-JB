import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Operational registration forms share a compact two-column desktop layout", () => {
  for (const id of [
    "customer-form", "sale-form", "operating-expense-form", "bank-account-create-form",
    "bank-movement-form", "bank-transfer-form", "cash-register-open-form",
    "supplier-form", "purchase-form", "purchase-receive-form", "location-branch-form",
    "location-warehouse-form", "location-transfer-form", "currency-settings-form",
    "catalog-settings-form", "storefront-form", "security-backup-register-form"
  ]) assert.ok(html.includes('id="' + id + '"'), "Admin form remains available: " + id);

  assert.match(css, /\.admin-body form\.form-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(css, /\.admin-body form\.form-grid > \.field-wide\s*\{\s*grid-column:\s*1 \/ -1/u);
  assert.match(css, /\.admin-body form\.stack-form:not\(#login-form\):not\(#setup-form\)\s*\{[\s\S]*?gap:\s*9px/u);
});

test("Mobile form layouts remain single-column with compact, usable controls", () => {
  assert.match(css, /@media \(max-width: 650px\)\s*\{[\s\S]*?form\.form-grid\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/u);
  assert.match(css, /min-height:\s*42px/u);
  assert.match(css, /form\.payment-reconciliation-filters\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(css, /form\.after-sales-policy-form \.after-sales-policy-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/u);
});

test("Specialized forms keep their section hierarchy and authentication layout is excluded", () => {
  assert.match(css, /form\.after-sales-policy-form \.after-sales-policy-grid > section\s*\{[\s\S]*?display:\s*grid/u);
  assert.match(css, /form\.stack-form:not\(#login-form\):not\(#setup-form\)/u);
  assert.ok(html.includes('id="login-form" class="stack-form"'));
  assert.ok(html.includes('id="setup-form" class="stack-form"'));
});

test("Updated compact form stylesheet is reloaded and refreshed in the Admin PWA cache", () => {
  assert.match(html, /admin-mobile-ux\.css[^"]*form-density=20261222-v5/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v120/u);
  assert.match(worker, /cache\.delete\("\/assets\/admin-mobile-ux\.css"\)/u);
});

test("Form actions retain a minimum 44px touch target while fields stay compact", () => {
  assert.match(css, /form\.form-grid, form\.stack-form[^}]*?\.form-actions \.button,[\s\S]*?min-height:\s*44px/u);
  assert.match(css, /form\.payment-reconciliation-filters > button\s*\{[\s\S]*?min-height:\s*44px/u);
  assert.match(css, /form\.after-sales-policy-form > button\[type=submit\]\s*\{\s*min-height:\s*44px/u);
});
test("Product catalogue filters adapt to the available Admin card width", () => {
  assert.match(css, /\.admin-body \.product-list-toolbar\s*\{[\s\S]*?width:\s*100%;[\s\S]*?min-width:\s*0;[\s\S]*?max-width:\s*100%/u);
  assert.match(css, /@media \(min-width: 901px\) and \(max-width: 1200px\)\s*\{[\s\S]*?\.product-list-toolbar\s*\{\s*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/u);
  assert.match(css, /@media \(max-width: 900px\)\s*\{[\s\S]*?\.product-list-toolbar\s*\{\s*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(css, /\.product-list-toolbar :is\(input, select\)\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?max-width:\s*100%/u);
});

test("Wide desktop filter columns flex to the card width instead of enforcing rigid 110px minima", () => {
  assert.match(css, /\.admin-body \.product-list-toolbar\s*\{[\s\S]*?grid-template-columns:\s*minmax\(160px,\s*1\.7fr\)\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/u);
});
