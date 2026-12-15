import { groupProductsByCommercialFamily } from "./catalog-commercial-grouping.mjs?v=20261214-family-groups-v1";
import { rankOlfactoryCarouselProducts } from "./hero-carousel-intelligence.mjs?v=20261215-olfactory-ranking-v1";
import { getPrimaryAromaticScene } from "./aromatic-visual-themes.mjs?v=20261214-aromatic-scenes-v1";
import { formatCatalogPrice, getCatalogCategoryLabel, getInspirationLabel, getProductTypeLabel } from "./catalog-options.js?v=20261208-product-template-schema-v1";
import { applyStorefrontBrand, DEFAULT_STOREFRONT_BRAND } from "./storefront-brand.mjs?v=20261211-maison-jb-block-1-recert-v2";
import { initializeProductImageLightbox } from "./product-image-lightbox.mjs?v=20261214-wheel-zoom-anchor-v1";
import { initializeProductHistoryNavigation } from "./product-history-navigation.mjs?v=20261204-search-history-v1";
import { frameProductImages } from "./product-image-framing-ui.js?v=20261214-card-frame-container-v1";
import { buildProductInquiryMessage, getAvailabilityPresentation } from "./catalog-sharing.mjs?v=20261205-availability-normalization-v1";
import { initializeCatalogCommercialUI } from "./catalog-commercial-ui.mjs?v=20261215-product-detail-order-layer-v1";
import { initializeProductDetailPage } from "./product-detail-page.mjs?v=20261214-two-photo-roles-v1";
import { resolveStorefrontCampaignDesign } from "./storefront-campaigns.js?v=20261215-web-only-v1";
import { initializeCustomerAccountUI } from "./customer-account-ui.mjs?v=20261211-customer-username-auth-v1";
import {
  buildShopifyCatalogUrl,
  buildShopifyProductShareUrl,
  hasShopifyCatalogRouteChanged,
  readShopifyCatalogRoute,
} from "./shopify-catalog.mjs?v=20261210-dynamic-filters-v2";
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
function publicImageUrl(image) {
  const path = typeof image === "string" ? image : (image?.transparentPath || image?.path);
  if (typeof path !== "string" || !path.trim()) return null;
  try {
    const url = new URL(path, API_ROOT.origin);
    return url.origin === API_ROOT.origin ? url.href : null;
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
  const container = $("#contact-links");
  if (!container) return;
  const valid = contacts.filter(item => typeof item.phone === "string" && item.phone.replace(/\D/gu, "").length >= 8);
  container.replaceChildren();
  for (const item of valid) {
    const url = safeWhatsAppContactUrl(item, storefrontBrand.contactMessage);
    if (!url) continue;
    const link = document.createElement("a");
    link.className = "button button-light";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "WhatsApp · " + String(item.label || "Consultar") + " ↗";
    container.append(link);
  }
  container.hidden = valid.length === 0;

  const houseLink = $("#maison-house-whatsapp");
  const firstValidContact = valid.find(item => safeWhatsAppContactUrl(item, storefrontBrand.contactMessage));
  const houseUrl = firstValidContact ? safeWhatsAppContactUrl(firstValidContact, storefrontBrand.contactMessage) : null;
  if (houseLink) {
    houseLink.href = houseUrl || "#contacto";
    if (houseUrl) {
      houseLink.target = "_blank";
      houseLink.rel = "noopener noreferrer";
    } else {
      houseLink.removeAttribute("target");
      houseLink.removeAttribute("rel");
    }
  }
}
let advisorFabCheckFrame = 0;
function updateAdvisorFabObstruction() {
  const fab = $("#advisor-fab");
  if (!fab) return;
  const fabRect = fab.getBoundingClientRect();
  // The fixed advisor must never cover product hit targets or any catalogue control,
  // including the availability filter, at any viewport size.
  const catalogueControls = [
    "#search",
    "#segment-filter-wrap",
    "#product-type-filter-wrap",
    "#category-filter-wrap",
    "#availability-filter-wrap",
  ].map($).filter(Boolean);
  const obstructionTargets = [
    ...document.querySelectorAll(".product-open"),
    ...catalogueControls,
    // Yield the footer while the fixed advisor overlaps its content or JB monogram.
    document.querySelector("[data-brand-tagline]"),
    document.querySelector("#inicio .maison-hero-carousel__controls"),
    document.querySelector("#inicio .maison-hero-slide__cta"),
    document.querySelector(".site-footer"),
  ].filter(Boolean);
  const obstructed = obstructionTargets.some(node => {
    const style = getComputedStyle(node);
    if (node.hidden || style.display === "none" || style.visibility === "hidden") return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 &&
      fabRect.left < box.right && fabRect.right > box.left &&
      fabRect.top < box.bottom && fabRect.bottom > box.top;
  });
  fab.dataset.obstructed = obstructed ? "true" : "false";
  fab.setAttribute("aria-hidden", obstructed ? "true" : "false");
  fab.tabIndex = obstructed ? -1 : 0;
  if (obstructed && document.activeElement === fab) fab.blur();
}
function scheduleAdvisorFabObstructionCheck() {
  if (advisorFabCheckFrame) cancelAnimationFrame(advisorFabCheckFrame);
  advisorFabCheckFrame = requestAnimationFrame(() => {
    advisorFabCheckFrame = 0;
    updateAdvisorFabObstruction();
  });
}
window.addEventListener("scroll", scheduleAdvisorFabObstructionCheck, { passive: true });
window.addEventListener("resize", scheduleAdvisorFabObstructionCheck, { passive: true });
// Catalogue controls are populated and reflowed asynchronously after the initial
// page load. Re-check the fixed advisor whenever that layout changes so it never
// obscures a filter or a product action.
const catalogueLayoutRoot = $("#catalogo");
if (catalogueLayoutRoot && typeof MutationObserver !== "undefined") {
  const catalogueLayoutObserver = new MutationObserver(scheduleAdvisorFabObstructionCheck);
  catalogueLayoutObserver.observe(catalogueLayoutRoot, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "class", "style"],
  });
}
scheduleAdvisorFabObstructionCheck();
function renderMaisonHeroCarousel(settings = {}, products = []) {
  const hero=$("#inicio");
  const staticContent=hero?.querySelector("[data-hero-static]");
  const carousel=hero?.querySelector("[data-hero-carousel]");
  const heroHeading=hero?.querySelector("[data-brand-tagline]");
  if(!hero||!staticContent||!carousel)return;
  const heroSettings=settings.heroCarousel&&typeof settings.heroCarousel==="object"?settings.heroCarousel:{};
  const ids=Array.isArray(heroSettings.productIds)?heroSettings.productIds.map(String):[];
  const byId=new Map((Array.isArray(products)?products:[]).map(product=>[String(product.id),product]));
  const baseSlidesData=heroSettings.enabled===true
    ? ids.map(id=>byId.get(id)).filter(Boolean).map(product=>({
      product,
      image:(Array.isArray(product.images)?product.images:[]).map(publicImageUrl).find(Boolean),
    })).filter(item=>item.image)
    : [];
  const configuredMode=["manual","automatic","intelligent"].includes(heroSettings.mode)?heroSettings.mode:"manual";
  const intelligent= configuredMode==="intelligent"
    ? rankOlfactoryCarouselProducts(baseSlidesData.map(item=>item.product))
    : null;
  const rankedById=new Map((intelligent?.products||[]).map(item=>[String(item.product.id),item]));
  const slidesData=configuredMode==="intelligent"&&intelligent?.canRecommend
    ? baseSlidesData.slice().sort((a,b)=>(rankedById.get(String(b.product.id))?.score||0)-(rankedById.get(String(a.product.id))?.score||0)||
      ids.indexOf(String(a.product.id))-ids.indexOf(String(b.product.id)))
    : baseSlidesData;
  if(!slidesData.length){
    carousel.hidden=true;
    carousel.replaceChildren();
    staticContent.hidden=false;
    if(heroHeading)heroHeading.textContent="Tu estilo, tu esencia.";
    hero.dataset.heroMode="static";
    return;
  }

  carousel.replaceChildren();
  const slides=[];
  const dots=[];
  const live=document.createElement("p");
  live.className="sr-only";
  live.setAttribute("aria-live","polite");
  live.setAttribute("aria-atomic","true");
  live.dataset.heroLive="";
  slidesData.forEach(({product,image},index)=>{
    const slide=document.createElement("article");
    slide.className="maison-hero-slide";
    slide.setAttribute("role","group");
    slide.setAttribute("aria-roledescription","diapositiva");
    slide.setAttribute("aria-label",(index+1)+" de "+slidesData.length);
    slide.hidden=index!==0;
    slide.setAttribute("aria-hidden",index===0?"false":"true");
    slide.inert=index!==0;

    const media=document.createElement("div");
    media.className="maison-hero-slide__media";
    const photo=document.createElement("img");
    photo.className="maison-hero-slide__image";
    photo.src=image;
    photo.alt="";
    photo.width=1200;
    photo.height=1200;
    photo.loading=index===0?"eager":"lazy";
    photo.decoding="async";
    if(index===0)photo.fetchPriority="high";
    media.append(photo);

    const copy=document.createElement("div");
    copy.className="maison-hero-slide__copy";
    const eyebrow=document.createElement("p");
    eyebrow.className="maison-hero-slide__eyebrow";
    eyebrow.textContent="LA SELECCIÓN MAISON JB";
    const title=document.createElement("h2");
    title.className="maison-hero-slide__title";
    title.textContent=String(product.name||"Fragancia seleccionada");
    const brand=document.createElement("p");
    brand.className="maison-hero-slide__brand";
    brand.textContent=String(product.attributes?.brand||getProductTypeLabel(product.productType)||"MAISON JB");
    const description=document.createElement("p");
    description.className="maison-hero-slide__description";
    const family=String(product.attributes?.olfactoryFamily||"").trim();
    const suppliedDescription=String(product.description||"").trim().replace(/\s+/gu," ");
    description.textContent=family
      ? "Familia olfativa: "+family+"."
      : suppliedDescription.slice(0,150)||"Una fragancia seleccionada para acompañar tu estilo y cada ocasión.";
    if(configuredMode==="intelligent"){
      const explanation=document.createElement("p");
      explanation.className="maison-hero-slide__description maison-hero-slide__reason";
      explanation.textContent=intelligent?.canRecommend
        ? (rankedById.get(String(product.id))?.reason||"Orden de selección del propietario.")
        : "Selección manual: faltan datos olfativos suficientes para ordenar automáticamente.";
      copy.append(explanation);
    }
    const cta=document.createElement("button");
    cta.type="button";
    cta.className="maison-hero-slide__cta";
    cta.textContent="Ver fragancia";
    cta.dataset.heroProduct=String(product.slug||product.id||"");
    cta.setAttribute("aria-label","Ver detalles de "+String(product.name||"la fragancia"));
    copy.append(eyebrow,title,brand,description,cta);
    slide.append(media,copy);
    carousel.append(slide);
    slides.push(slide);

    if(slidesData.length>1){
      const dot=document.createElement("button");
      dot.type="button";
      dot.className="maison-hero-carousel__dot";
      dot.dataset.heroDot=String(index);
      dot.setAttribute("aria-label","Mostrar fragancia "+(index+1)+": "+String(product.name||""));
      dot.setAttribute("aria-current",index===0?"true":"false");
      dots.push(dot);
    }
  });

  if(slidesData.length>1){
    const controls=document.createElement("div");
    controls.className="maison-hero-carousel__controls";
    controls.setAttribute("role","group");
    controls.setAttribute("aria-label","Controles del carrusel");
    const previous=document.createElement("button");
    previous.type="button";
    previous.className="maison-hero-carousel__arrow";
    previous.dataset.heroPrevious="";
    previous.setAttribute("aria-label","Fragancia anterior");
    previous.textContent="‹";
    const next=document.createElement("button");
    next.type="button";
    next.className="maison-hero-carousel__arrow";
    next.dataset.heroNext="";
    next.setAttribute("aria-label","Fragancia siguiente");
    next.textContent="›";
    const dotHost=document.createElement("div");
    dotHost.className="maison-hero-carousel__dots";
    dots.forEach(dot=>dotHost.append(dot));
    controls.append(previous,dotHost,next);
    carousel.append(controls);
  }
  carousel.append(live);
  let activeIndex=0;
  const showSlide=index=>{
    activeIndex=(index+slides.length)%slides.length;
    slides.forEach((slide,slideIndex)=>{
      const active=slideIndex===activeIndex;
      slide.hidden=!active;
      slide.inert=!active;
      slide.setAttribute("aria-hidden",active?"false":"true");
      const dot=dots[slideIndex];
      if(dot)dot.setAttribute("aria-current",active?"true":"false");
    });
    live.textContent="Fragancia "+(activeIndex+1)+" de "+slides.length+": "+String(slidesData[activeIndex].product.name||"");
    if(heroHeading)heroHeading.textContent=String(slidesData[activeIndex].product.name||"Selección MAISON JB");
  };
  showSlide(0);
  if(carousel.__heroRotationTimer){
    window.clearInterval(carousel.__heroRotationTimer);
    carousel.__heroRotationTimer=null;
  }
  const intervalSeconds=Number.isInteger(heroSettings.intervalSeconds)?Math.min(60,Math.max(5,heroSettings.intervalSeconds)):8;
  const reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
  if(configuredMode==="automatic"&&slides.length>1&&!reducedMotion){
    carousel.__heroRotationTimer=window.setInterval(()=>{
      const paused=document.hidden||carousel.matches(":hover")||carousel.contains(document.activeElement);
      if(!paused)showSlide(activeIndex+1);
    },intervalSeconds*1000);
  }
  carousel.dataset.heroCarouselMode=configuredMode;
  if(configuredMode==="intelligent"&&!intelligent?.canRecommend)carousel.dataset.heroRecommendation="manual-fallback";
  else delete carousel.dataset.heroRecommendation;
  carousel.onclick=event=>{
    const previous=event.target.closest("[data-hero-previous]");
    const next=event.target.closest("[data-hero-next]");
    const dot=event.target.closest("[data-hero-dot]");
    const productButton=event.target.closest("[data-hero-product]");
    if(previous)showSlide(activeIndex-1);
    else if(next)showSlide(activeIndex+1);
    else if(dot)showSlide(Number(dot.dataset.heroDot));
    else if(productButton){
      const slug=String(productButton.dataset.heroProduct||"").trim();
      if(slug)void showDetail(slug);
    }
  };
  staticContent.hidden=true;
  carousel.hidden=false;
  hero.dataset.heroMode="carousel";
}

