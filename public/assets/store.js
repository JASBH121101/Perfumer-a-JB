import { getInspirationLabel } from "./catalog-options.js?v=20261116-catalog-complete-v1";
import { frameProductImages } from "./product-image-framing-ui.js?v=20261202-image-framing-gallery-v1";
import { buildProductInquiryMessage, getAvailabilityPresentation } from "./catalog-sharing.mjs?v=20261203-treinta-catalog-v1";
import { initializeCatalogCommercialUI } from "./catalog-commercial-ui.mjs?v=20261203-commercial-order-ui-block5-v1";
import {
  buildShopifyCatalogUrl,
  buildShopifyProductShareUrl,
  hasShopifyCatalogRouteChanged,
  readShopifyCatalogRoute,
} from "./shopify-catalog.mjs?v=20261203-shopify-navigation-v1";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !apiBaseUrl;
const state = readShopifyCatalogRoute(location.search);
let currentCatalogProducts = [];
let productPageReturnScrollY = 0;


function syncCatalogUrl({ push = false } = {}) {
  const target = buildShopifyCatalogUrl(location.href, state);
  const method = push ? "pushState" : "replaceState";
  history[method](
    { ...history.state, jbCatalogState: true, jbProductPage: false },
    "",
    target,
  );
}

function routeStateFromLocation() {
  const next = readShopifyCatalogRoute(location.search);
  Object.assign(state, next);
  const search = $("#search");
  if (search) search.value = state.query;
  return next;
}
let catalogRequestSequence = 0;
let catalogAbortController = null;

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
const money = (amount, currency) => new Intl.NumberFormat("es-NI", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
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
  if (API_NOT_CONFIGURED) throw new Error("El asesor requiere que la API segura esté configurada.");
  const routePath = String(route).startsWith("/") ? String(route).slice(1) : String(route);
  const endpoint = new URL(routePath, API_ROOT);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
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
  const path = typeof image === "string" ? image : image?.path;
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
  request,
  escapeHtml,
  priceText,
  publicImageUrl,
  getAvailabilityPresentation,
  buildProductUrl: slug => buildShopifyProductShareUrl(location.href, slug),
  onProductAdded: () => {
    const url = new URL(location.href);
    url.searchParams.delete("producto");
    state.productSlug = "";
    history.replaceState({ ...history.state, jbProductPage: false }, "", url);
    hideProductPage({ restoreScroll: false });
  },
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
  container.innerHTML = valid.map(item => {
    const digits = item.phone.replace(/\D/gu, "");
    const url = "https://wa.me/" + digits + "?text=" + encodeURIComponent("Hola, Perfumería JB. Me gustaría realizar una consulta.");
    return '<a class="button button-light" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">WhatsApp · ' + escapeHtml(item.label || "Consultar") + ' ↗</a>';
  }).join("");
  container.hidden = valid.length === 0;
}

