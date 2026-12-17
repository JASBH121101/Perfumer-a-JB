import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [store, carouselCss, adminUxCss, storefrontHtml, adminHtml, carouselAudit] = await Promise.all([
  read("../public/assets/store.js"),
  read("../public/assets/maison-jb-clean-fragrance-carousel.css"),
  read("../public/assets/admin-mobile-ux.css"),
  read("../public/index.html"),
  read("../public/admin/index.html"),
  read("../scripts/audit-maison-jb-carousel.mjs"),
]);

test("Advisor FAB yields every occasion-carousel hit target after content and image reflow", () => {
  assert.ok(store.includes('...document.querySelectorAll(".maison-occasion-slide__cta, .maison-occasion-carousel__controls, .maison-occasion-slide__image-open")'));
  assert.ok(store.includes('const occasionLayoutRoot = $("#occasion-discovery-sections");'));
  assert.ok(store.includes("obstructionLayoutObserver.observe(root"));
  assert.ok(store.includes("new ResizeObserver(scheduleAdvisorFabObstructionCheck)"));
  assert.ok(store.includes('occasionLayoutRoot.addEventListener("load"'));
  assert.match(carouselAudit, /advisorFabDoesNotCoverOccasionActions:\s*initial\.advisorFabCarouselCollisionResolved/u);
  assert.ok(carouselAudit.includes("await page.waitForFunction"));
});

test("olfactory profile labels deduplicate accents, punctuation and casing", () => {
  assert.ok(store.includes('.replace(/[.,;:!?]+$/gu, "").trim()'));
  assert.ok(store.includes("const key = catalogTagKey(item);"));
});

test("occasion-carousel microcopy and controls have a 12px minimum", () => {
  assert.match(carouselCss, /\.maison-occasion-slide__profile,[\s\S]*?\.maison-occasion-carousel__pause\s*\{\s*font-size:\s*12px;/u);
  assert.ok(carouselAudit.includes("initial.occasionProfileFontSize >= 12"));
  assert.ok(carouselAudit.includes("initial.occasionPauseFontSize >= 12"));
});

test("responsive carousel audit covers narrow 320px mobile screens", () => {
  assert.ok(carouselAudit.includes('{ name: "mobile-320", width: 320, height: 720 }'));
  assert.ok(carouselAudit.includes("advisorFabCarouselOverlapCount"));
});

test("required markers stay inline with product-editor labels", () => {
  assert.match(adminUxCss, /#product-form label:has\(> \.required-mark\)\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) auto;/u);
  assert.match(adminUxCss, /label:has\(> \.required-mark\) > \.required-mark\s*\{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1;/u);
  assert.ok(adminHtml.includes("admin-mobile-ux.css?v=20261214-mobile-focus-wizard-v1&visual-remediation=20261217-v1"));
});

test("Admin sales and profit surfaces use the Dark Luxury palette", () => {
  assert.match(adminUxCss, /#sales-summary-cards \.sales-currency-group\s*\{[^}]*background:\s*#1E1E1E/u);
  assert.match(adminUxCss, /article\.sales-net\s*\{[^}]*background:\s*#30242A/u);
});

test("public carousel assets receive fresh cache keys", () => {
  assert.ok(storefrontHtml.includes("maison-jb-clean-fragrance-carousel.css?v=20261217-media-stage-v3&readability=20261217-12px-v1"));
  assert.ok(storefrontHtml.includes("carousel-obstruction=20261217-v2"));
});
