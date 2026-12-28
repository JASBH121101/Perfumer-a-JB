import { renderMaisonImmersiveHero, renderImmersiveProductNavigation } from "./storefront-immersive-fragrance-explorer.mjs?v=20261228-primary-carousel-clean-v1";
import { buildOccasionCarouselSequence } from "./hero-carousel-intelligence.mjs?v=20261217-clean-fragrance-carousel-v1";
import { normalizeAromaticProfiles } from "./aromatic-profiles.mjs?v=20261217-spanish-taxonomy-v1";
import { parseOlfactoryNotes } from "./olfactory-notes.js?v=20261218-separated-notes-v1";
import { getPrimaryAromaticScene } from "./aromatic-visual-themes.mjs?v=20261214-aromatic-scenes-v1";
import { formatCatalogPrice, getCatalogCategoryLabel, getInspirationLabel, getProductTypeLabel } from "./catalog-options.js?v=20261222-audience-terminology-v1";
import { applyStorefrontBrand, DEFAULT_STOREFRONT_BRAND } from "./storefront-brand.mjs?v=20261211-maison-jb-block-1-recert-v2";
import { initializeProductImageLightbox } from "./product-image-lightbox.mjs?v=20261216-double-tap-reset-v1";
import { initializeProductHistoryNavigation } from "./product-history-navigation.mjs?v=20261204-search-history-v1";
import { frameProductImages } from "./product-image-framing-ui.js?v=20261214-card-frame-container-v1";
import { buildProductInquiryMessage, getAvailabilityPresentation } from "./catalog-sharing.mjs?v=20261205-availability-normalization-v1";
import { initializeCatalogCommercialUI } from "./catalog-commercial-ui.mjs?v=20261215-product-detail-order-layer-v1";
import { initializeProductDetailPage } from "./product-detail-page.mjs?v=20261222-product-detail-audience-v4&portrait-frame=20261222-v1&no-blur=20261222-v1&responsive-images=20261224-v1&multi-whatsapp=20261225-v1&compact-attributes=20261225-v1";
import { resolvePdfDesign } from "./campaign-templates.js?v=20261205-seasonal-visual-system-v1";
import { initializeCustomerAccountUI } from "./customer-account-ui.mjs?v=20261211-customer-username-auth-v1";
import {
  buildShopifyCatalogUrl,
  buildShopifyProductShareUrl,
  hasShopifyCatalogRouteChanged,
  readShopifyCatalogRoute,
} from "./shopify-catalog.mjs?v=20261210-dynamic-filters-v2&independent-facets=20261216-v2";
const $ = selector => document.querySelector(selector);

const storefrontBrand = applyStorefrontBrand(DEFAULT_STOREFRONT_BRAND);

// The brand hero is the first visible element on every viewport. Keep the
// existing order and navigation controls reachable by relocating them into the
// catalogue heading instead of leaving them in the removed top header.
function syncMobileCatalogActions() {
  const target = document.querySelector("[data-mobile-catalog-actions]");
  const orderButton = $("#open-order-dialog");
  const mobileMenu = document.querySelector(".maison-mobile-menu");
  if (!target || !orderButton || !mobileMenu) return;
  target.append(orderButton, mobileMenu);
  target.dataset.ready = "true";
}
syncMobileCatalogActions();

