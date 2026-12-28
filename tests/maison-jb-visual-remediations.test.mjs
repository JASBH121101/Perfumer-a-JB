import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [store, carouselCss, immersiveCarouselCss, adminUxCss, storefrontHtml, adminHtml, carouselAudit, mobileAdminAudit, storefrontVariantAudit] = await Promise.all([
  read("../public/assets/store.js"),
  read("../public/assets/maison-jb-clean-fragrance-carousel.css"),
  read("../public/assets/storefront-immersive-fragrance-explorer.css"),
  read("../public/assets/admin-mobile-ux.css"),
  read("../public/index.html"),
  read("../public/admin/index.html"),
  read("../scripts/audit-maison-jb-carousel.mjs"),
  read("../scripts/audit-admin-mobile-functional.mjs"),
  read("../scripts/audit-storefront-variants.mjs"),
]);

test("Advisor FAB yields every immersive discovery-carousel hit target after content and image reflow", () => {
  assert.ok(store.includes('const occasionLayoutRoot = $("#occasion-discovery-sections");'));
  assert.ok(store.includes('...document.querySelectorAll("#occasion-discovery-sections .maison-hero-slide__media'));
  assert.ok(store.includes('".maison-hero-slide__cta"'));
  assert.ok(store.includes('".maison-immersive-selector__item"'));
  assert.ok(store.includes('".maison-immersive-controls"'));
  assert.ok(store.includes("const clearance = ADVISOR_COLLISION_CLEARANCE_PX;"));
  assert.ok(store.includes("function scheduleAdvisorFabLayoutSettleChecks()"));
  assert.ok(store.includes("updateAdvisorFabObstruction();\n  scheduleAdvisorFabObstructionCheck();"));
  assert.ok(store.includes("new ResizeObserver(scheduleAdvisorFabLayoutSettleChecks)"));
  assert.ok(store.includes("observeOccasionObstructionTargets();"));
  assert.ok(store.includes('occasionLayoutRoot.addEventListener("load"'));
  assert.ok(store.includes('window.addEventListener("pageshow", scheduleAdvisorFabLayoutSettleChecks)'));
  assert.ok(store.includes('window.addEventListener("resize", scheduleAdvisorFabLayoutSettleChecks'));
  assert.ok(store.includes("box.right + clearance"));
  assert.ok(storefrontVariantAudit.includes("await page.waitForFunction"));
  assert.ok(storefrontVariantAudit.includes('fab.dataset.obstructed === "true"'));
  assert.ok(carouselAudit.includes("advisorFabDoesNotCoverCarouselActions"));
  assert.ok(carouselAudit.includes("advisorFabCollisionResolved"));
}); 

test("olfactory profile labels deduplicate accents, punctuation and casing", () => {
  assert.ok(store.includes('.replace(/[.,;:!?]+$/gu, "").trim()'));
  assert.ok(store.includes("const key = catalogTagKey(item);"));
});

test("immersive discovery carousel keeps its CTA and navigation labels readable", () => {
  assert.match(immersiveCarouselCss, /\.maison-hero-slide__cta\s*\{[\s\S]*?font-size:\s*11px;/u);
  assert.match(immersiveCarouselCss, /\.maison-immersive-selector__label\s*\{[\s\S]*?font-size:\s*9px;/u);
  assert.ok(carouselAudit.includes("fragranceCTAReadable"));
  assert.ok(carouselAudit.includes("selectorLabelReadable"));
  assert.ok(carouselAudit.includes("carouselEyebrowReadable"));
});

test("responsive carousel audit covers narrow 320px mobile screens", () => {
  assert.ok(carouselAudit.includes('{ name: "mobile-320", width: 320, height: 720 }'));
  assert.ok(carouselAudit.includes("noPageHorizontalOverflow"));
  assert.ok(carouselAudit.includes("carouselBetweenFiltersAndProductGrid"));
  assert.ok(carouselAudit.includes("originalBrandLogoRemainsVisible"));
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

test("immersive catalogue carousel stylesheet loads after the global storefront theme with a fresh cache key", () => {
  assert.ok(storefrontHtml.indexOf("storefront-immersive-fragrance-explorer.css") > storefrontHtml.indexOf("catalog-global-theme.css"));
  assert.ok(storefrontHtml.includes("storefront-immersive-fragrance-explorer.css?v=20261228-original-logo-discovery-carousel-v1"));
  assert.ok(storefrontHtml.includes("hero-carousel-engine=20261228-original-logo-discovery-carousel-v1"));
});


test("mobile dashboard keeps the existing three product KPIs visible above secondary tools", () => {
  const kpis = adminHtml.indexOf('class="stats-grid admin-home-kpis"');
  const secondary = adminHtml.indexOf('class="admin-home-secondary"');
  assert.ok(kpis >= 0 && secondary > kpis);
  for (const id of ["stat-products", "stat-published", "stat-drafts"]) {
    assert.ok(adminHtml.includes('id="' + id + '"'));
  }
  assert.ok(adminUxCss.includes(".admin-body .admin-home-kpis"));
});

test("logistics configuration is grouped while payment reconciliation remains in Finance", () => {
  const group = adminHtml.indexOf('class="admin-card public-orders-settings-group"');
  const toolbar = adminHtml.indexOf('class="public-orders-toolbar"', group);
  assert.ok(group >= 0 && toolbar > group);
  for (const id of ["delivery-settings", "after-sales-policy-settings", "commerce-operations"]) {
    const position = adminHtml.indexOf('id="' + id + '"', group);
    assert.ok(position > group && position < toolbar, "Missing order configuration disclosure: " + id);
  }
  assert.ok(adminUxCss.includes(".public-orders-settings-content"));
});

test("mobile order list uses two compact columns from 360px and remains one column at 320px", () => {
  assert.ok(adminUxCss.includes("@media (max-width: 560px)"));
  assert.ok(adminUxCss.includes("grid-template-columns: repeat(2, minmax(0, 1fr));"));
  assert.ok(adminUxCss.includes("@media (max-width: 359px)"));
  assert.ok(adminUxCss.includes("grid-template-columns: minmax(0, 1fr);"));
});

test("mobile Admin audit expands grouped order settings before interacting with nested delivery settings", () => {
  const parentOpen = mobileAdminAudit.indexOf('const orderSettingsGroup = page.locator(".public-orders-settings-group");');
  const childOpen = mobileAdminAudit.indexOf('await page.locator("#delivery-settings > summary").click();');
  assert.ok(parentOpen >= 0 && childOpen > parentOpen);
  assert.ok(mobileAdminAudit.includes('document.querySelector(".public-orders-settings-group")?.open === true'));
});


test("immersive discovery carousel measures its copy and CTA inside the responsive stage", () => {
  assert.match(immersiveCarouselCss, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-hero-slide__copy/u);
  assert.match(immersiveCarouselCss, /grid-template-rows: minmax\(500px, min\(68svh, 720px\)\) auto auto/u);
  assert.match(immersiveCarouselCss, /grid-template-rows: clamp\(260px, 70vw, 320px\) auto auto/u);
  assert.ok(carouselAudit.includes("copyContentFits"));
  assert.ok(carouselAudit.includes("ctaInsideCopy"));
  assert.ok(carouselAudit.includes("carouselContentFits"));
  assert.ok(carouselAudit.includes("fragranceCTAReadable"));
});