function applyStorefrontSettings(settings = {}, heroProducts = []) {
  renderMaisonHeroCarousel(settings, heroProducts);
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
    ? resolveStorefrontCampaignDesign({ campaignId: campaign.id, customCampaignName: campaign.name })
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
    .map(item => item.replace(/\s+/gu, " ").trim())
    .filter(Boolean);
  return [...new Map(values.map(item => [item.toLocaleLowerCase("es"), item])).values()].slice(0, limit);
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
    const aromaticProfiles = catalogTagValues(attributes.aromaticProfiles, 4);
    const olfactoryFamily = String(attributes.olfactoryFamily || aromaticProfiles[0] || "").trim();
    const keyNotes = [
      catalogTagValues(attributes.topNotes, 1)[0],
      catalogTagValues(attributes.heartNotes ?? attributes.middleNotes, 1)[0],
      catalogTagValues(attributes.baseNotes, 1)[0],
    ].filter(Boolean);
    const concentration = String(attributes.concentration || "").trim();
    const volumeMl = String(attributes.volumeMl || "").trim();
    const availability = getAvailabilityPresentation(product.availability);
    const cover = (product.images || []).map(publicImageUrl).find(Boolean);

    const article = document.createElement("article");
    article.className = "product-card product-card--sensory";
    if (olfactoryFamily) article.dataset.olfactoryFamily = olfactoryFamily;

    let visual;
    if (cover) {
      visual = document.createElement("div");
      visual.className = "product-visual has-image";
      visual.dataset.aromaticScene = getPrimaryAromaticScene(attributes);

      const imageOpen = document.createElement("button");
      imageOpen.type = "button";
      imageOpen.className = "product-image-open";
      imageOpen.dataset.imagePreview = cover;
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

    if (olfactoryFamily) {
      const family = document.createElement("span");
      family.className = "product-sensory-family";
      family.dataset.profile = catalogTagKey(olfactoryFamily).replace(/\s+/gu, "-");
      family.textContent = olfactoryFamily;
      family.setAttribute("aria-label", "Familia olfativa: " + olfactoryFamily);
      info.append(family);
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

    const availabilityLabel = document.createElement("span");
    availabilityLabel.className = "product-availability";
    availabilityLabel.dataset.availability = availability.key;
    availabilityLabel.textContent = availability.label;
    info.append(availabilityLabel);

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
    article.append(visual, openProduct);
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

const COMMERCIAL_LINE_RENDER_ORDER = Object.freeze([
  "essences-privees",
  "maison-jb-signature",
  "fragancias",
]);

function renderAromaticDiscoverySections(products) {
  const container = $("#aromatic-discovery-sections");
  if (!container) return;
  const source = Array.isArray(products) ? products : [];
  const familyGroups = buildDiscoveryGroups(source, product => {
    const attributes = product?.attributes || {};
    const family = String(attributes.olfactoryFamily || "").trim();
    return family ? [family] : catalogTagValues(attributes.aromaticProfiles, 1);
  }, 3);
  const occasionGroups = buildDiscoveryGroups(source, product =>
    catalogTagValues(product?.attributes?.timesOfDay, 1), 2);

  container.replaceChildren();
  const appendGroupBlock = (titleText, eyebrowText, groups, key) => {
    if (!groups.length) return;
    const block = document.createElement("section");
    block.className = "aromatic-discovery__block";
    block.dataset.discoveryType = key;
    const heading = document.createElement("header");
    heading.className = "aromatic-discovery__heading";
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = eyebrowText;
    const title = document.createElement("h2");
    title.textContent = titleText;
    heading.append(eyebrow, title);
    block.append(heading);

    for (const group of groups) {
      const groupSection = document.createElement("section");
      groupSection.className = "aromatic-discovery__group";
      groupSection.dataset.discoveryLabel = group.label;
      const groupHeading = document.createElement("h3");
      groupHeading.textContent = group.label;
      const track = document.createElement("div");
      track.className = "product-grid aromatic-discovery__track";
      track.setAttribute("aria-label", titleText + " · " + group.label);
      groupSection.append(groupHeading, track);
      block.append(groupSection);
      renderProducts(group.products, track);
    }
    container.append(block);
  };

  appendGroupBlock("Familias olfativas", "DESCUBRÍ TU AROMA", familyGroups, "family");
  appendGroupBlock("Para cada ocasión", "ENCONTRÁ TU MOMENTO", occasionGroups, "occasion");
  container.hidden = container.childElementCount === 0;
  scheduleAdvisorFabObstructionCheck();
}

function renderCommercialLineSections(products) {
  const container = $("#commercial-line-sections");
  if (!container) return;
  const grouped = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const line = product?.commercialLine;
    if (!line || !COMMERCIAL_LINE_RENDER_ORDER.includes(line.id)) continue;
    if (!grouped.has(line.id)) grouped.set(line.id, { line, products: [] });
    grouped.get(line.id).products.push(product);
  }

  container.replaceChildren();
  if (!grouped.size) {
    container.hidden = true;
    scheduleAdvisorFabObstructionCheck();
    return;
  }
  container.hidden = false;
  for (const lineId of COMMERCIAL_LINE_RENDER_ORDER) {
    const group = grouped.get(lineId);
    if (!group?.products.length) continue;
    const section = document.createElement("section");
    section.className = "commercial-line-section";
    section.dataset.commercialLine = lineId;
    const heading = document.createElement("header");
    heading.className = "commercial-line-section__heading";
    const eyebrow = document.createElement("p");
    eyebrow.className = "commercial-line-section__eyebrow";
    eyebrow.textContent = "LÍNEA DE PERFUMERÍA MAISON JB";
    const title = document.createElement("h2");
    title.className = "commercial-line-section__title";
    title.id = "commercial-line-" + lineId;
    title.textContent = String(group.line.name || "");
    const subtitle = document.createElement("p");
    subtitle.className = "commercial-line-section__subtitle";
    subtitle.textContent = String(group.line.subtitle || "");
    section.setAttribute("aria-labelledby", title.id);
    heading.append(eyebrow, title, subtitle);
    if (group.line.description) {
      const description = document.createElement("p");
      description.className = "commercial-line-section__description";
      description.textContent = String(group.line.description);
      heading.append(description);
    }
    section.append(heading);

    for (const family of groupProductsByCommercialFamily(group.products)) {
      const familySection = document.createElement("section");
      familySection.className = "commercial-family-section";
      familySection.dataset.commercialFamily = family.id;
      const familyHeading = document.createElement("h3");
      familyHeading.className = "commercial-family-section__title";
      familyHeading.textContent = family.label;
      const grid = document.createElement("div");
      grid.className = "product-grid commercial-line-section__grid commercial-family-section__grid";
      grid.setAttribute("aria-label", String(group.line.name || "Productos") + " · " + family.label);
      familySection.append(familyHeading, grid);
      section.append(familySection);
      renderProducts(family.products, grid);
    }
    container.append(section);
  }
  container.hidden = container.childElementCount === 0;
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
  if (!select) return;
  const current = state.category;
  const visible = categories.length > 1;
  if (wrapper) wrapper.hidden = !visible;
  else select.hidden = !visible;
  if (!visible) {
    state.category = "";
    select.replaceChildren(createCategoryOption("", "Todas las categorías"));
    select.value = "";
    return;
  }
  const isCurrentAvailable = categories.some(item => item.slug === current || item.id === current);
  state.category = isCurrentAvailable ? current : "";
  const options = [
    createCategoryOption("", "Todas las categorías"),
    ...categories.map(item => createCategoryOption(
      item.slug,
      getCatalogCategoryLabel(item.name || item.slug),
    )),
  ];
  select.replaceChildren(...options);
  select.value = state.category;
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
  const nav = $("#collection-navigation");
  if (!nav) return;
  // Category and family tabs are shown in the compact catalog toolbar above.
  // This navigation remains reserved for separately curated collections.
  const items = Array.isArray(collections) ? collections.filter(item =>
    item && typeof item.id === "string" && item.id.startsWith("curated:") &&
    typeof item.name === "string") : [];
  nav.hidden = items.length === 0;
  if (items.length === 0) {
    nav.replaceChildren();
    state.collection = "";
    return;
  }
  let activeCollection = state.collection.startsWith("curated:") ? state.collection : "";
  if (activeCollection && !items.some(item => item.id === activeCollection)) {
    activeCollection = "";
    state.collection = "";
  }
  const fragment = document.createDocumentFragment();

  const addLink = (label, id, selected) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "collection-nav-link" + (selected ? " is-active" : "");
    button.dataset.collection = id;
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.textContent = label;
    button.addEventListener("click", () => {
      state.collection = id;
      if (!id) {
        state.category = "";
        state.segment = "";
      } else if (id.startsWith("category:")) {
        state.category = id.slice("category:".length);
        state.segment = "";
      } else if (id.startsWith("curated:")) {
        state.category = "";
        state.segment = "";
        state.department = "";
      } else {
        state.segment = id;
      }
      state.page = 1;
      syncCatalogUrl({ push: true });
      void loadCatalogImmediately();
    });
    fragment.append(button);
  };

  // When department navigation is visible, its "Todos" action already clears the
  // complete catalogue scope. Do not render a second identical all-items action.
  const departmentNav = $("#department-navigation");
  if (departmentNav?.hidden !== false) addLink("Todos", "", !activeCollection);
  for (const item of items) {
    const label = getCatalogCategoryLabel(String(item.name).trim());
    if (!label) continue;
    addLink(label, item.id, item.id === activeCollection);
  }
  nav.replaceChildren(fragment);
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
      placeholder.className = className;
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
  if (state.department) params.set("department", state.department);
  if (state.collection.startsWith("curated:")) params.set("collection", state.collection);
  if (state.availability) params.set("availability", state.availability);
  try {
    const data = await request("/api/catalog?" + params, { signal: controller.signal });
    if (requestSequence !== catalogRequestSequence) return;
    applyStorefrontSettings(data.storefront || {}, data.heroProducts || []);
    renderDepartmentNavigation(data.departments || []);
    renderCategories(data.categories || []);
    const facetVisibility = ["auto", "show", "hide"].includes(data.catalogFacetVisibility)
      ? data.catalogFacetVisibility : "auto";
    const segmentSelectionCleared = renderSegments(data.segments || [], facetVisibility);
    const productTypeSelectionCleared = renderProductTypes(data.productTypes || [], facetVisibility);
    if (segmentSelectionCleared || productTypeSelectionCleared) {
      state.page = 1;
      syncCatalogUrl({ preserveScroll: preserveHistoryScroll });
      void loadCatalog({ preserveHistoryScroll });
      return;
    }
    currentCatalogProducts = Array.isArray(data.products) ? data.products : [];
    catalogCommercialUi.setProducts(currentCatalogProducts);
    const classifiedProducts = currentCatalogProducts.filter(product =>
      COMMERCIAL_LINE_RENDER_ORDER.includes(product?.commercialLine?.id)
    );
    const generalProducts = currentCatalogProducts.filter(product =>
      !COMMERCIAL_LINE_RENDER_ORDER.includes(product?.commercialLine?.id)
    );
    renderCommercialLineSections(classifiedProducts);
    renderAromaticDiscoverySections(currentCatalogProducts);
    const generalProductGrid = $("#product-grid");
    if (generalProducts.length) {
      generalProductGrid.hidden = false;
      renderProducts(generalProducts);
    } else if (classifiedProducts.length) {
      generalProductGrid.replaceChildren();
      generalProductGrid.hidden = true;
    } else {
      generalProductGrid.hidden = false;
      renderProducts([]);
    }
    renderCollectionNavigation(data.collections || []);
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
    renderCommercialLineSections([]);
    renderAromaticDiscoverySections([]);
    $("#product-grid")?.replaceChildren();
    $("#product-grid").hidden = false;
    renderDepartmentNavigation([]);
    renderSegments([]);
    renderProductTypes([]);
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
  state.category = event.target.value;
  state.segment = "";
  state.collection = state.category ? "category:" + state.category : "";
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#segment-filter")?.addEventListener("click", event => {
  const button = event.target.closest("button[data-segment]");
  if (!button || !event.currentTarget.contains(button)) return;
  state.segment = button.dataset.segment || "";
  state.collection = "";
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#product-type-filter")?.addEventListener("click", event => {
  const button = event.target.closest("button[data-product-type]");
  if (!button || !event.currentTarget.contains(button)) return;
  state.productType = button.dataset.productType || "";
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