function initializeMaisonNavigationMenu() {
  const menu = document.querySelector(".maison-mobile-menu");
  const summary = menu?.querySelector("summary");
  const nav = menu?.querySelector("nav");
  if (!menu || !summary || !nav) return;

  const desktopNavigation = window.matchMedia("(min-width: 901px)");
  const syncMenuMode = () => {
    menu.open = desktopNavigation.matches;
    summary.setAttribute("aria-expanded", String(menu.open));
    if (desktopNavigation.matches) {
      summary.setAttribute("aria-hidden", "true");
      summary.tabIndex = -1;
    } else {
      summary.removeAttribute("aria-hidden");
      summary.removeAttribute("tabindex");
    }
  };

  menu.addEventListener("toggle", () => {
    summary.setAttribute("aria-expanded", String(menu.open));
  });

  nav.addEventListener("click", event => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link || desktopNavigation.matches) return;
    menu.open = false;
    summary.setAttribute("aria-expanded", "false");
  });

  document.addEventListener("pointerdown", event => {
    if (desktopNavigation.matches || !menu.open || menu.contains(event.target)) return;
    menu.open = false;
    summary.setAttribute("aria-expanded", "false");
  });

  menu.addEventListener("keydown", event => {
    if (desktopNavigation.matches || event.key !== "Escape" || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    summary.setAttribute("aria-expanded", "false");
    summary.focus();
  });

  if (typeof desktopNavigation.addEventListener === "function") {
    desktopNavigation.addEventListener("change", syncMenuMode);
  } else {
    desktopNavigation.addListener?.(syncMenuMode);
  }
  syncMenuMode();
}
initializeMaisonNavigationMenu();
initializeProductImageLightbox({ root: $("#catalogo") });
initializeProductImageLightbox({ root: $("#product-detail") });
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !apiBaseUrl;
const customerAccountUi = initializeCustomerAccountUI({ apiRoot: API_ROOT, apiConfigured: !API_NOT_CONFIGURED });
const state = readShopifyCatalogRoute(location.search);
let currentCatalogProducts = []; let productPageReturnScrollY = 0; let renderedProductDetailSlug = "";
let detailNavigationSequence = 0; let detailAbortController = null;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
const productHistoryNavigation = initializeProductHistoryNavigation({
  $,
  state,
  buildShopifyCatalogUrl,
  readShopifyCatalogRoute,
  hasShopifyCatalogRouteChanged,
});
const {
  currentWindowScrollY,
  restoreCatalogScrollFromHistory,
  syncCatalogUrl,
  routeStateFromLocation,
} = productHistoryNavigation;
let catalogRequestSequence = 0; let catalogAbortController = null;
// Keep same-page navigation inside the document without appending #fragments.
function clearLegacySectionHash() {
  if (!location.hash) return;
  let sectionId;
  try {
    sectionId = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const target = document.getElementById(sectionId);
  if (!target) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  target.scrollIntoView({ block: "start", behavior: "auto" });
}
clearLegacySectionHash();
document.addEventListener("click", event => {
  const origin = event.target instanceof Element ? event.target : event.target?.parentElement;
  const link = origin?.closest('a[href^="#"]');
  if (!link) return;
  let sectionId;
  try {
    sectionId = decodeURIComponent(link.getAttribute("href").slice(1));
  } catch {
    return;
  }
  const target = document.getElementById(sectionId);
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ block: "start", behavior: "auto" });
});
const money = formatCatalogPrice;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
async function request(url, { signal } = {}) {
  if (API_NOT_CONFIGURED) throw new Error("Vista GitHub Pages: falta enlazar la API segura para consultar el catálogo real. Neon/R2 se conectarán mediante el backend.");
  const route = String(url).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json" },
    ...(signal ? { signal } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "No se pudo cargar el catálogo.");
  return data;
}
async function postRequest(route, body) {
  if (API_NOT_CONFIGURED) throw new Error("La API segura todavía no está configurada para registrar solicitudes.");
  const routePath = String(route).startsWith("/") ? String(route).slice(1) : String(route);
  const endpoint = new URL(routePath, API_ROOT);
  const headers = { Accept: "application/json", "Content-Type": "application/json" };
  if (routePath === "public/orders") {
    try {
      const customerToken = sessionStorage.getItem("jb-customer-session-v1") || "";
      if (/^[A-Za-z0-9_-]{32,128}$/u.test(customerToken)) {
        headers.Authorization = "Bearer " + customerToken;
      }
    } catch {
      // Guest checkout remains available when session storage is unavailable.
    }
  }
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) throw new Error(data.message || "No se pudo completar la recomendación.");
  return data;
}
function priceText(product) {
  const prices = Array.isArray(product.prices) ? product.prices : [];
  if (prices.length) return prices.map(item => money(item.amount, item.currency)).join(" · ");
  return product.price ? money(product.price.amount, product.price.currency) : "Consultar precio";
}
function publicImageUrl(image, variant = "") {
  const path = typeof image === "string" ? image : (image?.transparentPath || image?.path);
  if (typeof path !== "string" || !path.trim()) return null;
  try {
    const url = new URL(path, API_ROOT.origin);
    if (url.origin !== API_ROOT.origin) return null;
    if (variant === "card" || variant === "thumb") url.searchParams.set("v", variant);
    return url.href;
  } catch {
    return null;
  }
}
const catalogCommercialUi = initializeCatalogCommercialUI({
  $,
  escapeHtml,
  priceText,
  getAvailabilityPresentation,
  buildProductUrl: slug => buildShopifyProductShareUrl(location.href, slug),
  createOrder: payload => postRequest("public/orders", payload),
});
function safeWhatsAppContactUrl(contact, message = "") {
  const digits = String(contact?.phone || "").replace(/\D/gu, "");
  if (digits.length < 8 || digits.length > 15) return null;
  const query = String(message ?? "").trim();
  return "https://wa.me/" + digits + (query ? "?text=" + encodeURIComponent(query) : "");
}
function renderContacts(contacts = []) {
  // La Casa shows every valid public contact; the primary contact only controls ordering.
  // The footer stays informational and never duplicates carrier buttons.
  const houseGroup = $("#maison-house-whatsapp");
  if (!houseGroup) return;
  const validContacts = (Array.isArray(contacts) ? contacts : [])
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(contact => ({
      contact,
      url: safeWhatsAppContactUrl(contact, storefrontBrand.contactMessage),
      primary: Boolean(contact.isPrimary ?? contact.is_primary),
    }))
    .filter(item => item.url)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  const fragment = document.createDocumentFragment();
  for (const { contact, url } of validContacts) {
    const normalizedLabel = String(contact.label ?? "").normalize("NFD")
      .replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es");
    const channel = /\bclaro\b/u.test(normalizedLabel)
      ? "claro"
      : /\btigo\b/u.test(normalizedLabel) ? "tigo" : "other";
    const label = validContacts.length === 1
      ? "Consultar por WhatsApp"
      : channel === "claro" ? "WhatsApp Claro"
        : channel === "tigo" ? "WhatsApp Tigo" : "WhatsApp";
    const link = document.createElement("a");
    link.className = "button maison-house-whatsapp whatsapp-" + channel;
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.dataset.contactChannel = channel;
    link.textContent = label + " ↗";
    link.setAttribute("aria-label", label + " para MAISON JB");
    fragment.append(link);
  }
  houseGroup.replaceChildren(fragment);
  houseGroup.hidden = validContacts.length === 0;
}
const ADVISOR_COLLISION_CLEARANCE_PX = 12;
let advisorFabCheckFrame = 0;
function updateAdvisorFabObstruction() {
  const fab = $("#advisor-fab");
  if (!fab) return;
  const fabRect = fab.getBoundingClientRect();
  // Keep a small safety gap around the advisor as well as preventing literal
  // overlap. This avoids edge collisions when tablet/mobile layout reflows.
  const clearance = ADVISOR_COLLISION_CLEARANCE_PX;
  // The fixed advisor must never cover product hit targets or any catalogue control,
  // including the availability filter, at any viewport size.
  const catalogueControls = [
    "#search",
    "#availability-filter-wrap",
    "#inspiration-filter-wrap",
    "#category-filter-wrap",
    "#family-navigation",
    "#department-navigation",
    "#product-type-navigation",
    "#classification-navigation",
    "#family-navigation",
    "#collection-navigation",
  ].map($).filter(Boolean);
  const obstructionTargets = [
    // Yield to the complete product card, not only its photo button. Card
    // copy and labels remain important visual content even when they are not
    // separate interactive hit targets.
    ...document.querySelectorAll(".product-card, .product-open"),
    ...catalogueControls,
    // Yield the footer while the fixed advisor overlaps its content or JB monogram.
    document.querySelector("[data-brand-tagline]"),
    document.querySelector("#inicio .maison-hero-carousel__controls"),
    // The image-open button spans the entire photo stage; include it together with
    // the CTA and controls so the fixed advisor never intercepts carousel actions.
    ...document.querySelectorAll(".maison-occasion-slide__cta, .maison-occasion-carousel__controls, .maison-occasion-slide__image-open"),
    document.querySelector(".site-footer"),
  ].filter(Boolean);
  const obstructed = obstructionTargets.some(node => {
    const style = getComputedStyle(node);
    if (node.hidden || style.display === "none" || style.visibility === "hidden") return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 &&
      fabRect.left < box.right + clearance && fabRect.right > box.left - clearance &&
      fabRect.top < box.bottom + clearance && fabRect.bottom > box.top - clearance;
  });
  fab.dataset.obstructed = obstructed ? "true" : "false";
  fab.setAttribute("aria-hidden", obstructed ? "true" : "false");
  fab.tabIndex = obstructed ? -1 : 0;
  if (obstructed && document.activeElement === fab) fab.blur();
}
function scheduleAdvisorFabObstructionCheck() {
  if (advisorFabCheckFrame) cancelAnimationFrame(advisorFabCheckFrame);
  // Two frames let style calculation and the first layout pass settle before
  // using the rectangles to decide whether the fixed action should be available.
  advisorFabCheckFrame = requestAnimationFrame(() => {
    advisorFabCheckFrame = requestAnimationFrame(() => {
      advisorFabCheckFrame = 0;
      updateAdvisorFabObstruction();
    });
  });
}
let advisorFabLayoutSettleTimers = [];
function scheduleAdvisorFabLayoutSettleChecks() {
  // Hide the FAB in the same layout turn as a campaign/filter reflow. Waiting
  // for the next animation frame can briefly leave it over a fixed filter.
  updateAdvisorFabObstruction();
  scheduleAdvisorFabObstructionCheck();
  for (const timer of advisorFabLayoutSettleTimers) window.clearTimeout(timer);
  // Breakpoint changes can reposition a fixed filter without resizing its
  // observed box. Recheck after the browser finishes responsive reflow too.
  advisorFabLayoutSettleTimers = [120, 360].map(delay =>
    window.setTimeout(scheduleAdvisorFabObstructionCheck, delay)
  );
}
window.addEventListener("scroll", scheduleAdvisorFabObstructionCheck, { passive: true });
window.addEventListener("resize", scheduleAdvisorFabLayoutSettleChecks, { passive: true });
window.addEventListener("orientationchange", scheduleAdvisorFabLayoutSettleChecks, { passive: true });
window.addEventListener("pageshow", scheduleAdvisorFabLayoutSettleChecks);
window.addEventListener("load", scheduleAdvisorFabLayoutSettleChecks, true);
window.visualViewport?.addEventListener("resize", scheduleAdvisorFabLayoutSettleChecks, { passive: true });
// Catalogue controls and product cards are populated and reflowed asynchronously.
// Observe the full cards as well as the catalogue root so the floating advisor
// yields when image loading, font metrics or responsive layout changes their bounds.
const catalogueLayoutRoot = $("#catalogo");
const campaignBannerLayoutRoot = $("#storefront-campaign-banner");
const occasionLayoutRoot = $("#occasion-discovery-sections");
let catalogueResizeObserver = null;
const catalogueObservedTargets = new WeakSet();
const catalogueObstructionSelectors = [
  ".product-card",
  "#search",
  "#availability-filter-wrap",
  "#inspiration-filter-wrap",
  "#category-filter-wrap",
  "#family-navigation",
  "#department-navigation",
  "#product-type-navigation",
  "#classification-navigation",
  "#collection-navigation",
].join(", ");
const observeCatalogueObstructionTargets = () => {
  if (!catalogueResizeObserver) return;
  // The campaign banner sits immediately before the catalogue and can change
  // the filter's document position without changing the filter's own size.
  // Observe it and the controls directly, even when they are outside #catalogo.
  const targets = [
    catalogueLayoutRoot,
    campaignBannerLayoutRoot,
    ...document.querySelectorAll(catalogueObstructionSelectors),
  ].filter(Boolean);
  for (const target of targets) {
    if (catalogueObservedTargets.has(target)) continue;
    catalogueObservedTargets.add(target);
    catalogueResizeObserver.observe(target);
  }
};
if (typeof ResizeObserver !== "undefined") {
  catalogueResizeObserver = new ResizeObserver(scheduleAdvisorFabLayoutSettleChecks);
  observeCatalogueObstructionTargets();
  for (const root of [catalogueLayoutRoot, campaignBannerLayoutRoot].filter(Boolean)) {
    root.addEventListener("load", event => {
      if (event.target instanceof HTMLImageElement) scheduleAdvisorFabLayoutSettleChecks();
    }, true);
  }
}
let occasionResizeObserver = null;
const occasionObservedTargets = new WeakSet();
const observeOccasionObstructionTargets = () => {
  if (!occasionLayoutRoot || !occasionResizeObserver) return;
  const targets = [
    occasionLayoutRoot,
    ...occasionLayoutRoot.querySelectorAll([
      ".maison-occasion-slide",
      ".maison-occasion-slide__media",
      ".maison-occasion-slide__image-open",
      ".maison-occasion-slide__copy",
      ".maison-occasion-slide__profiles",
      ".maison-occasion-slide__profile",
      ".maison-occasion-slide__cta",
      ".maison-occasion-carousel__controls",
    ].join(", ")),
  ];
  for (const target of targets) {
    if (occasionObservedTargets.has(target)) continue;
    occasionObservedTargets.add(target);
    occasionResizeObserver.observe(target);
  }
};
if (occasionLayoutRoot && typeof ResizeObserver !== "undefined") {
  occasionResizeObserver = new ResizeObserver(scheduleAdvisorFabObstructionCheck);
  observeOccasionObstructionTargets();
  // Image load/decode can change hit-target geometry without a DOM mutation.
  occasionLayoutRoot.addEventListener("load", event => {
    if (event.target instanceof HTMLImageElement) scheduleAdvisorFabObstructionCheck();
  }, true);
}
if (typeof MutationObserver !== "undefined") {
  // The occasion carousel is outside #catalogo. Observe both independent roots
  // and attach ResizeObserver to newly-created slide hit targets after each render.
  const obstructionLayoutObserver = new MutationObserver(() => {
    observeCatalogueObstructionTargets();
    observeOccasionObstructionTargets();
    scheduleAdvisorFabLayoutSettleChecks();
  });
  for (const root of [catalogueLayoutRoot, campaignBannerLayoutRoot, occasionLayoutRoot].filter(Boolean)) {
    obstructionLayoutObserver.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "class", "style"],
    });
  }
}
if (document.fonts?.ready && typeof document.fonts.ready.then === "function") {
  document.fonts.ready.then(scheduleAdvisorFabObstructionCheck).catch(() => {});
}
scheduleAdvisorFabObstructionCheck();
function renderMaisonHeroCarousel(products = []) {
  return renderMaisonImmersiveHero(products, {
    getImageUrl: image => publicImageUrl(image),
    formatPrice: priceText,
    getScene: attributes => getPrimaryAromaticScene(attributes),
    onSelect: slug => showDetail(slug),
  });
}
function applyStorefrontSettings(settings = {}) {
  const allowedTemplates = new Set(["classic", "editorial", "luxury", "modern"]);
  const allowedCampaigns = new Set([
    "valentines", "mothers-day", "fathers-day", "agostinas", "independence",
    "halloween", "black-november", "christmas", "custom",
  ]);
  const template = allowedTemplates.has(settings.template) ? settings.template : "luxury";
  const campaign = settings.campaign && typeof settings.campaign === "object" ? settings.campaign : {};
  const campaignActive = campaign.active === true && allowedCampaigns.has(campaign.id);
  document.body.dataset.storefrontTemplate = template;
  document.body.dataset.storefrontCampaign = campaignActive ? campaign.id : "none";

  const banner = $("#storefront-campaign-banner");
  const title = $("#storefront-campaign-title");
  if (!banner || !title) return;
  const campaignDesign = campaignActive
    ? resolvePdfDesign({ campaignId: campaign.id, customCampaignName: campaign.name })
    : null;
  title.textContent = campaignActive ? String(campaign.name || campaignDesign?.campaignName || "Campaña especial") : "";
  const kicker = $("#storefront-campaign-kicker");
  const subtitle = $("#storefront-campaign-subtitle");
  const badge = $("#storefront-campaign-badge");
  if (kicker) kicker.textContent = campaignDesign?.campaignKicker || "EDICIÓN ESPECIAL";
  if (subtitle) subtitle.textContent = campaignDesign?.campaignSubtitle || "Una selección especial para esta temporada.";
  if (badge) badge.textContent = campaignDesign?.campaignBadge || "SELECCIÓN JB";
  if (campaignDesign?.campaignMotif) banner.dataset.campaignMotif = campaignDesign.campaignMotif;
  else delete banner.dataset.campaignMotif;
  banner.hidden = !campaignActive;
}
function catalogTagValues(value, limit = 4) {
  const source = Array.isArray(value) ? value : [value];
  const values = source.flatMap(item => String(item ?? "").split(/[,;|\n]+/u))
    .map(item => item.replace(/\s+/gu, " ").trim().replace(/[.,;:!?]+$/gu, "").trim())
    .filter(Boolean);
  const uniqueValues = new Map();
  for (const item of values) {
    const key = catalogTagKey(item);
    if (key && !uniqueValues.has(key)) uniqueValues.set(key, item);
  }
  return [...uniqueValues.values()].slice(0, limit);
}

