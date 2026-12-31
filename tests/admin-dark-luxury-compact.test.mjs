import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [adminHtml, css, worker, adminScript, storefrontHtml, accountUi, accountCss, modalUi, modalCss] = await Promise.all([
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8"),
  readFile(new URL("../public/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/customer-account-ui.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/customer-account.css", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/storefront-modal-scroll-lock.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/storefront-modal-scroll-lock.css", import.meta.url), "utf8"),
]);

test("Admin loads the refreshed Dark Luxury stylesheet and rotates the installed PWA shell", () => {
  assert.match(adminHtml, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v126/u);
  assert.match(worker, /"\/assets\/admin-mobile-pwa\.css"/u);
});

test("Admin finish block uses the approved Dark Luxury palette and removes final ivory overrides", () => {
  const block = css.slice(css.lastIndexOf("/* MAISON JB — Dark Luxury compact Admin pass"));
  assert.ok(block.length > 0, "final Admin finish block exists");
  for (const token of ["#5A0D1C", "#D4AF37", "#1E1E1E", "#30242A", "#111114", "#A8893A"]) {
    assert.ok(css.includes(token), "approved palette includes " + token);
  }
  assert.match(block, /\.admin-record-review-content dt\{color:#BDB2B7\}/u);
  assert.match(block, /\.admin-record-review-content dd\{color:#F3EEE9\}/u);
  assert.doesNotMatch(block, /background\s*:\s*(?:#F6F2E9|#fffefa|#fffdfa|#f8f1e9|#e4eee5)/iu);
});

test("Product publication badges no longer inherit pale legacy surfaces", () => {
  const block = css.slice(css.lastIndexOf("/* MAISON JB — Dark Luxury compact Admin pass"));
  assert.match(block, /\.admin-body \.admin-module \.pill-status\.published[\s\S]*?background:#30242A!important[\s\S]*?color:#D4AF37!important/u);
  assert.match(block, /\.admin-body \.admin-module \.pill-status\.featured/u);
});

test("Mobile category rows keep names readable and place department selectors on their own row", () => {
  const block = css.slice(css.lastIndexOf("/* MAISON JB — Dark Luxury compact Admin pass"));
  assert.match(block, /@media\(max-width:650px\)[\s\S]*?#category-list>li\{[\s\S]*?grid-template-columns:minmax\(0,1fr\)/u);
  assert.match(block, /#category-list>li>span:last-child\{[\s\S]*?display:grid/u);
  assert.match(block, /#category-list>li>span:last-child select\{[\s\S]*?grid-column:1\/-1/u);
});

test("Mobile product cards use compact two-column details and retain every field and action", () => {
  const block = css.slice(css.lastIndexOf("/* MAISON JB — Dark Luxury compact Admin pass"));
  assert.match(block, /\.products-table-wrap tbody tr\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(block, /tbody td:not\(:first-child\):not\(:last-child\)\{[\s\S]*?grid-template-columns:minmax\(0,1\.1fr\) minmax\(0,\.9fr\)/u);
  assert.match(block, /tbody td:last-child \.table-actions\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  for (const label of ["Producto", "Tipo", "Precio", "Stock", "Ganancia / unidad", "Margen bruto", "Estado", "Acciones"]) {
    assert.ok(adminScript.includes('setAttribute("data-label","' + label + '")'), "Product card retains " + label);
  }
  assert.ok(adminHtml.includes('id="products-table"'), "Product table remains present");
});

test("The mobile account improvements remain integrated without storing passwords", () => {
  assert.match(accountUi, /name="rememberUsername" type="checkbox"/u);
  assert.match(accountUi, /localStorage\.setItem\(REMEMBERED_USERNAME_KEY, rememberedUsername\)/u);
  assert.doesNotMatch(accountUi, /localStorage\.setItem\([^\n]*password/u);
  assert.match(accountUi, /data-password-visibility="customer-login-password"/u);
  assert.match(accountUi, /data-password-visibility="customer-register-password"/u);
  assert.match(accountCss, /\.customer-password-toggle/u);
  assert.match(modalUi, /windowRef\?\.visualViewport/u);
  assert.match(modalUi, /target\.scrollIntoView\(\{ block: "nearest"/u);
  assert.match(modalCss, /--storefront-visual-height/u);
  assert.match(storefrontHtml, /interactive-widget=resizes-content/u);
});
