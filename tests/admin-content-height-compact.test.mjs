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
  assert.match(block, /\.admin-shell\s+#dashboard\s*\{[\s\S]*?padding-bottom:\s*calc\(var\(--admin-nav-content-height,68px\)/u);
  assert.match(styles, /\.admin-body \.admin-home-actions\s*\{[\s\S]*?display:grid;[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(block, /\.admin-shell\s*\{[\s\S]*?padding-bottom:\s*18px/u);
});

test("Block 6 avoids duplicate bottom padding while preserving fixed navigation clearance", () => {
  assert.match(styles, /\.admin-body\s*\{[\s\S]*?padding-bottom:\s*calc\(88px/u);
  assert.match(html, /admin-mobile-pwa\.css\?v=20261209-admin-mobile-clearance-v1/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v78/u);
});