function catalogTagKey(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es").replace(/[^a-z0-9]+/gu, " ").trim();
}

function buildDiscoveryGroups(products, getLabels, limit = 3) {
  const grouped = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const labels = [...new Set((getLabels(product) || []).map(label => String(label ?? "").trim()).filter(Boolean))];
    for (const label of labels) {
      const key = catalogTagKey(label);
      if (!key) continue;
      if (!grouped.has(key)) grouped.set(key, { label, products: [] });
      if (!grouped.get(key).products.some(item => String(item.id) === String(product.id))) {
        grouped.get(key).products.push(product);
      }
    }
  }
  return [...grouped.values()]
    .filter(group => group.products.length >= 2)
    .sort((a, b) => b.products.length - a.products.length || a.label.localeCompare(b.label, "es"))
    .slice(0, limit);
}

function renderProducts(products, targetGrid = $("#product-grid")) {
  if (!targetGrid) return;
  if (!products.length) {
    if (targetGrid.id === "product-grid") {
      const emptyState = document.createElement("div");
      emptyState.className = "empty-state";
      emptyState.textContent = "No encontramos productos con esos filtros.";
      targetGrid.replaceChildren(emptyState);
      scheduleAdvisorFabObstructionCheck();
    } else {
      targetGrid.replaceChildren();
    }
    return;
  }

  const cards = products.map((product, index) => {
    const attributes = product.attributes || {};
    const aromaticProfiles = normalizeAromaticProfiles(attributes.aromaticProfiles, 4);
    const keyNotes = [
      catalogTagValues(attributes.topNotes, 1)[0],
      catalogTagValues(attributes.heartNotes ?? attributes.middleNotes, 1)[0],
      catalogTagValues(attributes.baseNotes, 1)[0],
    ].filter(Boolean);
    const concentration = String(attributes.concentration || "").trim();
    const volumeMl = String(attributes.volumeMl || "").trim();
    const availability = getAvailabilityPresentation(product.availability);
    const imageEntry = (product.images || []).map(image => ({
      original: publicImageUrl(image),
      card: publicImageUrl(image, "card"),
    })).find(entry => entry.original);
    const cover = imageEntry?.card || imageEntry?.original || null;
    const originalCover = imageEntry?.original || cover;

    const article = document.createElement("article");
    article.className = "product-card product-card--sensory";
    if (aromaticProfiles.length) article.dataset.aromaticProfiles = aromaticProfiles.join(", ");

    let visual;
    if (cover) {
      visual = document.createElement("div");
      visual.className = "product-visual has-image";
      visual.dataset.aromaticScene = getPrimaryAromaticScene(attributes);

      const imageOpen = document.createElement("button");
      imageOpen.type = "button";
      imageOpen.className = "product-image-open";
      imageOpen.dataset.imagePreview = originalCover;
      imageOpen.dataset.imageAlt = String(product.name || "Fotografía del producto");
      imageOpen.setAttribute("aria-label", "Ampliar fotografía de " + String(product.name || "producto"));

      const picture = document.createElement("picture");
      picture.className = "product-image-frame";
      picture.dataset.productImageFrame = "";

      const image = document.createElement("img");
      image.dataset.productImageFrame = "";
      image.src = cover;
      image.alt = "";
      image.width = 1000;
      image.height = 1000;
      image.loading = index < 2 ? "eager" : "lazy";
      image.decoding = "async";
      if (index === 0) image.fetchPriority = "high";

      picture.append(image);
      imageOpen.append(picture);
      // Source fragrance photos use a portrait 3:4 frame. Match the stage to
      // that ratio so the original photograph fills the card without blur,
      // side bars or cropping the bottle.
      image.width = 900;
      image.height = 1200;
      visual.append(imageOpen);
    } else {
      visual = document.createElement("div");
      visual.className = "product-visual";
      visual.dataset.aromaticScene = getPrimaryAromaticScene(attributes);
      visual.setAttribute("aria-hidden", "true");
    }

    const openProduct = document.createElement("button");
    openProduct.type = "button";
    openProduct.className = "product-open";
    openProduct.dataset.product = String(product.slug || "");
    openProduct.dataset.productId = String(product.id || "");
    openProduct.style.display = "block";
    openProduct.style.width = "100%";
    openProduct.style.padding = "0";
    openProduct.style.border = "0";
    openProduct.style.background = "none";
    openProduct.style.textAlign = "left";

    const info = document.createElement("div");
    info.className = "product-info";

    const kind = document.createElement("div");
    kind.className = "product-kind";
    kind.textContent = getCatalogCategoryLabel(product.categoryName) ||
      getProductTypeLabel(product.productType) || "Producto";

    const brand = String(attributes.brand || "").trim();
    const productName = String(product.name || "").trim();
    const showBrand = Boolean(brand && catalogTagKey(brand) !== catalogTagKey(productName));
    const category = showBrand ? document.createElement("div") : null;
    if (category) {
      category.className = "product-category";
      category.textContent = brand;
    }

    const title = document.createElement("h3");
    title.textContent = productName;

    if (category) info.append(kind, category, title);
    else info.append(kind, title);

    if (aromaticProfiles.length) {
      const profile = document.createElement("div");
      profile.className = "product-sensory-profile";
      const profileLabel = document.createElement("span");
      profileLabel.className = "product-sensory-profile__label";
      profileLabel.textContent = "Perfil aromático";
      profile.append(profileLabel);
      for (const aromaticProfile of aromaticProfiles) {
        const tag = document.createElement("span");
        tag.className = "product-sensory-family";
        tag.dataset.profile = catalogTagKey(aromaticProfile).replace(/\s+/gu, "-");
        tag.textContent = aromaticProfile;
        tag.title = "Perfil aromático: " + aromaticProfile;
        tag.setAttribute("aria-label", "Perfil aromático: " + aromaticProfile);
        profile.append(tag);
      }
      info.append(profile);
    }

    if (keyNotes.length) {
      const notes = document.createElement("p");
      notes.className = "product-key-notes";
      notes.textContent = keyNotes.join(" · ");
      notes.setAttribute("aria-label", "Notas principales: " + keyNotes.join(", "));
      info.append(notes);
    }

    if (concentration || volumeMl) {
      const specs = document.createElement("p");
      specs.className = "product-card-specs";
      specs.textContent = [concentration, volumeMl ? volumeMl + " ml" : ""].filter(Boolean).join(" · ");
      info.append(specs);
    }

    const statusStrip = document.createElement("div");
    statusStrip.className = "product-status-strip";
    statusStrip.setAttribute("role", "group");
    statusStrip.setAttribute("aria-label", "Disponibilidad del producto");

    const availabilityLabel = document.createElement("span");
    availabilityLabel.className = "product-availability";
    availabilityLabel.dataset.availability = availability.key;
    availabilityLabel.textContent = availability.label;
    availabilityLabel.setAttribute("aria-label", "Disponibilidad: " + availability.label);
    statusStrip.append(availabilityLabel);

    if (Number.isSafeInteger(product.availableQuantity)) {
      const stock = document.createElement("span");
      stock.className = "product-card-stock";
      stock.textContent = "Disponibles: " + product.availableQuantity + " " +
        (product.availableQuantity === 1 ? "unidad" : "unidades");
      info.append(stock);
    }

    const bottom = document.createElement("div");
    bottom.className = "product-bottom";
    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = priceText(product);
    const details = document.createElement("span");
    details.className = "text-link";
    details.textContent = "Ver detalles ↗";
    bottom.append(price, details);
    info.append(bottom);

    openProduct.append(info);
    article.append(statusStrip, visual, openProduct);
    openProduct.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("jb:analytics-track", {
        detail: { type: "product_click", productId: openProduct.dataset.productId || null },
      }));
      showDetail(openProduct.dataset.product);
    });
    return article;
  });

  targetGrid.replaceChildren(...cards);
  frameProductImages(targetGrid);
  scheduleAdvisorFabObstructionCheck();
}

