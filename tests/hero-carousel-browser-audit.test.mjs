import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-maison-jb-carousel.mjs", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
const explorerCss = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8");
const scope = readFileSync(new URL("../scripts/select-qa-scope.mjs", import.meta.url), "utf8");
const desktopCss = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");
const catalogFilterCss = [
  readFileSync(new URL("../public/assets/catalog-filter-ergonomics.css", import.meta.url), "utf8"),
  readFileSync(new URL("../public/assets/catalog-filter-ergonomics-desktop-floor.css", import.meta.url), "utf8"),
].join("\n");
const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const mobileCss = readFileSync(new URL("../public/assets/maison-jb-phase4-mobile-storefront.css", import.meta.url), "utf8");

test("immersive fragrance hero browser audit runs only against an isolated synthetic local preview", () => {
  assert.match(audit, /restricted to the isolated localhost preview/u);
  assert.ok(audit.includes("window.PERFUMERIA_CONFIG = Object.freeze"));
  assert.ok(audit.includes("apiBaseUrl: window.location.origin + '/api/'"));
  assert.match(audit, /heroCarousel: \{ enabled: false, productIds: \[\]/u);
  assert.match(audit, /route\.fulfill\(\{/u);
  assert.doesNotMatch(audit, /hero\?\.dataset\.heroMode === "static"/u);
  assert.match(audit, /heroProducts: \[\]/u);
  assert.match(audit, /heroCarousel: \{ enabled: false/u);
  assert.match(audit, /mode: "isolated synthetic GET-only preview with interactive fragrance hero"/u);
  assert.match(store, /renderMaisonImmersiveHero/u);
  assert.match(audit, /heroCarousel: \{ enabled: false/u);
});

test("immersive hero audit verifies the selected fragrance, loaded bottle image, selector and responsive geometry", () => {
  assert.match(explorerCss, /@media \(max-width: 900px\)[\s\S]*?grid-template-columns: minmax\(0, \.92fr\) minmax\(0, 1\.08fr\)/u);
  assert.match(storefrontHtml, /class="maison-hero-tagline" data-brand-tagline>Tu estilo, tu esencia\.<\/h1>/u);
  assert.match(explorerCss, /\.maison-hero-tagline \{[\s\S]*?display: block;/u);
  assert.match(explorerCss, /\.maison-hero-carousel \{[\s\S]*?grid-row: 2;/u);
  assert.match(explorerCss, /\.maison-hero-carousel \{[\s\S]*?height: auto;[\s\S]*?max-height: none;/u);
  assert.match(audit, /carouselContainerExpandsToFitItsRows/u);
  assert.match(audit, /carouselContentFits/u);
  assert.match(explorerCss, /height: auto;[\s\S]*?max-height: none;/u);
  assert.match(explorerCss, /\.maison-immersive-controls \{[\s\S]*?position: relative;/u);
  assert.match(explorerCss, /grid-row: 3;/u);
  assert.match(explorerCss, /\.maison-hero-carousel \{[\s\S]*?grid-template-rows: minmax\(500px, min\(68svh, 720px\)\) auto auto/u);
  assert.match(explorerCss, /\.maison-immersive-controls \{[\s\S]*?position: relative/u);
  assert.doesNotMatch(explorerCss, /\.maison-immersive-controls \{[^}]*position: absolute/u);
  assert.doesNotMatch(explorerCss, /overflow-y: auto/u);
  assert.match(audit, /desktopHeroCopyStaysInsideItsStage/u);
  assert.match(audit, /desktopHeroContentAndCTAStayVisible/u);
  assert.doesNotMatch(explorerCss, /-webkit-line-clamp: 3/u);
  assert.match(explorerCss, /\.maison-hero-slide__catalog-link \{[\s\S]*?display: none;/u);
  assert.match(audit, /mobileHeroUsesBalancedSideBySideLayout/u);
  assert.match(audit, /mobileHeroControlsStayInDocumentFlow/u);
  assert.match(audit, /mobileHeroDoesNotClipCopy/u);
  for (const viewport of ["desktop-1366", "wide-1920", "tablet-768", "mobile-390", "mobile-short-667"]) assert.ok(audit.includes(viewport));
  for (const check of [
    "staticCoverVisible", "carouselHidden", "renderedProductSlides", "brandImageLoaded", "activeHeroSlug", "heroSelectorCount",
    "imageCentered", "imageWithinHero", "heroBeforeCatalog", "noPageHorizontalOverflow",
  ]) assert.ok(audit.includes(check));
  assert.match(audit, /\.maison-hero-slide__image/u);
  assert.match(explorer, /export function renderMaisonImmersiveHero/u);
  assert.match(explorer, /maison-immersive-selector__item/u);
  assert.match(explorer, /copy\.append\(eyebrow, title, price, cta\)/u);
  assert.doesNotMatch(explorer, /copy\.append\(eyebrow, title, brand, description\)/u);
  assert.match(explorer, /"ELEGÍ TU FRAGANCIA"/u);
  assert.match(explorerCss, /\.maison-hero-slide__description,[\s\S]*?\.maison-hero-slide__catalog-link \{[\s\S]*?display: none/u);
  assert.match(explorerCss, /maison-hero-slide__media/u);
});


test("the immersive hero keeps a balanced bottle stage on short and tall mobile viewports", () => {
  assert.match(mobileCss, /calc\(34vh\s*\*\s*1\.382\)/u);
  assert.match(mobileCss, /max-height:\s*34vh/u);
  assert.match(mobileCss, /calc\(34svh\s*\*\s*1\.382\)/u);
  assert.match(mobileCss, /max-height:\s*34svh/u);
  assert.match(audit, /mobileBrandHeroUsesCompactHeight/u);
  assert.match(audit, /imageHeight\s*<=\s*initial\.viewportHeight\s*\*\s*0\.62/u);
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
  assert.ok(audit.includes("url.origin === targetUrl.origin"), "Synthetic image fixtures must stay on the isolated preview origin");
  assert.match(audit, /synthetic-daily-\[a-z0-9-\]\+\\\.svg/u);
  assert.match(audit, /url\.pathname/u, "Synthetic image fixture matching must ignore the card rendition query string");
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

test("immersive hero audit exercises real fragrance switching and product-detail navigation", () => {
  assert.match(audit, /maison-immersive-arrow\[aria-label="Siguiente fragancia"\]/u);
  assert.match(audit, /heroNextControlChangesFragrance/u);
  assert.match(audit, /heroSelectorChangesFragrance/u);
  assert.match(audit, /heroSwipeChangesFragrance/u);
  assert.match(explorer, /onSelect\(text\(product\.slug\)\)/u);
  assert.match(explorer, /export function renderImmersiveProductNavigation/u);
  assert.match(store, /renderImmersiveProductNavigation\(\$\("#product-detail"\)/u);
});

test("the pull-request workflow runs the immersive fragrance hero audit when storefront visual coverage is selected", () => {
  const marker = "Auditoría funcional del explorador inmersivo de fragancias — PC, tablet y móvil (PR)";
  const start = workflow.indexOf(marker);
  assert.ok(start >= 0);
  const end = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, end < 0 ? workflow.length : end);
  assert.match(block, /run_storefront_visual == 'true'/u);
  assert.match(block, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(block, /maison-jb-immersive-hero\.json/u);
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
  assert.match(audit, /wrapperHeight: 60, labelFontSize: 12, selectHeight: 40, selectFontSize: 12/u);
  assert.match(audit, /wrapperHeight: 58, labelFontSize: 12, selectHeight: 39, selectFontSize: 12/u);
  assert.match(audit, /const mobileNarrow = initial\.viewportWidth <= 380/u);
  assert.match(audit, /selectInsideWrapper/u);
});



test("catalog filters use a compact, readable mobile layout and the refreshed stylesheet", () => {
  assert.ok(storefrontHtml.includes("catalog-filter-ergonomics.css"));
  assert.ok(storefrontHtml.includes("storefront-density=20261221-v1"));
  const compact = catalogFilterCss.slice(catalogFilterCss.lastIndexOf("MAISON JB — compact, legible storefront controls"));
  assert.ok(compact.length > 0);
  for (const declaration of [
    "grid-template-columns:repeat(2,minmax(0,1fr))",
    "grid-template-rows:13px 40px",
    "min-height:40px!important",
    "height:40px!important",
    "@media(max-width:360px)",
    "grid-template-rows:12px 39px",
    "min-height:39px!important",
    "grid-column:1/-1",
  ]) assert.ok(compact.includes(declaration), "Missing compact catalog-filter rule: " + declaration);
  assert.ok(compact.includes("#inspiration-filter-wrap"));
  assert.ok(compact.includes("#category-filter-wrap"));
  assert.ok(compact.includes("#family-navigation"));
  assert.ok(compact.includes("#availability-filter-wrap"));
});


test("catalog classification filter retains its distinct MAISON JB burgundy boundary", () => {
  assert.ok(storefrontHtml.includes("storefront-density=20261221-v1"));
  assert.ok(catalogFilterCss.includes("#family-navigation"));
  assert.ok(catalogFilterCss.includes("background: #1E1E1E"));
  assert.ok(catalogFilterCss.includes("border: 1px solid #493740"));
});


test("legacy fixed-height hero rules no longer compete with the immersive carousel", () => {
  const phase4 = readFileSync(new URL("../public/assets/maison-jb-phase4-mobile-storefront.css", import.meta.url), "utf8");
  const desktop = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");
  const phase2 = readFileSync(new URL("../public/assets/maison-jb-luxury-hybrid-phase2.css", import.meta.url), "utf8");
  const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(phase4, /\.maison-hero-carousel\s*\{[^}]*height:\s*204px/u);
  assert.doesNotMatch(phase4, /\.maison-hero-carousel\s*\{[^}]*max-height:\s*214px/u);
  assert.doesNotMatch(desktop, /#inicio\[data-hero-mode="carousel"\]\s*\{[^}]*height:\s*clamp\(500px/u);
  assert.doesNotMatch(phase2, /\.maison-hero-carousel\s*\{/u);
  assert.ok(storefrontHtml.indexOf("storefront-immersive-fragrance-explorer.css") > storefrontHtml.indexOf("catalog-global-theme.css"));
});
