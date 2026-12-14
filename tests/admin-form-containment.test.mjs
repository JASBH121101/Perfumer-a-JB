import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

test("Block 2 applies border-box and width containment to text controls and labels", () => {
  const block = css.slice(css.lastIndexOf("UX Blocks 1–2"));
  assert.match(block, /\.admin-body input[^\n]*box-sizing:border-box/u);
  assert.match(block, /\.admin-body \.form-grid>label[^\n]*min-width:0/u);
  assert.match(block, /#product-editor \.product-form-fields input[\s\S]*?box-sizing:border-box;width:100%;min-width:0;max-width:100%/u);
  assert.match(block, /#product-editor \.product-form-fields textarea\{min-height:68px;max-height:200px;resize:vertical;overflow:auto;\}/u);
});

test("Product editor is bounded by viewport width and compact on small phones", () => {
  assert.match(css, /#product-editor:not\(\[hidden\]\)\{box-sizing:border-box;width:min\(760px,calc\(100vw - 24px\)\);max-width:calc\(100vw - 24px\);\}/u);
  assert.match(css, /@media\(max-width:650px\)[\s\S]*?width:calc\(100vw - 12px\);max-width:calc\(100vw - 12px\)/u);
  assert.match(css, /@media\(max-width:380px\)[\s\S]*?width:calc\(100vw - 8px\);max-width:calc\(100vw - 8px\)/u);
  assert.match(html, /id="product-form-scroll"/u);
  assert.match(html, /class="form-actions product-form-actions(?:\\s|")/u);
});

test("Shared Admin form controls are responsive and do not force horizontal overflow", () => {
  for (const selector of [".form-grid", ".field-grid", ".inline-form", ".procurement-layout", ".procurement-form"]) {
    assert.ok(css.includes(selector), "CSS contains containment selector " + selector);
  }
  assert.match(css, /.admin-body input:not\(\[type=checkbox\]\):not\(\[type=radio\]\):not\(\[type=file\]\),.admin-body select,.admin-body textarea\{box-sizing:border-box;min-width:0;max-width:100%;\}/u);
  assert.match(css, /\.admin-body \.form-grid input[\s\S]*?width:100%/u);
});

test("Supplier operation grid rule is a valid standalone CSS selector", () => {
  assert.doesNotMatch(css, /\\n\.admin-body \.procurement-layout/u, "CSS must not contain a literal backslash-n before the supplier grid rule");
  assert.match(css, /\n\.admin-body \.procurement-layout\[data-procurement-layout\]>.supplier-operation-view:not\(\[hidden\]\)\{grid-column:1\/-1;\}/u);
});