let dailyOccasionAutoplayTimer = null;
let dailyOccasionVisibilityHandler = null;
let dailyOccasionIntersectionObserver = null;

function renderOccasionDiscoverySections(products) {
  const container = $("#occasion-discovery-sections");
  if (!container) return;

  if (dailyOccasionAutoplayTimer !== null) {
    window.clearInterval(dailyOccasionAutoplayTimer);
    dailyOccasionAutoplayTimer = null;
  }
  if (dailyOccasionVisibilityHandler) {
    document.removeEventListener("visibilitychange", dailyOccasionVisibilityHandler);
    dailyOccasionVisibilityHandler = null;
  }
  if (dailyOccasionIntersectionObserver) {
    dailyOccasionIntersectionObserver.disconnect();
    dailyOccasionIntersectionObserver = null;
  }
  container.replaceChildren();

  const sequence = buildOccasionCarouselSequence(Array.isArray(products) ? products : [], {
    maxGroups: 12,
  });
  if (!sequence.length) {
    container.hidden = true;
    scheduleAdvisorFabObstructionCheck();
    return;
  }

  const block = document.createElement("section");
  block.className = "maison-occasion-block";
  const heading = document.createElement("header");
  heading.className = "maison-occasion-heading";
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "ENCONTRÁ TU MOMENTO";
  const title = document.createElement("h2");
  title.textContent = "Para cada ocasión";
  heading.append(eyebrow, title);
  block.append(heading);

  const carousel = document.createElement("div");
  carousel.className = "maison-occasion-carousel";
  carousel.dataset.qaCarousel = "maison-jb-fragrances";
  carousel.setAttribute("role", "region");
  carousel.setAttribute("aria-roledescription", "carrusel");
  carousel.setAttribute("aria-label", "Selección de fragancias MAISON JB");
  carousel.setAttribute("aria-live", "off");
  const slidesHost = document.createElement("div");
  slidesHost.className = "maison-occasion-carousel__slides";
  carousel.append(slidesHost);

  const controls = document.createElement("div");
  controls.className = "maison-occasion-carousel__controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Controles de fragancias");
  const previous = document.createElement("button");
  previous.type = "button";
  previous.className = "maison-occasion-carousel__arrow";
  previous.textContent = "‹";
  previous.setAttribute("aria-label", "Fragancia anterior");
  const position = document.createElement("span");
  position.className = "maison-occasion-carousel__position";
  position.setAttribute("aria-live", "off");
  position.setAttribute("aria-label", "Posición de la fragancia");
  const pause = document.createElement("button");
  pause.type = "button";
  pause.className = "maison-occasion-carousel__pause";
  pause.textContent = "Pausar";
  pause.setAttribute("aria-label", "Pausar rotación automática");
  pause.setAttribute("aria-pressed", "false");
  const next = document.createElement("button");
  next.type = "button";
  next.className = "maison-occasion-carousel__arrow";
  next.textContent = "›";
  next.setAttribute("aria-label", "Siguiente fragancia");
  controls.append(previous, position, pause, next);
  carousel.append(controls);
  block.append(carousel);
  container.append(block);
  container.hidden = false;

  let activeSlideIndex = 0;
  let slides = [];
  let manuallyPaused = false;
  let focusInside = false;
  let inViewport = typeof IntersectionObserver !== "function";

  const stopAutoplay = () => {
    if (dailyOccasionAutoplayTimer === null) return;
    window.clearInterval(dailyOccasionAutoplayTimer);
    dailyOccasionAutoplayTimer = null;
  };
  const reducedMotion = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  const refreshPauseControl = () => {
    pause.hidden = slides.length < 2 || reducedMotion();
    pause.textContent = manuallyPaused ? "Reanudar" : "Pausar";
    pause.setAttribute("aria-label", manuallyPaused
      ? "Reanudar rotación automática"
      : "Pausar rotación automática");
    pause.setAttribute("aria-pressed", manuallyPaused ? "true" : "false");
  };
  const startAutoplay = () => {
    stopAutoplay();
    refreshPauseControl();
    if (reducedMotion() || document.hidden || !inViewport ||
        focusInside || manuallyPaused || slides.length < 2) return;
    dailyOccasionAutoplayTimer = window.setInterval(
      () => activateSlide(activeSlideIndex + 1),
      4000
    );
  };
  const slideExitTransitions = new WeakMap();
  const cancelSlideExit = slide => {
    const transition = slideExitTransitions.get(slide);
    if (!transition) return;
    window.clearTimeout(transition.timer);
    slide.removeEventListener("animationend", transition.handleExitEnd);
    slideExitTransitions.delete(slide);
    slide.classList.remove("is-leaving-to-left");
  };
  const activateSlide = (nextIndex, animate = true) => {
    if (!slides.length) return;
    const nextSlideIndex = (nextIndex + slides.length) % slides.length;
    const previousSlide = slides[activeSlideIndex];
    const nextSlide = slides[nextSlideIndex];
    const shouldAnimate = animate && nextSlide !== previousSlide && !reducedMotion();

    // Cancel an older exit fallback before reactivating a slide. Without this,
    // a stale 560ms timeout could hide a slide after rapid keyboard navigation
    // had already made that same slide active again.
    cancelSlideExit(nextSlide);
    slides.forEach(slide => {
      const inactive = slide !== nextSlide;
      slide.inert = inactive;
      slide.setAttribute("aria-hidden", inactive ? "true" : "false");
      if (slide !== previousSlide && slide !== nextSlide) {
        cancelSlideExit(slide);
        slide.hidden = true;
        slide.classList.remove("is-active", "is-entering-from-right", "is-leaving-to-left");
      }
      slide.setAttribute("aria-label", slides.indexOf(slide) + 1 + " de " + slides.length);
    });

    if (previousSlide && previousSlide !== nextSlide) {
      cancelSlideExit(previousSlide);
      previousSlide.inert = true;
      previousSlide.setAttribute("aria-hidden", "true");
      previousSlide.classList.remove("is-active", "is-entering-from-right", "is-leaving-to-left");
      if (shouldAnimate) {
        previousSlide.hidden = false;
        previousSlide.classList.add("is-leaving-to-left");
        const handleExitEnd = event => {
          if (event.target === previousSlide && event.animationName === "maison-occasion-slide-exit-left") {
            finishExit();
          }
        };
        const finishExit = () => {
          const transition = slideExitTransitions.get(previousSlide);
          if (!transition || transition.handleExitEnd !== handleExitEnd) return;
          window.clearTimeout(transition.timer);
          slideExitTransitions.delete(previousSlide);
          previousSlide.removeEventListener("animationend", handleExitEnd);
          // A slide may have been reactivated before this fallback completed.
          if (slides[activeSlideIndex] !== previousSlide) {
            previousSlide.hidden = true;
            previousSlide.classList.remove("is-leaving-to-left");
          }
        };
        const timer = window.setTimeout(finishExit, 560);
        slideExitTransitions.set(previousSlide, { timer, handleExitEnd });
        previousSlide.addEventListener("animationend", handleExitEnd);
      } else {
        previousSlide.hidden = true;
      }
    }

    activeSlideIndex = nextSlideIndex;
    nextSlide.hidden = false;
    nextSlide.inert = false;
    nextSlide.setAttribute("aria-hidden", "false");
    nextSlide.classList.remove("is-leaving-to-left", "is-entering-from-right", "is-active");
    nextSlide.classList.add("is-active");
    if (shouldAnimate) nextSlide.classList.add("is-entering-from-right");

    if (shouldAnimate) {
      nextSlide.addEventListener("animationend", event => {
        if (event.target === nextSlide && event.animationName === "maison-occasion-slide-enter-left") {
          nextSlide.classList.remove("is-entering-from-right");
        }
      }, { once: true });
    }

    position.textContent = String(activeSlideIndex + 1).padStart(2, "0") +
      " / " + String(slides.length).padStart(2, "0");
    position.setAttribute("aria-label", "Fragancia " + (activeSlideIndex + 1) + " de " + slides.length);
  };

  slides = sequence.map((entry, slideIndex) => {
    const product = entry.product;
    const attributes = product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
    const slide = document.createElement("div");
    slide.className = "maison-occasion-slide";
    slide.dataset.qaSlide = "true";
    slide.dataset.qaLayoutPair = "media-copy";
    slide.dataset.qaLayoutDesktop = "columns";
    slide.dataset.qaLayoutMobile = "stack";
    slide.hidden = slideIndex !== 0;
    slide.inert = slideIndex !== 0;
    slide.setAttribute("aria-hidden", slideIndex === 0 ? "false" : "true");
    slide.setAttribute("role", "group");
    slide.setAttribute("aria-roledescription", "diapositiva");
    slide.setAttribute("aria-label", (slideIndex + 1) + " de " + sequence.length);

    const media = document.createElement("div");
    media.className = "maison-occasion-slide__media";
    media.dataset.qaLayoutSide = "media";
    media.dataset.aromaticScene = getPrimaryAromaticScene(attributes);
    const occasionImage = (Array.isArray(product?.images) ? product.images : []).map(image => ({
      original: publicImageUrl(image),
      card: publicImageUrl(image, "card"),
    })).find(entry => entry.original);
    const cover = occasionImage?.card || occasionImage?.original || null;
    const originalCover = occasionImage?.original || cover;
    if (cover) {
      const imageOpen = document.createElement("button");
      imageOpen.type = "button";
      imageOpen.className = "maison-occasion-slide__image-open";
      imageOpen.dataset.imagePreview = originalCover;
      imageOpen.dataset.imageAlt = "Fotografía de " + String(product.name || "la fragancia");
      imageOpen.setAttribute("aria-label", "Ampliar fotografía de " + String(product.name || "la fragancia"));
      // Use one original product photo only. The media stage supplies a solid
      // Maison JB color field around the portrait photo; no blurred duplicate.
      const image = document.createElement("img");
      image.className = "maison-occasion-slide__image";
      image.src = cover;
      image.alt = "";
      image.width = 1000;
      image.height = 1000;
      image.loading = slideIndex === 0 ? "eager" : "lazy";
      image.decoding = "async";
      if (slideIndex === 0) image.fetchPriority = "high";
      imageOpen.append(image);
      media.append(imageOpen);
    } else {
      const imageFallback = document.createElement("span");
      imageFallback.className = "maison-occasion-slide__fallback";
      imageFallback.textContent = "MAISON JB";
      media.append(imageFallback);
    }

    const copy = document.createElement("div");
    copy.className = "maison-occasion-slide__copy";
    copy.dataset.qaLayoutSide = "copy";

    // Desktop uses the existing second column for concise product storytelling.
    // textContent keeps commercial descriptions inert and prevents HTML injection.
    const editorialEyebrow = document.createElement("span");
    editorialEyebrow.className = "maison-occasion-slide__eyebrow";
    editorialEyebrow.textContent = "MAISON JB · FRAGANCIA";
    const editorialTitle = document.createElement("h3");
    editorialTitle.className = "maison-occasion-slide__title";
    editorialTitle.textContent = String(product?.name || "Fragancia");
    copy.append(editorialEyebrow, editorialTitle);

    const commercialDescription = String(product?.description ?? "").replace(/\s+/gu, " ").trim();
    if (commercialDescription) {
      const description = document.createElement("p");
      description.className = "maison-occasion-slide__description";
      description.textContent = commercialDescription;
      copy.append(description);
    }

    // Keep aromatic profile and actual fragrance notes as two explicit,
    // independent sensory groups. Never infer either group from olfactoryFamily.
    const profileValues = normalizeAromaticProfiles(attributes.aromaticProfiles, 4);
    const noteValues = parseOlfactoryNotes([
      attributes.topNotes,
      attributes.heartNotes,
      attributes.baseNotes,
    ]).slice(0, 6);

    const sensory = document.createElement("div");
    sensory.className = "maison-occasion-slide__sensory";

    if (profileValues.length) {
      const profileGroup = document.createElement("div");
      profileGroup.className = "maison-occasion-slide__sensory-group maison-occasion-slide__sensory-group--profile";
      const profileLabel = document.createElement("span");
      profileLabel.className = "maison-occasion-slide__sensory-label";
      profileLabel.textContent = "Perfil olfativo";
      const profiles = document.createElement("div");
      profiles.className = "maison-occasion-slide__profiles";
      profiles.setAttribute("aria-label", "Perfil olfativo");
      for (const value of profileValues) {
        const profile = document.createElement("span");
        profile.className = "maison-occasion-slide__profile";
        profile.dataset.profile = catalogTagKey(value).replace(/\s+/gu, "-");
        profile.textContent = value;
        profiles.append(profile);
      }
      profileGroup.append(profileLabel, profiles);
      sensory.append(profileGroup);
    }

    if (noteValues.length) {
      const notesGroup = document.createElement("div");
      notesGroup.className = "maison-occasion-slide__sensory-group maison-occasion-slide__sensory-group--notes";
      const notesLabel = document.createElement("span");
      notesLabel.className = "maison-occasion-slide__sensory-label";
      notesLabel.textContent = "Notas olfativas";
      const notes = document.createElement("p");
      notes.className = "maison-occasion-slide__notes";
      notes.textContent = noteValues.join(" · ");
      notes.setAttribute("aria-label", "Notas olfativas: " + noteValues.join(", "));
      notesGroup.append(notesLabel, notes);
      sensory.append(notesGroup);
    }

    if (sensory.childElementCount) copy.append(sensory);

    const action = document.createElement("button");
    action.type = "button";
    action.className = "maison-occasion-slide__cta";
    action.textContent = "VER FRAGANCIA";
    action.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("jb:analytics-track", {
        detail: { type: "product_click", productId: product?.id || null },
      }));
      showDetail(String(product?.slug || ""));
    });
    copy.append(action);
    slide.append(media, copy);
    slidesHost.append(slide);
    return slide;
  });

  const manualChange = index => {
    activateSlide(index);
    startAutoplay();
  };
  previous.addEventListener("click", () => manualChange(activeSlideIndex - 1));
  next.addEventListener("click", () => manualChange(activeSlideIndex + 1));
  carousel.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target?.matches?.(
      "input, textarea, select, [contenteditable='true']"
    )) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      manualChange(activeSlideIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      manualChange(activeSlideIndex - 1);
    }
  });
  pause.addEventListener("click", () => {
    manuallyPaused = !manuallyPaused;
    refreshPauseControl();
    startAutoplay();
  });
  carousel.addEventListener("focusin", event => {
    // Pause for keyboard-visible focus, but do not freeze after a mouse click
    // leaves focus on an arrow or CTA button.
    focusInside = event.target?.matches?.(":focus-visible") === true;
    if (focusInside) stopAutoplay();
  });
  carousel.addEventListener("focusout", event => {
    if (!carousel.contains(event.relatedTarget)) {
      focusInside = false;
      startAutoplay();
    }
  });

  dailyOccasionVisibilityHandler = () => startAutoplay();
  document.addEventListener("visibilitychange", dailyOccasionVisibilityHandler);
  if (typeof IntersectionObserver === "function") {
    dailyOccasionIntersectionObserver = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      inViewport = Boolean(entry?.isIntersecting);
      startAutoplay();
    }, { threshold: 0.15 });
    dailyOccasionIntersectionObserver.observe(carousel);
  }
  activateSlide(0, false);
  refreshPauseControl();
  startAutoplay();
  scheduleAdvisorFabObstructionCheck();
}
function createCategoryOption(value, label) {
  const option = document.createElement("option");
  option.value = String(value ?? "");
  option.textContent = String(label ?? "");
  return option;
}