let advisorFabCheckFrame = 0;
function updateAdvisorFabObstruction() {
  const fab = $("#advisor-fab");
  if (!fab) return;
  const fabRect = fab.getBoundingClientRect();
  const mobile = window.matchMedia("(max-width: 650px)").matches;
  const mobileControls = mobile
    ? ["#search", "#segment-filter-wrap", "#category-filter-wrap"].map($).filter(Boolean)
    : [];
  // The fixed advisor must never cover a product card's full clickable hit target.
  // This check runs at every viewport; filter controls are an additional mobile-only guard.
  const obstructionTargets = [
    ...document.querySelectorAll(".product-open"),
    ...mobileControls,
  ];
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

function applyStorefrontSettings(settings = {}) {
  const allowedTemplates = new Set(["classic", "editorial", "luxury", "modern"]);
  const allowedCampaigns = new Set([
    "valentines", "mothers-day", "fathers-day", "agostinas", "independence",
    "halloween", "black-november", "christmas", "custom",
  ]);
  const template = allowedTemplates.has(settings.template) ? settings.template : "classic";
  const campaign = settings.campaign && typeof settings.campaign === "object" ? settings.campaign : {};
  const campaignActive = campaign.active === true && allowedCampaigns.has(campaign.id);
  document.body.dataset.storefrontTemplate = template;
  document.body.dataset.storefrontCampaign = campaignActive ? campaign.id : "none";

  const banner = $("#storefront-campaign-banner");
  const title = $("#storefront-campaign-title");
  if (!banner || !title) return;
  title.textContent = campaignActive ? String(campaign.name || "Campaña especial") : "";
  banner.hidden = !campaignActive;
}
function renderProducts(products) {
  const grid = $("#product-grid");
  if (!products.length) {
    grid.innerHTML = '<div class="empty-state">No encontramos productos con esos filtros.</div>';
    scheduleAdvisorFabObstructionCheck();
    return;
  }
  grid.innerHTML = products.map(product => {
    const inspiration = getInspirationLabel(product.attributes || {});
    const availability = getAvailabilityPresentation(product.availability);
    const cover = (product.images || []).map(publicImageUrl).find(Boolean);
    const visual = cover
      ? '<div class="product-visual has-image" data-product-image-frame><img data-product-image-frame src="' + escapeHtml(cover) + '" alt="' + escapeHtml(product.name) + '" width="1000" height="1000" loading="lazy"></div>'
      : '<div class="product-visual" aria-hidden="true"></div>';
    return `
      <article class="product-card">
        <button class="product-open" data-product="${escapeHtml(product.slug)}"  style="display:block;width:100%;padding:0;border:0;background:none;text-align:left">
          ${visual}
          <div class="product-info">
            <div class="product-kind">${escapeHtml(product.categoryName || "Perfume / Fragancia")}</div>
            <div class="product-category">${escapeHtml(product.attributes?.brand || product.productType || "Fragancia")}</div>
            <h3>${escapeHtml(product.name)}</h3>
            ${inspiration ? '<p class="product-inspiration">'+escapeHtml(inspiration)+'</p>' : ""}
            <span class="product-availability" data-availability="${availability.key}">${availability.label}</span>
            <div class="product-bottom"><span class="product-price">${escapeHtml(priceText(product))}</span><span class="text-link">Ver detalles ↗</span></div>
          </div>
        </button>
      </article>`;
  }).join("");
  grid.querySelectorAll("[data-product]").forEach(button => button.addEventListener("click", () => showDetail(button.dataset.product)));
  frameProductImages(grid);
  scheduleAdvisorFabObstructionCheck();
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
    select.innerHTML = '<option value="">Todas las categorías</option>';
    select.value = "";
    return;
  }
  const isCurrentAvailable = categories.some(item => item.slug === current || item.id === current);
  state.category = isCurrentAvailable ? current : "";
  select.innerHTML = '<option value="">Todas las categorías</option>' + categories.map(item => `<option value="${escapeHtml(item.slug)}">${escapeHtml(item.name)}</option>`).join("");
  select.value = state.category;
}

function renderSegments(segments) {
  const select = $("#segment-filter");
  const wrapper = $("#segment-filter-wrap");
  if (!select) return;
  const options = Array.isArray(segments) ? segments : [];
  if (wrapper) wrapper.hidden = options.length === 0;
  else select.hidden = options.length === 0;
  const current = state.segment;
  const isCurrentAvailable = options.some(item => item.id === current);
  state.segment = isCurrentAvailable ? current : "";
  const fragment = document.createDocumentFragment();
  fragment.append(new Option("Todos los tipos", ""));
  for (const item of options) {
    if (!item || item.id === null || item.id === undefined) continue;
    const id = String(item.id);
    const count = Number(item.count);
    const label = String(item.label ?? "");
    const suffix = Number.isFinite(count) && count > 0 ? " (" + count + ")" : "";
    fragment.append(new Option(label + suffix, id));
  }
  select.replaceChildren(fragment);
  select.value = state.segment;
}

