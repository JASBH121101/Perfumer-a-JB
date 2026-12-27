import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Block 6 mobile Admin panels and cards are content-sized", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 6 — content-sized mobile Admin"));
  assert.ok(block.length > 0, "Block 6 mobile spacing rules exist");
  assert.match(block, /@media\s*\(max-width:\s*650px\)/u);
  assert.match(block, /\.admin-module\s*\{[\s\S]*?height:\s*auto/u);
  assert.match(block, /\.admin-module\s*\{[\s\S]*?min-height:\s*0/u);
  assert.match(block, /\.admin-shell\s+#dashboard\s*\{[\s\S]*?padding-bottom:\s*0/u);
  assert.match(block, /\.admin-shell\s*\{[\s\S]*?padding-bottom:\s*18px/u);
});

test("Block 6 avoids duplicate bottom padding after navigation moves into the mobile drawer", () => {
  assert.match(styles, /Admin mobile off-canvas navigation/u);
  assert.match(styles, /padding-bottom:18px!important;scroll-padding-bottom:18px!important/u);
  assert.match(styles, /\.admin-nav-backdrop\{[^}]*position:fixed/u);
  assert.match(html, /admin-mobile-pwa\.css\?v=20261214-product-photo-roles-v1/u);
  assert.match(html, /desktop-sidebar-viewport=20261224-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v121/u);
});
