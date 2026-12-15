import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-maison-jb-carousel.mjs", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const scope = readFileSync(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");
const desktopCss = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");

test("carousel browser audit runs only against an isolated local preview with synthetic responses", () => {
  assert.match(audit, /restricted to the isolated localhost preview/u);
  assert.ok(audit.includes("window.PERFUMERIA_CONFIG = Object.freeze"));
  assert.ok(audit.includes("apiBaseUrl: window.location.origin + '/api/'"));
  assert.match(audit, /heroCarousel:\s*\{\s*enabled:\s*true/u);
  assert.match(audit, /route\.fetch\(\)/u);
  assert.match(audit, /selectedProducts/u);
});

test("carousel audit checks initial visibility, geometry, loaded imagery and overflow at PC, tablet and mobile widths", () => {
  for (const viewport of ["desktop-1366", "wide-1920", "tablet-768", "mobile-390"]) {
    assert.ok(audit.includes(viewport));
  }
  for (const check of [
    "carouselVisible", "twoSlidesRendered", "exactlyOneSlideActive",
    "firstSlideHasLoadedImage", "heroPrecedesCatalog", "desktopOrMobileHeightFits",
    "noCarouselHorizontalOverflow", "noPageHorizontalOverflow"
  ]) assert.ok(audit.includes(check));
});

test("carousel audit exercises next, previous, indicators and the product detail CTA", () => {
  for (const token of [
    "[data-hero-next]", "[data-hero-previous]", "[data-hero-dot]",
    "productCtaOpenedDetail", "#product-detail", "#product-page-title",
    "expectedDetailProduct.name", "await page.waitForFunction(expectedName"
  ]) assert.ok(audit.includes(token));
});

test("the pull-request workflow runs carousel browser QA whenever storefront visual coverage is selected", () => {
  const marker = "Auditoría funcional del carrusel hero — PC, tablet y móvil (PR)";
  const start = workflow.indexOf(marker);
  assert.ok(start >= 0);
  const end = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, end < 0 ? workflow.length : end);
  assert.match(block, /run_storefront_visual == 'true'/u);
  assert.match(block, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(block, /maison-jb-carousel\.json/u);
});

test("the explicit QA scope selector recognizes carousel browser audit and desktop hero CSS", () => {
  assert.match(scope, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(scope, /maison-jb-desktop-storefront\.css/u);
  assert.match(desktopCss, /#inicio\[data-hero-mode="carousel"\][\s\S]*?height: clamp\(500px, 58vw, 700px\)/u);
});
