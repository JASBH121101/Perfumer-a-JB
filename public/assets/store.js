import { getInspirationLabel } from "./catalog-options.js?v=20261116-catalog-complete-v1";
import { frameProductImages } from "./product-image-framing-ui.js?v=20261202-image-framing-gallery-v1";
import { buildProductInquiryMessage, getAvailabilityPresentation } from "./catalog-sharing.mjs?v=20261203-treinta-catalog-v1";
import { buildCatalogOrderWhatsAppUrl } from "./catalog-commercial.mjs?v=20261203-commercial-order-block5-v1";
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
let publicContacts = [];
let orderCart = [];

function syncCatalogUrl({ push = false } = {}) {
  const target = buildShopifyCatalogUrl(location.href, state);
  const method = push ? "pushState" : "replaceState";
  history[method](
    { ...history.state, jbCatalogState: true, jbProductModal: false },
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
function getPrimaryPublicWhatsAppContact() {
  const candidates = (Array.isArray(publicContacts) ? publicContacts : [])
    .filter(contact => contact && (contact.showPublic ?? contact.show_public) !== false)
    .map(contact => ({
      ...contact,
      digits: String(contact.phone || "").replace(/\D/gu, ""),
      primary: Boolean(contact.isPrimary ?? contact.is_primary),
    }))
    .filter(contact => contact.digits.length >= 8 && contact.digits.length <= 15)
    .sort((a, b) => Number(b.primary) - Number(a.primary));
  return candidates[0] || null;
}

function renderOrderCart() {
  const host = $("#order-cart-items");
  const count = orderCart.reduce((sum, item) => sum + item.quantity, 0);
  const openButton = $("#open-order-dialog");
  const sendButton = $("#send-order-whatsapp");
  const clearButton = $("#clear-order-cart");
  if (openButton) openButton.textContent = "Mi pedido (" + count + ")";
  if (clearButton) clearButton.hidden = orderCart.length === 0;
  if (!host) return;
  if (!orderCart.length) {
    host.innerHTML = '<p class="order-cart-empty">Todavía no agregaste fragancias. Abrí un producto y seleccioná “Añadir al pedido”.</p>';
    if (sendButton) sendButton.hidden = true;
    return;
  }
  host.innerHTML = orderCart.map(item => {
    const availability = getAvailabilityPresentation(item.availability);
    return '<article class="order-cart-row">' +
      '<div class="order-cart-copy"><strong>' + escapeHtml(item.name) + '</strong>' +
      '<span>' + escapeHtml(item.price) + ' · ' + escapeHtml(availability.label) + '</span></div>' +
      '<label class="order-cart-quantity">Cantidad<input type="number" min="1" max="20" step="1" inputmode="numeric" value="' + item.quantity + '" data-order-quantity="' + escapeHtml(item.slug) + '"></label>' +
      '<button class="order-cart-remove" type="button" data-remove-order-item="' + escapeHtml(item.slug) + '">Quitar</button>' +
      '</article>';
  }).join("");

  const contact = getPrimaryPublicWhatsAppContact();
  if (sendButton) {
    if (contact) {
      const url = buildCatalogOrderWhatsAppUrl(contact.phone, orderCart, {
        catalogUrl: location.origin + location.pathname,
      });
      sendButton.href = url;
      sendButton.hidden = false;
    } else {
      sendButton.hidden = true;
    }
  }
}

function openOrderDialog() {
  renderOrderCart();
  const dialog = $("#order-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function addProductToOrder(product) {
  const availability = getAvailabilityPresentation(product?.availability);
  if (availability.key === "out-of-stock") {
    const status = $("#catalog-commercial-status");
    if (status) status.textContent = "Este producto aparece agotado y no se puede agregar al pedido.";
    return;
  }
  const slug = String(product?.slug ?? "").trim();
  const name = String(product?.name ?? "").trim();
  if (!slug || !name) return;
  const existing = orderCart.find(item => item.slug === slug);
  if (existing) {
    if (existing.quantity >= 20) {
      const status = $("#catalog-commercial-status");
      if (status) status.textContent = "El máximo por producto es 20 unidades.";
      return;
    }
    existing.quantity += 1;
  } else {
    if (orderCart.length >= 20) {
      const status = $("#catalog-commercial-status");
      if (status) status.textContent = "El pedido admite hasta 20 productos diferentes.";
      return;
    }
    orderCart.push({
      slug,
      name,
      price: priceText(product),
      availability: product.availability,
      quantity: 1,
      url: buildShopifyProductShareUrl(location.href, slug),
    });
  }
  renderOrderCart();
  const productDialog = $("#product-dialog");
  if (productDialog?.open) {
    productDialog.close();
    const url = new URL(location.href);
    url.searchParams.delete("producto");
    state.productSlug = "";
    history.replaceState({ ...history.state, jbProductModal: false }, "", url);
  }
  openOrderDialog();
  const status = $("#catalog-commercial-status");
  if (status) status.textContent = name + " se agregó a tu pedido.";
}

async function openPublicCatalogPdf() {
  const status = $("#catalog-commercial-status");
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    if (status) status.textContent = "El navegador bloqueó la vista previa. Permití ventanas emergentes para generar el PDF.";
    return;
  }
  printWindow.document.open();
  printWindow.document.write('<!doctype html><html lang="es"><meta charset="utf-8"><title>Preparando catálogo</title><body style="font:16px Arial,sans-serif;padding:24px">Preparando el catálogo de Perfumería JB…</body></html>');
  printWindow.document.close();
  if (status) status.textContent = "Preparando catálogo PDF…";
  try {
    const firstPage = await request("/api/catalog?page=1&locale=es");
    const pageCount = Number(firstPage.pages || 1);
    if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > 100) {
      throw new Error("El catálogo supera el límite de páginas admitido para generar el PDF.");
    }
    const products = [...(firstPage.products || [])];
    const categoriesById = new Map((firstPage.categories || []).map(item => [String(item.id), item]));
    const contacts = Array.isArray(firstPage.contacts) ? firstPage.contacts : [];
    for (let page = 2; page <= pageCount; page += 1) {
      const data = await request("/api/catalog?page=" + page + "&locale=es");
      products.push(...(Array.isArray(data.products) ? data.products : []));
      for (const category of data.categories || []) categoriesById.set(String(category.id), category);
    }
    const { buildCatalogPdfHtml, filterCatalogProductsForPdf } =
      await import("./catalog-pdf.js?v=20261203-shared-publication-v1");
    const categories = [...categoriesById.values()];
    const visibleProducts = filterCatalogProductsForPdf(products, categories, {
      availability: "both",
      classification: "all",
      productType: "all",
      categoryId: "all",
    });
    if (!visibleProducts.length) throw new Error("Todavía no hay productos publicados para incluir en el catálogo.");
    const logoUrl = new URL("/assets/logo-perfumeria-jb.svg", location.origin).href;
    const coverImageUrl = new URL("/assets/pdf-cover-jb.avif", location.origin).href;
    const html = buildCatalogPdfHtml({
      products: visibleProducts,
      allProducts: visibleProducts,
      categories,
      contacts,
      imageUrl: publicImageUrl,
      logoUrl,
      coverImageUrl,
      publicUrl: location.origin + location.pathname,
      dateLabel: new Date().toLocaleDateString("es-NI", {
        year: "numeric", month: "long", day: "numeric",
      }),
      filterDescription: "Catálogo público · Productos publicados",
    });
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    const printButton = printWindow.document.getElementById("print-catalog");
    if (printButton) {
      printButton.disabled = true;
      printButton.addEventListener("click", () => {
        if (printButton.disabled) return;
        printWindow.focus();
        printWindow.print();
      });
    }
    printWindow.document.getElementById("close-catalog")?.addEventListener("click", () => printWindow.close());
    const images = [...printWindow.document.images];
    await Promise.all(images.map(async image => {
      try {
        if (typeof image.decode === "function") {
          await Promise.race([
            image.decode(),
            new Promise(resolve => window.setTimeout(resolve, 7000)),
          ]);
        }
      } catch { /* Failed images are replaced with the existing PDF placeholder below. */ }
      if (!image.naturalWidth) {
        if (image.dataset.cover) image.closest(".pdf-cover")?.remove();
        else if (image.dataset.logo || image.dataset.watermark) image.remove();
        else {
          const fallback = printWindow.document.createElement("div");
          fallback.className = "product-placeholder";
          fallback.textContent = "JB";
          image.replaceWith(fallback);
        }
      }
    }));
    if (printButton) printButton.disabled = false;
    printWindow.focus();
    if (status) status.textContent = visibleProducts.length + " productos preparados. En la vista previa elegí “Imprimir / Guardar PDF”.";
  } catch (error) {
    printWindow.close();
    if (status) status.textContent = error instanceof Error ? error.message : "No se pudo generar el catálogo PDF.";
  }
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
    renderProducts(data.products || []);
    renderCategories(data.categories || []);
    renderSegments(data.segments || []);
    renderCollectionNavigation(data.collections || []);
    scheduleAdvisorFabObstructionCheck();
    publicContacts = Array.isArray(data.contacts) ? data.contacts : [];
    renderContacts(publicContacts);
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

function closeProductDetail() {
  const dialog = $("#product-dialog");
  if (!dialog?.open) return;
  if (history.state?.jbProductModal === true) {
    history.back();
    return;
  }
  const url = new URL(location.href);
  url.searchParams.delete("producto");
  history.replaceState({ ...history.state, jbProductModal: false }, "", url);
  state.productSlug = "";
  dialog.close();
}

let skipNextProductHistoryPush = false;

function showProductFromCurrentRoute(slug) {
  skipNextProductHistoryPush = true;
  return showDetail(slug);
}

async function showDetail(slug) {
  const productSlug = String(slug ?? "").trim();
  if (!productSlug) return;
  const syncHistory = !skipNextProductHistoryPush;
  skipNextProductHistoryPush = false;
  state.productSlug = productSlug;
  if (syncHistory) {
    history.pushState(
      { ...history.state, jbCatalogState: true, jbProductModal: true },
      "",
      buildShopifyCatalogUrl(location.href, state),
    );
  }
  try {
    const data = await request("/api/catalog/" + encodeURIComponent(productSlug) + "?locale=es");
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
    const tags = Array.isArray(product.tags)
      ? product.tags.map(tag => String(tag ?? "").trim()).filter(Boolean).slice(0, 8)
      : [];
    const tagMarkup = tags.length
      ? '<div class="product-detail-tags" aria-label="Etiquetas del producto">' +
        tags.map(tag => '<span>' + escapeHtml(tag) + '</span>').join("") + '</div>'
      : "";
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
      ${tagMarkup}
      <div class="detail-attributes">${attributes.map(([key,value]) => `<div><b>${escapeHtml(PRODUCT_ATTRIBUTE_LABELS[key] || key.replace(/[A-Z]/gu, c => " "+c).replace(/^./u,c=>c.toUpperCase()))}</b>${escapeHtml(value)}</div>`).join("")}</div>
      <div class="product-detail-actions">
        <button id="add-product-to-order" class="button button-dark" type="button" \${availability.key === "out-of-stock" ? "disabled" : ""}>\${availability.key === "out-of-stock" ? "Agotado" : "Añadir al pedido"}</button>
        <button id="copy-product-link" class="button button-outline" type="button">Copiar enlace</button>
        <button id="share-product-link" class="button button-dark" type="button">Compartir producto</button>
        ${contacts.map(contact => safeWhatsAppContactUrl(contact, inquiryMessage)).filter(Boolean).map(url => `<a class="button button-light" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>`).join("")}
      </div>
      <p id="product-share-status" class="product-share-status" role="status" aria-live="polite"></p>`;
    $("#product-dialog").showModal();
    $("#add-product-to-order")?.addEventListener("click", () => addProductToOrder(product));
    $("#copy-product-link")?.addEventListener("click", async () => {
      const url = buildShopifyProductShareUrl(location.href, product.slug);
      const copied = await copyShareText(url);
      const status = $("#product-share-status");
      if (status) status.textContent = copied ? "Enlace del producto copiado." : "No se pudo copiar el enlace.";
    });
    $("#share-product-link")?.addEventListener("click", () => {
      void shareProduct(product.slug, product.name);
    });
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
$("#close-dialog").addEventListener("click", closeProductDetail);
$("#open-order-dialog")?.addEventListener("click", openOrderDialog);
$("#catalog-pdf-download")?.addEventListener("click", () => { void openPublicCatalogPdf(); });
$("#close-order-dialog")?.addEventListener("click", () => $("#order-dialog")?.close());
$("#order-dialog")?.addEventListener("click", event => {
  if (event.target === $("#order-dialog")) $("#order-dialog").close();
});
$("#clear-order-cart")?.addEventListener("click", () => {
  orderCart = [];
  renderOrderCart();
  const status = $("#catalog-commercial-status");
  if (status) status.textContent = "Pedido vacío.";
});
$("#order-cart-items")?.addEventListener("click", event => {
  const button = event.target.closest("[data-remove-order-item]");
  if (!button) return;
  orderCart = orderCart.filter(item => item.slug !== button.dataset.removeOrderItem);
  renderOrderCart();
});
$("#order-cart-items")?.addEventListener("change", event => {
  const input = event.target.closest("[data-order-quantity]");
  if (!input) return;
  const item = orderCart.find(entry => entry.slug === input.dataset.orderQuantity);
  const quantity = Number(input.value);
  if (!item) return;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
    input.value = String(item.quantity);
    return;
  }
  item.quantity = quantity;
  renderOrderCart();
});
$("#product-dialog").addEventListener("click", event => {
  if (event.target === $("#product-dialog")) closeProductDetail();
});
$("#product-dialog").addEventListener("cancel", event => {
  event.preventDefault();
  closeProductDetail();
});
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
    const dialog = $("#product-dialog");
    if (dialog?.open) dialog.close();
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
