import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sharingCss = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const commercialCss = readFileSync(new URL("../public/assets/catalog-commercial.css", import.meta.url), "utf8");
const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

test("public availability labels use a readable 12px base size", () => {
  assert.match(sharingCss, /font:700 12px\/1\.35 var\(--sans\);/);
});

test("public order action keeps a compact 12px mobile target", () => {
  assert.match(commercialCss, /\.catalog-commercial-actions \.button\{width:min\(100%,260px\);min-width:0;min-height:46px;padding:10px 14px;font-size:12px\}/u);
});

test("public order action uses the storefront theme contrast token", () => {
  assert.match(commercialCss, /#open-order-dialog\{[^}]*box-shadow/u);
  assert.doesNotMatch(commercialCss, /catalog-pdf-download/u);
});

test("dark theme preserves non-text contrast for the public order action", () => {
  assert.match(commercialCss, /@media\(prefers-color-scheme:dark\)\{\s*#open-order-dialog\{border:1px solid #e4c98e;background:#e4c98e;color:#171411\}/u);
});

test("public storefront references the refreshed accessibility CSS cache versions", () => {
  assert.match(storefrontHtml, /catalog-sharing\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(storefrontHtml, /catalog-commercial\.css\?v=20261205-order-only-layout-v1/);
});
