import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [store, carouselCss, compactFilterCss, adminUxCss, storefrontHtml, adminHtml, carouselAudit, mobileAdminAudit] = await Promise.all([
  read("../public/assets/store.js"),
  read("../public/assets/maison-jb-clean-fragrance-carousel.css"),
  read("../public/assets/catalog-mobile-compact-filters.css"),
  read("../public/assets/admin-mobile-ux.css"),
  read("../public/index.html"),
  read("../public/admin/index.html"),
  read("../scripts/audit-maison-jb-carousel.mjs"),
  read("../scripts/audit-admin-mobile-functional.mjs"),
]);

test("Advisor FAB yields every occasion-carousel hit target after content and image reflow", () => {
  assert.ok(store.includes('...document.querySelectorAll(".maison-occasion-slide__cta, .maison-occasion-carousel__controls, .maison-occasion-slide__image-open")'));
  assert.ok(store.includes('const ADVISOR_COLLISION_CLEARANCE_PX = 12;'));
  assert.ok(store.includes('const occasionLayoutRoot = $("#occasion-discovery-sections");'));
  assert.ok(store.includes("obstructionLayoutObserver.observe(root"));
  assert.ok(store.includes("new ResizeObserver(scheduleAdvisorFabObstructionCheck)"));
  assert.ok(store.includes("observeOccasionObstructionTargets();"));
  assert.ok(store.includes('".maison-occasion-slide__cta",'));
  assert.ok(store.includes("box.right + clearance"));
  assert.ok(store.includes('occasionLayoutRoot.addEventListener("load"'));
  assert.ok(store.includes('window.addEventListener("pageshow", scheduleAdvisorFabObstructionCheck)'));
  assert.ok(carouselAudit.includes("advisorFabKeepsTwelvePixelClearanceFromOccasionActions"));
  assert.ok(carouselAudit.includes("advisorFabCarouselClearanceOverlapCount"));
  assert.match(carouselAudit, /advisorFabDoesNotCoverOccasionActions:\s*initial\.advisorFabCarouselCollisionResolved/u);
  assert.ok(carouselAudit.includes("await page.waitForFunction"));
});

test("olfactory profile labels deduplicate accents, punctuation and casing", () => {
  assert.ok(store.includes('.replace(/[.,;:!?]+$/gu, "").trim()'));
  assert.ok(store.includes("const key = catalogTagKey(item);"));
});

test("occasion-carousel microcopy and controls have a 13px minimum", () => {
  assert.match(carouselCss, /\.maison-occasion-slide__profile,[\s\S]*?\.maison-occasion-carousel__pause\s*\{\s*font-size:\s*13px;/u);
  assert.ok(carouselAudit.includes("initial.occasionProfileFontSize >= 13"));
  assert.ok(carouselAudit.includes("initial.occasionPauseFontSize >= 13"));
  assert.ok(carouselAudit.includes("initial.occasionSensoryLabelFontSize >= 13"));
  assert.ok(carouselAudit.includes("initial.occasionNotesFontSize >= 14"));
});

test("responsive carousel audit covers narrow 320px mobile screens", () => {
  assert.ok(carouselAudit.includes('{ name: "mobile-320", width: 320, height: 720 }'));
  assert.ok(carouselAudit.includes('{ name: "mobile-breakpoint-650", width: 650, height: 900 }'));
  assert.ok(carouselAudit.includes('{ name: "desktop-breakpoint-651", width: 651, height: 900 }'));
  assert.ok(carouselAudit.includes('{ name: "wide-1920", width: 1920, height: 1080 }'));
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
  assert.ok(storefrontHtml.includes("maison-jb-clean-fragrance-carousel.css?v=20261218-desktop-editorial-v1&readability=20261218-13px-v2"));
  assert.ok(storefrontHtml.includes("single-slide-state=20261218-v1"));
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

test("public order configuration is grouped without removing its four existing disclosures", () => {
  const group = adminHtml.indexOf('class="admin-card public-orders-settings-group"');
  const toolbar = adminHtml.indexOf('class="public-orders-toolbar"', group);
  assert.ok(group >= 0 && toolbar > group);
  for (const id of ["delivery-settings", "payment-reconciliation", "after-sales-policy-settings", "commerce-operations"]) {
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


test("inactive occasion slides are removed from layout and accessibility state", () => {
  assert.ok(store.includes('slide.hidden = inactive;'));
  assert.ok(store.includes('slide.inert = inactive;'));
  assert.ok(store.includes('slide.setAttribute("aria-hidden", inactive ? "true" : "false");'));
  assert.match(carouselCss, /\.maison-occasion-slide\[hidden\]\s*\{[^}]*display:\s*none\s*!important;/u);
  assert.ok(carouselAudit.includes("dailyVisibleSlideCount === 1"));
  assert.ok(carouselAudit.includes("dailyHiddenSlidesActuallyRemoved"));
  assert.ok(carouselAudit.includes("dailyCarouselKeepsOneSlideAfterNext"));
  assert.ok(carouselAudit.includes("dailyCarouselKeepsOneSlideAfterPrevious"));
});

test("desktop typography and composition are mandatory responsive carousel checks", () => {
  assert.ok(carouselAudit.includes("desktopTypographyReadable"));
  assert.ok(carouselAudit.includes("desktopCompositionBalanced"));
  assert.ok(carouselAudit.includes("mobileCompositionBalanced"));
  assert.ok(carouselAudit.includes("occasionDescriptionFontSize"));
  assert.ok(carouselAudit.includes('name: "desktop-breakpoint-651"'));
  assert.ok(carouselAudit.includes('name: "mobile-breakpoint-650"'));
});


test("tablet-width availability filter keeps a visible usable select from 651px to 900px", () => {
  assert.match(compactFilterCss, /@media \(min-width: 651px\) and \(max-width: 900px\)/u);
  assert.match(compactFilterCss, /grid-template-columns: max-content minmax\(96px, 1fr\)/u);
  assert.match(compactFilterCss, /#availability-filter\s*\{[^}]*min-width: 96px/u);
  assert.ok(storefrontHtml.includes("catalog-mobile-compact-filters.css?v=20261218-tablet-filter-row-v1"));
});
