import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const audit = read("../scripts/audit-maison-jb-carousel.mjs");
const store = read("../public/assets/store.js");
const explorer = read("../public/assets/storefront-immersive-fragrance-explorer.mjs");
const explorerCss = read("../public/assets/storefront-immersive-fragrance-explorer.css");
const workflow = read("../.github/workflows/jb-expert-qa.yml");
const storefrontHtml = read("../public/index.html");
const styles = read("../public/assets/styles.css");
const mobileCss = read("../public/assets/maison-jb-phase4-mobile-storefront.css");
const desktopCss = read("../public/assets/maison-jb-desktop-storefront.css");
const edgeCss = read("../public/assets/maison-jb-edge-to-edge-responsive.css");

test("the original MAISON JB lockup stays in the original hero slot at its original dimensions", () => {
  assert.match(storefrontHtml, /<section class="hero hero-image hero-brand" id="inicio"/u);
  assert.match(storefrontHtml, /<h1 class="maison-hero-tagline" data-brand-tagline>Tu estilo, tu esencia\.<\/h1>/u);
  assert.match(storefrontHtml, /<div class="maison-hero-static" data-hero-static>/u);
  assert.match(storefrontHtml, /<img class="hero-image-art" src="[^"]*maison-jb-logo-principal-borgona\.svg[^"]*" alt="MAISON JB\. Tu estilo, tu esencia\." width="4572" height="3308" fetchpriority="high">/u);
  assert.match(store, /function renderMaisonHeroCarousel\(\)/u);
  assert.match(store, /staticContent\.hidden = false/u);
  assert.match(store, /hero\.dataset\.heroMode = "static"/u);
  assert.match(styles, /\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)/u);
  assert.match(mobileCss, /max-height:\s*34svh/u);
  assert.match(desktopCss, /height: clamp\(280px, 25vw, 370px\)/u);
  assert.doesNotMatch(explorerCss, /#inicio\[data-hero-mode="carousel"\]/u);
});