function renderCategories(categories) {
  const select = $("#category-filter");
  const wrapper = $("#category-filter-wrap");
  if (!select) return false;

  const activeCategories = Array.isArray(categories)
    ? categories.filter(item => item && item.active !== false)
    : [];
  const currentCategory = activeCategories.some(item =>
    item.slug === state.category || item.id === state.category
  );
  const selectionCleared = (!!state.category && !currentCategory) || Boolean(state.productType);

  if (!currentCategory) state.category = "";
  // Product type is an internal product format, not a public Admin category.
  // Clear old productType-only routes so the visible category filter is truthful.
  if (state.productType) state.productType = "";

  const fragment = document.createDocumentFragment();
  fragment.append(createCategoryOption("", "Todas"));
  for (const item of activeCategories) {
    const value = "category:" + String(item.slug || item.id);
    const categoryName = getCatalogCategoryLabel(item.name || item.slug || item.id);
    const parentName = item.parentCategoryName
      ? getCatalogCategoryLabel(item.parentCategoryName)
      : "";
    const label = parentName ? parentName + " / " + categoryName : categoryName;
    fragment.append(createCategoryOption(value, label));
  }

  select.replaceChildren(fragment);
  select.value = state.category ? "category:" + state.category : "";
  if (wrapper) wrapper.hidden = activeCategories.length === 0;
  return selectionCleared;
}

