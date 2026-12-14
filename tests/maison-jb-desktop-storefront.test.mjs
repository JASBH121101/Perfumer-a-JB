import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../public/index.html");
const store = read("../public/assets/store.js");
const css = read("../public/assets/styles.css");
const desktop = read("../public/assets/maison-jb-desktop-storefront.css");

test("desktop brand hero starts the page without a separate top navigation bar", () => {
  assert.match(desktop, /#site-header\.maison-header\s*\{\s*display:\s*none\s*!important/u);
  assert.match(desktop, /\.hero\.hero-image\.hero-brand\s*\{[^}]*height:\s*clamp\(300px,\s*31vw,\s*480px\)/su);
  assert.match(html, /maison-jb-desktop-storefront\.css\?v=20261214-responsive-desktop-v4/u);
});

test("desktop keeps order and navigation reachable below the hero", () => {
  assert.match(store, /target\.append\(orderButton, mobileMenu\)/u);
  assert.match(desktop, /\.catalog-heading-actions #open-order-dialog/u);
  assert.match(desktop, /\.catalog-heading-actions \.maison-mobile-menu nav/u);
});

test("advisor floats at the bottom-right on desktop, never bottom-left", () => {
  assert.match(css, /#advisor-fab\s*\{\s*right:\s*24px;\s*left:\s*auto;/u);
  assert.doesNotMatch(css, /\.advisor-fab\s*\{\s*right:\s*auto;\s*left:\s*8px/u);
});

test("single-page catalog hides pagination and multi-page responses reveal it", () => {
  assert.match(html, /<div class="pagination" hidden>/u);
  assert.match(store, /if \(pagination\) pagination\.hidden = state\.pages <= 1/u);
  assert.match(store, /if \(pagination\) pagination\.hidden = true/u);
  assert.match(desktop, /\.pagination\[hidden\]\s*\{\s*display:\s*none\s*!important/u);
});

test("desktop cards, imagery and footer use the MAISON JB luxury layout", () => {
  assert.match(desktop, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /aspect-ratio:\s*4\s*\/\s*5/u);
  assert.match(desktop, /background:\s*#5A0D1C/u);
  assert.match(desktop, /background:\s*#30242A/u);
});

test("responsive catalog adapts column density from compact phones to large monitors", () => {
  assert.match(desktop, /@media \(min-width: 651px\) and \(max-width: 900px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(min-width: 1536px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(min-width: 391px\) and \(max-width: 650px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(max-width: 390px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/u);
  assert.match(desktop, /\.product-inspiration\s*\{[^}]*-webkit-line-clamp:\s*2/su);
});


test("all commercial-line sections share compact, visible product photography on desktop and mobile", () => {
  assert.match(desktop, /:is\(#product-grid, \.commercial-line-section__grid\) > \.product-card > \.product-visual/u);
  assert.match(desktop, /\.product-image-frame\s*\{\s*position:\s*absolute;\s*inset:\s*0;\s*display:\s*block;\s*width:\s*100%;\s*height:\s*100%/u);
  assert.match(desktop, /\.product-image-open\s*\{\s*position:\s*absolute;\s*inset:\s*0/u);
  assert.match(desktop, /@media \(min-width: 1536px\)[\s\S]*?:is\(#product-grid, \.commercial-line-section__grid\)\s*\{\s*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(max-width: 390px\)[\s\S]*?:is\(#product-grid, \.commercial-line-section__grid\)\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*repeat\(2,/u);
});

test("desktop hero preserves the complete SVG logo without cover-cropping or tagline clipping", () => {
  assert.match(desktop, /\.hero\.hero-image\.hero-brand\s*\{[\s\S]*?aspect-ratio:\s*auto/u);
  assert.match(desktop, /\.hero\.hero-image\.hero-brand \.hero-image-art\s*\{[\s\S]*?position:\s*relative;[\s\S]*?height:\s*auto;[\s\S]*?object-fit:\s*contain/u);
  assert.match(html, /maison-jb-desktop-storefront\.css\?v=20261214-responsive-desktop-v4/u);
});

test("desktop filters and availability controls scale up and reuse the mobile Dark Luxury card finish", () => {
  assert.match(desktop, /\.catalog-filter-group\s*\{[\s\S]*?min-height:\s*132px;[\s\S]*?padding:\s*18px 20px/u);
  assert.match(desktop, /\.catalog-filter-chip\s*\{[\s\S]*?min-height:\s*50px;[\s\S]*?font-size:\s*13px/u);
  assert.match(desktop, /#availability-filter\s*\{[\s\S]*?font-size:\s*14px/u);
  assert.match(desktop, /\.product-card>\.product-visual\s*\{\s*background:#111114!important/u);
  assert.match(desktop, /\.product-card/u);
  assert.match(desktop, /background:#1E1E1E;/u);
});

test("desktop brand hero keeps compact vertical padding at 1920px", () => {
  assert.match(desktop, /padding:\s*clamp\(18px,\s*2\.2vw,\s*30px\)\s+20px/u);
});