function renderCollectionNavigation(collections) {
  const nav = $("#collection-navigation");
  if (!nav) return;
  const items = Array.isArray(collections) ? collections.filter(item =>
    item && typeof item.id === "string" && typeof item.name === "string") : [];
  nav.hidden = items.length === 0;
  let activeCollection = state.collection ||
    (state.segment ? state.segment : state.category ? "category:" + state.category : "");
  if (activeCollection && !items.some(item => item.id === activeCollection)) {
    const categoryCollection = state.category ? "category:" + state.category : "";
    activeCollection = state.segment && items.some(item => item.id === state.segment)
      ? state.segment
      : categoryCollection && items.some(item => item.id === categoryCollection)
        ? categoryCollection : "";
    state.collection = activeCollection;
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
      } else {
        state.segment = id;
      }
      state.page = 1;
      syncCatalogUrl({ push: true });
      void loadCatalogImmediately();
    });
    fragment.append(button);
  };

  addLink("Todos", "", !activeCollection);
  for (const item of items) {
    const label = String(item.name).trim();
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

async function loadCatalog() {
  catalogAbortController?.abort();
  const controller = new AbortController();
  catalogAbortController = controller;
  const requestSequence = ++catalogRequestSequence;
  $("#catalog-status").textContent = "Cargando catálogo…";
  const params = new URLSearchParams({ page: String(state.page), locale: "es" });
  if (state.query) params.set("q", state.query);
  if (state.category) params.set("category", state.category);
  if (state.segment) params.set("segment", state.segment);
  try {
    const data = await request("/api/catalog?" + params, { signal: controller.signal });
    if (requestSequence !== catalogRequestSequence) return;
    applyStorefrontSettings(data.storefront || {});
    currentCatalogProducts = Array.isArray(data.products) ? data.products : [];
    renderProducts(currentCatalogProducts);
    renderCategories(data.categories || []);
    renderSegments(data.segments || []);
    renderCollectionNavigation(data.collections || []);
    scheduleAdvisorFabObstructionCheck();
    catalogCommercialUi.setContacts(data.contacts || []);
    renderContacts(data.contacts || []);
    state.pages = data.pages || 1;
    state.page = data.page || 1;
    $("#catalog-count").textContent = (data.total || 0) + " productos";
    $("#page-label").textContent = "Página " + state.page + " de " + state.pages;
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= state.pages;
    $("#catalog-status").textContent = "";
    syncCatalogUrl();
  } catch (error) {
    if (requestSequence !== catalogRequestSequence || error?.name === "AbortError") return;
    $("#product-grid").innerHTML = "";
    renderSegments([]);
    $("#catalog-status").textContent = error.message + " El backend todavía debe conectarse para mostrar el catálogo.";
    $("#catalog-count").textContent = "Catálogo no disponible";
  } finally {
    if (catalogAbortController === controller) catalogAbortController = null;
  }
}
const PRODUCT_ATTRIBUTE_LABELS = Object.freeze({
  olfactoryFamily: "Familia olfativa específica",
  topNotes: "Notas de salida",
  heartNotes: "Notas de corazón",
  baseNotes: "Notas de fondo",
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
  const title = "Perfumería JB — " + String(name || "Producto");
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text: "Conocé esta fragancia de Perfumería JB.", url });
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

function hideProductPage({ restoreScroll = true } = {}) {
  const page = $("#product-page");
  const catalogue = $("#storefront-main");
  if (page) page.hidden = true;
  if (catalogue) {
    catalogue.hidden = false;
    catalogue.removeAttribute("aria-hidden");
  }
  document.body.classList.remove("is-product-page");
  state.productSlug = "";
  if (restoreScroll) window.scrollTo({ top: productPageReturnScrollY, behavior: "auto" });
}

function closeProductDetail() {
  const page = $("#product-page");
  if (!page || page.hidden) return;
  if (history.state?.jbProductPage === true) {
    history.back();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete("producto");
  history.replaceState({ ...history.state, jbProductPage: false }, "", url);
  hideProductPage();
}

let skipNextProductHistoryPush = false;

function showProductFromCurrentRoute(slug) {
  skipNextProductHistoryPush = true;
  return showDetail(slug);
}

function relatedProductMarkup(product) {
  const sourceTags = new Set((Array.isArray(product.tags) ? product.tags : []).map(tag => String(tag).trim().toLowerCase()).filter(Boolean));
  const sourceFamily = String(product.attributes?.olfactoryFamily || "").trim().toLowerCase();
  const candidates = currentCatalogProducts
    .filter(item => item && item.slug && item.slug !== product.slug)
    .map(item => {
      const attrs = item.attributes || {};
      const itemTags = (Array.isArray(item.tags) ? item.tags : []).map(tag => String(tag).trim().toLowerCase()).filter(Boolean);
      const sameCategory = Boolean(
        (product.catalogCategoryId && item.catalogCategoryId && product.catalogCategoryId === item.catalogCategoryId) ||
        (product.categoryName && item.categoryName && product.categoryName === item.categoryName)
      );
      const sameFamily = Boolean(sourceFamily && String(attrs.olfactoryFamily || "").trim().toLowerCase() === sourceFamily);
      const sharedTags = itemTags.filter(tag => sourceTags.has(tag)).length;
      const score = (sameFamily ? 3 : 0) + (sameCategory ? 2 : 0) + sharedTags;
      return { item, score };
    })
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || String(a.item.name).localeCompare(String(b.item.name)))
    .slice(0, 4);
  if (!candidates.length) return "";
  return '<section class="related-products" aria-labelledby="related-products-title">' +
    '<div class="related-products-heading"><p class="eyebrow">SELECCIÓN JB</p><h2 id="related-products-title">También puede interesarte</h2></div>' +
    '<div class="related-product-grid">' + candidates.map(({ item }) => {
      const cover = (item.images || []).map(publicImageUrl).find(Boolean);
      const image = cover
        ? '<img src="' + escapeHtml(cover) + '" alt="" width="480" height="480" loading="lazy">'
        : '<span class="related-product-placeholder" aria-hidden="true">JB</span>';
      return '<button class="related-product-card" type="button" data-related-product="' + escapeHtml(item.slug) + '">' +
        '<span class="related-product-image">' + image + '</span>' +
        '<span class="related-product-copy"><strong>' + escapeHtml(item.name) + '</strong><span>' + escapeHtml(priceText(item)) + '</span></span>' +
      '</button>';
    }).join("") + '</div></section>';
}

async function showDetail(slug) {
  const productSlug = String(slug ?? "").trim();
  if (!productSlug) return;
  const page = $("#product-page");
  const catalogue = $("#storefront-main");
  if (!page || !catalogue) return;
  const pageWasAlreadyOpen = !page.hidden;
  if (!pageWasAlreadyOpen) productPageReturnScrollY = window.scrollY;
  const syncHistory = !skipNextProductHistoryPush;
  skipNextProductHistoryPush = false;
  state.productSlug = productSlug;
  if (syncHistory) {
    history.pushState(
      { ...history.state, jbCatalogState: true, jbProductPage: true },
      "",
      buildShopifyCatalogUrl(location.href, state),
    );
  }
  catalogue.hidden = true;
  catalogue.setAttribute("aria-hidden", "true");
  page.hidden = false;
  document.body.classList.add("is-product-page");
  window.scrollTo({ top: 0, behavior: "auto" });
  try {
    const data = await request("/api/catalog/" + encodeURIComponent(productSlug) + "?locale=es");
    const product = data.product;
    const productAttributes = product.attributes || {};
    const inspiration = getInspirationLabel(productAttributes);
    const availability = getAvailabilityPresentation(product.availability);
    const inquiryMessage = buildProductInquiryMessage({
      name: product.name,
      price: priceText(product),
      availability: product.availability,
    });
    const noteGroups = [
      ["topNotes", "Salida"],
      ["heartNotes", "Corazón"],
      ["baseNotes", "Fondo"],
    ].map(([key, label]) => ({
      label,
      value: typeof productAttributes[key] === "string" ? productAttributes[key].trim() : "",
    })).filter(item => item.value);
    const attributes = Object.entries(productAttributes).filter(([key, value]) =>
      value !== null && value !== "" && !Array.isArray(value) &&
      !["classification","commercialFamily","inspiredBy","inspiredBrand"].includes(key) &&
      !["topNotes","heartNotes","baseNotes"].includes(key));
    const contacts = Array.isArray(product.contacts) ? product.contacts : [];
    const tags = Array.isArray(product.tags)
      ? product.tags.map(tag => String(tag ?? "").trim()).filter(Boolean).slice(0, 8)
      : [];
    const tagMarkup = tags.length
      ? '<div class="product-detail-tags" aria-label="Etiquetas del producto">' +
        tags.map(tag => '<span>' + escapeHtml(tag) + '</span>').join("") + '</div>'
      : "";
    const images = (product.images || []).map(publicImageUrl).filter(Boolean);
    const gallery = images.length
      ? '<div class="detail-gallery">' +
        '<figure class="detail-gallery-main detail-image-frame"><img id="product-main-image" data-product-image-frame src="' + escapeHtml(images[0]) + '" alt="' + escapeHtml(product.name + " · foto 1") + '" width="1200" height="1200" fetchpriority="high"></figure>' +
        (images.length > 1
          ? '<div class="detail-gallery-thumbnails" role="group" aria-label="Fotografías de ' + escapeHtml(product.name) + '">' +
            images.map((src, index) => '<button class="detail-gallery-thumb' + (index === 0 ? ' is-active' : '') + '" type="button" data-product-image-index="' + index + '" aria-label="Ver foto ' + (index + 1) + '" aria-pressed="' + (index === 0 ? 'true' : 'false') + '"><img src="' + escapeHtml(src) + '" alt="" width="180" height="180" loading="lazy"></button>').join("") +
          '</div>' : "") +
      '</div>'
      : '<div class="detail-gallery detail-gallery-empty" role="img" aria-label="Fotografía del perfume no disponible"><span>PERFUMERÍA JB</span></div>';
    const notesMarkup = noteGroups.length
      ? '<section class="product-olfactory-notes" aria-labelledby="product-notes-title"><h2 id="product-notes-title">Notas olfativas</h2><div class="product-olfactory-note-grid">' +
        noteGroups.map(item => '<div class="product-olfactory-note"><span>' + item.label + '</span><p>' + escapeHtml(item.value) + '</p></div>').join("") +
      '</div></section>'
      : "";
    const relatedMarkup = relatedProductMarkup(product);
    $("#product-detail").innerHTML =
      '<div class="product-detail-layout">' +
        '<div class="product-detail-media">' + gallery + '</div>' +
        '<section class="product-detail-summary" aria-label="Información del perfume">' +
          '<p class="eyebrow">' + escapeHtml(product.categoryName || "Fragancia") + '</p>' +
          '<h1 id="product-page-title" class="detail-title">' + escapeHtml(product.name) + '</h1>' +
          (product.attributes?.commercialFamily ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(productAttributes.commercialFamily) + '</p>' : "") +
          (inspiration ? '<p class="product-inspiration detail-product-inspiration">' + escapeHtml(inspiration) + '</p>' : "") +
          '<p class="product-availability product-detail-availability" data-availability="' + availability.key + '">' + availability.label + '</p>' +
          '<p class="product-detail-price">' + escapeHtml(priceText(product)) + '</p>' +
          (product.description ? '<p class="product-detail-description">' + escapeHtml(product.description) + '</p>' : "") +
          tagMarkup + notesMarkup +
          (attributes.length
            ? '<dl class="detail-attributes">' + attributes.map(([key, value]) =>
              '<div><dt>' + escapeHtml(PRODUCT_ATTRIBUTE_LABELS[key] || key.replace(/[A-Z]/gu, c => " " + c).replace(/^./u, c => c.toUpperCase())) + '</dt><dd>' + escapeHtml(value) + '</dd></div>'
            ).join("") + '</dl>'
            : "") +
          '<div class="product-detail-actions">' +
            '<button id="add-product-to-order" class="button button-dark" type="button" ' + (availability.key === "out-of-stock" ? "disabled" : "") + '>' + (availability.key === "out-of-stock" ? "Agotado" : "Añadir al pedido") + '</button>' +
            '<button id="product-advisor-action" class="button button-outline" type="button">Solicitar asesoría</button>' +
            '<button id="copy-product-link" class="button button-outline" type="button">Copiar enlace</button>' +
            '<button id="share-product-link" class="button button-dark" type="button">Compartir producto</button>' +
            contacts.map(contact => safeWhatsAppContactUrl(contact, inquiryMessage)).filter(Boolean).map(url =>
              '<a class="button button-light" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>'
            ).join("") +
          '</div>' +
          '<p id="product-share-status" class="product-share-status" role="status" aria-live="polite"></p>' +
        '</section>' +
      '</div>' + relatedMarkup;
    $("#add-product-to-order")?.addEventListener("click", () => catalogCommercialUi.addProduct(product));
    $("#product-advisor-action")?.addEventListener("click", openAdvisorDialog);
    $("#copy-product-link")?.addEventListener("click", async () => {
      const url = buildShopifyProductShareUrl(location.href, product.slug);
      const copied = await copyShareText(url);
      const status = $("#product-share-status");
      if (status) status.textContent = copied ? "Enlace del producto copiado." : "No se pudo copiar el enlace.";
    });
    $("#share-product-link")?.addEventListener("click", () => void shareProduct(product.slug, product.name));
    $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(button => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.productImageIndex);
        const image = $("#product-main-image");
        if (!Number.isInteger(index) || !images[index] || !image) return;
        image.src = images[index];
        image.alt = product.name + " · foto " + (index + 1);
        $("#product-detail").querySelectorAll("[data-product-image-index]").forEach(thumb => {
          const active = thumb === button;
          thumb.classList.toggle("is-active", active);
          thumb.setAttribute("aria-pressed", active ? "true" : "false");
        });
        frameProductImages($("#product-detail"));
      });
    });
    $("#product-detail").querySelectorAll("[data-related-product]").forEach(button => {
      button.addEventListener("click", () => void showDetail(button.dataset.relatedProduct));
    });
    frameProductImages($("#product-detail"));
  } catch (error) {
    const detail = $("#product-detail");
    if (detail) detail.innerHTML = '<p class="product-detail-error" role="alert">' + escapeHtml(error.message || "No se pudo cargar el producto.") + '</p>';
  }
}