function renderInspirations(classifications) {
  const select = $("#inspiration-filter");
  const wrapper = $("#inspiration-filter-wrap");
  if (!select) return false;
  const items = Array.isArray(classifications) ? classifications.filter(item =>
    item && typeof item.id === "string" && item.id.startsWith("classification:") &&
    typeof item.label === "string" && item.label.trim() && Number(item.count) > 0
  ) : [];
  const next = items.some(item => item.id === state.classification) ? state.classification : "";
  const selectionCleared = next !== state.classification;
  state.classification = next;
  const fragment = document.createDocumentFragment();
  fragment.append(createCategoryOption("", "Todos"));
  for (const item of items) {
    const label = item.id === "classification:inspiracion" ? "Inspiración"
      : item.id === "classification:original" ? "Original"
      : item.label;
    fragment.append(createCategoryOption(item.id, label));
  }
  select.replaceChildren(fragment);
  select.value = state.classification;
  if (wrapper) wrapper.hidden = items.length === 0;
  return selectionCleared;
}

function renderCatalogFacetButtons(containerSelector, wrapperSelector, items, currentValue, allLabel, dataAttribute, getOptionLabel, minimumOptions = 2, showCounts = true) {
  const container = $(containerSelector);
  const wrapper = $(wrapperSelector);
  if (!container) return;
  const options = Array.isArray(items) ? items.filter(item =>
    item && item.id !== null && item.id !== undefined && String(item.id).trim()
  ) : [];
  const requiredOptions = Number.isFinite(minimumOptions) ? Math.max(1, minimumOptions) : Number.MAX_SAFE_INTEGER;
  if (wrapper) wrapper.hidden = options.length < requiredOptions;
  if (options.length < requiredOptions) {
    container.replaceChildren();
    return;
  }
  const fragment = document.createDocumentFragment();
  const addButton = (value, label, selected) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "catalog-filter-chip" + (selected ? " is-active" : "");
    button.dataset[dataAttribute] = value;
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.textContent = label;
    fragment.append(button);
  };
  addButton("", allLabel, !currentValue);
  for (const item of options) {
    const id = String(item.id);
    const count = Number(item.count);
    const label = String(getOptionLabel(item) || id);
    const suffix = showCounts && Number.isFinite(count) && count > 0 ? " (" + count + ")" : "";
    addButton(id, label + suffix, id === currentValue);
  }
  container.replaceChildren(fragment);
}

function renderSegments(segments, visibility = "auto") {
  const sourceOptions = Array.isArray(segments) ? segments : [];
  const allowedSegmentIds = new Set(["family:arabe", "family:disenador", "tag:edicion-limitada"]);
  const options = sourceOptions.filter(item => item && allowedSegmentIds.has(String(item.id ?? "")));
  const minimumOptions = visibility === "show" ? 1 : visibility === "hide" ? Number.MAX_SAFE_INTEGER : 1;
  const isCurrentAvailable = options.some(item => item && String(item.id) === String(state.segment));
  const nextSegment = options.length >= minimumOptions && isCurrentAvailable ? state.segment : "";
  const selectionCleared = nextSegment !== state.segment;
  state.segment = nextSegment;
  renderCatalogFacetButtons(
    "#segment-filter",
    "#segment-filter-wrap",
    options,
    state.segment,
    "Todas",
    "segment",
    item => {
      const id = String(item.id ?? "");
      const normalizedId = catalogTagKey(id);
      const label = String(item.label ?? "");
      const normalizedLabel = catalogTagKey(label);
      if (id === "family:arabe") return "Línea Árabe";
      if (id === "family:disenador") return "Diseñador";
      if (normalizedId.includes("edicion limitada") || normalizedId.includes("limited edition") ||
          normalizedId.includes("edition limited") || normalizedId === "limited" ||
          normalizedLabel.includes("edicion limitada") || normalizedLabel.includes("limited edition")) {
        return "Edición Limitada";
      }
      return getCatalogCategoryLabel(label) || label;
    },
    minimumOptions,
    false,
  );
  return selectionCleared;
}

function renderProductTypes(productTypes, visibility = "auto") {
  const options = Array.isArray(productTypes) ? productTypes : [];
  const minimumOptions = visibility === "show" ? 1 : visibility === "hide" ? Number.MAX_SAFE_INTEGER : 2;
  const nextProductType = options.length >= minimumOptions && options.some(item => item && String(item.id) === String(state.productType))
    ? state.productType : "";
  const selectionCleared = nextProductType !== state.productType;
  state.productType = nextProductType;
  renderCatalogFacetButtons(
    "#product-type-filter",
    "#product-type-filter-wrap",
    options,
    state.productType,
    "Todos los tipos",
    "productType",
    item => getCatalogCategoryLabel(item.label ?? "") || String(item.label ?? ""),
    minimumOptions,
  );
  const secondaryFilters = $("#catalog-secondary-filters");
  if (secondaryFilters) {
    const visibleOptions = options.filter(item =>
      item && item.id !== null && item.id !== undefined && String(item.id).trim()
    );
    secondaryFilters.hidden = visibleOptions.length < minimumOptions;
  }
  return selectionCleared;
}

function renderProductTypeNavigation(types) {
  const nav = $("#product-type-navigation");
  if (!nav) return false;
  const items = Array.isArray(types) ? types.filter(item =>
    item && typeof item.id === "string" && item.id.trim() &&
    typeof item.label === "string" && item.label.trim() && Number(item.count) > 0) : [];
  const next = items.some(item => item.id === state.productType) ? state.productType : "";
  const selectionCleared = next !== state.productType;
  state.productType = next;
  nav.hidden = items.length < 2;
  const fragment = document.createDocumentFragment();
  if (items.length >= 2) {
    const heading = document.createElement("span");
    heading.className = "catalog-facet-label";
    heading.textContent = "Categoría";
    fragment.append(heading);
  }
  for (const item of items) {
    const button = document.createElement("button");
    const selected = item.id === state.productType;
    button.type = "button";
    button.className = "catalog-filter-chip" + (selected ? " is-active" : "");
    button.dataset.productType = item.id;
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.textContent = item.label;
    button.addEventListener("click", () => {
      state.productType = selected ? "" : item.id;
      state.category = "";
      state.segment = "";
      if (!state.collection.startsWith("curated:")) state.collection = "";
      state.page = 1;
      syncCatalogUrl({ push: true });
      void loadCatalogImmediately();
    });
    fragment.append(button);
  }
  nav.replaceChildren(fragment);
  return selectionCleared;
}
function renderClassificationNavigation(classifications) {
  const nav = $("#classification-navigation");
  if (!nav) return false;
  const items = Array.isArray(classifications) ? classifications.filter(item => item && typeof item.id === "string" && item.id.startsWith("classification:") && typeof item.label === "string" && item.label.trim() && Number(item.count) > 0) : [];
  const next = items.some(item => item.id === state.classification) ? state.classification : "";
  const selectionCleared = next !== state.classification;
  state.classification = next; nav.hidden = items.length === 0;
  const fragment = document.createDocumentFragment();
  if (items.length) { const heading = document.createElement("span"); heading.className = "catalog-facet-label"; heading.textContent = "Edición"; fragment.append(heading); }
  for (const item of items) {
    const button = document.createElement("button"); const selected = item.id === state.classification;
    button.type = "button"; button.className = "catalog-filter-chip" + (selected ? " is-active" : "");
    button.dataset.classification = item.id; button.setAttribute("aria-pressed", selected ? "true" : "false"); button.textContent = item.label;
    button.addEventListener("click", () => {
      state.classification = selected ? "" : item.id;
      state.category = "";
      state.segment = "";
      if (!state.collection.startsWith("curated:")) state.collection = "";
      state.page = 1;
      syncCatalogUrl({ push: true });
      void loadCatalogImmediately();
    });
    fragment.append(button);
  }
  nav.replaceChildren(fragment); return selectionCleared;
}

function renderFamilyNavigation(families) {
  const select = $("#family-filter");
  const wrapper = $("#family-navigation");
  if (!select) return false;
  const items = Array.isArray(families) ? families.filter(item =>
    item && typeof item.id === "string" && item.id.startsWith("family:") &&
    typeof item.label === "string" && item.label.trim() && Number(item.count) > 0
  ) : [];
  const next = items.some(item => item.id === state.family) ? state.family : "";
  const selectionCleared = next !== state.family;
  state.family = next;
  const fragment = document.createDocumentFragment();
  fragment.append(createCategoryOption("", "Todas"));
  for (const item of items) {
    const label = item.id === "family:arabe" ? "Árabe"
      : item.id === "family:disenador" ? "Diseñador"
      : item.id === "family:nicho" ? "Nicho"
      : item.label;
    fragment.append(createCategoryOption(item.id, label));
  }
  select.replaceChildren(fragment);
  select.value = state.family;
  if (wrapper) wrapper.hidden = items.length === 0;
  return selectionCleared;
}

