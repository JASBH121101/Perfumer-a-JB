import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-maison-jb-carousel.mjs", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const scope = readFileSync(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");
const desktopCss = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");
const catalogFilterCss = readFileSync(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");
const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const mobileCss = readFileSync(new URL("../public/assets/maison-jb-phase4-mobile-storefront.css", import.meta.url), "utf8");

test("static hero browser audit runs only against an isolated local preview with the product carousel disabled", () => {
  assert.match(audit, /restricted to the isolated localhost preview/u);
  assert.ok(audit.includes("window.PERFUMERIA_CONFIG = Object.freeze"));
  assert.ok(audit.includes("apiBaseUrl: window.location.origin + '/api/'"));
  assert.match(audit, /heroCarousel: \{ enabled: false, productIds: \[\]/u);
  assert.match(audit, /route\.fulfill\(\{/u);
  assert.doesNotMatch(audit, /hero\?\.dataset\.heroMode === "static"/u);
  assert.match(audit, /heroProducts: \[\]/u);
  assert.match(audit, /heroCarousel: \{ enabled: false/u);
  assert.match(audit, /mode: "isolated synthetic GET-only preview with product hero disabled"/u);
});

test("static hero audit verifies the original brand cover, loaded image, geometry and overflow at PC, tablet and mobile widths", () => {
  for (const viewport of ["desktop-1366", "wide-1920", "tablet-768", "mobile-390", "mobile-short-667"]) assert.ok(audit.includes(viewport));
  for (const check of [
    "staticCoverVisible", "carouselHidden", "renderedProductSlides", "brandImageLoaded",
    "imageCentered", "imageWithinHero", "heroBeforeCatalog", "noPageHorizontalOverflow",
  ]) assert.ok(audit.includes(check));
  assert.match(audit, /\.hero-image-art/u);
});


test("the effective mobile hero stylesheet caps the complete brand logo against short and tall viewport heights", () => {
  assert.match(mobileCss, /calc\(34vh\s*\*\s*1\.382\)/u);
  assert.match(mobileCss, /max-height:\s*34vh/u);
  assert.match(mobileCss, /calc\(34svh\s*\*\s*1\.382\)/u);
  assert.match(mobileCss, /max-height:\s*34svh/u);
  assert.match(audit, /mobileBrandHeroUsesCompactHeight/u);
  assert.match(audit, /imageHeight\s*<=\s*initial\.viewportHeight\s*\*\s*0\.36/u);
});

test("the same isolated Chromium audit verifies the public Diario carousel copy, selection and autoplay", () => {
  for (const fixture of ["daily-yara-candy", "daily-fresh", "university-only"]) assert.ok(audit.includes(fixture));
  for (const viewport of ["mobile-320", "mobile-360", "mobile-390", "mobile-short-667", "mobile-480", "mobile-breakpoint-650", "desktop-breakpoint-651", "tablet-768", "tablet-820", "small-desktop-1024", "laptop-1280", "desktop-1366", "desktop-1536", "wide-1920"]) {
    assert.ok(audit.includes(viewport), "Missing carousel viewport: " + viewport);
  }
  for (const check of [
    "dailyCarouselVisible", "onlyDailyOccasionSelected", "dailySlideHasMinimalCopy",
    "dailyCarouselHasTwoProductSlides", "dailyProductImageLoaded",
    "noInternalRankingCopyInPublicCarousel", "dailyCarouselNextControlChangesFragrance",
    "dailyCarouselKeyboardArrowNavigation", "inactiveSlidesAreInert",
  ]) assert.ok(audit.includes(check));
  assert.match(audit, /synthetic-daily-\*\.svg/u);
  assert.match(audit, /maison-occasion-heading h2/u);
  assert.match(audit, /maison-occasion-slide__profiles/u);
  assert.match(audit, /maison-occasion-slide__profile/u);
  assert.match(audit, /VER FRAGANCIA/u);
  assert.match(store, /window\.setInterval/u);
  assert.match(store, /focusInside \|\| manuallyPaused/u);
  assert.ok(store.includes('carousel.dataset.qaCarousel = "maison-jb-fragrances"'));
  assert.ok(store.includes("slide.inert = inactive"));
  assert.ok(store.includes('slide.setAttribute("aria-hidden", inactive ? "true" : "false")'));
  assert.ok(store.includes('event.key === "ArrowRight"'));
  assert.ok(store.includes('event.key === "ArrowLeft"'));
  assert.ok(store.includes('slide.dataset.qaLayoutDesktop = "columns"'));
  assert.ok(store.includes('slide.dataset.qaLayoutMobile = "stack"'));
  assert.match(audit, /reducedMotion: "no-preference"/u);
});

test("Chromium audit checks the visible Todas value, compact occasion card and readable mobile typography", () => {
  for (const check of [
    "availabilityDefaultVisible",
    "mobileOccasionCarouselReadable",
    "mobileTypographyBalanced",
    "availabilitySelectedLabel",
    "occasionSlideHeight",
    "occasionProfileFontSize",
    "occasionCtaFontSize",
    "occasionPositionFontSize",
    "occasionPauseFontSize",
    "advisorFabCarouselOverlapCount",
    "advisorFabDoesNotCoverOccasionActions",
    "duplicateOccasionIntroVisible",
    "mobileAdvisorContrast",
    "mobileAdvisorFabCompact",
    "dailyMinimalSlideCopy",
    "occasionImageWithinMedia",
    "occasionImageButtonWithinMedia",
    "occasionMediaBounds",
    "occasionImageBounds",
    "occasionImageButtonBounds",
    "fragrancePhotoElementStaysInsideItsStage",
    "fragrancePhotoButtonStaysInsideItsStage",
    "occasionCopyBelowMedia",
    "occasionCopyBesideMedia",
    "occasionImageObjectFit",
    "occasionImageFilter",
    "occasionMediaOverflowY",
    "fragrancePhotoStaysInsideItsStage",
    "copyMatchesResponsivePhotoLayout",
    "photoUsesContainedSizing",
    "photoHasNoRectangleDropShadow",
    "photoStageClipsOverflow",
    "photoCannotOverlapAromaticLabels",
    "carouselUsesResponsiveLayout",
    "occasionSlideFlexDirection",
    "hasFragranceCTA",
    "mobile-360",
  ]) assert.ok(audit.includes(check), "Missing responsive visual assertion: " + check);
  assert.match(audit, /selectedOptions\?\.\[0\]/u);
  assert.match(audit, /availabilitySelectedLabel === "Todas"/u);
  assert.match(audit, /occasionSlideHeight <= 600/u);
  assert.match(audit, /occasionGridColumns/u);
  assert.match(audit, /occasionCopyBesideMedia/u);
  assert.match(audit, /initial\.viewportWidth > 650/u);
  assert.match(audit, /occasionGridColumns\.trim\(\)\.split/u);
  assert.match(audit, /occasionImageHeight >= 180/u);
  assert.match(audit, /occasionProfileFontSize >= 12/u);
  assert.match(audit, /occasionCtaFontSize >= 12/u);
  assert.match(audit, /occasionPositionFontSize >= 12/u);
  assert.match(audit, /occasionPauseFontSize >= 12/u);
  assert.match(audit, /advisorFabDoesNotCoverOccasionActions/u);
  assert.match(audit, /duplicateIntroRemoved: !initial\.duplicateOccasionIntroVisible/u);
  assert.match(audit, /advisorInputBackground === "rgb\(23, 20, 23\)"/u);
  assert.match(audit, /advisorFabWidth <= 124/u);
  assert.match(audit, /dailyCarouselCTAIsVisible/u);
  assert.ok(audit.includes('maison-occasion-carousel__arrow[aria-label="Siguiente fragancia"]'));
});

test("the live Chromium fixture keeps punctuation-tainted research attributes out of the minimal carousel copy", () => {
  assert.match(audit, /olfactoryFamily: "Frutal, dulce, gourmand\.\."/u);
  assert.match(audit, /topNotes: \["Frutos rojos\.\.", "cítricos\.\.\."\]/u);
  assert.match(audit, /dailyMinimalSlideCopy/u);
  assert.match(audit, /maison-occasion-slide__profiles/u);
  assert.match(audit, /VER FRAGANCIA/u);
});

test("static hero audit does not simulate product carousel controls or product-detail navigation", () => {
  assert.doesNotMatch(audit, /\[data-hero-next\]|\[data-hero-previous\]|\[data-hero-dot\]/u);
  assert.doesNotMatch(audit, /data-hero-product|productCtaOpenedDetail/u);
  assert.match(audit, /-static-cover\.png/u);
});

test("the pull-request workflow runs the static brand hero audit when storefront visual coverage is selected", () => {
  const marker = "Auditoría funcional del hero de marca estático — PC, tablet y móvil (PR)";
  const start = workflow.indexOf(marker);
  assert.ok(start >= 0);
  const end = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, end < 0 ? workflow.length : end);
  assert.match(block, /run_storefront_visual == 'true'/u);
  assert.match(block, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(block, /maison-jb-static-hero\.json/u);
});

test("the explicit QA scope selector recognizes the hero audit and desktop brand-cover layout", () => {
  assert.match(scope, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(scope, /maison-jb-desktop-storefront\.css/u);
  assert.match(desktopCss, /\.hero\.hero-image\.hero-brand/u);
});

test("occasion carousel must expose only one visible slide even when desktop grid styles are active", () => {
  const css = readFileSync(new URL("../public/assets/maison-jb-clean-fragrance-carousel.css", import.meta.url), "utf8");
  assert.match(css, /\.maison-occasion-slide\[hidden\]\s*\{\s*display:\s*none\s*!important/u);
  assert.match(audit, /onlyOneOccasionSlideIsActuallyVisible: initial\.occasionVisibleSlideCount === 1/u);
  assert.match(audit, /occasionVisibleSlideCount/u);
});

test("desktop, tablet and mobile visual QA enforce legible typography and balanced columns", () => {
  for (const check of [
    "desktopTypographyMeetsLegibilityFloor",
    "desktopColumnsHaveBalancedEditorialProportions",
    "mobileTypographyMeetsLegibilityFloor",
    "occasionDescriptionFontSize",
    "occasionNotesFontSize",
    "occasionTitleFontSize",
    "occasionEyebrowFontSize",
    "occasionMediaColumnRatio",
    "occasionSlideMediaBounds",
    "occasionSlideCopyBounds",
  ]) assert.ok(audit.includes(check), "Missing all-viewport visual criterion: " + check);
  assert.ok(audit.includes("occasionDescriptionFontSize >= (initial.viewportWidth > 1100 ? 16 : 15)"));
  assert.match(audit, /occasionNotesFontSize >= 14/u);
  assert.match(audit, /occasionMediaColumnRatio >= 0\.38/u);
  assert.match(audit, /occasionMediaColumnRatio <= 0\.52/u);
});


test("carousel audit measures desktop editorial text clipping and readability", () => {
  assert.ok(audit.includes("occasionDescriptionOverflow"));
  assert.ok(audit.includes("occasionEyebrowFontSize"));
  assert.ok(audit.includes("carouselEditorialDescriptionNotClipped"));
  assert.ok(audit.includes("carouselEditorialTypographyLegible"));
  assert.ok(audit.includes("desktopTypographyMeetsLegibilityFloor"));
});


test("Chromium visual audit measures all four catalog filter controls at readable, usable dimensions", () => {
  for (const viewport of ["mobile-320", "mobile-360", "mobile-390", "mobile-breakpoint-650", "desktop-breakpoint-651", "tablet-768", "tablet-820", "small-desktop-1024", "laptop-1280", "desktop-1366", "desktop-1536", "wide-1920"]) {
    assert.ok(audit.includes(viewport), "Missing filter-control viewport: " + viewport);
  }
  for (const metric of [
    "catalogFilterControls",
    "wrapperWidth",
    "wrapperHeight",
    "labelFontSize",
    "selectWidth",
    "selectHeight",
    "selectFontSize",
    "selectInsideWrapper",
    "catalogFilterControlsMeetResponsiveDimensions",
  ]) assert.ok(audit.includes(metric), "Missing measured filter-control metric: " + metric);
  assert.match(audit, /document\.querySelectorAll\("\.catalog-section \.catalog-tools \.filter-select-wrap"\)/u);
  assert.match(audit, /catalogFilterControls\.length === 4/u);
  assert.match(audit, /wrapperHeight: 82, labelFontSize: 15, selectHeight: 44, selectFontSize: 16/u);
  assert.match(audit, /wrapperHeight: 78, labelFontSize: 14, selectHeight: 44, selectFontSize: 15/u);
  assert.match(audit, /wrapperHeight: 72, labelFontSize: 13, selectHeight: 42, selectFontSize: 14/u);
  assert.match(audit, /selectInsideWrapper/u);
});



test("catalog filters use full-size desktop, tablet, and mobile controls with a cache-busted stylesheet", () => {
  assert.ok(storefrontHtml.includes("maison-jb-clean-fragrance-carousel.css"));
  assert.ok(storefrontHtml.includes("filter-control-dimensions=20261219-v5"));
  const guard = catalogFilterCss.slice(catalogFilterCss.lastIndexOf("Final catalog-filter control sizing"));
  assert.ok(guard.length > 0);
  for (const declaration of [
    "grid-template-columns: repeat(4, minmax(0, 1fr)) !important;",
    "min-height: 82px !important;",
    "font-size: 15px !important;",
    "height: 44px !important;",
    "font-size: 16px !important;",
    "@media (min-width: 651px) and (max-width: 900px)",
    "grid-template-columns: repeat(2, minmax(0, 1fr)) !important;",
    "@media (max-width: 650px)",
    "font-size: 13px !important;",
    "font-size: 14px !important;",
    "@media (max-width: 340px)",
    "grid-template-columns: minmax(0, 1fr) !important;",
  ]) assert.ok(guard.includes(declaration), "Missing expected filter-control rule: " + declaration);
  const responsiveType = catalogFilterCss.slice(catalogFilterCss.lastIndexOf("Raise the two filters targeted"));
  assert.ok(responsiveType.includes("#catalogo.catalog-section .catalog-tools select#category-filter"));
  assert.ok(responsiveType.includes("#catalogo.catalog-section .catalog-tools select#availability-filter"));
  assert.ok(!responsiveType.includes("#catalogo .catalog-section .catalog-tools"));
});


test("catalog classification filter retains its distinct MAISON JB burgundy boundary", () => {
  assert.ok(storefrontHtml.includes("filter-control-dimensions=20261219-v5"));
  const classificationGuard = catalogFilterCss.slice(catalogFilterCss.lastIndexOf("Preserve the established burgundy classification control"));
  assert.ok(classificationGuard.includes("#family-navigation"));
  assert.ok(classificationGuard.includes("background: #1E1E1E !important;"));
  assert.ok(classificationGuard.includes("border-color: #493740 !important;"));
});
