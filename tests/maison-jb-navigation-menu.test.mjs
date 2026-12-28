import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../public/index.html");
const store = read("../public/assets/store.js");
const phase4 = read("../public/assets/maison-jb-phase4-mobile-storefront.css");
const desktop = read("../public/assets/maison-jb-desktop-storefront.css");
const navigationRefinement = read("../public/assets/maison-jb-navigation-refinement.css");

test("Maison JB menu contains useful destinations without duplicating catalog search", () => {
  assert.match(html, /<a href="#inicio">Inicio<\/a>/u);
  assert.match(html, /<a href="#catalogo">Colección<\/a>/u);
  assert.match(html, /<a href="#la-casa">La casa<\/a>/u);
  assert.match(html, /<a href="#contacto">Contacto \/ WhatsApp<\/a>/u);
  const menuStart = html.indexOf('<details class="maison-mobile-menu">');
  const menuEnd = html.indexOf("</details>", menuStart);
  const menuMarkup = html.slice(menuStart, menuEnd);
  assert.doesNotMatch(menuMarkup, /Buscar fragancias|href="#search"/u);
});

test("mobile menu closes after selection, outside interaction and Escape", () => {
  assert.match(store, /function initializeMaisonNavigationMenu\(\)/u);
  assert.match(store, /nav\.addEventListener\("click"/u);
  assert.match(store, /document\.addEventListener\("pointerdown"/u);
  assert.match(store, /event\.key !== "Escape"/u);
  assert.match(store, /summary\.focus\(\)/u);
  assert.match(store, /window\.matchMedia\("\(min-width: 901px\)"\)/u);
  assert.match(store, /desktopNavigation\.addEventListener\("change", syncMenuMode\)/u);
});

test("desktop turns the same destinations into an inline navigation row", () => {
  assert.ok(navigationRefinement.includes("@media (min-width: 901px)"));
  assert.ok(navigationRefinement.includes(".catalog-heading-actions .maison-mobile-menu > nav"));
  assert.ok(navigationRefinement.includes("position: static;"));
  assert.ok(navigationRefinement.includes("display: flex !important;"));
  assert.ok(navigationRefinement.includes(".catalog-heading-actions .maison-mobile-menu > summary"));
  assert.ok(navigationRefinement.includes("display: none !important;"));
  assert.ok(navigationRefinement.includes(".maison-mobile-menu:not([open]) > nav"));
  assert.match(navigationRefinement, /@media \(min-width: 651px\) and \(max-width: 1535px\)[\s\S]*?\.catalog-heading-actions\[data-ready="true"\]\s*\{[\s\S]*?flex: 0 1 auto;[\s\S]*?width: calc\(100vw - 48px\) !important;[\s\S]*?max-width: calc\(100vw - 48px\) !important;/u);
  assert.match(navigationRefinement, /@media \(min-width: 1536px\)[\s\S]*?\.catalog-heading-actions\[data-ready="true"\]\s*\{[\s\S]*?width: auto !important;[\s\S]*?max-width: 100% !important;[\s\S]*?flex-wrap: wrap;/u);
  assert.ok(navigationRefinement.includes("width: auto !important;"));
  assert.ok(navigationRefinement.includes("max-width: 100% !important;"));

});

test("dropdown items use consistent spacing without divider lines or double focus rings", () => {
  assert.match(phase4, /\.maison-mobile-menu nav a\s*\{[\s\S]*?border: 0 !important;[\s\S]*?border-bottom: 0 !important;/u);
  assert.match(phase4, /\.maison-mobile-menu :is\(summary, nav a\):focus-visible\s*\{[\s\S]*?outline: 1px solid #D4AF37;[\s\S]*?box-shadow: none !important;/u);
});

test("advisor yields the footer and JB footer monogram when its fixed surface overlaps", () => {
  const start = store.indexOf("function updateAdvisorFabObstruction()");
  const end = store.indexOf("function scheduleAdvisorFabObstructionCheck()", start);
  const block = store.slice(start, end);
  assert.match(block, /document\.querySelector\("\.site-footer"\)/u);
  assert.match(block, /obstructionTargets = \[[\s\S]*?\]\.filter\(Boolean\)/u);
  assert.match(store, /scheduleAdvisorFabObstructionCheck\(\);\s*function renderMaisonHeroCarousel/u);
});
