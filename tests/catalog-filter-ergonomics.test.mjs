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

test("tablet and mobile filters use a compact, readable two-column sizing contract", () => {
  const block = css.slice(css.lastIndexOf("MAISON JB — unified responsive filter sizing contract"));
  assert.match(block, /@media \(min-width:651px\)[\s\S]*?repeat\(2,minmax\(170px,1fr\)\)/u);
  assert.match(block, /@media \(min-width:901px\)[\s\S]*?repeat\(4,minmax\(170px,1fr\)\)/u);
  assert.match(block, /min-height:78px!important/u);
  assert.match(block, /font-size:14px!important/u);
  assert.match(block, /min-height:42px!important/u);
  assert.match(block, /@media \(min-width:341px\) and \(max-width:650px\)[\s\S]*?min-height:60px!important/u);
  assert.match(block, /font-size:11px!important/u);
  assert.match(block, /min-height:40px!important/u);
  assert.match(block, /@media \(max-width:340px\)[\s\S]*?min-height:58px!important/u);
  assert.match(block, /min-height:39px!important/u);
});

test("all four filter controls retain accessible focus indication and dark luxury surfaces", () => {
  for (const selector of [".inspiration-filter-wrap", ".category-filter-wrap", ".family-filter-wrap", ".availability-filter-wrap"]) {
    assert.ok(css.includes(selector), "missing filter selector " + selector);
  }
  assert.match(css, /select:focus-visible\s*\{[\s\S]*?outline:\s*2px solid #E6C96F/u);
  assert.match(css, /background:\s*#1E1E1E/u);
});


test("mobile filter labels remain above compact full-width selectors in the final layout", () => {
  const block = css.slice(css.lastIndexOf("MAISON JB — unified responsive filter sizing contract"));
  assert.match(block, /grid-template-columns:minmax\(0,1fr\)!important/u);
  assert.match(block, /grid-template-rows:13px 40px!important/u);
  assert.match(block, /\.filter-control-label\s*\{[\s\S]*?font-size:11px!important/u);
  assert.match(block, /select:is\([\s\S]*?width:100%!important;[\s\S]*?min-height:40px!important/u);
  assert.match(block, /@media \(max-width:340px\)[\s\S]*?grid-template-rows:12px 39px!important/u);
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


test("mobile availability remains a peer facet in the compact two-column filter grid", () => {
  const block = css.slice(css.lastIndexOf("MAISON JB — unified responsive filter sizing contract"));
  assert.match(block, /#availability-filter-wrap:not\(\[hidden\]\)\s*\{\s*grid-column:auto!important/u);
  assert.match(block, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
});


test("filter sizing applies on the static storefront even when no campaign attribute is present", () => {
  assert.doesNotMatch(css, /data-storefront-campaign/u);
  assert.match(css, /body \.catalog-section \.catalog-tools\s*\{/u);
  assert.match(css, /body \.catalog-section \.catalog-tools #availability-filter-wrap/u);
  assert.match(css, /body \.catalog-section \.catalog-tools select#availability-filter/u);
});


test("the active responsive contract overrides legacy full-row availability rules", () => {
  const block = css.slice(css.lastIndexOf("MAISON JB — unified responsive filter sizing contract"));
  assert.ok(block.length > 0);
  assert.match(block, /#availability-filter-wrap:not\(\[hidden\]\)\s*\{\s*grid-column:auto!important/u);
  assert.doesNotMatch(block, /grid-column:\s*1 \/ -1/u);
  assert.match(block, /height:60px!important/u);
  assert.match(block, /@media \(max-width:340px\)[\s\S]*?height:58px!important/u);
});

test("final mobile filter contract keeps controls compact without shrinking tap targets", () => {
  const block = css.slice(css.lastIndexOf("MAISON JB — unified responsive filter sizing contract"));
  assert.match(block, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(block, /grid-template-rows:13px 40px!important/u);
  assert.match(block, /min-height:60px!important/u);
  assert.match(block, /height:60px!important/u);
  assert.match(block, /min-height:40px!important/u);
  assert.match(block, /#availability-filter-wrap:not\(\[hidden\]\)\s*\{\s*grid-column:auto!important/u);
  assert.match(block, /@media \(max-width:340px\)[\s\S]*?height:58px!important/u);
});


test("Desktop and tablet filter labels/selectors override legacy ID-level typography",()=>{
  const block=css.slice(css.lastIndexOf("MAISON JB — desktop/tablet filter type scale"));
  assert.match(block,/@media \(min-width:651px\)/u);
  assert.match(block,/\) \.filter-control-label\s*\{\s*font-size:14px!important/u);
  assert.match(block,/\) select\s*\{\s*font-size:15px!important/u);
});
