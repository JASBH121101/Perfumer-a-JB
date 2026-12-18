import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const uxCss = await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");

test("Admin text controls share one width, sizing, spacing and visual treatment", () => {
  const block = css.slice(css.lastIndexOf("Admin text-field cleanup — unified dimensions"));
  assert.match(block, /input:not\(\[type=checkbox\]\):not\(\[type=radio\]\):not\(\[type=file\]\):not\(\[type=hidden\]\)/u);
  assert.match(block, /box-sizing:border-box;[\s\S]*?width:100%;[\s\S]*?min-width:0;[\s\S]*?min-height:44px/u);
  assert.match(block, /padding:10px 12px;[\s\S]*?border-radius:10px/u);
  assert.match(block, /background:var\(--white/u);
  assert.match(block, /color:var\(--ink/u);
});

test("Textareas remain readable and resizable, with consistent focus and validation states", () => {
  const block = css.slice(css.lastIndexOf("Admin text-field cleanup — unified dimensions"));
  assert.match(block, /textarea\{[\s\S]*?min-height:88px;[\s\S]*?resize:vertical/u);
  assert.match(block, /:focus-visible\{[\s\S]*?outline:2px solid/u);
  assert.match(block, /\[aria-invalid="true"\]/u);
  assert.match(block, /:disabled\{[\s\S]*?cursor:not-allowed/u);
  assert.match(block, /::placeholder\{[\s\S]*?color:var\(--muted/u);
});

test("Mobile fields use a 16px type size and PWA reloads the unified stylesheet", () => {
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?font-size:16px/u);
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v112/u);
});


test("Admin forms no longer inject example placeholders into free-text controls", async () => {
  const dynamicAdminFiles = [
    "../public/assets/admin-date-format.js",
    "../public/assets/admin-public-orders.js",
    "../public/assets/admin-commerce-operations.js",
    "../public/assets/admin-security-management.js",
  ];
  for (const file of dynamicAdminFiles) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /\.placeholder\s*=|setAttribute\(["']placeholder["']/u, file);
  }
  assert.doesNotMatch(html, /\bplaceholder\s*=/iu);
});
test("Shared Admin forms use compact Dark Luxury controls with a strong keyboard focus state", () => {
  assert.match(uxCss, /background:#1E1E1E;color:#F3EEE9/u);
  assert.match(uxCss, /outline:2px solid rgba\(212,175,55,.62\)/u);
  assert.match(uxCss, /admin-body #dashboard form label/u);
});