test("the full-width responsive correction removes the duplicated slogan and fills the available catalogue/product width", () => {
  assert.match(storefrontHtml, /maison-jb-edge-to-edge-responsive\.css\?v=20261228-full-width-hero-catalog-product-v7/u);
  assert.match(edgeCss, /#inicio\.hero\.hero-image\.hero-brand \.maison-hero-tagline\[data-brand-tagline\]/u);
  assert.match(edgeCss, /clip-path: inset\(50%\)/u);
  assert.match(edgeCss, /#catalogo\.catalog-section\s*\{[^}]*width: 100%[^}]*max-width: none/u);
  assert.match(edgeCss, /#catalogo #occasion-discovery-sections\.aromatic-discovery\s*\{[^}]*width: calc\(/u);
  assert.match(edgeCss, /#product-page \.product-page-shell\s*\{[^}]*width: 100%[^}]*max-width: none/u);
  assert.match(edgeCss, /#product-page \.storefront-fragrance-nav/u);
  assert.match(edgeCss, /#product-page \.detail-gallery-main > #product-main-image\s*\{[^}]*width: 100%[^}]*padding: 0/u);
});

test("final responsive layout hides duplicate hero copy and removes nested product/catalogue width caps", () => {
  assert.ok(storefrontHtml.includes("maison-jb-edge-to-edge-responsive.css?v=20261228-full-width-hero-catalog-product-v7"));
  assert.ok(edgeCss.includes("#product-page #product-detail"));
  assert.ok(edgeCss.includes("padding:0 !important"));
  assert.ok(edgeCss.includes("#product-page .storefront-fragrance-nav"));
  assert.ok(edgeCss.includes("width:100% !important"));
  assert.ok(edgeCss.includes("#product-page .detail-gallery-main > #product-main-image"));
  assert.ok(edgeCss.includes("object-fit:contain !important"));
  assert.ok(edgeCss.includes("width:min(100%,330px,calc(29svh * 1.382)) !important"));
  assert.ok(edgeCss.includes("height:auto !important"));
  assert.ok(edgeCss.includes("max-height:none !important"));
  assert.ok(edgeCss.includes("aspect-ratio:4572 / 3308"));
  assert.ok(!edgeCss.includes("max-height:29svh !important"));
  assert.ok(edgeCss.includes("padding-inline:clamp(6px,1.1vw,16px) !important"));
});

test("the immersive catalogue carousel mounts in the existing discovery slot between filters and product grid", () => {
  assert.match(storefrontHtml, /<div id="occasion-discovery-sections" class="aromatic-discovery"[^>]*hidden><\/div>/u);
  assert.ok(storefrontHtml.indexOf('id="occasion-discovery-sections"') > storefrontHtml.indexOf('class="catalog-tools"'));
  assert.ok(storefrontHtml.indexOf('id="occasion-discovery-sections"') < storefrontHtml.indexOf('id="product-grid"'));
  assert.match(store, /function renderOccasionDiscoverySections\(products\)/u);
  assert.match(store, /buildOccasionCarouselSequence\(Array\.isArray\(products\) \? products : \[\],/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.match(store, /container\.hidden = !rendered/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel|dailyOccasionAutoplayTimer|dailyOccasionVisibilityHandler|dailyOccasionIntersectionObserver/u);
  assert.doesNotMatch(explorer, /maison-occasion-slide|maison-occasion-carousel/u);
});

test("the main carousel stays minimal and data-driven while detail navigation remains contextual", () => {
  assert.match(explorer, /export function renderMaisonImmersiveHero/u);
  assert.match(explorer, /switch \(className\)/u);
  assert.match(explorer, /case "maison-hero-slide__olfactory-profile": element\.className = "maison-hero-slide__olfactory-profile"/u);
  assert.match(explorer, /case "maison-immersive-selector__item": element\.className = "maison-immersive-selector__item"; break;/u);
  assert.match(explorer, /button\.classList\.add\("is-active"\)/u);
  assert.doesNotMatch(explorer, /\.className\s*=\s*[A-Za-z_$][\\w$]*/u);
  assert.match(explorer, /root = null/u);
  assert.match(explorer, /const mountRoot = root \|\| document\.querySelector\("#inicio"\)/u);
  assert.match(explorer, /const isBrandHero = mountRoot\?\.id === "inicio"/u);
  assert.match(explorer, /carousel = makeElement\("div", "maison-hero-carousel"\)/u);
  assert.match(explorer, /mountRoot\.append\(carousel\)/u);
  assert.match(explorer, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(explorer, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(explorer, /copy\.append\(cta\)/u);
  assert.match(explorer, /getAromaticProfiles = \(\) => \[\]/u);
  assert.match(explorer, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(explorer, /topNotes|heartNotes|baseNotes|parseOlfactoryNotes/u);
  assert.match(store, /getAromaticProfiles: attributes => normalizeAromaticProfiles\(attributes\.aromaticProfiles, 3\)/u);
  assert.match(explorerCss, /maison-hero-slide__olfactory-profile/u);
  assert.match(explorerCss, /maison-hero-slide__olfactory-profile-label/u);
  assert.doesNotMatch(explorer, /copy\.append\(eyebrow, title, brand, description\)/u);
  assert.match(explorer, /"ELEGÍ TU FRAGANCIA"/u);
  assert.match(explorer, /"VER FRAGANCIA"/u);
  assert.match(explorer, /onSelect\(text\(product\.slug\)\)/u);
  assert.match(explorer, /pointerdown/u);
  assert.match(explorer, /ArrowRight/u);
  assert.match(explorer, /getScene\(attributes\)/u);
  assert.match(explorer, /export function renderImmersiveProductNavigation/u);
  assert.match(explorer, /"MAISON JB · EXPLORADOR"/u);
  assert.match(store, /renderImmersiveProductNavigation\(\$\("#product-detail"\), currentCatalogProducts, productSlug, showDetail\)/u);
});

test("the original recommendation ordering feeds the new carousel without duplicating another one", () => {
  assert.match(store, /buildOccasionCarouselSequence\(Array\.isArray\(products\) \? products : \[\],\s*\{\s*maxGroups: 12/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.match(store, /root: container/u);
  assert.doesNotMatch(store, /buildOccasionCarouselSequence[\s\S]{0,900}maison-occasion-slide/u);
  assert.match(store, /#occasion-discovery-sections/);
  assert.match(store, /#occasion-discovery-sections \.maison-hero-slide__cta/);
});

test("the immersive stylesheet is scoped to the lower discovery section, not the original brand hero", () => {
  assert.match(explorerCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]/u);
  assert.match(explorerCss, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-hero-carousel/u);
  assert.doesNotMatch(explorerCss, /#inicio\[data-hero-mode="carousel"\]/u);
  assert.match(explorerCss, /@media \(max-width: 900px\)/u);
  assert.match(explorerCss, /@media \(min-width: 901px\)/u);
  assert.match(explorerCss, /object-fit: contain/u);
  assert.match(explorerCss, /prefers-reduced-motion: reduce/u);
  assert.match(explorerCss, /grid-template-rows: minmax\(500px, min\(68svh, 720px\)\) auto auto/u);
});

test("the floating advisor observes the replacement carousel controls and bottle stage", () => {
  assert.match(store, /#occasion-discovery-sections \.maison-hero-slide__cta/u);
  assert.match(store, /#occasion-discovery-sections \.maison-immersive-selector/u);
  assert.match(store, /#occasion-discovery-sections \.maison-immersive-controls/u);
  for (const selector of [
    ".maison-hero-slide",
    ".maison-hero-slide__media",
    ".maison-hero-slide__copy",
    ".maison-hero-slide__cta",
    ".maison-immersive-selector__item",
    ".maison-immersive-controls",
  ]) assert.ok(store.includes(selector), "Missing advisor-obstruction target: " + selector);
});

test("Chromium responsive audit verifies original logo, exact discovery placement, and real fragrance switching", () => {
  assert.match(audit, /brandHero\.dataset\.heroMode === "static"/u);
  assert.match(audit, /logoImageUrl: logoImageUrl/u);
  assert.match(audit, /logoWidthAttribute === "4572"/u);
  assert.match(audit, /logoHeightAttribute === "3308"/u);
  assert.match(audit, /originalBrandLogoRemainsVisible/u);
  assert.match(audit, /originalBrandLogoRetainsRatio/u);
  assert.match(audit, /originalBrandLogoIsVisuallyBalanced/u);
  assert.match(audit, /originalBrandTaglineIsPresentButNotDuplicatedVisually/u);
  assert.match(audit, /catalogUsesOnlySmallSideGutters/u);
  assert.match(audit, /discoveryCarouselReachesViewportEdges/u);
  assert.match(audit, /productDetailShellUsesSmallSideGutters/u);
  assert.match(audit, /productDetailExplorerUsesFullWidth/u);
  assert.match(audit, /productDetailPhotoAndExplorerRemainWithinViewport/u);
  assert.match(audit, /originalHeroDoesNotHostTheNewCarousel/u);
  assert.match(audit, /immersiveCarouselUsesExistingDiscoverySlot/u);
  assert.match(audit, /carouselBetweenFiltersAndProductGrid/u);
  assert.match(audit, /recommendedBottleImageLoaded/u);
  assert.match(audit, /mobileHeroUsesBalancedSideBySideLayout/u);
  assert.match(audit, /olfactoryProfileUsesOnlyCompactAromaticLabels/u);
  assert.match(audit, /olfactoryProfileStaysInsideCopy/u);
  assert.match(audit, /noPageHorizontalOverflow/u);
  assert.match(audit, /advisorFabDoesNotCoverCarouselActions/u);
  assert.match(audit, /nextControlChangesRecommendedProduct/u);
  assert.match(audit, /selectorChangesRecommendedProduct/u);
  assert.match(audit, /swipeChangesRecommendedProduct/u);
  assert.match(audit, /keyboardChangesRecommendedProduct/u);
  for (const viewport of [
    "mobile-320", "mobile-360", "mobile-390", "mobile-short-667", "mobile-480",
    "mobile-breakpoint-650", "desktop-breakpoint-651", "tablet-768", "tablet-820",
    "small-desktop-1024", "laptop-1280", "desktop-1366", "desktop-1536", "wide-1920",
  ]) assert.ok(audit.includes(viewport), "Missing responsive viewport: " + viewport);
  assert.match(audit, /restricted to the isolated localhost preview/u);
});

test("the pull-request workflow runs the original-logo and discovery-carousel browser audit", () => {
  const marker = "Auditoría funcional del explorador inmersivo de fragancias — PC, tablet y móvil (PR)";
  const start = workflow.indexOf(marker);
  assert.ok(start >= 0);
  const end = workflow.indexOf("\n      - name:", start + marker.length);
  const block = workflow.slice(start, end < 0 ? workflow.length : end);
  assert.match(block, /run_storefront_visual == 'true'/u);
  assert.match(block, /scripts\/audit-maison-jb-carousel\.mjs/u);
  assert.match(block, /maison-jb-immersive-hero\.json/u);
});


test("carousel audit verifies the pause button, clickable product photo and full-screen zoom interaction", () => {
  assert.match(audit, /pauseControlVisible/u);
  assert.match(audit, /pauseButtonTogglesAutoplay/u);
  assert.match(audit, /imageOpensFullscreenViewer/u);
  assert.match(audit, /fullscreenViewerZoomsProductPhoto/u);
  assert.match(audit, /product-image-lightbox__zoom-button/u);
  assert.match(audit, /maison-immersive-toggle/u);
  assert.match(explorer, /data-image-preview/u);
  assert.match(explorer, /autoplayPaused/u);
});


test("carousel photo stage does not draw an independent gold frame around the original image", () => {
  assert.equal(
    explorerCss.includes('#occasion-discovery-sections[data-hero-mode="carousel"] .maison-hero-slide__media::after'),
    false,
    "The photo stage must not add a decorative border separate from the photograph.",
  );
  const triggerSelector = '#occasion-discovery-sections[data-hero-mode="carousel"] .maison-hero-slide__image-trigger {';
  const triggerStart = explorerCss.indexOf(triggerSelector);
  const triggerEnd = explorerCss.indexOf("}", triggerStart);
  assert.ok(triggerStart >= 0 && triggerEnd > triggerStart);
  assert.ok(explorerCss.slice(triggerStart, triggerEnd).includes("background: transparent;"));
});