const CATALOG_SEARCH_DEBOUNCE_MS = 280;
let searchDebounceTimer = null;
function loadCatalogImmediately() {
  if (searchDebounceTimer !== null) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
  return loadCatalog();
}
$("#search").addEventListener("input", event => {
  state.query = event.target.value.trim();
  state.page = 1;
  syncCatalogUrl();
  catalogAbortController?.abort();
  if (searchDebounceTimer !== null) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    searchDebounceTimer = null;
    void loadCatalog();
  }, CATALOG_SEARCH_DEBOUNCE_MS);
});
$("#category-filter")?.addEventListener("change", event => {
  state.category = event.target.value;
  state.segment = "";
  state.collection = state.category ? "category:" + state.category : "";
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#segment-filter")?.addEventListener("change", event => {
  state.segment = event.target.value;
  state.collection = state.segment || (state.category ? "category:" + state.category : "");
  state.page = 1;
  syncCatalogUrl({ push: true });
  void loadCatalogImmediately();
});
$("#previous-page").addEventListener("click", () => {
  if (state.page > 1) {
    state.page--;
    syncCatalogUrl({ push: true });
    void loadCatalogImmediately();
  }
});
$("#next-page").addEventListener("click", () => {
  if (state.page < state.pages) {
    state.page++;
    syncCatalogUrl({ push: true });
    void loadCatalogImmediately();
  }
});
$("#back-to-catalog").addEventListener("click", closeProductDetail);
catalogCommercialUi.initialize();
window.addEventListener("popstate", () => {
  const previous = {
    page: state.page,
    query: state.query,
    category: state.category,
    segment: state.segment,
    collection: state.collection,
  };
  const next = routeStateFromLocation();
  const catalogRouteChanged = hasShopifyCatalogRouteChanged(previous, next);
  if (!next.productSlug) {
    hideProductPage();
  }
  if (!catalogRouteChanged) {
    if (next.productSlug) return showProductFromCurrentRoute(next.productSlug);
    return;
  }
  void loadCatalog().then(() => {
    if (next.productSlug) return showProductFromCurrentRoute(next.productSlug);
  });
});
$("#search").value = state.query;
$("#year").textContent = new Date().getFullYear();
renderCatalogSkeletons();
void loadCatalog().then(() => {
  if (state.productSlug) return showProductFromCurrentRoute(state.productSlug);
});

let advisorModulePromise = null;
function loadAdvisorModule() {
  advisorModulePromise ||= import("./advisor-ui.js?v=20261117-lazy-advisor-v1")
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
