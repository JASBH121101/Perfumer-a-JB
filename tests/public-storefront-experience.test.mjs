import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { getCatalogCategoryLabel } from "../public/assets/catalog-options.js";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const staticHeaders = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
const shopifyCatalogCss = readFileSync(new URL("../public/assets/shopify-catalog.css", import.meta.url), "utf8");
const catalogExperienceCss = readFileSync(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");
const occasionCarouselCss = readFileSync(new URL("../public/assets/catalog-occasion-carousel.css", import.meta.url), "utf8");
const adminCompactCss = readFileSync(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8");
const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const discoveryCss = readFileSync(new URL("../public/assets/catalog-experience.css", import.meta.url), "utf8");
const compactFilterCss = readFileSync(new URL("../public/assets/catalog-mobile-compact-filters.css", import.meta.url), "utf8");
const compactCardsCss = readFileSync(new URL("../public/assets/catalog-mobile-compact-cards.css", import.meta.url), "utf8");
const compactVisualCss = readFileSync(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
const aromaticVisualCss = readFileSync(new URL("../public/assets/aromatic-visual-scenes.css", import.meta.url), "utf8");
const hybridNavigationCss = readFileSync(new URL("../public/assets/maison-jb-luxury-hybrid-phase1.css", import.meta.url), "utf8");
const advisor = readFileSync(new URL("../public/assets/advisor-ui.js", import.meta.url), "utf8");
const advisorFinalCss = readFileSync(new URL("../public/assets/maison-jb-copy-advisor-final.css", import.meta.url), "utf8");
const customerAccountUi = readFileSync(new URL("../public/assets/customer-account-ui.mjs", import.meta.url), "utf8");
const productImageLightbox = readFileSync(new URL("../public/assets/product-image-lightbox.mjs", import.meta.url), "utf8");
const modalScrollLock = readFileSync(new URL("../public/assets/storefront-modal-scroll-lock.mjs", import.meta.url), "utf8");
const modalScrollCss = readFileSync(new URL("../public/assets/storefront-modal-scroll-lock.css", import.meta.url), "utf8");
const inlineViewsCss = readFileSync(new URL("../public/assets/storefront-inline-views.css", import.meta.url), "utf8");
const sharingStylesForViewer = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const mobileStorefrontCss = readFileSync(new URL("../public/assets/maison-jb-phase4-mobile-storefront.css", import.meta.url), "utf8");
const desktopStorefrontCss = readFileSync(new URL("../public/assets/maison-jb-desktop-storefront.css", import.meta.url), "utf8");
const shopifyCss = readFileSync(new URL("../public/assets/shopify-catalog.css", import.meta.url), "utf8");
const globalThemeCss = readFileSync(new URL("../public/assets/catalog-global-theme.css", import.meta.url), "utf8");
const immersiveProductCss = readFileSync(new URL("../public/assets/immersive-product-experience.css", import.meta.url), "utf8");
const relatedPhotoAndHeadingCss = readFileSync(new URL("../public/assets/catalog-related-photo-and-heading-fix.css", import.meta.url), "utf8");
const catalogVisualCss = readFileSync(new URL("../public/assets/catalog-visual-polish.css", import.meta.url), "utf8");
const darkLuxuryCss = readFileSync(new URL("../public/assets/maison-jb-dark-luxury.css", import.meta.url), "utf8");
const editorialControlsCss = readFileSync(new URL("../public/assets/catalog-editorial-controls.css", import.meta.url), "utf8");
const historyNavigation = readFileSync(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
const catalogNavigationAudit = readFileSync(new URL("../scripts/audit-catalog-product-navigation.mjs", import.meta.url), "utf8");
const commercialUi = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
const detailPage = readFileSync(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
const storefrontBrand = readFileSync(new URL("../public/assets/storefront-brand.mjs", import.meta.url), "utf8");
const adminJs = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const adminMobileUxCss = readFileSync(new URL("../public/assets/admin-mobile-ux.css", import.meta.url), "utf8");

test("public catalogue shortens redundant perfume and fragrance labels without changing the admin category value", () => {
  assert.equal(getCatalogCategoryLabel("Fragancia perfume"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Perfume / Fragancia"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Perfume / Fragrance"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Perfumes"), "Perfumes");
  assert.equal(getCatalogCategoryLabel("Fragancias / Perfumes"), "Fragancia");
  assert.equal(getCatalogCategoryLabel("Mujer"), "Dama");
  assert.equal(getCatalogCategoryLabel("Hombre"), "Caballero");
  assert.equal(getCatalogCategoryLabel("Fragancias / Mujer"), "Fragancias / Dama");
  assert.equal(getCatalogCategoryLabel("Fragancias · Hombre"), "Fragancias · Caballero");
});

test("public catalogue does not expose PDF generation; PDF controls remain in Admin", () => {
  assert.doesNotMatch(html, /catalog-pdf-download|Generar catálogo PDF/u);
  assert.match(html, /id="open-order-dialog"/u);
  assert.match(commercialUi, /function openOrderDialog\(\)/u);
  assert.doesNotMatch(commercialUi, /openPublicCatalogPdf|catalog-pdf\.js/u);
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(admin, /id="export-pdf"[^>]*>Generar PDF/u);
  assert.match(admin, /id="preview-pdf"[^>]*>Vista previa/u);
});

test("public order and advisor flows are integrated views; customer account remains the retained modal", () => {
  assert.match(html, /<section id="advisor-dialog" class="advisor-dialog storefront-inline-view"[^>]*hidden/u);
  assert.match(html, /<section id="order-dialog" class="order-dialog storefront-inline-view"[^>]*hidden/u);
  assert.doesNotMatch(html, /<dialog id="(?:advisor-dialog|order-dialog)"/u);
  assert.ok(html.indexOf('<main id="product-page"') < html.indexOf('<section id="advisor-dialog"'));
  assert.ok(html.indexOf('<section id="order-dialog"') < html.indexOf('<footer id="contacto"'));
  assert.match(commercialUi, /view\.hidden = false/u);
  assert.match(commercialUi, /view\.hidden = true/u);
  assert.match(commercialUi, /orderViewOpener/u);
  assert.match(advisor, /view\.hidden = false/u);
  assert.match(advisor, /view\.hidden = true/u);
  assert.match(customerAccountUi, /makeElement\("dialog", "customer-account-dialog"\)/u);
  assert.match(modalScrollLock, /export function showStorefrontModal/u);
});

test("public page proceeds from the hero directly to the catalogue", () => {
  const heroIndex = html.search(/<section class="hero hero-image(?: hero-brand)?"/u);
  const catalogIndex = html.indexOf('<section class="catalog-section" id="catalogo">');
  assert.ok(heroIndex >= 0);
  assert.ok(catalogIndex > heroIndex);
  assert.equal(html.includes('class="advisor-section"'), false);
  assert.equal(html.includes('id="asesor"'), false);
  assert.equal(html.includes('href="#asesor"'), false);
});

test("catalogue exposes data-driven product-template, classification and commercial-family selectors", () => {
  assert.ok(html.includes('id="inspiration-filter"'));
  assert.ok(html.includes('id="family-filter"'));
  assert.ok(html.includes('id="family-navigation"'));
  assert.ok(html.includes('id="category-filter-wrap"'));
  assert.ok(html.includes('id="availability-filter-wrap"'));
  assert.match(store, /function renderCategories\(categories\)/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.ok(store.includes('item.id === "classification:inspiracion" ? "Inspiración"'));
  assert.ok(store.includes('item.id === "classification:original" ? "Original"'));
  assert.ok(store.includes('item.id === "family:arabe" ? "Árabe"'));
  assert.ok(store.includes('item.id === "family:disenador" ? "Diseñador"'));
  assert.ok(store.includes('item.id === "family:arabe" ? "Árabe"'));
  assert.match(store, /params\.set\("productType", state\.productType\)/u);
  assert.match(store, /params\.set\("classification", state\.classification\)/u);
  assert.match(store, /params\.set\("family", state\.family\)/u);
  assert.match(worker, /productType: url\.searchParams\.get\("productType"\) \|\| url\.searchParams\.get\("tipo"\) \|\| ""/u);
  assert.match(worker, /classification: url\.searchParams\.get\("classification"\) \|\| url\.searchParams\.get\("clasificacion"\) \|\| ""/u);
  assert.match(worker, /family: url\.searchParams\.get\("family"\) \|\| url\.searchParams\.get\("familia"\) \|\| ""/u);
});


test("the immersive carousel replaces the existing occasion-discovery carousel without replacing the brand logo", () => {
  const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  const explorerCss = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
  assert.match(html, /storefront-immersive-fragrance-explorer\.css/u);
  assert.match(html, /hero-carousel-engine=20261228-original-logo-discovery-carousel-v1/u);
  assert.match(store, /function renderMaisonHeroCarousel\(\)/u);
  assert.match(store, /hero\.dataset\.heroMode = "static"/u);
  assert.match(store, /function renderOccasionDiscoverySections\(products\)/u);
  assert.match(store, /root: container/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts/u);
  assert.match(store, /container\.hidden = !rendered/u);
  assert.match(store, /buildOccasionCarouselSequence\(Array\.isArray\(products\) \? products : \[\]/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel/u);
  assert.match(explorer, /export function renderMaisonImmersiveHero/u);
  assert.match(explorer, /root = null/u);
  assert.match(explorer, /mountRoot\.append\(carousel\)/u);
  assert.match(explorer, /maison-immersive-selector__item/u);
  assert.match(explorer, /"ELEGÍ TU FRAGANCIA"/u);
  assert.match(explorer, /"Carrusel destacado de fragancias MAISON JB"/u);
  assert.match(explorer, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(explorer, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(explorer, /copy\.append\(cta\)/u);
  assert.match(store, /getAromaticProfiles: attributes => normalizeAromaticProfiles\(attributes\.aromaticProfiles, 3\)/u);
  assert.match(explorerCss, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(explorer, /copy\.append\(eyebrow, title, brand, description\)/u);
  assert.match(explorer, /"FRAGANCIA " \+ String\(index \+ 1\)/u);
  assert.match(explorer, /"MAISON JB · EXPLORADOR"/u);
  assert.match(explorer, /pointerdown/u);
  assert.match(explorer, /ArrowRight/u);
  assert.match(explorer, /onSelect\(text\(product\.slug\)\)/u);
  assert.match(explorer, /getScene\(attributes\)/u);
  assert.match(explorerCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]/u);
  assert.match(explorerCss, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-hero-carousel/u);
  assert.doesNotMatch(explorerCss, /#inicio\[data-hero-mode="carousel"\]/u);
  assert.match(explorerCss, /@media \(max-width: 900px\)/u);
  assert.match(explorerCss, /prefers-reduced-motion: reduce/u);
  assert.match(store, /renderImmersiveProductNavigation\(\$\("#product-detail"\), currentCatalogProducts, productSlug, showDetail\)/u);
});

test("the existing discovery slot now hosts the minimal immersive carousel before the full product grid", () => {
  const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  const carouselCss = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
  assert.match(store, /container\.replaceChildren\(\)/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.match(store, /container\.hidden = !rendered/u);
  assert.match(explorer, /carousel = makeElement\("div", "maison-hero-carousel"\)/u);
  assert.match(explorer, /mountRoot\.append\(carousel\)/u);
  assert.match(explorer, /makeElement\("h2", "maison-hero-slide__title"/u);
  assert.match(explorer, /makeButton\("VER FRAGANCIA"/u);
  assert.match(carouselCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]/u);
  assert.match(html, /id="occasion-discovery-sections"[^>]*hidden/u);
  assert.ok(html.indexOf('id="occasion-discovery-sections"') > html.indexOf('class="catalog-tools"'));
  assert.ok(html.indexOf('id="occasion-discovery-sections"') < html.indexOf('id="product-grid"'));
  assert.match(store, /const sequence = buildOccasionCarouselSequence/u);
  assert.match(store, /const recommendedProducts = sequence\.map\(entry => entry\.product\)\.filter\(Boolean\)/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel/u);
  assert.doesNotMatch(explorer, /maison-occasion-slide/u);
});
 
test("floating advisor action opens an integrated advisor view without occupying hero space", () => {
  assert.doesNotMatch(html, /data-open-advisor|hero-image-hotspot/u);
  assert.ok(html.includes('id="advisor-fab"'));
  assert.ok(html.includes('<section id="advisor-dialog" class="advisor-dialog storefront-inline-view"'));
  assert.ok(html.includes('id="advisor-form"'));
  assert.ok(html.includes('aria-expanded="false"'));
  assert.match(store, /import\("\.\/advisor-ui\.js\?v=20261215-stable-obstruction-focus-v3"\)/u);
  assert.match(store, /\$\("#advisor-fab"\)\?\.addEventListener\("click", openAdvisorDialog\)/u);
  assert.match(advisor, /export function openAdvisorDialog\(\)/u);
  assert.match(advisor, /view\.hidden = false/u);
  assert.doesNotMatch(advisor, /showStorefrontModal|dialog\.close\(\)/u);
});

test("advisor waits for obstruction layout before restoring focus and falls back if the trigger is blurred", () => {
  const start = advisor.indexOf("function restoreAdvisorTriggerFocus(returnScrollY)");
  const end = advisor.indexOf("\n\nexport function openAdvisorDialog()", start);
  const block = advisor.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(block, /window\.requestAnimationFrame\(\(\) => \{\s*window\.requestAnimationFrame\(/u);
  assert.match(block, /triggerIsAvailable/u);
  assert.match(block, /document\.activeElement === trigger && triggerIsAvailable\(trigger\)/u);
  assert.match(block, /focusCatalogFallback\(\)/u);
  assert.match(block, /fallback\.setAttribute\("tabindex", "-1"\)/u);
});

test("advisor cancels pending scroll motion and restores the saved catalog position instantly", () => {
  assert.match(advisor, /behavior:\s*"instant"/u);
  assert.match(advisor, /window\.scrollTo\(\{[\s\S]*?top:\s*returnScrollY,[\s\S]*?behavior:\s*"instant"/u);
  assert.match(advisor, /prefers-reduced-motion:\s*reduce[\s\S]*?\?\s*"instant"\s*:\s*"smooth"/u);
});

test("floating advisor yields to the complete product card on mobile, tablet and desktop", () => {
  assert.match(store, /document\.querySelectorAll\("\.product-card, \.product-open"\)/u);
  assert.match(store, /const obstructed = obstructionTargets\.some\(node =>/u);
  assert.match(store, /const campaignBannerLayoutRoot = \$\("#storefront-campaign-banner"\)/u);
  assert.match(store, /const catalogueObstructionSelectors = \[[\s\S]*?"#availability-filter-wrap"[\s\S]*?\]\.join\(", "\)/u);
  assert.match(store, /document\.querySelectorAll\(catalogueObstructionSelectors\)/u);
  assert.match(store, /campaignBannerLayoutRoot,/u);
  assert.match(store, /for \(const root of \[catalogueLayoutRoot, campaignBannerLayoutRoot, occasionLayoutRoot\]\.filter\(Boolean\)\)/u);
  assert.match(store, /catalogueResizeObserver = new ResizeObserver\(scheduleAdvisorFabLayoutSettleChecks\)/u);
  assert.match(store, /function scheduleAdvisorFabLayoutSettleChecks\(\)/u);
  assert.match(store, /\[120, 360\]\.map\(delay =>/u);
  assert.match(store, /window\.addEventListener\("orientationchange", scheduleAdvisorFabLayoutSettleChecks/u);
  assert.match(store, /observeCatalogueObstructionTargets\(\)/u);
  assert.match(store, /observeCatalogueObstructionTargets\(\);\s*observeOccasionObstructionTargets\(\)/u);
  const renderBlock = store.slice(store.indexOf("function renderProducts"), store.indexOf("\nfunction renderCategories"));
  assert.match(renderBlock, /scheduleAdvisorFabObstructionCheck\(\)/u);
  assert.match(css, /\.advisor-fab\[data-obstructed="true"\]\{[\s\S]*?visibility:hidden/u);
});

test("public product inspiration references meet the 12px minimum", () => {
  assert.match(css, /\.product-inspiration\s*\{[^}]*font-size:12px!important/u);
});

test("shared advisor links still prefill and open the integrated advisor view instead of scrolling to a removed section", () => {
  assert.match(store, /get\("asesoria"\)/u);
  assert.match(store, /loadAdvisorModule\(\)/u);
  assert.match(advisor, /input\.value = "Me interesa "/u);
  assert.match(advisor, /openAdvisorDialog\(\)/u);
  assert.equal(store.includes('$("#asesor")?.scrollIntoView'), false);
});

test("advisor result navigation closes its integrated view before opening a product detail page", () => {
  assert.match(advisor, /closeAdvisorDialog\(\{ restoreFocus: false \}\);[\s\S]*?onShowProduct\(button\.dataset\.advisorProduct\)/u);
});

test("Advisor UI is removed from the initial store bundle and loaded on demand", () => {
  assert.doesNotMatch(store, /function renderAdvisorResult\(advice\)/u);
  assert.doesNotMatch(store, /async function submitFragranceAdvisor\(event\)/u);
  assert.match(store, /advisorModulePromise \|\|= import\(/u);
  assert.match(store, /data-open-advisor/);
  assert.match(store, /sharedAdvisorProduct/);
  assert.match(advisor, /function renderAdvisorResult\(advice\)/u);
  assert.match(advisor, /async function submitFragranceAdvisor\(event\)/u);
  assert.match(advisor, /export function initializeAdvisor\(options\)/u);
});


test("catalogue cancels obsolete requests and keeps the debounced search in its navigation module", () => {
  assert.match(store, /let catalogAbortController = null/u);
  assert.match(store, /async function request\(url, \{ signal \} = \{\}\)/u);
  assert.match(store, /catalogAbortController\?\.abort\(\)/u);
  assert.match(store, /signal: controller\.signal/u);
  assert.match(store, /error\?\.name === "AbortError"/u);
  assert.match(historyNavigation, /debounceMs = 280/u);
  assert.match(historyNavigation, /function bindSearchInput\(/u);
  assert.match(historyNavigation, /clearTimeout\(timer\)/u);
  assert.match(historyNavigation, /abortCurrentRequest\?\.\(\)/u);
  assert.match(store, /productHistoryNavigation\.bindSearchInput\(/u);
  assert.match(store, /function loadCatalogImmediately\(options = \{\}\)/u);
});

test("first catalogue load uses accessible skeletons and reduced-motion styling", () => {
  assert.match(store, /function renderCatalogSkeletons\(\)/u);
  assert.match(store, /catalog-skeleton-image/u);
  assert.match(store, /setAttribute\("aria-hidden", "true"\)/u);
  assert.match(store, /renderCatalogSkeletons\(\);\s*void loadCatalog\(\)/u);
  assert.match(css, /\.catalog-skeleton-image/u);
  assert.match(css, /prefers-reduced-motion:reduce\).*catalog-skeleton/u);
});


test("storefront has a semantic main heading and a named fragrance search control", () => {
  assert.match(store, /document\.querySelector\("\[data-brand-tagline\]"\)/u);
  assert.ok(html.includes('aria-label="Buscar fragancia, nota o inspiración"'));
});

test("product card buttons use their visible content as the accessible name", () => {
  const start = store.indexOf("function renderProducts(");
  const end = store.indexOf("\nfunction renderOccasionDiscoverySections", start);
  const renderer = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(renderer, /const openProduct = document\.createElement\("button"\)/u);
  assert.match(renderer, /openProduct\.className = "product-open"/u);
  assert.match(renderer, /const productName = String\(product\.name \|\| ""\)\.trim\(\)/u);
  assert.match(renderer, /title\.textContent = productName/u);
  assert.match(renderer, /details\.textContent = "Ver detalles ↗"/u);
  assert.doesNotMatch(renderer, /openProduct\.setAttribute\("aria-label"/u);
});

test("catalogue skeletons are constructed through DOM APIs without HTML sinks", () => {
  const start = store.indexOf("function renderCatalogSkeletons()");
  const end = store.indexOf("\nasync function loadCatalog(", start);
  assert.ok(start >= 0 && end > start);
  const renderer = store.slice(start, end);
  assert.ok(renderer.includes("document.createDocumentFragment()"));
  assert.ok(renderer.includes("document.createElement(\"article\")"));
  assert.ok(renderer.includes("grid.replaceChildren(fragment)"));
  assert.doesNotMatch(renderer, /innerHTML|outerHTML|insertAdjacentHTML/u);
});

test("active category and inspiration filters are rendered with DOM APIs without HTML sinks", () => {
  const categoryStart = store.indexOf("function renderCategories(");
  const categoryEnd = store.indexOf("\nfunction renderInspirations(", categoryStart);
  const inspirationStart = categoryEnd + 1;
  const inspirationEnd = store.indexOf("\nfunction renderFamilyNavigation(", inspirationStart);
  assert.ok(categoryStart >= 0 && categoryEnd > categoryStart);
  assert.ok(inspirationStart > categoryEnd && inspirationEnd > inspirationStart);
  const categories = store.slice(categoryStart, categoryEnd);
  const inspirations = store.slice(inspirationStart, inspirationEnd);
  for (const renderer of [categories, inspirations]) {
    assert.ok(renderer.includes("document.createDocumentFragment()"));
    assert.ok(renderer.includes("select.replaceChildren(fragment)"));
    assert.ok(renderer.includes("createCategoryOption("));
    assert.doesNotMatch(renderer, /innerHTML|outerHTML|insertAdjacentHTML/u);
  }
});

test("active seasonal campaigns use the PDF campaign copy and a full storefront art direction", () => {
  assert.match(store, /resolvePdfDesign\(\{ campaignId: campaign\.id, customCampaignName: campaign\.name \}\)/u);
  assert.ok(html.includes('id="storefront-campaign-kicker"'));
  assert.ok(html.includes('id="storefront-campaign-subtitle"'));
  assert.ok(html.includes('id="storefront-campaign-badge"'));
  assert.ok(html.includes('class="storefront-campaign-banner__art"'));
  for (const id of ["valentines","mothers-day","fathers-day","agostinas","independence","halloween","black-november","christmas","custom"]) {
    assert.ok(css.includes('body[data-storefront-campaign="' + id + '"]'), id + " has a dedicated storefront palette");
  }
  assert.ok(css.includes(".storefront-campaign-banner__art span::before"));
  assert.ok(css.includes(".product-card{border-color:var(--line);border-top:2px solid var(--campaign-line)"));
  assert.match(css, /\.storefront-campaign-banner h2\{[^}]*overflow-wrap:anywhere/su);
  assert.match(css, /\.storefront-campaign-banner h2\{[^}]*overflow:visible/su);
  assert.match(css, /\.storefront-campaign-banner\{[^}]*background-color:var\(--campaign-deep/u);
  assert.match(css, /\.text-link\{\s*color:var\(--campaign-ink,#fff8ee\)!important/su);
});

test("storefront and Admin point to refreshed accessible CSS and JS assets", () => {
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("styles.css?v=20261210-maison-jb-cache-fix-v3"));
  assert.ok(html.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
  assert.ok(html.includes("maison-jb-dark-luxury.css?v=20261212-phase2-accessibility-polish-v2"));
  assert.ok(html.includes("shopify-catalog.css?v=20261214-two-photo-roles-v1"));
  assert.match(admin, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(html, /catalog-sharing\.css\?v=\d{8}-[a-z0-9-]+/u);
});


test("product-detail WhatsApp links render all valid public contacts in primary-first order", () => {
  assert.match(store, /function safeWhatsAppContactUrl\(contact, message = ""\)/u);
  assert.match(store, /digits\.length < 8 \|\| digits\.length > 15/u);
  assert.match(store, /return "https:\/\/wa\.me\/" \+ digits \+ \(query \? "\?text=" \+ encodeURIComponent\(query\) : ""\)/u);
  assert.match(detailPage, /const publicContacts = \(Array\.isArray\(product\.contacts\)/u);
  assert.match(detailPage, /showPublic \?\? contact\.show_public/u);
  assert.match(detailPage, /isPrimary \?\? contact\.is_primary/u);
  assert.match(detailPage, /\.sort\(\(a, b\) => Number\(b\.primary\) - Number\(a\.primary\)\)/u);
  assert.match(detailPage, /function whatsappCarrier\(contact\)/u);
  assert.match(detailPage, /WhatsApp Claro/u);
  assert.match(detailPage, /WhatsApp Tigo/u);
  assert.match(detailPage, /const contactMarkup = publicContacts\.map\(/u);
  assert.match(detailPage, /publicContacts\.length === 1 \? "Consultar por WhatsApp"/u);
  assert.match(detailPage, /product-whatsapp-actions/u);
  assert.match(detailPage, /product-whatsapp-button/u);
  assert.match(shopifyCss, /\.product-whatsapp-button\{[\s\S]*?min-height:46px[\s\S]*?border-radius:999px/u);
  assert.doesNotMatch(detailPage, /primaryPublicContact/u);
  assert.doesNotMatch(store, /href="\$\{escapeHtml\(contact\.url\)\}"/u);
});

test("storefront product cards keep long descriptions inside the detail view and prioritize photography", () => {
  const start = store.indexOf("function renderProducts(");
  const end = store.indexOf("\nfunction renderOccasionDiscoverySections", start);
  const renderer = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.equal(renderer.includes("product.description"), false);
  assert.ok(renderer.includes("product.images"));
  assert.ok(css.includes(".product-info>p:not(.product-inspiration){display:none}"));
  assert.ok(css.includes(".product-grid{grid-template-columns:minmax(0,1fr);gap:12px}"));
  assert.ok(css.includes("flex:0 0 33%"));
  assert.ok(css.includes("min-height:136px"));
  assert.ok(css.includes(".product-visual{height:clamp(190px"));
});


test("storefront product category label renders beside product details, never over the image", () => {
  const start = store.indexOf("function renderProducts(");
  const end = store.indexOf("\nfunction renderOccasionDiscoverySections", start);
  const renderer = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(renderer, /product-kind[\s\S]*?product\.categoryName/u);
  assert.doesNotMatch(renderer, /product-visual[^\n]*categoryName/u);
  assert.doesNotMatch(renderer, /<span>.*categoryName/u);
  assert.match(css, /\.product-kind\s*\{[^}]*overflow-wrap:anywhere/u);
});


test("product photo opens an accessible expanded image view while details remain a distinct action", () => {
  const viewer = readFileSync(new URL("../public/assets/product-image-lightbox.mjs", import.meta.url), "utf8");
  const sharingStyles = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
  assert.match(store, /const imageOpen = document\.createElement\("button"\)/u);
  assert.match(store, /imageOpen\.dataset\.imagePreview = originalCover/u);
  assert.match(store, /const picture = document\.createElement\("picture"\)/u);
  assert.match(store, /picture\.className = "product-image-frame"/u);
  assert.match(store, /const openProduct = document\.createElement\("button"\)/u);
  assert.match(store, /openProduct\.dataset\.product = String\(product\.slug \|\| ""\)/u);
  assert.ok(viewer.includes('IMAGE_TRIGGER = "[data-image-preview]"'));
  assert.ok(viewer.includes("event.stopPropagation?.()"));
  assert.ok(viewer.includes('createElement("section")'));
  assert.ok(viewer.includes('view.setAttribute("role", "region")'));
  assert.ok(viewer.includes('view.hidden = true'));
  assert.ok(viewer.includes('view.hidden = false'));
  assert.ok(viewer.includes('event.key !== "Escape"'));
  assert.ok(viewer.includes('jbImageViewer'));
  assert.doesNotMatch(viewer, /createElement\("dialog"\)|showStorefrontModal|closeStorefrontModal|aria-modal/u);
  assert.ok(sharingStyles.includes(".product-image-lightbox:not([hidden])"));
  assert.ok(sharingStyles.includes(".product-image-lightbox[hidden]{display:none!important}"));
  assert.ok(sharingStyles.includes("#product-grid>.product-card{"));
  assert.ok(sharingStyles.includes("#product-grid>.product-card>.product-open{"));
});

test("storefront cards and product details disclose available stock without exposing raw inventory", () => {
  assert.match(detailPage, /getAvailabilityPresentation\(product\.availability\)/u);
  assert.match(store, /availabilityLabel\.className = "product-availability"/u);
  assert.match(store, /availabilityLabel\.dataset\.availability = availability\.key/u);
  assert.match(store, /product-card-stock/u);
  assert.match(detailPage, /product-detail-availability/u);
  assert.match(detailPage, /product-stock-quantity/u);
  assert.match(detailPage, /product\.availableQuantity/u);
  assert.match(commercialUi, /order-cart-stock/u);
  assert.match(commercialUi, /item\.availableQuantity/u);
  assert.match(commercialUi, /product\.availableQuantity/u);
  assert.match(detailPage, /buildProductInquiryMessage/u);
  assert.match(detailPage, /safeWhatsAppContactUrl\(contact, inquiryMessage\)/u);
});


test("product detail is a full in-page view, not a floating dialog", () => {
  assert.match(html, /<main id="storefront-main">/u);
  assert.match(html, /<main id="product-page" class="product-page" hidden/u);
  assert.match(html, /id="product-detail" class="product-detail-page"/u);
  assert.equal(html.includes('id="product-dialog"'), false);
  assert.match(store, /function hideProductPage\(/u);
  assert.match(store, /page\.hidden = false/u);
  assert.match(store, /catalogue\.hidden = true/u);
  assert.match(store, /document\.body\.classList\.add\("is-product-page"\)/u);
  assert.doesNotMatch(store, /\$\("#product-dialog"\)\.showModal\(\)/u);
  assert.match(store, /\$\("#back-to-catalog"\)\.addEventListener\("click", closeProductDetail\)/u);
});

test("related product tiles show the complete original photo over a full-bleed studio backdrop without card borders", () => {
  assert.match(detailPage, /class="related-product-backdrop"/u);
  assert.match(detailPage, /class="related-product-product"/u);
  assert.match(relatedPhotoAndHeadingCss, /\.related-product-image\s*\{[\s\S]*?aspect-ratio:\s*3\s*\/\s*4/u);
  assert.match(relatedPhotoAndHeadingCss, /\.related-product-image \.related-product-backdrop\s*\{[\s\S]*?inset:\s*0 !important;[\s\S]*?object-fit:\s*cover !important/u);
  assert.match(relatedPhotoAndHeadingCss, /\.related-product-image \.related-product-product[\s\S]*?object-fit:\s*contain !important;[\s\S]*?transform:\s*none !important/u);
  assert.match(relatedPhotoAndHeadingCss, /\.related-products\s*\{[\s\S]*?border-top:\s*0 !important/u);
  assert.match(relatedPhotoAndHeadingCss, /\.related-product-card\s*\{[\s\S]*?border:\s*0 !important/u);
  assert.ok(html.includes("catalog-related-photo-and-heading-fix.css?v=20261228-related-fullbleed-portrait-v2"));
  assert.ok(html.indexOf("catalog-related-photo-and-heading-fix.css") > html.indexOf("catalog-global-theme.css"));
});

test("mobile order and navigation controls sit on a dedicated row below the catalogue title", () => {
  assert.match(relatedPhotoAndHeadingCss, /@media\s*\(max-width:\s*650px\)[\s\S]*?\.catalog-section-heading\s*\{[\s\S]*?display:\s*grid[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/u);
  assert.match(relatedPhotoAndHeadingCss, /\.catalog-heading-actions\[data-ready="true"\]\s*\{[\s\S]*?width:\s*100%[\s\S]*?flex-wrap:\s*wrap/u);
  assert.match(relatedPhotoAndHeadingCss, /#open-order-dialog\.maison-header-order\s*\{[\s\S]*?max-width:\s*260px/u);
});

test("product page presents gallery, olfactory notes and real related products", () => {
  assert.match(detailPage, /id="product-main-image"/u);
  assert.match(detailPage, /data-product-image-index/u);
  assert.match(detailPage, /function relatedProductMarkup\(product\)/u);
  assert.match(store, /currentCatalogProducts/u);
  assert.match(detailPage, /topNotes/u);
  assert.match(detailPage, /heartNotes/u);
  assert.match(detailPage, /baseNotes/u);
  assert.match(shopifyCss, /\.product-detail-layout\{display:grid;grid-template-columns/u);
  assert.match(shopifyCss, /\.product-olfactory-note-grid\{display:grid;grid-template-columns:repeat\(3/u);
  assert.match(shopifyCss, /\.related-product-grid\{display:grid/u);
});

test("product detail keeps order, labelled WhatsApp and share actions without redundant shortcuts", () => {
  assert.match(detailPage, /id="add-product-to-order"/u);
  assert.doesNotMatch(detailPage, /id="product-advisor-action"/u);
  assert.doesNotMatch(detailPage, /Solicitar asesoría/u);
  assert.doesNotMatch(detailPage, /id="copy-product-link"/u);
  assert.doesNotMatch(detailPage, /Copiar enlace/u);
  assert.match(detailPage, /safeWhatsAppContactUrl\(contact, inquiryMessage\)/u);
  assert.match(detailPage, /id="share-product-link"/u);
  assert.match(store, /hideProductPage\(\)/u);
  assert.match(commercialUi, /Keep the current product detail mounted behind the integrated order view/u);
});

test("product-detail WhatsApp buttons are carrier-labelled, compact and touch-sized", () => {
  assert.match(detailPage, /WhatsApp Claro/u);
  assert.match(detailPage, /WhatsApp Tigo/u);
  assert.match(shopifyCss, /\.product-whatsapp-actions\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(shopifyCss, /min-height:46px/u);
  assert.match(shopifyCss, /border-radius:999px/u);
  assert.match(shopifyCss, /@media\(max-width:340px\)/u);
  assert.match(shopifyCss, /max-width:520px/u);
});

test("the retained public account modal alone uses the background scroll-lock manager", () => {
  const sharedImport = './storefront-modal-scroll-lock.mjs?v=20261211-keyboard-viewport-v1';
  assert.ok(customerAccountUi.includes(sharedImport));
  assert.match(customerAccountUi, /showStorefrontModal\(dialog\)/u);
  assert.match(customerAccountUi, /dialog\.addEventListener\("click",[\s\S]*?event\.target === dialog[\s\S]*?dialog\.close\(\)/u);
  for (const source of [commercialUi, advisor, productImageLightbox]) {
    assert.doesNotMatch(source, /showStorefrontModal|closeStorefrontModal|storefront-modal-scroll-lock/u);
  }
  assert.ok(html.includes("storefront-modal-scroll-lock.css?v=20261211-keyboard-viewport-v1"));
  assert.match(modalScrollLock, /body\.style\.position = "fixed"/u);
  assert.match(modalScrollLock, /root\.style\.overflow = "hidden"/u);
  assert.match(modalScrollLock, /windowRef\.scrollTo\?\.\(snapshot\.scrollX, snapshot\.scrollY\)/u);
});

test("integrated public views keep normal page flow while retained modals contain overscroll", () => {
  assert.match(modalScrollCss, /body\.storefront-modal-open\s*\{[^}]*overscroll-behavior:none/u);
  assert.match(modalScrollCss, /\.customer-account-shell\s*\{[\s\S]*?overflow-y:auto[\s\S]*?overscroll-behavior-y:contain[\s\S]*?touch-action:pan-y/u);
  assert.match(sharingStylesForViewer, /\.product-image-lightbox:not\(\[hidden\]\)[\s\S]*?overscroll-behavior:contain/u);
  assert.match(inlineViewsCss, /\.storefront-inline-view:not\(\[hidden\]\)\s*\{[^}]*position:relative;inset:auto;display:block/u);
  assert.match(inlineViewsCss, /\.storefront-inline-view\[hidden\]\{display:none!important\}/u);
  assert.match(inlineViewsCss, /scroll-margin-block:24px/u);
});
test("product detail isolates scroll chaining and persists catalog/product history positions", () => {
  assert.match(shopifyCss, /body\.is-product-page\{overflow:hidden/u);
  assert.match(shopifyCss, /\.product-page\{[\s\S]*?position:fixed[\s\S]*?overflow-y:auto[\s\S]*?overscroll-behavior-y:contain/u);
  assert.match(store, /history\.scrollRestoration = "manual"/u);
  assert.match(historyNavigation, /jbCatalogScrollY/u);
  assert.match(historyNavigation, /jbProductScrollY/u);
  assert.ok(store.includes("function restoreCatalogScrollAfterLayout(fallback = 0)"));
  assert.ok(store.includes("requestAnimationFrame(() => requestAnimationFrame(() => restoreCatalogScrollFromHistory(fallback)))"));
  assert.match(store, /restoreCatalogScrollAfterLayout\(\)/u);
  assert.match(store, /loadCatalog\(\{ preserveHistoryScroll: true \}\)/u);
  assert.match(historyNavigation, /root\.style\.scrollBehavior = "auto"/u);
});


test("direct product routes are closable without browser-back navigation to an external page", () => {
  assert.ok(store.includes("function showProductFromCurrentRoute(slug, { direct = false } = {})"));
  assert.ok(store.includes("showProductFromCurrentRoute(state.productSlug, { direct: true })"));
  assert.ok(store.includes("history.state?.jbProductDirect !== true"));
});


test("public catalogue has a centered generic heading and a default-all availability selector", () => {
  assert.match(html, /class="section-heading catalog-section-heading"><div class="catalog-heading-copy"><h2 data-brand-catalog-title>Catálogo completo<\/h2>/u);
  assert.match(html, /class="catalog-heading-actions" data-mobile-catalog-actions role="group"/u);
  assert.doesNotMatch(html, /<p class="eyebrow">SELECCIÓN JB<\/p><h2>El catálogo<\/h2>/u);
  assert.match(html, /id="availability-filter"/u);
  assert.match(html, /<option value="" selected>Todas<\/option>/u);
  assert.match(html, /<option value="available">Disponible<\/option>/u);
  assert.match(html, /<option value="on_order">Bajo pedido<\/option>/u);
  assert.match(css, /\.catalog-section-heading[^]*?text-align:center/u);
  assert.match(css, /\.catalog-section \.catalog-tools \.filter-select-wrap/u);
  assert.match(store, /state\.availability\) params\.set\("availability", state\.availability\)/u);
  assert.match(store, /\$\("#availability-filter"\)\?\.addEventListener\("change"/u);
  assert.match(store, /state\.availability = \["available", "on_order", "out_of_stock"\]/u);
  assert.match(worker, /availability: url\.searchParams\.get\("availability"\) \|\| ""/u);
  assert.ok(html.includes("styles.css?v=20261210-maison-jb-cache-fix-v3"));
  assert.ok(html.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
});


test("multicategory product cards and detail use neutral fallbacks instead of perfume-only copy", () => {
  assert.ok(store.includes('getProductTypeLabel(product.productType) || "Producto"'));
  assert.equal(store.includes('getProductTypeLabel(product.productType) || "Fragancia"'), false);
  assert.ok(detailPage.includes("Productos relacionados"));
  assert.ok(detailPage.includes("Imagen no disponible"));
  assert.equal(detailPage.includes("PERFUMERÍA JB"), false);
  assert.ok(detailPage.includes('if (Array.isArray(value)) return [key, value.join(", ")];'));
  assert.ok(detailPage.includes('if (typeof value === "boolean") return [key, value ? "Sí" : "No"];'));
});

test("related products are ranked with multicategory signals, not fragrance-only olfactory fields", () => {
  assert.ok(detailPage.includes("const sameCategory = Boolean(sourceCategory && normalize(item.categoryName) === sourceCategory)"));
  assert.ok(detailPage.includes("const sameType = Boolean(sourceType && normalize(item.productType) === sourceType)"));
  assert.ok(detailPage.includes("const sameBrand = Boolean(sourceBrand && normalize(attrs.brand) === sourceBrand)"));
  assert.ok(detailPage.includes("sharedTags * 2"));
  assert.doesNotMatch(detailPage, /sameFamily|olfactoryFamily/u);
});


test("product cards inherit the configured storefront ink instead of the browser button default", () => {
  assert.match(css, /\.product-open\{[^}]*color:var\(--ink\)/u);
});

test("luxury order CTA has a visible boundary and contrast against the dark catalogue surface", () => {
  assert.match(css, /body\[data-storefront-template="luxury"\] #open-order-dialog\{[^}]*background:#D4AF37;[^}]*color:#5A0D1C/u);
  assert.match(css, /body\[data-storefront-template="luxury"\] #open-order-dialog\{[^}]*border:1px solid #D4AF37/u);
});

test("advisor action stays separate from the order CTA and after-sales footer link has a 44px touch target", () => {
  assert.match(css, /\.after-sales-footer-link\{[^}]*min-height:44px/u);
  assert.match(css, /#advisor-fab\s*\{\s*right:\s*24px;\s*left:\s*auto;/u);
});


test("MAISON JB identity defaults are centralized and applied to storefront metadata", () => {
  assert.match(storefrontBrand, /name: "MAISON JB"/u);
  assert.match(storefrontBrand, /tagline: "Tu estilo, tu esencia\."/u);
  assert.match(storefrontBrand, /#5A0D1C|MAISON JB/u);
  assert.match(html, /og:site_name" content="MAISON JB"/u);
  assert.match(html, /<title>MAISON JB — Catálogo<\/title>/u);
  assert.match(css, /--gold:#D4AF37;[\s\S]*?--dark:#5A0D1C/u);
});

test("product detail clears stale content with a skeleton and blocks outdated async responses", () => {
  const renderStart = detailPage.indexOf("async function render(slug, { signal } = {})");
  const requestStart = detailPage.indexOf('await request("/api/catalog/"', renderStart);
  const skeletonStart = detailPage.indexOf("product-detail-skeleton", renderStart);
  assert.ok(renderStart >= 0 && skeletonStart > renderStart && requestStart > skeletonStart);
  assert.match(detailPage, /let renderSequence = 0/u);
  assert.match(detailPage, /request\(["']\/api\/catalog\/["'] \+ encodeURIComponent\(slug\) \+ ["']\?locale=es["'], \{ signal \}\)/u);
  assert.match(detailPage, /if \(!isCurrent\(\) \|\| error\?\.name === "AbortError"\) return false/u);
  assert.match(detailPage, /data-product-detail-back/u);
  assert.match(store, /let detailNavigationSequence = 0; let detailAbortController = null/u);
  assert.match(store, /detailAbortController\?\.abort\(\)/u);
  assert.match(store, /productDetailPage\.render\(productSlug, \{ signal: controller\.signal \}\)/u);
});

test("product detail error state provides an accessible route back to the catalog", () => {
  assert.match(detailPage, /class="product-detail-state product-detail-error" role="alert"/u);
  assert.match(detailPage, /Volver al catálogo/u);
  assert.match(detailPage, /onBackToCatalog\(\)/u);
  assert.match(store, /onBackToCatalog: \(\) => closeProductDetail\(\)/u);
});


test("catalogue renders independent commercial facets with accessible selection state", () => {
  assert.match(html, /id="inspiration-filter" aria-label="Filtrar por origen"/u);
  assert.match(html, /aria-label="Filtrar por clasificación"/u);
  assert.match(html, /filter-control-label">Origen</u);
  assert.match(html, /id="availability-filter-wrap" class="filter-select-wrap availability-filter-wrap"/u);
  assert.match(html, /placeholder="Buscar fragancia, nota o inspiración\.\.\."/u);
  assert.match(html, /catalog-editorial-controls\.css\?v=20261214-editorial-filters-v1/u);
  assert.match(store, /function renderCategories\(categories\)/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.ok(store.includes('item.id === "classification:inspiracion" ? "Inspiración"'));
  assert.ok(store.includes('item.id === "classification:original" ? "Original"'));
  assert.ok(store.includes('item.id === "family:arabe" ? "Árabe"'));
  assert.ok(store.includes('item.id === "family:disenador" ? "Diseñador"'));
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.ok(store.includes('item.id === "classification:inspiracion" ? "Inspiración"'));
  assert.ok(store.includes('item.id === "classification:original" ? "Original"'));
  assert.match(store, /select\.replaceChildren\(fragment\)/u);
  assert.match(store, /params\.set\("productType", state\.productType\)/u);
  assert.match(store, /params\.set\("classification", state\.classification\)/u);
  assert.match(store, /params\.set\("family", state\.family\)/u);
  assert.match(worker, /family: url\.searchParams\.get\("family"\) \|\| url\.searchParams\.get\("familia"\) \|\| ""/u);
});

test("catalogue keeps active categories and inspiration classifications in separate controls", () => {
  const categoryBlock = store.slice(store.indexOf("function renderCategories"), store.indexOf("\nfunction renderInspirations"));
  assert.match(categoryBlock, /activeCategories/u);
  assert.doesNotMatch(categoryBlock, /optgroup|Categorías activas|Tipo de producto/u);
  assert.match(html, /id="category-filter-wrap"/u);
  assert.match(html, /id="inspiration-filter-wrap"/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
});

test("MAISON JB search and catalog toolbar use a cache-versioned dark field and compact gold collection underline", () => {
  assert.ok(html.includes('id="inspiration-filter" aria-label="Filtrar por origen"'));
  assert.ok(html.includes('id="family-filter" aria-label="Filtrar por clasificación"'));
  assert.ok(html.includes("catalog-editorial-controls.css?v=20261214-editorial-filters-v1"));
  assert.ok(html.includes("&editorial-collection-filters=20261214-v1"));
  assert.match(editorialControlsCss, /#search,[\s\S]*?background:#1E1E1E!important;[\s\S]*?color:#F3EEE9!important/u);
  assert.match(editorialControlsCss, /#search::placeholder\{\s*color:#BDB2B7!important/u);
  assert.match(editorialControlsCss, /\.catalog-tools \.search-wrap\{[\s\S]*?background:#1E1E1E!important/u);
  assert.match(editorialControlsCss, /\.catalog-collection-tabs \.catalog-filter-chip\.is-active::after[\s\S]*?background:#D4AF37/u);
  assert.match(editorialControlsCss, /\.catalog-tools \.availability-filter-wrap\{[\s\S]*?min-height:44px/u);
  assert.match(compactFilterCss, /@media \(max-width: 650px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(compactFilterCss, /grid-column: auto !important;/u);
});

test("MAISON JB catalog controls use the permanent Dark Luxury palette", () => {
  assert.ok(html.includes("maison-jb-dark-luxury.css?v=20261212-phase2-accessibility-polish-v2"));
  assert.ok(darkLuxuryCss.includes("body[data-storefront-template][data-storefront-campaign] .catalog-filter-chip{"));
  assert.ok(darkLuxuryCss.includes("background:#1E1E1E;"));
  assert.ok(darkLuxuryCss.includes("body[data-storefront-template][data-storefront-campaign] .catalog-filter-chip.is-active,"));
  assert.ok(darkLuxuryCss.includes("background:#5A0D1C;"));
  assert.ok(darkLuxuryCss.includes("color:#F3EEE9;"));
  assert.match(darkLuxuryCss, /\.catalog-tools \.availability-filter-wrap\{[\s\S]*?background:#1E1E1E/u);
  assert.match(darkLuxuryCss, /\.product-kind\{[\s\S]*?align-items:center;[\s\S]*?justify-content:center;[\s\S]*?text-align:center/u);
  assert.match(darkLuxuryCss, /\.product-bottom \.text-link\{[\s\S]*?min-height:44px;[\s\S]*?border:1px solid #A8893A;[\s\S]*?background:#30242A/u);
  assert.doesNotMatch(darkLuxuryCss, /background:\s*(?:#F6F2E9|#fffdf8|#f0e8dc|#f4eee5|#f7f2e8)/iu);
  assert.match(compactFilterCss, /@media \(max-width: 650px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(compactFilterCss, /grid-column: auto !important;/u);
  assert.match(catalogVisualCss, /@media\(max-width:360px\)[\s\S]*?grid-template-columns:minmax\(0,1fr\)/u);
});

test("MAISON JB product-detail surfaces and olfactory notes use Dark Luxury instead of ivory", () => {
  assert.ok(darkLuxuryCss.includes("body[data-storefront-template][data-storefront-campaign] .product-detail-page{"));
  assert.match(darkLuxuryCss, /\.detail-gallery-main,[\s\S]*?background:linear-gradient\(145deg,#30242A 0%,#1E1E1E 58%,#111114 100%\)/u);
  assert.match(darkLuxuryCss, /\.product-detail-tags span,[\s\S]*?background:#30242A;[\s\S]*?color:#D4AF37/u);
  assert.match(darkLuxuryCss, /\.product-olfactory-note p\{[^}]*color:#E7DDE0/u);
  assert.match(darkLuxuryCss, /\.product-detail-summary \.detail-attributes>div\{[^}]*background:#30242A/u);
});

test("product detail uses a sticky larger desktop gallery and readable light-mode sensory labels and notes", () => {
  assert.match(shopifyCss, /@media \(min-width: 1100px\)[\s\S]*?\.product-detail-media\s*\{\s*position: sticky/u);
  assert.match(shopifyCss, /\.product-detail-summary \.detail-title\s*\{[^}]*font-size: clamp\(44px, 4\.1vw, 62px\)/u);
  assert.match(shopifyCss, /\.product-detail-description\s*\{[^}]*font-size: 16px/u);
  assert.match(shopifyCss, /\.product-olfactory-note p\s*\{[^}]*font-size: 14px/u);
  assert.match(globalThemeCss, /html\[data-theme="light"\][\s\S]*?\.product-detail-tags span,[\s\S]*?\.product-sensory-family[\s\S]*?color: #4D361A !important/u);
  assert.match(globalThemeCss, /html\[data-theme="light"\][\s\S]*?\.product-olfactory-note p\s*\{[^}]*color: #4B4035 !important/u);
  assert.match(immersiveProductCss, /#product-page \.product-detail-description\s*\{[^}]*font-size: 16px;/u);
});

test("catalog and detail photography use a full portrait frame with no blurred duplicate or side bars", () => {
  assert.doesNotMatch(store, /product-visual__backdrop/u);
  assert.doesNotMatch(detailPage, /detail-gallery-backdrop/u);
  assert.match(store, /image\.width = 900;[\s\S]*?image\.height = 1200/u);
  assert.match(detailPage, /id="product-main-image"[^>]*width="900" height="1200"/u);
  assert.match(globalThemeCss, /product-card--sensory > \.product-visual\.has-image[\s\S]*?aspect-ratio: 3 \/ 4 !important/u);
  assert.match(globalThemeCss, /product-image-frame > img[\s\S]*?object-fit: cover !important/u);
  assert.match(globalThemeCss, /\.detail-gallery-main[\s\S]*?aspect-ratio: 3 \/ 4/u);
  assert.match(globalThemeCss, /\.detail-gallery-main > #product-main-image[\s\S]*?object-fit: cover !important/u);
  assert.doesNotMatch(globalThemeCss, /product-visual__backdrop|detail-gallery-backdrop/u);
  assert.doesNotMatch(globalThemeCss, /\.detail-gallery-main::after|\.product-visual\.has-image::after/u);
});

test("product detail badges and aromatic chips have explicit spacing and responsive wrapping", () => {
  assert.match(detailPage, /class="product-detail-badges" role="group"/u);
  assert.match(globalThemeCss, /\.product-detail-badges \{[\s\S]*?column-gap: 12px !important;[\s\S]*?row-gap: 10px !important/u);
  assert.match(globalThemeCss, /\.product-detail-badges > \.detail-product-inspiration[\s\S]*?margin: 0 !important/u);
  assert.match(globalThemeCss, /\.product-sensory-profile \{[\s\S]*?column-gap: 12px !important;[\s\S]*?row-gap: 9px !important/u);
  assert.match(globalThemeCss, /\.product-detail-badges \{[\s\S]*?@media/u);
});

test("Dark Luxury product labels meet stronger contrast and Light Mode keeps dark readable text", () => {
  assert.match(globalThemeCss, /#F3D989 !important/u);
  assert.match(globalThemeCss, /#4D361A !important/u);
  assert.match(globalThemeCss, /\.product-detail-badges > \.detail-product-inspiration[\s\S]*?background: #382630 !important/u);
  assert.match(globalThemeCss, /\.product-sensory-family[\s\S]*?border-color: #D4AF37 !important/u);
});

test("desktop fragrance actions and carousel controls have larger, usable targets", () => {
  assert.match(globalThemeCss, /@media \(min-width: 1101px\)[\s\S]*?\.maison-occasion-slide__cta[\s\S]*?min-height: 56px/u);
  assert.match(globalThemeCss, /\.maison-occasion-carousel__arrow[\s\S]*?width: 48px;[\s\S]*?height: 48px/u);
  assert.match(globalThemeCss, /\.maison-occasion-carousel__pause[\s\S]*?min-height: 48px/u);
  assert.match(globalThemeCss, /@media \(min-width: 901px\)[\s\S]*?\.product-detail-actions \.button[\s\S]*?min-height: 56px/u);
  assert.match(globalThemeCss, /\.product-detail-actions #add-product-to-order[\s\S]*?min-height: 58px/u);
});

test("desktop detail CSS targets live template elements rather than unused selectors", () => {
  for (const selector of [
    'class="product-detail-summary"',
    'class="detail-title"',
    'class="product-detail-description"',
    'class="product-detail-price"',
    'class="product-olfactory-notes"',
    'class="product-olfactory-note-grid"',
    'class="product-olfactory-note"',
    'class="detail-attributes"',
    'class="product-detail-actions"',
  ]) {
    assert.ok(detailPage.includes(selector), "Live product-detail template includes " + selector);
  }
  const desktopBlockCount = (globalThemeCss.match(/@media \(min-width: 1101px\)/gu) || []).length;
  assert.ok(desktopBlockCount >= 1, "The PC-only style block remains present.");
  assert.match(catalogNavigationAudit, /columnsSeparate/u);
  assert.match(catalogNavigationAudit, /summaryHorizontalOverflow/u);
  assert.match(catalogNavigationAudit, /notesHorizontalOverflow/u);
});

test("desktop product details increase type and compact spacing without changing tablet or mobile", () => {
  const start = globalThemeCss.lastIndexOf("@media (min-width: 1101px)");
  assert.ok(start >= 0, "A dedicated PC-only product-detail block must exist.");
  const desktopRules = globalThemeCss.slice(start);
  assert.match(desktopRules, /\.product-detail-summary \.detail-title\s*\{[^}]*font-size: clamp\(46px, 3\.7vw, 58px\)/u);
  assert.match(desktopRules, /\.product-detail-description\s*\{[^}]*font-size: 16px;[^}]*line-height: 1\.6/u);
  assert.match(desktopRules, /\.product-olfactory-note p\s*\{[^}]*font-size: 15px;[^}]*line-height: 1\.5/u);
  assert.match(desktopRules, /\.detail-attributes\s*\{[^}]*gap: 8px;[^}]*margin-top: 16px/u);
  assert.match(desktopRules, /\.detail-attributes dd\s*\{[^}]*font-size: 15px/u);
  assert.match(desktopRules, /\.product-detail-actions \.button\s*\{[^}]*font-size: 15px !important/u);
  assert.doesNotMatch(desktopRules, /@media \(max-width:\s*(650|900|1100)px\)/u);
  assert.match(catalogNavigationAudit, /desktopProductDetailMatrix/u);
  assert.match(catalogNavigationAudit, /summaryChildOverlaps/u);
  assert.match(catalogNavigationAudit, /attributeTileOverlaps/u);
  assert.match(catalogNavigationAudit, /actionControlOverlaps/u);
  assert.match(catalogNavigationAudit, /desktop-1280[\s\S]*?desktop-1440[\s\S]*?desktop-1920/u);
  assert.match(catalogNavigationAudit, /profileGeometry\.columnGap === "12px"/u);
  assert.match(catalogNavigationAudit, /profileGeometry\.rowGap === "9px"/u);
  assert.match(catalogNavigationAudit, /minimumSameRowChipGap/u);
  assert.match(catalogNavigationAudit, /minimumSameRowChipGap === null \|\|[\s\S]*?>= 8/u);
});

test("product detail attributes use Spanish labels, millilitre units and compact natural-height cards", () => {
  assert.match(store, /longevity: "Duración estimada"/u);
  assert.match(detailPage, /key === "volumeMl" \|\| key === "contentMl"/u);
  assert.match(detailPage, /text \+ " ml"/u);
  assert.match(shopifyCss, /\.product-detail-summary \.detail-attributes\{[^}]*align-items:start;[^}]*gap:9px/u);
  assert.match(shopifyCss, /\.product-detail-summary \.detail-attributes>div\{[^}]*align-self:start;[^}]*padding:9px 10px/u);
  assert.match(globalThemeCss, /\.product-detail-summary \.detail-attributes \{[^}]*align-items: start;[^}]*gap: 8px;[^}]*margin-top: 16px/u);
  assert.match(globalThemeCss, /\.product-detail-summary \.detail-attributes > div \{[^}]*align-self: start;[^}]*padding: 8px 10px/u);
  assert.match(shopifyCss, /@media\(max-width:650px\)[\s\S]*?\.product-detail-summary \.detail-attributes\{[^}]*gap:7px 8px;[^}]*margin-top:15px/u);
});

test("olfactory notes are inset, structured and responsive instead of touching the left edge", () => {
  assert.match(globalThemeCss, /\.product-detail-summary \.product-olfactory-notes[\s\S]*?padding: 24px clamp\(18px, 2\.2vw, 28px\) 26px/u);
  assert.match(globalThemeCss, /html\[data-theme="light"\][\s\S]*?\.product-detail-summary \.product-olfactory-note\s*\{[\s\S]*?background: #F5EAD7 !important/u);
  assert.match(globalThemeCss, /\.product-detail-summary \.product-olfactory-note-grid[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/u);
  assert.match(globalThemeCss, /@media \(max-width: 650px\)[\s\S]*?\.product-detail-summary \.product-olfactory-note-grid[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/u);
  assert.match(globalThemeCss, /html\[data-theme="light"\] body\[data-theme="light"\][\s\S]*?\.product-detail-summary \.product-olfactory-notes[\s\S]*?background: #FFFDF9 !important/u);
});

test("Light Mode aromatic tags use an opaque warm fill and high-contrast dark text", () => {
  assert.match(globalThemeCss, /html\[data-theme="light"\] body\[data-theme="light"\][\s\S]*?\.product-sensory-family[\s\S]*?background: #F2E4CC !important/u);
  assert.match(globalThemeCss, /color: #35210F !important;[\s\S]*?-webkit-text-fill-color: #35210F !important/u);
  assert.match(globalThemeCss, /\.product-sensory-profile \{[\s\S]*?opacity: 1 !important/u);
});

test("Asesor JB uses a short accessible label and adapts to narrow screens", () => {
  assert.match(html, /aria-label="Abrir Asesor JB"[^>]*title="Asesor JB"/u);
  assert.match(html, /<span class="advisor-fab-label">Asesor JB<\/span>/u);
  assert.doesNotMatch(html, /Asesor MAISON JB/u);
  assert.match(advisorFinalCss, /max-width: min\(112px, calc\(100vw - 20px\)\)/u);
  assert.match(advisorFinalCss, /max-width: min\(104px, calc\(100vw - 16px\)\)/u);
});

test("portrait image frames preserve the complete fragrance photo without artificial background treatments", () => {
  assert.match(globalThemeCss, /aspect-ratio: 3 \/ 4 !important/u);
  assert.match(globalThemeCss, /object-fit: cover !important/u);
  assert.match(globalThemeCss, /background: #24191F !important/u);
  assert.doesNotMatch(store, /product-visual__backdrop/u);
  assert.doesNotMatch(detailPage, /detail-gallery-backdrop/u);
});

test("MAISON JB about section and SEO copy describe the current fragrance business", () => {
  assert.match(html, /Perfumería MAISON JB: fragancias que dejan huella\. Esencias para cada ocasión\./u);
  assert.match(html, /data-brand-about-description>Una selección de fragancias para acompañarte en cada momento, con atención cercana y asesoría personalizada\.</u);
});



test("inspiration selector exposes only live inspiration/original facets", () => {
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /if \(wrapper\) wrapper\.hidden = items\.length === 0/u);
  assert.match(store, /fragment\.append\(createCategoryOption\("", "Todas"\)\)/u);
});


test("MAISON JB Block B defines consistent filter surfaces, touch targets and responsive Chromium coverage", () => {
  assert.match(catalogVisualCss, /\.catalog-filter-group\{[\s\S]*?padding:14px;[\s\S]*?border:1px solid #e4d9cb;[\s\S]*?background:#fffdf8/u);
  assert.match(catalogVisualCss, /\.catalog-filter-chip\{[\s\S]*?min-height:46px;[\s\S]*?border-radius:9px/u);
  assert.match(catalogVisualCss, /\.catalog-filter-chip\.is-active[\s\S]*?background:#5A0D1C;[\s\S]*?color:#F6F2E9/u);
  assert.match(catalogVisualCss, /outline:3px solid #D4AF37/u);
  assert.match(catalogVisualCss, /@media\(min-width:651px\) and \(max-width:900px\)/u);
  assert.match(compactFilterCss, /@media \(max-width: 650px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(compactFilterCss, /grid-column: auto !important;/u);
  assert.match(catalogVisualCss, /@media\(max-width:360px\)[\s\S]*?grid-template-columns:minmax\(0,1fr\)/u);
  const navigationAudit = readFileSync(new URL("../scripts/audit-catalog-product-navigation.mjs", import.meta.url), "utf8");
  for (const viewport of ["mobile-360", "mobile-390", "tablet-768", "desktop-1024", "desktop-1440"]) {
    assert.ok(navigationAudit.includes('name: "' + viewport + '"'), "Missing responsive audit viewport " + viewport);
  }
  assert.match(navigationAudit, /Catalog filter layout has no horizontal overflow/u);
  assert.ok(navigationAudit.includes("Commercial classification dropdown remains a distinct MAISON JB control"));
});

test("MAISON JB dark search field uses a distinct bronze surface with readable text", () => {
  assert.ok(compactFilterCss.includes("background: #806F55 !important;"));
  assert.ok(compactFilterCss.includes("color: #FFFFFF !important;"));
  assert.ok(compactFilterCss.includes("background: #1E1E1E !important;"));
  assert.ok(compactFilterCss.includes("min-height: 48px;"));
});


test("adding a product keeps its detail page mounted behind the integrated order view", () => {
  assert.doesNotMatch(commercialUi, /onProductAdded\(\)/u);
  assert.match(commercialUi, /Keep the current product detail mounted behind the integrated order view/u);
  assert.doesNotMatch(store, /onProductAdded: \(\) =>[\s\S]*?hideProductPage\(\)/u);
});

test("MAISON JB order dialog uses Dark Luxury surfaces and readable contrast", () => {
  assert.match(darkLuxuryCss, /\.order-dialog\{background:#1E1E1E;color:#F3EEE9;border:1px solid #A8893A\}/u);
  assert.match(darkLuxuryCss, /\.order-cart-row\{background:#30242A;border:1px solid #A8893A;color:#F3EEE9\}/u);
  assert.match(darkLuxuryCss, /\.order-cart-quantity input[\s\S]*?background:#111114;color:#F3EEE9/u);
  assert.match(darkLuxuryCss, /\.order-cart-stock-note/u);
  assert.match(commercialUi, /Bajo pedido: existencias inmediatas no aplican/u);
  assert.match(detailPage, /Bajo pedido: las existencias inmediatas no aplican/u);
});


test("Admin customer and sale records show an integrated pre-save review before mutating the API", () => {
  assert.ok(adminHtml.includes('id="admin-record-review-dialog"'));
  assert.ok(adminHtml.includes('id="admin-record-review-content"'));
  assert.match(adminHtml, /<section id="admin-record-review-dialog"[^>]*data-operation-view="record-review"/u);
  assert.ok(!adminHtml.includes("<dialog"));
  assert.ok(adminJs.includes("confirmAdminRecordReview("));
  assert.match(adminJs, /Verificar nuevo cliente/u);
  assert.match(adminJs, /Verificar datos de la venta/u);
  assert.ok(adminJs.includes('if(!restoreProductEditor)openAdminInlineOperation(panel,{module:dashboard?.dataset.activeModule||"credits",view:"record-review"}'));
  assert.ok(adminJs.includes('dashboard?.dispatchEvent(new CustomEvent("jb:admin-product-review-open"))'));
  assert.ok(adminJs.includes('dashboard?.dispatchEvent(new CustomEvent("jb:admin-product-review-close"))'));
  assert.ok(adminJs.includes("jb:admin-inline-operation-open"));
});

test("Admin avoids duplicate customer reload and parallelizes independent refresh work", () => {
  assert.match(adminJs, /const savedCustomer=result\.customer/u);
  assert.doesNotMatch(adminJs, /resetCustomerForm\(\);\s*await refreshCustomers\(\)/u);
  assert.match(adminJs, /await Promise\.all\(\[\s*refreshStockMovements\(\)/u);
  assert.match(adminJs, /refreshSales\(\)\.catch/u);
});

test("storefront order supports manual delivery address or explicit optional GPS sharing", () => {
  assert.match(html, /id="use-order-gps"/u);
  assert.match(html, /id="clear-order-gps"/u);
  assert.match(html, /id="order-gps-status"/u);
  assert.match(html, /GPS es opcional y requiere tu permiso/u);
  assert.match(commercialUi, /globalThis\.navigator\?\.geolocation/u);
  assert.match(commercialUi, /getCurrentPosition\(/u);
  assert.match(commercialUi, /deliveryGpsAddress\(\)/u);
  assert.match(commercialUi, /if \(!manualAddress && !deliveryGpsCoordinates\)/u);
});

test("real available stock is visible on catalog cards, product details and the order cart", () => {
  assert.match(store, /product-card-stock/u);
  assert.match(detailPage, /product-stock-quantity/u);
  assert.match(commercialUi, /order-cart-stock/u);
  assert.match(darkLuxuryCss, /\.product-card-stock,[\s\S]*?\.product-stock-quantity[\s\S]*?color:#E6C96F/u);
  assert.match(darkLuxuryCss, /\.order-cart-stock,[\s\S]*?color:#E6C96F/u);
});

test("same-origin geolocation is enabled only for the public storefront root, not globally", () => {
  assert.match(staticHeaders, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/u);
  assert.match(staticHeaders, /\/\n\s+Cache-Control:[^\n]+\n\s+! Permissions-Policy\n\s+Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(self\)/u);
});

test("availability filter is compact, flush-aligned and does not retain a touch focus ring", () => {
  assert.match(html, /id="availability-filter-wrap" class="filter-select-wrap availability-filter-wrap"/u);
  assert.match(html, /<option value="" selected>Todas<\/option>/u);
  assert.match(store, /\$\("#availability-filter"\)\?\.addEventListener\("change"/u);
  assert.match(store, /state\.availability = \["available", "on_order", "out_of_stock"\]\.includes\(event\.target\.value\) \? event\.target\.value : ""/u);
  const compact = darkLuxuryCss.slice(darkLuxuryCss.lastIndexOf("/* MAISON JB — compact availability control"));
  assert.match(compact, /min-height:42px/u);
  assert.match(compact, /height:36px;[\s\S]*?min-height:36px/u);
  assert.match(compact, /flex:1 1 0%;[\s\S]*?width:0;[\s\S]*?min-width:0/u);
  assert.match(compact, /padding:2px 7px;[\s\S]*?gap:6px/u);
  assert.match(compact, /@media\(hover:none\) and \(pointer:coarse\)[\s\S]*?:focus-visible\{[\s\S]*?outline:none!important;[\s\S]*?box-shadow:none!important/u);
});


test("MAISON JB keeps the original master logo in its exact hero slot and moves the immersive carousel to the existing discovery slot", () => {
  const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  assert.match(html, /<h1 class="maison-hero-tagline" data-brand-tagline>Tu estilo, tu esencia\.<\/h1>/u);
  assert.match(html, /class="hero-image-art"[^>]*maison-jb-logo-principal-borgona\.svg[^>]*width="4572"[^>]*height="3308"/u);
  assert.match(html, /<div class="maison-hero-static" data-hero-static>/u);
  assert.match(html, /<div class="maison-hero-carousel" data-hero-carousel hidden/u);
  assert.match(html, /id="occasion-discovery-sections" class="aromatic-discovery"/u);
  assert.match(store, /function renderMaisonHeroCarousel\(\)/u);
  assert.match(store, /renderMaisonHeroCarousel\(\);/u);
  assert.match(store, /hero\.dataset\.heroMode = "static"/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.match(store, /container\.hidden = !rendered/u);
  assert.match(store, /renderImmersiveProductNavigation/u);
  assert.match(explorer, /root = null/u);
  assert.match(explorer, /const mountRoot = root \|\| document\.querySelector\("#inicio"\)/u);
  assert.match(explorer, /const isBrandHero = mountRoot\?\.id === "inicio"/u);
  assert.ok(html.indexOf('id="occasion-discovery-sections"') > html.indexOf('class="catalog-tools"'));
  assert.ok(html.indexOf('id="occasion-discovery-sections"') < html.indexOf('id="product-grid"'));
});

test("product cards prefer an approved transparent image and retain the original fallback", () => {
  assert.match(store, /image\?\.transparentPath \|\| image\?\.path/u);
  assert.match(store, /card: publicImageUrl\(image, "card"\)/u);
  assert.match(store, /const originalCover = imageEntry\?\.original \|\| cover/u);
  assert.match(store, /image\.src = cover/u);
});

test("Admin retires product-in-Hero selection while storefront occasion discovery stays between filters and the full catalogue", () => {
  assert.match(adminHtml, /hero-carousel-settings" hidden/u);
  assert.match(adminMobileUxCss, /hero-carousel-settings\[hidden\]/u);
  assert.match(adminMobileUxCss, /\[data-hero-carousel\]\[data-product-id\]/u);
  assert.match(adminJs, /setAttribute\("data-hero-carousel"/u);
  assert.match(store, /function renderOccasionDiscoverySections\(products\)/u);
  assert.doesNotMatch(store, /renderAromaticDiscoverySections|renderCommercialLineSections/u);
});

test("new product photo uploads preserve source and send only an explicitly approved transparent derivative", () => {
  assert.match(adminJs, /const originalForStorage=item\.studioApplied&&item\.studioOriginalFile/u);
  assert.match(adminJs, /form\.append\("original", originalForStorage, originalForStorage\.name\)/u);
  assert.match(adminJs, /if\(optimized\.file!==originalForStorage&&originalFitsUploadLimit\)/u);
  assert.match(adminJs, /if\(item\.useTransparentBackground&&item\.transparentFile\)[\s\S]*?form\.append\("transparent"/u);
  assert.match(adminJs, /item\.useTransparentBackground=!item\.useTransparentBackground/u);
  assert.match(worker, /originalKey \? \{ originalKey, originalPath/u);
  assert.match(worker, /transparentKey \? \{ transparentKey, transparentPath/u);
  assert.match(adminHtml, /Foto principal y ambiental/u);
  assert.doesNotMatch(adminHtml, /no es segmentación con IA|vidrio transparente, líquidos, reflejos|Ante cualquier duda, conservá el original/u);
});


test("MAISON JB mobile catalogue moves brand controls and compacts cards without changing desktop data", () => {
  assert.match(store, /function syncMobileCatalogActions\(\)/u);
  assert.match(store, /target\.append\(orderButton, mobileMenu\)/u);
  assert.doesNotMatch(store, /orderAnchor|menuAnchor/u);
  assert.match(desktopStorefrontCss, /#site-header\.maison-header\s*\{\s*display: none !important;/u);
  assert.match(desktopStorefrontCss, /catalog-heading-actions #open-order-dialog/u);
  assert.match(mobileStorefrontCss, /#site-header\.maison-header\s*\{\s*display: none !important;/u);
  assert.match(mobileStorefrontCss, /\.catalog-heading-actions \.maison-mobile-menu summary/u);
  assert.match(store, /normalizeAromaticProfiles\(attributes\.aromaticProfiles, 4\)/u);
  assert.match(store, /product-sensory-family/u);
  assert.match(store, /product-key-notes/u);
  assert.match(mobileStorefrontCss, /\.product-aromatic-profile:nth-child\(n\+4\)\s*\{\s*display: none;/u);
  assert.match(mobileStorefrontCss, /\.product-price\s*\{[^}]*text-align: center;/u);
  assert.match(mobileStorefrontCss, /\.product-bottom \.text-link\s*\{[^}]*align-self: center;/u);
  assert.match(mobileStorefrontCss, /rgba\(17,17,20,\.22\)/u);
});


test("MAISON JB image zoom hit area is isolated and the tablet menu stays out of layout when closed", () => {
  const imageHitAreaRuleStart = aromaticVisualCss.indexOf(".product-visual[data-aromatic-scene] .product-image-open{");
  const imageHitAreaRuleEnd = aromaticVisualCss.indexOf("}", imageHitAreaRuleStart);
  const imageHitAreaRule = aromaticVisualCss.slice(imageHitAreaRuleStart, imageHitAreaRuleEnd);
  assert.ok(imageHitAreaRule.includes("position:absolute;"));
  assert.ok(imageHitAreaRule.includes("inset:0;"));
  assert.ok(imageHitAreaRule.includes("width:100%;"));
  assert.ok(imageHitAreaRule.includes("height:100%;"));
  assert.doesNotMatch(aromaticVisualCss, /product-visual\\[data-aromatic-scene\\]\\s+\\.product-image-open,\\s*\\.detail-gallery-main/u);
  assert.ok(hybridNavigationCss.includes(".maison-mobile-menu:not([open]) > nav{display:none!important}"));
  assert.ok(hybridNavigationCss.includes("width:min(260px,calc(100vw - 32px))"));
  assert.match(catalogNavigationAudit, /imageOpenPosition === "absolute"/u);
  assert.match(catalogNavigationAudit, /imageOpenWithinVisual/u);
  assert.match(catalogNavigationAudit, /imageOpenInfoOverlap/u);
  assert.match(catalogNavigationAudit, /Product photo opens in its dedicated accessible image viewer/u);
  assert.match(catalogNavigationAudit, /Adding a fragrance creates one local order-cart row/u);
  assert.match(catalogNavigationAudit, /Order cart remove action returns to its empty state/u);
  assert.match(catalogNavigationAudit, /Mobile navigation opens within the viewport/u);
  assert.match(catalogNavigationAudit, /Escape closes the mobile navigation and restores focus/u);
});

test("public product cards and the occasion carousel render only canonical aromatic profiles", () => {
  const cardStart = store.indexOf("function renderProducts(");
  const cardEnd = store.indexOf("\nfunction renderOccasionDiscoverySections", cardStart);
  const cardRenderer = store.slice(cardStart, cardEnd);
  assert.ok(cardStart >= 0 && cardEnd > cardStart);
  assert.match(cardRenderer, /normalizeAromaticProfiles\(attributes\.aromaticProfiles, 4\)/u);
  assert.doesNotMatch(cardRenderer, /attributes\.olfactoryFamily/u);
  assert.match(cardRenderer, /profileLabel\.textContent = "Perfil aromático"/u);
  assert.match(cardRenderer, /for \(const aromaticProfile of aromaticProfiles\)/u);

  const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  assert.match(explorer, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(explorer, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(explorer, /copy\.append\(cta\)/u);
  assert.match(store, /getAromaticProfiles: attributes => normalizeAromaticProfiles\(attributes\.aromaticProfiles, 3\)/u);
  assert.match(explorer, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(explorer, /attributes\.olfactoryFamily|topNotes|heartNotes|baseNotes|maison-hero-slide__profiles/u);
});

test("MAISON JB mobile product cards keep availability outside product imagery", () => {
  assert.ok(html.includes("catalog-mobile-compact-cards.css"));
  assert.ok(store.includes('availabilityLabel.setAttribute("aria-label", "Disponibilidad: " + availability.label)'));
  assert.ok(store.includes("statusStrip.append(availabilityLabel)"));
  assert.ok(store.includes("article.append(statusStrip, visual, openProduct)"));
  assert.ok(compactCardsCss.includes("@media (max-width: 650px)"));
  assert.ok(compactCardsCss.includes(".product-kind"));
  assert.ok(compactCardsCss.includes(".product-sensory-profile__label"));
  assert.ok(compactCardsCss.includes(".product-sensory-family"));
  assert.ok(compactVisualCss.includes("product-card--sensory > .product-status-strip"));
  assert.ok(!store.includes("product-availability--overlay"));
  assert.ok(!compactCardsCss.includes("product-visual > .product-availability"));
  assert.ok(compactCardsCss.includes(".product-card-specs"));
  assert.ok(compactCardsCss.includes(".product-bottom"));
});
test("Chromium measures compact mobile card height, portrait 3:4 image, readable profile and separate availability", () => {
  assert.match(catalogNavigationAudit, /compactCardGeometry/u);
  assert.match(catalogNavigationAudit, /Math\.abs\(compactCardGeometry\.imageRatio - 0.75\) <= 0\.03/u);
  assert.ok(catalogNavigationAudit.includes('compactCardGeometry.computedAspectRatio === "3 / 4"'));
  assert.match(catalogNavigationAudit, /compactCardGeometry\.cardHeight <= compactCardGeometry\.imageHeight \+ 215/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.kindDisplay === "none"/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.profileLabelText === "Perfil aromático"/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.profileChipCount >= 3/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.profileChipTexts\.includes\("Gourmand"\)/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.profileChipBorderWidth === "1px"/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.profileChipWhiteSpace === "normal"/u);
  assert.match(catalogNavigationAudit, /!compactCardGeometry\.cardText\.includes\("Aromática, amaderada, especiada y cálida"\)/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.availabilityPosition === "static"/u);
  assert.match(catalogNavigationAudit, /!compactCardGeometry\.availabilityInsideVisual/u);
  assert.match(catalogNavigationAudit, /!compactCardGeometry\.availabilityWithinImage/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.availabilityStripAboveImage/u);
  assert.match(catalogNavigationAudit, /compactCardGeometry\.bottomDirection === "row"/u);
});

test("Admin product list uses compact secondary actions and category rows expose product counts with accessible switches", () => {
  assert.match(adminJs, /product-row-actions/);
  assert.match(adminJs, /product-row-edit/);
  assert.match(adminJs, /productCount=data\.products\.filter/u);
  assert.match(adminJs, /role="switch"/u);
  assert.match(adminJs, /aria-checked=/u);
  assert.match(adminHtml, /maison-jb-admin-compact\.css\?v=20261231-integral-mobile-layout-v1/u);
  assert.match(adminCompactCss, /\.products-compact-table/u);
  assert.match(adminCompactCss, /\.category-status-switch/u);
});


test("MAISON JB preserves the original brand lockup and places the immersive carousel between filters and full catalogue", () => {
  const hero = html.indexOf('id="inicio"');
  const search = html.indexOf('class="catalog-tools"');
  const availability = html.indexOf('id="availability-filter-wrap"');
  const discovery = html.indexOf('id="occasion-discovery-sections"');
  const inventory = html.indexOf('id="product-grid"');
  const pagination = html.indexOf('class="pagination"');
  const house = html.indexOf('id="la-casa"');
  const footer = html.indexOf('id="contacto"');
  assert.ok(hero >= 0);
  assert.ok(search > hero);
  assert.ok(availability > search);
  assert.ok(discovery > availability);
  assert.ok(inventory > discovery);
  assert.ok(pagination > inventory);
  assert.ok(house > pagination);
  assert.ok(footer > house);
  assert.match(html, /width="4572" height="3308"/u);
  assert.match(html, /Tu estilo, tu esencia\./u);
  assert.equal(html.includes('id="commercial-line-sections"'), false);
  assert.equal(html.includes('id="aromatic-discovery-sections"'), false);
  assert.match(store, /function renderMaisonHeroCarousel\(\)/u);
  assert.match(store, /renderMaisonHeroCarousel\(\)/u);
  assert.match(store, /function renderOccasionDiscoverySections\(products\)/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts,\s*\{\s*root: container/u);
  assert.doesNotMatch(store, /maison-occasion-slide|maison-occasion-carousel/u);
  assert.match(discoveryCss, /\.aromatic-discovery__track/u);
});

test("MAISON JB mobile catalogue uses independent inspiration, category, classification and availability dropdowns", () => {
  assert.match(html, /id="inspiration-filter" aria-label="Filtrar por origen"/u);
  assert.match(html, /id="category-filter" aria-label="Filtrar por categoría"/u);
  assert.match(html, /id="family-filter" aria-label="Filtrar por clasificación"/u);
  assert.match(html, /id="availability-filter" aria-label="Disponibilidad"/u);
  assert.match(html, /filter-control-label">Origen</u);
  assert.match(html, /filter-control-label">Categoría</u);
  assert.match(html, /filter-control-label">Clasificación</u);
  assert.match(store, /function renderCategories\(categories\)/u);
  const categoryBlock = store.slice(store.indexOf("function renderCategories"), store.indexOf("\nfunction renderInspirations"));
  assert.match(categoryBlock, /activeCategories/u);
  assert.doesNotMatch(categoryBlock, /optgroup|Categorías activas|Tipo de producto/u);
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /function renderFamilyNavigation\(families\)/u);
  assert.ok(store.includes('item.id === "classification:inspiracion" ? "Inspiración"'));
  assert.ok(store.includes('item.id === "classification:original" ? "Original"'));
  assert.ok(store.includes('item.id === "family:arabe" ? "Árabe"'));
  assert.ok(store.includes('item.id === "family:disenador" ? "Diseñador"'));
  assert.match(store, /function renderInspirations\(classifications\)/u);
  assert.match(store, /state\.family = String\(event\.target\.value \|\| ""\)/u);
  assert.match(store, /state\.classification = String\(event\.target\.value \|\| ""\)/u);
  assert.match(compactFilterCss, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/u);
  assert.match(compactFilterCss, /@media \(max-width: 650px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/u);
  assert.match(compactFilterCss, /grid-column: auto !important;/u);
  assert.match(compactFilterCss, /\.search-wrap\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1\s*!important;/u);
  assert.match(html, /catalog-mobile-compact-filters\.css\?v=20261216-equal-height-filters-v2/u);
  assert.match(compactFilterCss, /filter-select-wrap select\s*\{[\s\S]*?height: 36px;[\s\S]*?min-height: 36px;/u);
  assert.match(compactFilterCss, /@media \(max-width: 380px\)[\s\S]*?height: 36px;[\s\S]*?min-height: 36px;/u);
  assert.match(compactFilterCss, /\.family-filter-wrap/u);
  assert.match(compactFilterCss, /\.inspiration-filter-wrap/u);
});


test("MAISON JB mobile Admin product rows keep product identity, price, status and actions in separate responsive areas", () => {
  assert.match(adminHtml, /maison-jb-admin-compact\.css\?v=20261231-integral-mobile-layout-v1/u);
  assert.match(adminCompactCss, /grid-template-areas:[\s\S]*?"product price"[\s\S]*?"product status"[\s\S]*?"stock stock"[\s\S]*?"actions actions"/u);
  assert.match(adminCompactCss, /\.product-list-copy strong,[\s\S]*?\.product-list-copy small\s*\{[\s\S]*?position: static !important;[\s\S]*?transform: none !important;/u);
  assert.match(adminCompactCss, /td\[data-label="Producto"\]::before,[\s\S]*?td\[data-label="Precio"\]::before\s*\{[\s\S]*?content: none !important;/u);
  assert.match(adminCompactCss, /\.table-actions\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/u);
});


test("Admin exposes multiple occasion tags and applies the approved starter recommendations", () => {
  assert.match(adminJs, /Ocasiones recomendadas/u);
  assert.match(adminJs, /timesOfDay/u);
  assert.match(adminJs, /Good Girl Clásico|good girl clasico/iu);
  assert.match(adminJs, /Born in Roma|born in roma/iu);
});


test("public WhatsApp contact appears only in La Casa and not in the footer", () => {
  assert.match(html, /id="maison-house-whatsapp"/u);
  assert.doesNotMatch(html, /id="contact-links"|class="footer-contact"|Consultas y pedidos directamente por WhatsApp/u);
  assert.match(store, /function renderContacts\(contacts = \[\]\)[\s\S]*?houseGroup\.replaceChildren\(fragment\)/u);
  assert.match(store, /validContacts\.length === 1/u);
  assert.match(globalThemeCss, /#la-casa \.maison-house-whatsapp[\s\S]*?justify-self: center[\s\S]*?min-height: 58px/u);
});

test("the immersive catalogue carousel stays in its original discovery location and keeps bottle photos contained", () => {
  const explorer = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  const carouselCss = readFileSync(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
  assert.match(store, /root: container/u);
  assert.match(carouselCss, /object-fit: contain/u);
  assert.match(explorer, /image\.decoding = "async"/u);
  assert.match(carouselCss, /\.maison-hero-slide__image\s*\{[\s\S]*?object-fit: contain/u);
  assert.match(html, /<section class="catalog-section" id="catalogo">[\s\S]*?id="occasion-discovery-sections"/u);
  assert.ok(html.indexOf('id="occasion-discovery-sections"') < html.indexOf('id="product-grid"'));
  assert.ok(store.includes('initializeProductImageLightbox({ root: $("#catalogo") })'));
});

test("product availability sits in a dedicated strip above the photo", async () => {
  const start = store.indexOf("function renderProducts(");
  const end = store.indexOf("\nfunction renderOccasionDiscoverySections", start);
  const renderer = store.slice(start, end);
  const sharing = await readFile(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
  const compact = await readFile(new URL("../public/assets/catalog-compact-visual-refinements.css", import.meta.url), "utf8");
  assert.ok(start >= 0 && end > start);
  assert.ok(renderer.includes("statusStrip.append(availabilityLabel)"));
  assert.ok(renderer.includes("article.append(statusStrip, visual, openProduct)"));
  assert.ok(!renderer.includes("product-availability--overlay"));
  assert.ok(!sharing.includes(".product-visual > .product-availability{"));
  assert.ok(compact.includes(".product-status-strip .product-availability"));
  assert.match(compact, /@media \(max-width: 650px\)[\s\S]*?product-card--sensory > \.product-status-strip\s*\{[^}]*justify-content: center !important;/u);
  assert.match(compact, /product-status-strip \.product-availability\s*\{\s*text-align: center !important;/u);
  assert.match(html, /catalog-compact-visual-refinements\.css\?[^"]*mobile-status-center=20261222-v2/u);
  assert.ok(compact.includes("grid-template-rows: 30px minmax(130px,auto) auto !important"));
  assert.ok(compact.includes("flex-flow: row nowrap !important"));
  assert.ok(compact.includes("min-height: 36px !important"));
  assert.ok(compact.includes("font-size: 12px !important"));
  assert.ok(compact.includes("padding: 6px 8px 7px !important"));
});

test("product-detail labels keep readable contrast on light and dark catalog themes", () => {
  assert.ok(globalThemeCss.includes("font-weight: 850 !important;"));
  assert.ok(globalThemeCss.includes("background: #382630 !important;"));
  assert.ok(globalThemeCss.includes("color: #FFF1C3 !important;"));
  assert.match(html, /label-contrast=20261223-v1/u);
});

test("public category and availability filters keep a visible 3:1 control boundary in both themes", () => {
  const linearChannel = hex => {
    const channel = Number.parseInt(hex, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const luminance = color => {
    const value = color.replace("#", "");
    return 0.2126 * linearChannel(value.slice(0, 2)) +
      0.7152 * linearChannel(value.slice(2, 4)) +
      0.0722 * linearChannel(value.slice(4, 6));
  };
  const contrastRatio = (first, second) => {
    const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
  };
  const lightRule = globalThemeCss.slice(globalThemeCss.lastIndexOf('html[data-theme="light"] body[data-storefront-template][data-storefront-campaign] #catalogo.catalog-section .catalog-tools :is('));
  const darkRule = globalThemeCss.slice(globalThemeCss.lastIndexOf('html:not([data-theme="light"]) body[data-storefront-template][data-storefront-campaign] #catalogo.catalog-section .catalog-tools :is('));
  assert.ok(lightRule.includes("select#category-filter,") && lightRule.includes("select#availability-filter"), "Light theme must explicitly target both public filters.");
  assert.ok(lightRule.includes("border: 1px solid #88672F !important;"));
  assert.ok(darkRule.includes("select#category-filter,") && darkRule.includes("select#availability-filter"), "Dark theme must explicitly target both public filters.");
  assert.ok(darkRule.includes("border: 1px solid #D4AF37 !important;"));
  assert.ok(contrastRatio("#88672F", "#FFFDF9") >= 3, "Light filter boundary must meet WCAG non-text contrast.");
  assert.ok(contrastRatio("#D4AF37", "#1E1E1E") >= 3, "Dark filter boundary must meet WCAG non-text contrast.");
});

 
test("unmatched free-text fragrance searches show inventory-backed recommendations and a WhatsApp request", () => {
  assert.match(store, /data\.total === 0 && isUnfilteredFragranceSearch\(state\)/u);
  assert.match(store, /postRequest\("advisor\/similar-fragrance", \{ query \}\)/u);
  assert.match(store, /Afinidad de perfil/u);
  assert.match(store, /Similitud estimada/u);
  assert.match(store, /Solicitar esta fragancia/u);
  assert.match(store, /currentPublicContacts\.find/u);
  assert.match(shopifyCatalogCss, /\.smart-recommendations__request\s*\{/u);
  assert.match(shopifyCatalogCss, /@media \(max-width: 650px\)[\s\S]*?\.smart-recommendations__request/u);
  assert.match(html, /smart-recommendations=20261228-v1/u);
});
