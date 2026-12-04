import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sharingCss = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const commercialCss = readFileSync(new URL("../public/assets/catalog-commercial.css", import.meta.url), "utf8");
const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

test("public availability labels use a readable 12px base size", () => {
  assert.match(sharingCss, /font:700 12px\/1\.35 var\(--sans\);/);
});

test("public catalog action buttons keep at least 12px text on mobile", () => {
  assert.match(
    commercialCss,
    /\.catalog-commercial-actions \.button\{width:100%;min-width:0;min-height:48px;padding:10px 10px;font-size:12\.5px\}/
  );
});

test("PDF download button uses the storefront theme contrast token", () => {
  assert.match(
    commercialCss,
    /#catalog-pdf-download\{border-color:var\(--gold-contrast\);color:var\(--gold-contrast\)\}/
  );
});

test("dark theme preserves non-text contrast for PDF and order actions", () => {
  assert.match(
    commercialCss,
    /@media\(prefers-color-scheme:dark\)\{[\s\S]*?#catalog-pdf-download\{border-color:#e4c98e;color:#e4c98e\}[\s\S]*?#open-order-dialog\{border:1px solid #e4c98e;background:#e4c98e;color:#171411\}/
  );
});

test("public storefront references the refreshed accessibility CSS cache versions", () => {
  assert.match(storefrontHtml, /catalog-sharing\.css\?v=20261204-block4-a11y-v2/);
  assert.match(storefrontHtml, /catalog-commercial\.css\?v=20261204-storefront-cta-refresh-v1/);
});