function renderDepartmentNavigation(departments) {
  const nav = $("#department-navigation");
  if (!nav) return;
  const items = Array.isArray(departments)
    ? departments.filter(item => item && ["beauty", "fashion", "lifestyle"].includes(item.id))
    : [];
  nav.hidden = items.length < 2;
  if (items.length < 2) {
    nav.replaceChildren();
    return;
  }
  const fragment = document.createDocumentFragment();
  const addLink = (label, id, selected) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "department-nav-link" + (selected ? " is-active" : "");
    button.dataset.department = id;
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.textContent = label;
    button.addEventListener("click", () => {
      state.department = id;
      state.category = "";
      state.segment = "";
      state.productType = "";
      state.classification = "";
      state.family = "";
      state.collection = "";
      state.page = 1;
      syncCatalogUrl({ push: true });
      void loadCatalogImmediately();
    });
    fragment.append(button);
  };
  addLink("Todos", "", !state.department);
  for (const item of items) addLink(item.label || item.name || item.code || item.id.toUpperCase(), item.id, item.id === state.department);
  nav.replaceChildren(fragment);
}

function renderCollectionNavigation(collections) {
  const select = $("#collection-filter");
  const wrapper = $("#collection-navigation");
  if (!select) return;
  const items = Array.isArray(collections) ? collections.filter(item =>
    item && typeof item.id === "string" && item.id.startsWith("curated:") &&
    typeof item.name === "string" && item.name.trim()
  ) : [];
  let activeCollection = state.collection.startsWith("curated:") ? state.collection : "";
  if (activeCollection && !items.some(item => item.id === activeCollection)) {
    activeCollection = "";
    state.collection = "";
  }
  const fragment = document.createDocumentFragment();
  fragment.append(createCategoryOption("", "Todas las inspiraciones"));
  for (const item of items) {
    fragment.append(createCategoryOption(item.id, getCatalogCategoryLabel(String(item.name).trim())));
  }
  select.replaceChildren(fragment);
  select.value = activeCollection;
  if (wrapper) wrapper.hidden = items.length === 0;
}

function renderCatalogSkeletons() {
  const grid = $("#product-grid");
  if (!grid || grid.children.length) return;
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < 8; index += 1) {
    const card = document.createElement("article");
    card.className = "product-card catalog-skeleton";
    card.setAttribute("aria-hidden", "true");
    for (const className of [
      "catalog-skeleton-image",
      "catalog-skeleton-line catalog-skeleton-line-wide",
      "catalog-skeleton-line catalog-skeleton-line-short",
      "catalog-skeleton-line catalog-skeleton-line-price"
    ]) {
      const placeholder = document.createElement("div");
      placeholder.classList.add(...String(className).split(/\s+/u).filter(Boolean));
      card.append(placeholder);
    }
    fragment.append(card);
  }
  grid.replaceChildren(fragment);
}

async function loadCatalog({ preserveHistoryScroll = false } = {}) {
  catalogAbortController?.abort();
  const controller = new AbortController();
  catalogAbortController = controller;
  const requestSequence = ++catalogRequestSequence;
  $("#catalog-status").textContent = "Cargando catálogo…";
  const params = new URLSearchParams({ page: String(state.page), locale: "es" });
  if (state.query) params.set("q", state.query);
  if (state.category) params.set("category", state.category);
  if (state.segment) params.set("segment", state.segment);
  if (state.productType) params.set("productType", state.productType);
  if (state.classification) params.set("classification", state.classification);
  if (state.family) params.set("family", state.family);
  if (state.department) params.set("department", state.department);
  if (state.collection.startsWith("curated:")) params.set("collection", state.collection);
  if (state.availability) params.set("availability", state.availability);
  try {
    const data = await request("/api/catalog?" + params, { signal: controller.signal });
    if (requestSequence !== catalogRequestSequence) return;
    applyStorefrontSettings(data.storefront || {});
    renderDepartmentNavigation(data.departments || []);
    const categorySelectionCleared = renderCategories(data.categories || []);
    const inspirationSelectionCleared = renderInspirations(data.classifications || []);
    const facetVisibility = ["auto", "show", "hide"].includes(data.catalogFacetVisibility)
      ? data.catalogFacetVisibility : "auto";
    const familySelectionCleared = renderFamilyNavigation(data.families || []);
    if (categorySelectionCleared || inspirationSelectionCleared || familySelectionCleared) {
      state.page = 1;
      syncCatalogUrl({ preserveScroll: preserveHistoryScroll });
      void loadCatalog({ preserveHistoryScroll });
      return;
    }
    currentCatalogProducts = Array.isArray(data.products) ? data.products : [];
    renderMaisonHeroCarousel(currentCatalogProducts);
    catalogCommercialUi.setProducts(currentCatalogProducts);
    const generalProductGrid = $("#product-grid");
    generalProductGrid.hidden = false;
    renderProducts(currentCatalogProducts);
    renderOccasionDiscoverySections(currentCatalogProducts);
    scheduleAdvisorFabObstructionCheck();
    catalogCommercialUi.setContacts(data.contacts || []);
    renderContacts(data.contacts || []);
    state.pages = data.pages || 1;
    state.page = data.page || 1;
    $("#catalog-count").textContent = (data.total || 0) + " productos";
    $("#page-label").textContent = "Página " + state.page + " de " + state.pages;
    const pagination = document.querySelector(".pagination");
    if (pagination) pagination.hidden = state.pages <= 1;
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= state.pages;
    $("#catalog-status").textContent = "";
    syncCatalogUrl({ preserveScroll: preserveHistoryScroll });
  } catch (error) {
    if (requestSequence !== catalogRequestSequence || error?.name === "AbortError") return;
    renderOccasionDiscoverySections([]);
    renderMaisonHeroCarousel([]);
    $("#product-grid")?.replaceChildren();
    $("#product-grid").hidden = false;
    renderDepartmentNavigation([]);
    renderCategories([], []);
    renderInspirations([]);
    renderFamilyNavigation([]);
    renderCollectionNavigation([]);
    $("#catalog-status").textContent = error.message + " El backend todavía debe conectarse para mostrar el catálogo.";
    $("#catalog-count").textContent = "Catálogo no disponible";
    const pagination = document.querySelector(".pagination");
    if (pagination) pagination.hidden = true;
  } finally {
    if (catalogAbortController === controller) catalogAbortController = null;
  }
}
const PRODUCT_ATTRIBUTE_LABELS = Object.freeze({
  brand: "Marca",
  concentration: "Concentración",
  volumeMl: "Contenido",
  contentMl: "Contenido",
  audience: "Público",
  aromaticProfiles: "Perfil aromático",
  olfactoryFamily: "Familia olfativa",
  topNotes: "Notas de salida",
  heartNotes: "Notas de corazón",
  middleNotes: "Notas de corazón",
  baseNotes: "Notas de fondo",
  characterTraits: "Carácter del aroma",
  intensityLevel: "Intensidad",
  projectionLevel: "Proyección",
  sillageLevel: "Estela",
  longevity: "Duración estimada",
  timesOfDay: "Ocasión / momento",
  climateTags: "Clima recomendado",
  aroma: "Aroma",
  contents: "Productos incluidos",
  pieceCount: "Cantidad de piezas",
  parentFragranceId: "Perfume de origen",
  olfactoryNotes: "Notas olfativas",
});
async function copyShareText(value) {
  const text = String(value ?? "");
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  let copied = false;
  try { copied = document.execCommand("copy"); } catch {}
  field.remove();
  return copied;
}

async function shareProduct(slug, name) {
  const url = buildShopifyProductShareUrl(location.href, slug);
  const title = (storefrontBrand.name || storefrontBrand.shortName) + " — " + String(name || "Producto");
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text: "Conocé este producto de " + (storefrontBrand.name || storefrontBrand.shortName) + ".", url });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }
  const copied = await copyShareText(url);
  const status = $("#product-share-status");
  if (status) status.textContent = copied
    ? "Enlace del producto copiado."
    : "No se pudo copiar el enlace. Copialo desde la barra del navegador.";
}

const productDetailPage = initializeProductDetailPage({
  $,
  request,
  escapeHtml,
  priceText,
  publicImageUrl,
  getInspirationLabel,
  getCatalogCategoryLabel,
  getAvailabilityPresentation,
  buildProductInquiryMessage,
  attributeLabels: PRODUCT_ATTRIBUTE_LABELS,
  safeWhatsAppContactUrl,
  getCatalogProducts: () => currentCatalogProducts,
  onAddToOrder: product => catalogCommercialUi.addProduct(product),
  shareProduct,
  frameProductImages,
  customerAccountUi,
  onOpenProduct: slug => showDetail(slug),
  onBackToCatalog: () => closeProductDetail(),
});

function hideProductPage({ restoreScroll = true } = {}) {
  detailNavigationSequence += 1;
  detailAbortController?.abort();
  detailAbortController = null;
  renderedProductDetailSlug = "";
  const page = $("#product-page");
  const catalogue = $("#storefront-main");
  if (page) {
    page.hidden = true;
    page.scrollTop = 0;
  }
  if (catalogue) {
    catalogue.hidden = false;
    catalogue.removeAttribute("aria-hidden");
  }
  document.body.classList.remove("is-product-page");
  state.productSlug = "";
  if (restoreScroll) restoreCatalogScrollFromHistory(productPageReturnScrollY);
}

