import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-maison-jb-carousel.mjs", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const scope = readFileSync(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");
const desktopCss = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");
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
  for (const viewport of ["desktop-1366", "wide-1920", "tablet-768", "mobile-390", "mobile-390-short"]) assert.ok(audit.includes(viewport));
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
  for (const check of [
    "dailyCarouselVisible", "onlyDailyOccasionSelected", "dailySlideHasMinimalCopy",
    "dailyCarouselHasTwoProductSlides", "dailyProductImageLoaded",
    "noInternalRankingCopyInPublicCarousel", "dailyCarouselNextControlChangesFragrance",
  ]) assert.ok(audit.includes(check));
  assert.match(audit, /synthetic-daily-\*\.svg/u);
  assert.match(audit, /maison-occasion-heading h2/u);
  assert.match(audit, /maison-occasion-slide__profiles/u);
  assert.match(audit, /maison-occasion-slide__profile/u);
  assert.match(audit, /VER FRAGANCIA/u);
  assert.match(store, /window\.setInterval/u);
  assert.match(store, /focusInside \|\| manuallyPaused/u);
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
  assert.match(audit, /occasionProfileFontSize >= 13/u);
  assert.match(audit, /occasionCtaFontSize >= 13/u);
  assert.match(audit, /occasionPositionFontSize >= 13/u);
  assert.match(audit, /occasionPauseFontSize >= 13/u);

  assert.match(audit, /occasionSensoryLabelFontSize >= 13/u);
  assert.match(audit, /occasionNotesFontSize >= 14/u);
  assert.match(audit, /desktopTypographyReadable/u);
  assert.match(audit, /desktopCompositionBalanced/u);
  assert.match(audit, /mobileCompositionBalanced/u);
  assert.match(audit, /carouselShowsExactlyOneSlide/u);
  assert.match(audit, /dailyCommercialDescriptionResponsive/u);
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

test("occasion carousel audit tests the single-active-slide contract, visual balance and all responsive sizes", () => {
  assert.ok(audit.includes("dailyVisibleSlideCount"));
  assert.ok(audit.includes("dailyHiddenSlidesActuallyRemoved"));
  assert.ok(audit.includes("carouselShowsExactlyOneSlide"));
  assert.ok(audit.includes("desktopTypographyReadable"));
  assert.ok(audit.includes("desktopCompositionBalanced"));
  assert.ok(audit.includes("mobileCompositionBalanced"));
  assert.ok(audit.includes("dailyCommercialDescriptionResponsive"));
  for (const width of ["320", "360", "390", "480", "650", "651", "768", "820", "1024", "1280", "1366", "1536", "1920"]) {
    assert.ok(audit.includes("width: " + width + ","), "Missing responsive viewport width " + width);
  }
  assert.ok(audit.includes("dailyCarouselPreviousControlChangesFragrance"));
  assert.ok(audit.includes("dailyCarouselNextControlChangesFragrance"));
});
