import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../public/index.html");
const store = read("../public/assets/store.js");
const css = read("../public/assets/styles.css");
const desktop = read("../public/assets/maison-jb-desktop-storefront.css");
const navigationRefinement = read("../public/assets/maison-jb-navigation-refinement.css");
const editorialControls = read("../public/assets/catalog-editorial-controls.css");
const globalTheme = read("../public/assets/catalog-global-theme.css");
const globalThemeScript = read("../public/assets/catalog-theme.js");
const visualRefinements = read("../public/assets/catalog-compact-visual-refinements.css");
const filterResponsive = read("../public/assets/catalog-filter-ergonomics-desktop-floor.css");

test("desktop brand hero starts the page without a separate top navigation bar", () => {
  assert.match(desktop, /#site-header\.maison-header\s*\{\s*display:\s*none\s*!important/u);
  assert.match(desktop, /#inicio\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)\s*\{[^}]*height:\s*clamp\(280px,\s*25vw,\s*370px\)/su);
  assert.match(html, /compact-static-hero=20261216-v4/u);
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
  assert.match(desktop, /aspect-ratio:\s*4\s*\/\s*4\.5/u);
  assert.match(desktop, /background:\s*#5A0D1C/u);
  assert.match(desktop, /background:\s*#30242A/u);
});

test("responsive catalog adapts column density from compact phones to large monitors", () => {
  assert.match(desktop, /@media \(min-width: 651px\) and \(max-width: 900px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(min-width: 1100px\) and \(max-width: 1279px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /@media \(min-width: 1280px\)[\s\S]*?#product-grid\s*\{\s*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(desktop, /#product-grid > \.product-card \.product-visual\s*\{[\s\S]*?aspect-ratio:\s*4\s*\/\s*4\.5/u);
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
  assert.ok(desktop.includes('#inicio.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) {'));
  assert.ok(desktop.includes("aspect-ratio:auto;"));
  assert.ok(desktop.includes("overflow:hidden;"));
  assert.ok(desktop.includes('#inicio.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) .hero-image-art {'));
  assert.ok(desktop.includes("width:min(100%,clamp(320px,calc(28vw - 20px),467px));"));
  assert.ok(desktop.includes("height:auto;"));
  assert.ok(desktop.includes("max-height:none;"));
  assert.ok(desktop.includes("object-fit: contain;"));
  assert.match(html, /compact-static-hero=20261216-v4/u);
});

test("desktop catalog toolbar keeps collection tabs and availability in one compact editorial row", () => {
  assert.ok(html.includes("catalog-editorial-controls.css?v=20261214-editorial-filters-v1"));
  assert.match(editorialControls, /\.catalog-tools\{[\s\S]*?display:flex;[\s\S]*?flex-wrap:nowrap/u);
  assert.match(editorialControls, /\.catalog-collection-filter:not\(\[hidden\]\)[\s\S]*?display:flex;[\s\S]*?min-height:44px/u);
  assert.match(editorialControls, /\.catalog-collection-tabs \.catalog-filter-chip\.is-active::after[\s\S]*?height:2px;[\s\S]*?background:#D4AF37/u);
  assert.match(editorialControls, /\.availability-filter-wrap\{[\s\S]*?flex:0 0 190px;[\s\S]*?min-height:44px/u);
  assert.doesNotMatch(editorialControls, /min-height:\s*132px/u);
  assert.match(desktop, /#availability-filter\s*\{[\s\S]*?font-size:\s*14px/u);
  assert.match(desktop, /\.product-card/u);
});

test("desktop brand hero keeps compact vertical padding at 1920px", () => {
  assert.ok(desktop.includes("padding: 20px 24px 12px;"));
  assert.ok(desktop.includes("height: clamp(280px, 25vw, 370px);"));
});


test("desktop exposes the Maison JB navigation inline instead of an overlapping dropdown", () => {
  assert.match(html, /href="#contacto">Contacto \/ WhatsApp<\/a>/u);
  assert.doesNotMatch(html, /href="#search">Buscar fragancias<\/a>/u);
  assert.match(navigationRefinement, /@media \(min-width: 901px\)[\s\S]*?\.catalog-heading-actions \.maison-mobile-menu > nav\s*\{[\s\S]*?position: static;[\s\S]*?display: flex !important;/u);
  assert.match(navigationRefinement, /\.catalog-heading-actions \.maison-mobile-menu > summary\s*\{\s*display: none !important;/u);
});

test("desktop hero gives the master logo clear space above the crown", () => {
  assert.match(desktop, /padding: 20px 24px 12px/u);
  assert.ok(desktop.includes("grid-template-rows: minmax(0, 1fr);"));
  assert.ok(desktop.includes('#inicio.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) .hero-image-art {'));
  assert.ok(desktop.includes("width:min(100%,clamp(320px,calc(28vw - 20px),467px));"));
  assert.ok(desktop.includes("height:auto;"));
  assert.ok(desktop.includes("max-height:none;"));
  assert.ok(desktop.includes('#inicio.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) .maison-hero-static{'));
  assert.ok(desktop.includes('#inicio.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) .hero-image-art{'));
  assert.ok(desktop.includes("width:100%;"));
  assert.ok(desktop.includes("height:auto;"));
  assert.match(html, /compact-static-hero=20261216-v4/u);
});


test("Maison JB exposes a persistent global light/dark storefront theme", () => {
  assert.ok(html.includes('id="catalog-theme-toggle"'));
  assert.ok(html.includes("catalog-global-theme.css"));
  assert.ok(html.includes("catalog-theme.js"));
  assert.ok(globalTheme.includes('html[data-theme="light"] body[data-storefront-template][data-storefront-campaign]'));
  assert.ok(globalTheme.includes("--paper: #F7F3EB"));
  assert.ok(globalTheme.includes("--white: #FFFDF9"));
  assert.ok(globalTheme.includes(".site-footer"));
  assert.ok(globalTheme.includes(".product-page"));
  assert.ok(globalTheme.includes(".order-dialog"));
  assert.ok(globalThemeScript.includes('root.dataset.theme = theme'));
  assert.ok(globalThemeScript.includes("localStorage.getItem(STORAGE_KEY)"));
  assert.ok(globalThemeScript.includes("localStorage.setItem(STORAGE_KEY, nextTheme)"));
  assert.ok(globalThemeScript.includes('new URLSearchParams(window.location.search).get("catalog-theme")'));
  assert.ok(visualRefinements.includes("grid-template-rows: 12px 40px !important"));
  assert.ok(visualRefinements.includes("min-height: 60px !important"));
  assert.ok(!html.includes("catalog-filter-themes.css"));
  assert.ok(!html.includes("catalog-filter-theme.js"));
  assert.ok(!desktop.includes("body[data-storefront-template] .catalog-section .catalog-tools .search-wrap"));
});
