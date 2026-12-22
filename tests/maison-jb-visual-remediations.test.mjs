import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [store, carouselCss, adminUxCss, storefrontHtml, adminHtml, carouselAudit, mobileAdminAudit, storefrontVariantAudit] = await Promise.all([
  read("../public/assets/store.js"),
  read("../public/assets/maison-jb-clean-fragrance-carousel.css"),
  read("../public/assets/admin-mobile-ux.css"),
  read("../public/index.html"),
  read("../public/admin/index.html"),
  read("../scripts/audit-maison-jb-carousel.mjs"),
  read("../scripts/audit-admin-mobile-functional.mjs"),
  read("../scripts/audit-storefront-variants.mjs"),
]);

test("Advisor FAB yields every occasion-carousel hit target after content and image reflow", () => {
  assert.ok(store.includes('...document.querySelectorAll(".maison-occasion-slide__cta, .maison-occasion-carousel__controls, .maison-occasion-slide__image-open")'));
  assert.ok(store.includes('const ADVISOR_COLLISION_CLEARANCE_PX = 12;'));
  assert.ok(store.includes('const occasionLayoutRoot = $("#occasion-discovery-sections");'));
  assert.ok(store.includes("function scheduleAdvisorFabLayoutSettleChecks()"));
  assert.ok(store.includes("updateAdvisorFabObstruction();\n  scheduleAdvisorFabObstructionCheck();"));
  assert.ok(store.includes("new ResizeObserver(scheduleAdvisorFabLayoutSettleChecks)"));
  assert.ok(storefrontVariantAudit.includes("await page.waitForFunction"));
  assert.ok(storefrontVariantAudit.includes("fab.dataset.obstructed === \"true\""));

  assert.ok(store.includes('const campaignBannerLayoutRoot = $("#storefront-campaign-banner");'));
  assert.ok(store.includes("campaignBannerLayoutRoot,"));
  assert.ok(store.includes("...document.querySelectorAll(catalogueObstructionSelectors)"));
  assert.ok(store.includes("[catalogueLayoutRoot, campaignBannerLayoutRoot, occasionLayoutRoot].filter(Boolean)"));
  assert.ok(store.includes("obstructionLayoutObserver.observe(root"));
  assert.ok(store.includes("new ResizeObserver(scheduleAdvisorFabObstructionCheck)"));
  assert.ok(store.includes("observeOccasionObstructionTargets();"));
  assert.ok(store.includes('".maison-occasion-slide__cta",'));
  assert.ok(store.includes("box.right + clearance"));
  assert.ok(store.includes('occasionLayoutRoot.addEventListener("load"'));
  assert.ok(store.includes('window.addEventListener("pageshow", scheduleAdvisorFabLayoutSettleChecks)'));
  assert.ok(store.includes('window.addEventListener("resize", scheduleAdvisorFabLayoutSettleChecks'));
  assert.match(store, /"#availability-filter-wrap",\s*"#inspiration-filter-wrap"/u);
  assert.ok(store.includes("[120, 360].map(delay =>"));
  assert.ok(store.includes("const slideExitTransitions = new WeakMap();"));
  assert.ok(store.includes("const cancelSlideExit = slide =>"));
  assert.ok(store.includes("cancelSlideExit(nextSlide);"));
  assert.ok(store.includes("slides[activeSlideIndex] !== previousSlide"));
  assert.ok(store.includes("window.clearTimeout(transition.timer);"));
  assert.ok(carouselAudit.includes("await page.waitForTimeout(620)"));
  assert.ok(carouselAudit.includes("advisorFabKeepsTwelvePixelClearanceFromOccasionActions"));
  assert.ok(carouselAudit.includes("advisorFabCarouselClearanceOverlapCount"));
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
  assert.ok(storefrontHtml.includes("maison-jb-clean-fragrance-carousel.css?v=20261218-carousel-visibility-typography-v2&readability=all-viewports-v2"));
  assert.ok(storefrontHtml.includes("carousel-obstruction=20261217-v3"));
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


test("published carousel keeps editorial copy unclipped and all public labels at a readable size", () => {
  assert.match(carouselCss, /grid-template-rows:\s*minmax\(560px, auto\)/u);
  assert.match(carouselCss, /maison-occasion-slide__description\s*\{[\s\S]*?overflow:\s*visible/u);
  assert.match(carouselCss, /product-sensory-family[\s\S]*?font-size:\s*13px !important/u);
  assert.match(carouselCss, /filter-control-label[\s\S]*?font-size:\s*13px !important/u);
  assert.ok(store.includes('document.createElement("div");'));
  assert.ok(carouselAudit.includes("carouselEditorialDescriptionNotClipped"));
  assert.ok(carouselAudit.includes("desktopTypographyMeetsLegibilityFloor"));
});
