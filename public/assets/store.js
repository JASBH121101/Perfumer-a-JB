import { getInspirationLabel } from "./catalog-options.js?v=20261116-catalog-complete-v1";
import { frameProductImages } from "./product-image-framing-ui.js?v=20261202-image-framing-gallery-v1";
import { buildProductInquiryMessage, getAvailabilityPresentation } from "./catalog-sharing.mjs?v=20261203-treinta-catalog-v1";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !apiBaseUrl;
const state = { page: 1, query: "", category: "", segment: "", pages: 1 };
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
    renderProducts(data.products || []);
    renderCategories(data.categories || []);
    renderSegments(data.segments || []);
    scheduleAdvisorFabObstructionCheck();
    renderContacts(data.contacts || []);
    state.pages = data.pages || 1;
    state.page = data.page || 1;
    $("#catalog-count").textContent = (data.total || 0) + " productos";
    $("#page-label").textContent = "Página " + state.page + " de " + state.pages;
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= state.pages;
    $("#catalog-status").textContent = "";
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
async function showDetail(slug) {
  try {
    const data = await request("/api/catalog/" + encodeURIComponent(slug) + "?locale=es");
    const product = data.product;
    const inspiration = getInspirationLabel(product.attributes || {});
    const availability = getAvailabilityPresentation(product.availability);
    const inquiryMessage = buildProductInquiryMessage({
      name: product.name,
      price: priceText(product),
      availability: product.availability,
    });
    const attributes = Object.entries(product.attributes || {}).filter(([key,value]) =>
      value !== null && value !== "" && !Array.isArray(value) &&
      !["classification","commercialFamily","inspiredBy","inspiredBrand"].includes(key));
    const contacts = product.contacts || [];
    const images = (product.images || []).map(image => publicImageUrl(image)).filter(Boolean);
    const gallery = images.length
      ? '<div class="detail-gallery">' + images.map((src,index) => '<div class="detail-image-frame"><img data-product-image-frame src="' + escapeHtml(src) + '" alt="' + escapeHtml(product.name + " · foto " + (index + 1)) + '" width="1000" height="1000" loading="lazy"></div>').join("") + '</div>'
      : '<div class="detail-art"></div>';
    $("#product-detail").innerHTML = `
      ${gallery}<p class="eyebrow">${escapeHtml(product.categoryName)}</p>
      <h2 class="detail-title">${escapeHtml(product.name)}</h2>
      ${product.attributes?.commercialFamily ? '<p class="product-inspiration detail-product-inspiration">'+escapeHtml(product.attributes.commercialFamily)+'</p>' : ""}
      ${inspiration ? '<p class="product-inspiration detail-product-inspiration">'+escapeHtml(inspiration)+'</p>' : ""}
      <p class="product-availability product-detail-availability" data-availability="${availability.key}">${availability.label}</p>
      <p class="muted">${escapeHtml(product.description)}</p>
      <div class="detail-prices">${(product.prices || []).map(item => `<strong>${escapeHtml(money(item.amount,item.currency))}</strong>`).join("")}</div>
      <div class="detail-attributes">${attributes.map(([key,value]) => `<div><b>${escapeHtml(PRODUCT_ATTRIBUTE_LABELS[key] || key.replace(/[A-Z]/gu, c => " "+c).replace(/^./u,c=>c.toUpperCase()))}</b>${escapeHtml(value)}</div>`).join("")}</div>
      <div style="margin-top:25px;display:flex;gap:10px;flex-wrap:wrap">${contacts.map(contact => safeWhatsAppContactUrl(contact, inquiryMessage)).filter(Boolean).map(url => `<a class="button button-dark" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>`).join("")}</div>`;
    $("#product-dialog").showModal();
    frameProductImages($("#product-detail"));
  } catch (error) {
    $("#catalog-status").textContent = error.message;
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
  state.page = 1;
  void loadCatalogImmediately();
});
$("#segment-filter")?.addEventListener("change", event => {
  state.segment = event.target.value;
  state.page = 1;
  void loadCatalogImmediately();
});
$("#previous-page").addEventListener("click", () => { if (state.page > 1) { state.page--; void loadCatalogImmediately(); } });
$("#next-page").addEventListener("click", () => { if (state.page < state.pages) { state.page++; void loadCatalogImmediately(); } });
$("#close-dialog").addEventListener("click", () => $("#product-dialog").close());
$("#product-dialog").addEventListener("click", event => { if (event.target === $("#product-dialog")) $("#product-dialog").close(); });
$("#year").textContent = new Date().getFullYear();
renderCatalogSkeletons();
void loadCatalog();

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
