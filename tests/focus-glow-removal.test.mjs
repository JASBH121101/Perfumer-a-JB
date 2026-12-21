import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const adminCss = [
  await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8"),
  await readFile(new URL("../public/assets/admin-mobile-ux-category-hierarchy.css", import.meta.url), "utf8"),
].join("\n");
const catalogCss = await readFile(new URL("../public/assets/catalog-editorial-controls.css", import.meta.url), "utf8");

test("Admin form fields suppress decorative focus outlines and glow", () => {
  const block = adminCss.slice(adminCss.lastIndexOf("MAISON JB: campos sin halo"));
  assert.match(block, /:focus-visible/u);
  assert.match(block, /outline:\s*none\s*!important/u);
  assert.match(block, /box-shadow:\s*none\s*!important/u);
  assert.match(block, /#product-editor/u);
});

test("storefront form fields and search controls suppress decorative focus glow", () => {
  const block = catalogCss.slice(catalogCss.lastIndexOf("MAISON JB: eliminar halos"));
  assert.match(block, /:focus-visible/u);
  assert.match(block, /\.search-wrap:focus-within/u);
  assert.match(block, /\.order-customer-form/u);
  assert.match(block, /outline:\s*none\s*!important/u);
  assert.match(block, /box-shadow:\s*none\s*!important/u);
});
