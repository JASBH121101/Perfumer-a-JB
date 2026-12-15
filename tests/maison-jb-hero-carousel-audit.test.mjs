import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = await readFile(new URL("../scripts/audit-maison-jb-hero-carousel.mjs", import.meta.url), "utf8");
const contract = await readFile(new URL("../scripts/qa/maison-jb-hero-carousel.contract.json", import.meta.url), "utf8");
const preview = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const scope = await readFile(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");

test("hero carousel browser audit is restricted to synthetic localhost preview and captures four responsive viewports", () => {
  assert.match(audit, /127\.0\.0\.1/u);
  assert.match(audit, /isolated localhost preview/u);
  assert.match(audit, /mobile-390/u);
  assert.match(audit, /tablet-768/u);
  assert.match(audit, /desktop-1365/u);
  assert.match(audit, /wide-1920/u);
  assert.match(audit, /non-read-only request blocked/u);
  assert.match(audit, /no-horizontal-document-overflow/u);
});

test("hero carousel audit verifies initial visibility, slide navigation, image loading, placement and runtime health", () => {
  for (const required of [
    "carousel-visible-in-hero", "active-slide-visible", "hero-image-loaded",
    "slide-cta-visible", "carousel-controls-visible", "carousel-before-catalog",
    "next-control-changes-slide", "previous-control-restores-slide",
    "pagination-dot-selects-slide", "no-browser-errors", "no-http-errors"
  ]) assert.ok(audit.includes(required), "missing audit check: " + required);
});

test("visual contract requires a visible carousel in the initial hero before the catalog", () => {
  const parsed = JSON.parse(contract);
  assert.ok(parsed.requiredVisible.includes("#inicio [data-hero-carousel]"));
  assert.ok(parsed.requiredVisible.includes("#inicio .maison-hero-slide__cta"));
  assert.equal(parsed.requiredAtTop[0].selector, "#inicio [data-hero-carousel]");
  assert.equal(parsed.order[0].before, "#inicio [data-hero-carousel]");
  assert.equal(parsed.order[0].after, "#catalogo");
});

test("synthetic preview enables a populated carousel without reading or mutating production data", () => {
  assert.match(preview, /Synthetic visual QA fixture/u);
  assert.match(preview, /heroCarouselEnabled: true/u);
  assert.match(preview, /heroProductIds: \["qa-product-1", "qa-product-2"\]/u);
  assert.match(preview, /Método no disponible en el laboratorio/u);
  assert.match(preview, /PREVIEW_ROOT/u);
});

test("PR workflow runs both direct browser interaction audit and JB Expert QA full visual-contract matrix", () => {
  const start = workflow.indexOf("Certificar carrusel hero MAISON JB");
  assert.notEqual(start, -1);
  const next = workflow.indexOf("\n      - name:", start + 1);
  const block = workflow.slice(start, next);
  assert.match(block, /run_storefront_visual == 'true'/u);
  assert.match(block, /audit-maison-jb-hero-carousel\.mjs/u);
  assert.match(block, /--full-matrix/u);
  assert.match(block, /--themes=light,dark/u);
  assert.match(block, /--explore-interactions/u);
  assert.match(block, /--visual-contract=scripts\/qa\/maison-jb-hero-carousel\.contract\.json/u);
  assert.match(scope, /storefront-hero-carousel-visual-audit/u);
});
