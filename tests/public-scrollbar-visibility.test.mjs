import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../public/assets/catalog-hide-vertical-scroll-indicator.css", import.meta.url), "utf8");
const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");

test("public catalogue and product detail hide only the vertical scroll indicator", () => {
  assert.match(storefront, /catalog-hide-vertical-scroll-indicator\.css/u);
  assert.match(css, /html\s*,\s*body:not\(\.admin-body\)\s*\{[^}]*scrollbar-width:\s*none/u);
  assert.match(css, /html::\-webkit-scrollbar:vertical/u);
  assert.match(css, /body:not\(\.admin-body\) \.product-page::\-webkit-scrollbar:vertical/u);
  assert.match(css, /body:not\(\.admin-body\) \.product-page\s*\{[^}]*scrollbar-width:\s*none/u);
  assert.doesNotMatch(css, /overflow(?:-y)?\s*:\s*hidden/u, "hiding the indicator must not disable scrolling");
  assert.doesNotMatch(admin, /catalog-hide-vertical-scroll-indicator\.css/u, "Admin is outside this change");
});
