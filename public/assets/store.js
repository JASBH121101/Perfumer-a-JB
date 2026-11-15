import { getInspirationLabel } from "./catalog-options.js?v=20261115-olfactory-profile-v1";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = location.hostname.endsWith(".github.io") && !apiBaseUrl;
const state = { page: 1, query: "", category: "", pages: 1 };
const money = (amount, currency) => new Intl.NumberFormat("es-NI", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
async function request(url) {
  if (API_NOT_CONFIGURED) throw new Error("Vista GitHub Pages: falta enlazar la API segura para consultar el catálogo real. Neon/R2 se conectarán mediante el backend.");
  const route = String(url).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
  const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "No se pudo cargar el catálogo.");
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
function renderProducts(products) {
  const grid = $("#product-grid");
  if (!products.length) {
    grid.innerHTML = '<div class="empty-state">No encontramos productos con esos filtros.</div>';
    return;
  }
  grid.innerHTML = products.map(product => {
    const inspiration = getInspirationLabel(product.attributes || {});
    const cover = (product.images || []).map(publicImageUrl).find(Boolean);
    const visual = cover
      ? '<div class="product-visual has-image"><img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(product.name) + '" loading="lazy"><span>' + escapeHtml(product.categoryName || "Perfumería JB") + '</span></div>'
      : '<div class="product-visual"><span>' + escapeHtml(product.categoryName || "Perfumería JB") + '</span></div>';
    return `
      <article class="product-card">
        <button class="product-open" data-product="${escapeHtml(product.slug)}" aria-label="Ver ${escapeHtml(product.name)}" style="display:block;width:100%;padding:0;border:0;background:none;text-align:left">
          ${visual}
          <div class="product-info">
            <div class="product-category">${escapeHtml(product.attributes?.brand || product.productType || "Fragancia")}</div>
            <h3>${escapeHtml(product.name)}</h3>
            ${inspiration ? '<p class="product-inspiration">'+escapeHtml(inspiration)+'</p>' : ""}
            <p>${escapeHtml(product.description || product.attributes?.olfactoryNotes || "Descubre los detalles de esta fragancia.")}</p>
            <div class="product-bottom"><span class="product-price">${escapeHtml(priceText(product))}</span><span class="text-link">Ver detalles ↗</span></div>
          </div>
        </button>
      </article>`;
  }).join("");
  grid.querySelectorAll("[data-product]").forEach(button => button.addEventListener("click", () => showDetail(button.dataset.product)));
}
function renderCategories(categories) {
  const select = $("#category-filter");
  const current = state.category;
  select.innerHTML = '<option value="">Todas las categorías</option>' + categories.map(item => `<option value="${escapeHtml(item.slug)}">${escapeHtml(item.name)}</option>`).join("");
  select.value = current;
}
async function loadCatalog() {
  $("#catalog-status").textContent = "Cargando catálogo…";
  const params = new URLSearchParams({ page: String(state.page), locale: "es" });
  if (state.query) params.set("q", state.query);
  if (state.category) params.set("category", state.category);
  try {
    const data = await request("/api/catalog?" + params);
    renderProducts(data.products || []);
    renderCategories(data.categories || []);
    renderContacts(data.contacts || []);
    state.pages = data.pages || 1;
    $("#catalog-count").textContent = (data.total || 0) + " productos";
    $("#page-label").textContent = "Página " + (data.page || 1) + " de " + state.pages;
    $("#previous-page").disabled = state.page <= 1;
    $("#next-page").disabled = state.page >= state.pages;
    $("#catalog-status").textContent = "";
  } catch (error) {
    $("#product-grid").innerHTML = "";
    $("#catalog-status").textContent = error.message + " El backend todavía debe conectarse para mostrar el catálogo.";
    $("#catalog-count").textContent = "Catálogo no disponible";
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
    const attributes = Object.entries(product.attributes || {}).filter(([key,value]) =>
      value !== null && value !== "" && !Array.isArray(value) &&
      !["classification","commercialFamily","inspiredBy","inspiredBrand"].includes(key));
    const contacts = product.contacts || [];
    const images = (product.images || []).map(image => publicImageUrl(image)).filter(Boolean);
    const gallery = images.length
      ? '<div class="detail-gallery">' + images.map((src,index) => '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(product.name + " · foto " + (index + 1)) + '" loading="lazy">').join("") + '</div>'
      : '<div class="detail-art"></div>';
    $("#product-detail").innerHTML = `
      ${gallery}<p class="eyebrow">${escapeHtml(product.categoryName)}</p>
      <h2 class="detail-title">${escapeHtml(product.name)}</h2>
      ${product.attributes?.commercialFamily ? '<p class="product-inspiration detail-product-inspiration">'+escapeHtml(product.attributes.commercialFamily)+'</p>' : ""}
      ${inspiration ? '<p class="product-inspiration detail-product-inspiration">'+escapeHtml(inspiration)+'</p>' : ""}
      <p class="muted">${escapeHtml(product.description)}</p>
      <div class="detail-prices">${(product.prices || []).map(item => `<strong>${escapeHtml(money(item.amount,item.currency))}</strong>`).join("")}</div>
      <div class="detail-attributes">${attributes.map(([key,value]) => `<div><b>${escapeHtml(PRODUCT_ATTRIBUTE_LABELS[key] || key.replace(/[A-Z]/gu, c => " "+c).replace(/^./u,c=>c.toUpperCase()))}</b>${escapeHtml(value)}</div>`).join("")}</div>
      <div style="margin-top:25px;display:flex;gap:10px;flex-wrap:wrap">${contacts.map(contact => `<a class="button button-dark" href="${escapeHtml(contact.url)}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>`).join("")}</div>`;
    $("#product-dialog").showModal();
  } catch (error) {
    $("#catalog-status").textContent = error.message;
  }
}
$("#search").addEventListener("input", event => { state.query = event.target.value.trim(); state.page = 1; loadCatalog(); });
$("#category-filter").addEventListener("change", event => { state.category = event.target.value; state.page = 1; loadCatalog(); });
$("#previous-page").addEventListener("click", () => { if (state.page > 1) { state.page--; loadCatalog(); } });
$("#next-page").addEventListener("click", () => { if (state.page < state.pages) { state.page++; loadCatalog(); } });
$("#close-dialog").addEventListener("click", () => $("#product-dialog").close());
$("#product-dialog").addEventListener("click", event => { if (event.target === $("#product-dialog")) $("#product-dialog").close(); });
$("#year").textContent = new Date().getFullYear();
loadCatalog();