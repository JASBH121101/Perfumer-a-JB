import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const loginUx = await readFile(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");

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
  assert.match(worker, /perfumeria-jb-admin-shell-v115/u);
});


test("Admin login labels and helper copy meet responsive readable type sizes", () => {
  const block = loginUx.slice(loginUx.lastIndexOf("accessible Admin authentication form controls"));
  assert.ok(block.includes(".login-panel .stack-form > label"));
  assert.ok(block.includes("font-size: 16px;"));
  assert.ok(block.includes("font-size: 15px;"));
  assert.ok(block.includes("font-size: 14px;"));
});

test("Admin login and module fields have visible contrast boundaries and accessible focus", () => {
  const block = loginUx.slice(loginUx.lastIndexOf("accessible Admin authentication form controls"));
  assert.ok(block.includes("border: 1px solid #8A7580 !important;"));
  assert.ok(block.includes("border: 1px solid #D4AF37 !important;"));
  assert.ok(block.includes("color: #E6C96F !important;"));
  assert.ok(block.includes("background: #D4AF37 !important;"));
  assert.ok(block.includes("outline: 3px solid rgba(230, 201, 111, .42);"));
});

test("Remember-session checkbox has a 24px visible selection area and keyboard focus", () => {
  const block = loginUx.slice(loginUx.lastIndexOf("accessible Admin authentication form controls"));
  assert.ok(block.includes("width: 24px;"));
  assert.ok(block.includes("height: 24px;"));
  assert.ok(block.includes("background: #8A7580 !important;"));
  assert.ok(block.includes("#login-remember-me:checked"));
  assert.ok(block.includes("outline: 3px solid #E6C96F;"));
});
