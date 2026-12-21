import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/catalog-filter-ergonomics.css", import.meta.url), "utf8");
const visualAudit = readFileSync(new URL("../scripts/audit-storefront-variants.mjs", import.meta.url), "utf8");

test("catalog loads the dedicated filter ergonomics layer after the existing visual styles", () => {
  const link = html.indexOf("catalog-filter-ergonomics.css?v=20261219-filter-scale-v2");
  const lastExistingVisual = html.indexOf("maison-jb-clean-fragrance-carousel.css?");
  assert.ok(link > lastExistingVisual, "filter ergonomics must win over previous CSS overrides");
});

test("desktop search and filters have balanced, full-size control dimensions", () => {
  assert.match(css, /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*230px\),\s*1fr\)\)/u);
  assert.match(css, /min-height:\s*78px/u);
  assert.match(css, /filter-control-label\s*\{[\s\S]*?font-size:\s*14px\s*!important/u);
  assert.match(css, /filter-select-wrap select\s*\{[\s\S]*?min-height:\s*42px;[\s\S]*?font-size:\s*15px\s*!important/u);
  assert.match(css, /search-wrap input#search\s*\{[\s\S]*?font-size:\s*16px/u);
});

test("tablet and mobile filters use a two-column layout with larger touch controls", () => {
  assert.match(css, /@media \(min-width:\s*651px\) and \(max-width:\s*820px\)[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(css, /@media \(max-width:\s*650px\)[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/u);
  assert.match(css, /@media \(max-width:\s*650px\)[\s\S]*?min-height:\s*72px/u);
  assert.match(css, /@media \(max-width:\s*650px\)[\s\S]*?font-size:\s*14px\s*!important/u);
  assert.match(css, /@media \(max-width:\s*380px\)[\s\S]*?min-height:\s*70px/u);
});

test("all four filter controls retain accessible focus indication and dark luxury surfaces", () => {
  for (const selector of [".inspiration-filter-wrap", ".category-filter-wrap", ".family-filter-wrap", ".availability-filter-wrap"]) {
    assert.ok(css.includes(selector), "missing filter selector " + selector);
  }
  assert.match(css, /select:focus-visible\s*\{[\s\S]*?outline:\s*2px solid #E6C96F/u);
  assert.match(css, /background:\s*#1E1E1E/u);
});


test("mobile filters stack readable labels above full-width 44px selectors", () => {
  const block = css.slice(css.lastIndexOf("Mobile filter readability remediation"));
  assert.match(block, /grid-template-columns: minmax\(0, 1fr\) !important/u);
  assert.match(block, /grid-template-rows: auto auto/u);
  assert.match(block, /grid-column: auto !important/u);
  assert.match(block, /:is\(#inspiration-filter-wrap, #category-filter-wrap, #family-navigation, #availability-filter-wrap\):not\(\[hidden\]\)/u);
  assert.match(block, /#availability-filter-wrap:not\(\[hidden\]\)\s*\{\s*grid-column: auto !important/u);
  assert.match(block, /min-height: 82px/u);
  assert.match(block, /filter-control-label[\s\S]*?font-size: 13px !important/u);
  assert.match(block, /filter-select-wrap select[\s\S]*?width: 100% !important;[\s\S]*?min-height: 44px !important/u);
  assert.match(block, /@media \(max-width: 380px\)[\s\S]*?font-size: 13px !important/u);
});

test("variant audit checks all four visible filter labels and selected option text for clipping", () => {
  for (const selector of ["#inspiration-filter-wrap", "#category-filter-wrap", "#family-navigation", "#availability-filter-wrap"]) {
    assert.ok(visualAudit.includes('"'+selector+'"'), "variant audit must measure "+selector);
  }
  assert.match(visualAudit, /labelAboveControl/u);
  assert.match(visualAudit, /labelClipped/u);
  assert.match(visualAudit, /selectedTextFits/u);
  assert.match(visualAudit, /mobileFilterTextClippingFailures/u);
});


test("mobile availability filter spans both columns to preserve a usable selector width", () => {
  assert.match(css, /@media \(min-width: 381px\) and \(max-width: 650px\)[\s\S]*?#availability-filter-wrap\s*\{[^}]*grid-column:\s*1 \/ -1/u);
  assert.match(css, /#availability-filter-wrap\s*\{[^}]*grid-template-columns:\s*max-content minmax\(0, 1fr\)/u);
});


test("filter sizing applies on the static storefront even when no campaign attribute is present", () => {
  assert.doesNotMatch(css, /data-storefront-campaign/u);
  assert.match(css, /body \.catalog-section \.catalog-tools\s*\{/u);
  assert.match(css, /body \.catalog-section \.catalog-tools #availability-filter-wrap/u);
  assert.match(css, /body \.catalog-section \.catalog-tools select#availability-filter/u);
});


test("sole visible availability facet expands to the full filter row instead of auto-fit shrinkage", () => {
  assert.match(css, /\.catalog-tools:has\(#availability-filter-wrap:not\(\[hidden\]\)\):not\(:has\(#inspiration-filter-wrap:not\(\[hidden\]\), #category-filter-wrap:not\(\[hidden\]\), #family-navigation:not\(\[hidden\]\)\)\) #availability-filter-wrap/u);
  assert.match(css, /#availability-filter-wrap\s*\{[^}]*grid-column:\s*1 \/ -1/u);
  assert.match(css, /#availability-filter-wrap\s*\{[^}]*width:\s*100% !important/u);
  assert.match(css, /#availability-filter\s*\{[^}]*min-width:\s*120px !important/u);
  assert.match(css, /@media \(min-width: 381px\) and \(max-width: 650px\)[\s\S]*?height: 72px/u);
  assert.match(css, /@media \(max-width: 380px\)[\s\S]*?height: 70px/u);
});

test("final mobile filter override keeps all four facets compact", () => {
  const block = css.slice(css.lastIndexOf("Mobile compact filter controls"));
  assert.match(block, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(block, /grid-template-rows: 13px 34px/u);
  assert.match(block, /min-height: 54px !important/u);
  assert.match(block, /height: 54px !important/u);
  assert.match(block, /min-height: 34px !important/u);
  assert.match(block, /#availability-filter-wrap:not\(\[hidden\]\)\s*\{\s*grid-column: auto !important/u);
  assert.match(block, /@media \(max-width: 380px\)[\s\S]*?height: 50px !important/u);
});
