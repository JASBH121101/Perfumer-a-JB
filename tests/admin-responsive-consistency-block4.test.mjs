import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const responsive = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const baseStyles = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Block 4 responsive overrides load after the base Admin stylesheet", () => {
  assert.ok(html.indexOf("styles.css?v=") < html.indexOf("admin-mobile-pwa.css?v=20261214-product-photo-roles-v1"));
});

test("Block 4 preserves sixteen Admin routes and the established physical panels and drawer cache contract", () => {
  for (const route of ["home","catalog","organization","promotions","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security","creative"]) {
    assert.match(html, new RegExp('data-admin-nav="' + route + '"'));
  }
  for (const panel of ["home","sales","orders","catalog","credits","expenses","pdf","settings","creative"]) {
    assert.match(html, new RegExp('data-admin-panel="' + panel + '"'));
  }
  assert.match(worker, /perfumeria-jb-admin-shell-v125/u);
  assert.match(worker, /"\/assets\/admin-mobile-pwa\.css"/u);
});

test("Block 4 scopes responsive density and touch sizing to the Admin interface", () => {
  const block = responsive.slice(responsive.lastIndexOf("/* Block 4 — responsive consistency"));
  assert.ok(block.length > 0);
  assert.match(block, /@media \(max-width:650px\)/u);
  assert.match(block, /@media \(min-width:651px\) and \(max-width:900px\)/u);
  assert.match(block, /min-height:44px/u);
  assert.match(block, /min-width:0/u);
  assert.match(block, /overscroll-behavior:contain/u);
});

test("Admin secondary labels, counters and inventory rotation statuses enforce 12px", () => {
  const block = responsive.slice(responsive.lastIndexOf("/* QA follow-up — enforce the 12px minimum"));
  assert.ok(block.length > 0);
  assert.match(block, /\.admin-body \.eyebrow,[\s\S]*?\.admin-body small,[\s\S]*?font-size:12px!important/u);
  assert.match(block, /#inventory-intelligence-count/u);
  assert.match(block, /inventory-rotation-panel \.inventory-rotation-status/u);
});

test("Block 4 leaves catalog and sale application logic and base global styles untouched", async () => {
  const adminJs = await readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /admin-navigation\.js\?/u);
  assert.match(adminJs, /initializeSalesForm\(\)/u);
  assert.match(html, /id="product-form"/u);
  assert.match(html, /id="sale-form"/u);
  assert.ok(baseStyles.includes(".admin-nav"));
  assert.ok(baseStyles.includes(".admin-module"));
});
