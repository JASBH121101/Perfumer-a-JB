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
  assert.match(storefrontHtml, /catalog-commercial\.css\?v=20261208-persisted-orders-v1/);
});


const phase4StorefrontCss = readFileSync(new URL("../public/assets/maison-jb-phase4-mobile-storefront.css", import.meta.url), "utf8");
const finalCatalogCss = readFileSync(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");

test("mobile catalogue cards keep functional labels at 13px and give price a readable hierarchy", () => {
  assert.match(storefrontHtml, /maison-jb-phase4-mobile-storefront\.css\?[^"]*card-readability=20261219-v1/u);
  const guard = phase4StorefrontCss.slice(phase4StorefrontCss.lastIndexOf("Mobile product-card readability floor"));
  assert.ok(guard.length > 0, "Final mobile card readability guard must exist.");
  for (const selector of [
    ".product-kind",
    ".product-category",
    ".product-availability",
    ".product-card-stock",
    ".product-bottom .text-link",
    ".product-sensory-profile__label",
    ".product-sensory-family",
  ]) assert.ok(guard.includes(selector), "Missing 12px readability rule for " + selector);
  assert.match(guard, /font-size:\s*13px\s*!important/u);
  assert.match(guard, /\.product-price\s*\{[^}]*font-size:\s*15px\s*!important/u);
  assert.match(guard, /@media\s*\(max-width:\s*650px\)/u);
});


test("final catalog stylesheet wins over compact overrides for filters, count and product titles", () => {
  assert.match(storefrontHtml, /maison-jb-clean-fragrance-carousel\.css\?[^"]*catalog-control-readability=20261219-v5/u);
  const guard = finalCatalogCss.slice(finalCatalogCss.lastIndexOf("Final public-catalog typography guard"));
  assert.ok(guard.length > 0);
  assert.match(guard, /#category-filter[\s\S]*?#availability-filter[\s\S]*?font-size:\s*14px\s*!important/u);
  assert.match(guard, /#category-filter-wrap[\s\S]*?#availability-filter-wrap[\s\S]*?font-size:\s*16px\s*!important/u);
  assert.match(guard, /#catalog-count[\s\S]*?font-size:\s*14px\s*!important/u);
  assert.match(guard, /#product-grid \.product-card \.product-info h3[\s\S]*?font-size:\s*17px\s*!important/u);
  assert.match(guard, /@media \(min-width: 651px\) and \(max-width: 900px\)/u);
  assert.match(guard, /#catalog-count[\s\S]*?font-size:\s*15px\s*!important/u);
  assert.match(guard, /@media \(min-width: 901px\)/u);
  assert.match(guard, /#catalog-count[\s\S]*?font-size:\s*16px\s*!important/u);
  assert.match(guard, /#la-casa \.maison-house-howto p[\s\S]*?font-size:\s*14px\s*!important/u);
  assert.match(guard, /#open-order-dialog[\s\S]*?font-size:\s*13px\s*!important/u);
});


test("desktop-wide availability selector retains at least 72px beside its 16px label", () => {
  const guard = finalCatalogCss.slice(finalCatalogCss.lastIndexOf("Desktop-wide availability control"));
  assert.ok(guard.length > 0);
  assert.match(guard, /@media \(min-width: 1101px\)/u);
  assert.match(guard, /availability-filter-wrap\s*\{[^}]*flex:\s*0 0 232px/u);
  assert.match(guard, /availability-filter-wrap\s*\{[^}]*min-width:\s*232px/u);
  assert.match(guard, /#availability-filter\s*\{[^}]*min-width:\s*72px/u);
  assert.match(guard, /filter-control-label\s*\{[^}]*white-space:\s*nowrap/u);
});

test("narrow-phone availability filter stacks its label and select without horizontal overflow", () => {
  const guard = finalCatalogCss.slice(finalCatalogCss.lastIndexOf("Narrow-phone availability filter"));
  assert.ok(guard.length > 0);
  assert.match(guard, /@media \(max-width: 380px\)/u);
  assert.match(guard, /availability-filter-wrap\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) !important/u);
  assert.match(guard, /#availability-filter\s*\{[^}]*width:\s*100%/u);
  assert.match(guard, /#availability-filter\s*\{[^}]*min-width:\s*0 !important/u);
});

test("MAISON JB brand eyebrow meets responsive body-text minimums", () => {
  const guard = finalCatalogCss.slice(finalCatalogCss.lastIndexOf("Final responsive typography"));
  assert.ok(guard.length > 0);
  assert.match(guard, /@media \(max-width: 650px\)[\s\S]*?#la-casa \.maison-house-intro > p\.eyebrow[\s\S]*?font-size: 14px !important/u);
  assert.match(guard, /@media \(min-width: 651px\) and \(max-width: 900px\)[\s\S]*?#la-casa \.maison-house-intro > p\.eyebrow[\s\S]*?font-size: 15px !important/u);
  assert.match(guard, /@media \(min-width: 901px\)[\s\S]*?#la-casa \.maison-house-intro > p\.eyebrow[\s\S]*?font-size: 16px !important/u);
});

test("desktop catalog filter labels and Maison JB navigation meet readable type sizes", () => {
  const guard = finalCatalogCss.slice(finalCatalogCss.lastIndexOf("Final responsive typography"));
  assert.match(guard, /#category-filter-wrap,[\s\S]*?#availability-filter-wrap\s*\{[^}]*font-size: 16px !important/u);
  assert.match(guard, /\.catalog-heading-actions \.maison-mobile-menu > nav a\s*\{[^}]*font-size: 14px !important/u);
});