function closeProductDetail() {
  const page = $("#product-page");
  if (!page || page.hidden) return;
  productHistoryNavigation.rememberProductScrollPosition(state.productSlug, page.scrollTop);
  if (history.state?.jbProductPage === true && history.state?.jbProductDirect !== true) {
    history.replaceState(
      { ...history.state, jbProductScrollY: page.scrollTop },
      "",
      location.href,
    );
    history.back();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete("producto");
  history.replaceState({ ...history.state, jbProductPage: false, jbProductDirect: false }, "", url);
  hideProductPage();
}

function showProductFromCurrentRoute(slug, { direct = false } = {}) {
  return showDetail(slug, { fromHistory: true, direct });
}

async function showDetail(slug, { fromHistory = false, direct = false } = {}) {
  const productSlug = String(slug ?? "").trim();
  if (!productSlug) return;
  const page = $("#product-page");
  const catalogue = $("#storefront-main");
  if (!page || !catalogue) return;
  const pageWasAlreadyOpen = !page.hidden; page.dataset.historyScrollRestoration = "pending";

  if (!pageWasAlreadyOpen) {
    const savedCatalogScroll = Number(history.state?.jbCatalogScrollY);
    productPageReturnScrollY = fromHistory && Number.isFinite(savedCatalogScroll) && savedCatalogScroll >= 0
      ? savedCatalogScroll
      : currentWindowScrollY();
    if (!fromHistory) {
      history.replaceState(
        { ...history.state, jbCatalogState: true, jbCatalogScrollY: productPageReturnScrollY },
        "",
        location.href,
      );
    }
  } else if (!fromHistory && history.state?.jbProductPage === true) {
    productHistoryNavigation.rememberProductScrollPosition(state.productSlug, page.scrollTop);
    history.replaceState(
      { ...history.state, jbProductScrollY: page.scrollTop },
      "",
      location.href,
    );
  }

  state.productSlug = productSlug;
  if (!fromHistory) productHistoryNavigation.rememberProductScrollPosition(productSlug, 0);
  if (!fromHistory) {
    history.pushState(
      {
        ...history.state,
        jbCatalogState: true,
        jbProductPage: true,
        jbProductDirect: false,
        jbCatalogScrollY: productPageReturnScrollY,
        jbProductScrollY: 0,
      },
      "",
      buildShopifyCatalogUrl(location.href, state),
    );
  } else {
    history.replaceState(
      {
        ...history.state,
        jbCatalogState: true,
        jbProductPage: true,
        jbProductDirect: direct || history.state?.jbProductDirect === true,
        jbCatalogScrollY: productPageReturnScrollY,
        jbProductScrollY: Math.max(0, Number(history.state?.jbProductScrollY) || 0),
      },
      "",
      location.href,
    );
  }

  catalogue.hidden = true;
  catalogue.setAttribute("aria-hidden", "true");
  page.hidden = false;
  document.body.classList.add("is-product-page");
  page.scrollTop = 0;
  const savedProductScroll = fromHistory ? productHistoryNavigation.readProductScrollPosition(productSlug) : 0;
  // Keep the existing detail DOM when traversing Back/Forward to the same product.
  // Re-rendering it would discard the scrollable content that the history entry refers to.
  if (!fromHistory || renderedProductDetailSlug !== productSlug) {
    detailNavigationSequence += 1;
    const requestId = detailNavigationSequence;
    detailAbortController?.abort();
    const controller = new AbortController();
    detailAbortController = controller;
    renderedProductDetailSlug = "";
    const rendered = await productDetailPage.render(productSlug, { signal: controller.signal });
    if (requestId !== detailNavigationSequence || controller.signal.aborted) return;
    renderedProductDetailSlug = rendered ? productSlug : "";
    if (rendered) renderImmersiveProductNavigation($("#product-detail"), currentCatalogProducts, productSlug, showDetail);
  }
  if (fromHistory && Number.isFinite(savedProductScroll) && savedProductScroll > 0) {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (page.hidden || state.productSlug !== productSlug) return;
    page.scrollTop = Math.min(savedProductScroll, Math.max(0, page.scrollHeight - page.clientHeight));
  }
  if (state.productSlug === productSlug) page.dataset.historyScrollRestoration = "complete";
}

const searchNavigation = productHistoryNavigation.bindSearchInput({
  input: $("#search"),
  loadCatalog,
  abortCurrentRequest: () => catalogAbortController?.abort(),
});
function loadCatalogImmediately(options = {}) {
  searchNavigation.cancel();
  return loadCatalog(options);
}
$("#category-filter")?.addEventListener("change", event => {
  const value = String(event.target.value || "");
  state.category = "";
  state.productType = "";
  state.classification = "";
  if (value.startsWith("category:")) state.category = value.slice("category:".length);
  else if (value.startsWith("productType:")) state.productType = value.slice("productType:".length);
  state.segment = "";
  if (state.collection.startsWith("category:")) state.collection = "";
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#inspiration-filter")?.addEventListener("change", event => {
  state.classification = String(event.target.value || "");
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#family-filter")?.addEventListener("change", event => {
  state.family = String(event.target.value || "");
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#availability-filter")?.addEventListener("change", event => {
  state.availability = ["available", "on_order", "out_of_stock"].includes(event.target.value) ? event.target.value : "";
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#previous-page").addEventListener("click", () => {
  state.page = readShopifyCatalogRoute(location.search).page;
  if (state.page > 1) {
    state.page--;
    syncCatalogUrl({ push: true });
    void loadCatalogImmediately();
  }
});
$("#next-page").addEventListener("click", event => {
  const button = event.currentTarget;
  // The rendered control is authoritative: loadCatalog updates its disabled
  // state from the latest API response. Avoid blocking navigation when the
  // in-memory page-count snapshot is stale after history/cart transitions.
  if (button.disabled) return;
  const route = readShopifyCatalogRoute(location.search);
  state.page = Math.max(1, Number(route.page) || 1) + 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#back-to-catalog").addEventListener("click", closeProductDetail);
productHistoryNavigation.initializeProductScrollPersistence();
catalogCommercialUi.initialize();
window.addEventListener("popstate", () => {
  const currentProductPage = $("#product-page"); if (currentProductPage && !currentProductPage.hidden && state.productSlug) productHistoryNavigation.rememberProductScrollPosition(state.productSlug, currentProductPage.scrollTop);
  productHistoryNavigation.clearPendingScrollPersistence();
  searchNavigation.cancel();
  catalogAbortController?.abort();
  const previous = {
    page: state.page,
    query: state.query,
    category: state.category,
    segment: state.segment,
    collection: state.collection,
    availability: state.availability,
    department: state.department,
  };
  const next = routeStateFromLocation();
  const catalogRouteChanged = hasShopifyCatalogRouteChanged(previous, next);

  if (!next.productSlug) {
    hideProductPage({ restoreScroll: !catalogRouteChanged });
  }
  if (!catalogRouteChanged) {
    if (next.productSlug) return showProductFromCurrentRoute(next.productSlug);
    restoreCatalogScrollFromHistory();
    return;
  }

  void loadCatalog({ preserveHistoryScroll: true }).then(() => {
    restoreCatalogScrollFromHistory();
    if (next.productSlug) return showProductFromCurrentRoute(next.productSlug);
  });
});
$("#search").value = state.query;
if ($("#availability-filter")) $("#availability-filter").value = state.availability || "";
$("#year").textContent = new Date().getFullYear();
renderCatalogSkeletons();
void loadCatalog().then(() => {
  if (state.productSlug) return showProductFromCurrentRoute(state.productSlug, { direct: true });
});

let advisorModulePromise = null;
function loadAdvisorModule() {
  advisorModulePromise ||= import("./advisor-ui.js?v=20261215-stable-obstruction-focus-v3")
    .then(module => {
      module.initializeAdvisor({
        postRequest,
        escapeHtml,
        priceText,
        publicImageUrl,
        onShowProduct: showDetail
      });
      return module;
    })
    .catch(error => {
      advisorModulePromise = null;
      throw error;
    });
  return advisorModulePromise;
}
function openAdvisorDialog() {
  void loadAdvisorModule()
    .then(module => module.openAdvisorDialog())
    .catch(error => {
      const status = $("#advisor-status");
      if (status) status.textContent = error.message || "No se pudo abrir la asesoría.";
    });
}
document.querySelectorAll("[data-open-advisor]").forEach(button => {
  button.addEventListener("click", openAdvisorDialog);
});
$("#advisor-fab")?.addEventListener("click", openAdvisorDialog);
scheduleAdvisorFabObstructionCheck();

const sharedAdvisorProduct = new URLSearchParams(location.search).get("asesoria");
if (sharedAdvisorProduct) {
  void loadAdvisorModule()
    .then(module => module.prefillAdvisorFromSharedLink(sharedAdvisorProduct))
    .catch(error => {
      const status = $("#advisor-status");
      if (status) status.textContent = error.message || "No se pudo abrir la asesoría.";
    });
}