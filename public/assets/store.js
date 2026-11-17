import { getInspirationLabel } from "./catalog-options.js?v=20261116-catalog-complete-v1";
const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = location.hostname.endsWith(".github.io") && !apiBaseUrl;
const state = { page: 1, query: "", category: "", segment: "", pages: 1 };
const CATALOG_SEARCH_DEBOUNCE_MS = 280;
let catalogRequestSequence = 0;
let catalogAbortController = null;
let catalogSearchTimer = null;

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
      ? '<div class="product-visual has-image"><img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(product.name) + '" loading="lazy" decoding="async"><span>' + escapeHtml(product.categoryName || "Perfumería JB") + '</span></div>'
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
  select.innerHTML = '<option value="">Todos los tipos</option>' + options.map(item =>
    `<option value="${escapeHtml(item.id)}">${escapeHtml(item.label)}${Number(item.count) > 0 ? " (" + Number(item.count) + ")" : ""}</option>`
  ).join("");
  select.value = state.segment;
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
    renderProducts(data.products || []);
    renderCategories(data.categories || []);
    renderSegments(data.segments || []);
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
function loadCatalogImmediately() {
  if (catalogSearchTimer !== null) {
    clearTimeout(catalogSearchTimer);
    catalogSearchTimer = null;
  }
  return loadCatalog();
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
      ? '<div class="detail-gallery">' + images.map((src,index) => '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(product.name + " · foto " + (index + 1)) + '" loading="lazy" decoding="async">').join("") + '</div>'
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
$("#search").addEventListener("input", event => {
  const query = event.target.value.trim();
  if (query === state.query) return;
  state.query = query;
  state.page = 1;
  catalogAbortController?.abort();
  if (catalogSearchTimer !== null) clearTimeout(catalogSearchTimer);
  catalogSearchTimer = setTimeout(() => {
    catalogSearchTimer = null;
    void loadCatalog();
  }, CATALOG_SEARCH_DEBOUNCE_MS);
});
$("#category-filter")?.addEventListener("change", event => {
  state.category = event.target.value;
  state.segment = "";
  state.page = 1;
  loadCatalogImmediately();
});
$("#segment-filter")?.addEventListener("change", event => {
  state.segment = event.target.value;
  state.page = 1;
  loadCatalogImmediately();
});
$("#previous-page").addEventListener("click", () => { if (state.page > 1) { state.page--; loadCatalogImmediately(); } });
$("#next-page").addEventListener("click", () => { if (state.page < state.pages) { state.page++; loadCatalogImmediately(); } });
$("#close-dialog").addEventListener("click", () => $("#product-dialog").close());
$("#product-dialog").addEventListener("click", event => { if (event.target === $("#product-dialog")) $("#product-dialog").close(); });
$("#year").textContent = new Date().getFullYear();
loadCatalog();

function renderAdvisorResult(advice) {
  const container = $("#advisor-results");
  if (!container) return;
  const decision = advice.decision || "no_eligible_match";
  const heading = decision === "matched" ? "Tu mejor coincidencia"
    : decision === "tie" ? "Encontramos opciones muy parecidas"
    : decision === "needs_product_type_clarification" ? "Afinemos el formato"
    : decision === "needs_classification_clarification" ? "Aclaremos la clasificación"
    : decision === "no_catalog_candidates" ? "No encontramos productos con esos filtros"
    : decision === "needs_clarification" ? "Necesitamos un poco más de información"
    : "Alternativas revisadas";
  const intro = advice.explanation?.text || "No hay datos suficientes para una recomendación firme.";
  const cards = (advice.candidates || []).map(candidate => {
    const image = (candidate.images || []).map(publicImageUrl).find(Boolean);
    const imageMarkup = image
      ? '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(candidate.name) + '" loading="lazy" decoding="async">'
      : '<div class="advisor-product-placeholder" aria-hidden="true">JB</div>';
    const classification = [candidate.classification, candidate.commercialFamily].filter(Boolean).join(" · ");
    const inspirationReference = candidate.classification === "Inspiración" && candidate.inspiredBy
      ? '<p class="advisor-inspiration-reference">Inspirado en ' + escapeHtml(candidate.inspiredBy) +
        (candidate.inspiredBrand ? ' · ' + escapeHtml(candidate.inspiredBrand) : '') + '</p>' : "";
    const match = candidate.eligibility === "eligible" && Number.isFinite(candidate.score)
      ? '<span class="advisor-match">' + escapeHtml(candidate.score.toFixed(1)) + '% de compatibilidad</span>'
      : '<span class="advisor-format-note">Datos insuficientes para confirmar coincidencia.</span>';
    const reasons = (candidate.reasons || []).slice(0, 3).map(reason =>
      '<li>' + escapeHtml(reason) + '</li>').join("");
    return '<article class="advisor-product-card"><div class="advisor-product-image">' + imageMarkup + '</div><div class="advisor-product-copy">' +
      '<p class="advisor-product-meta">' + escapeHtml(candidate.categoryName || "Perfumería JB") + '</p>' +
      '<h3>' + escapeHtml(candidate.name) + '</h3>' +
      (classification ? '<p class="advisor-product-classification">' + escapeHtml(classification) + '</p>' : "") +
      inspirationReference +
      '<p class="advisor-product-price">' + escapeHtml(priceText(candidate)) + '</p>' + match +
      (reasons ? '<ul class="advisor-reasons">' + reasons + '</ul>' : "") +
      '<button class="text-link" type="button" data-advisor-product="' + escapeHtml(candidate.slug || "") + '">Ver ficha del producto ↗</button>' +
      '</div></article>';
  }).join("");
  container.innerHTML = '<div class="advisor-result-heading"><div><p class="eyebrow">RESULTADO DEL ASESOR</p><h3>' +
    escapeHtml(heading) + '</h3><p>' + escapeHtml(intro) + '</p></div></div>' +
    (advice.availableFormats?.length ? '<p class="advisor-format-note">Formatos encontrados: ' + escapeHtml(advice.availableFormats.join(", ")) + '.</p>' : "") +
    (cards ? '<div class="advisor-product-grid">' + cards + '</div>' : "") +
    '<p class="advisor-disclaimer">' + escapeHtml(advice.explanation?.disclaimer || "La compatibilidad depende de la información registrada; no es una garantía de rendimiento.") + '</p>';
  container.querySelectorAll("[data-advisor-product]").forEach(button => {
    if (button.dataset.advisorProduct) button.addEventListener("click", () => {
      const dialog = $("#advisor-dialog");
      if (dialog?.open) dialog.close();
      showDetail(button.dataset.advisorProduct);
    });
    else button.disabled = true;
  });
}
async function submitFragranceAdvisor(event) {
  event.preventDefault();
  const input = $("#advisor-message");
  const button = $("#advisor-submit");
  const status = $("#advisor-status");
  const submitLabel = button.textContent;
  if (!input.value.trim()) return;
  button.disabled = true;
  button.textContent = "Analizando catálogo…";
  status.textContent = "Revisando fragancias publicadas y sus características.";
  $("#advisor-results").innerHTML = "";
  try {
    const advice = await postRequest("advisor/fragrance", { message: input.value.trim() });
    renderAdvisorResult(advice);
    status.textContent = "Análisis completado.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = submitLabel;
  }
}
$("#advisor-form")?.addEventListener("submit", submitFragranceAdvisor);

function openAdvisorDialog() {
  const dialog = $("#advisor-dialog");
  if (!dialog) return;
  if (!dialog.open) dialog.showModal();
  $("#advisor-message")?.focus({ preventScroll: true });
}
function closeAdvisorDialog() {
  const dialog = $("#advisor-dialog");
  if (dialog?.open) dialog.close();
}
document.querySelectorAll("[data-open-advisor]").forEach(button => {
  button.addEventListener("click", openAdvisorDialog);
});
$("#advisor-fab")?.addEventListener("click", openAdvisorDialog);
$("#close-advisor-dialog")?.addEventListener("click", closeAdvisorDialog);
$("#advisor-dialog")?.addEventListener("click", event => {
  if (event.target === $("#advisor-dialog")) closeAdvisorDialog();
});

function prefillAdvisorFromSharedLink() {
  const productName = new URLSearchParams(location.search).get("asesoria");
  const input = $("#advisor-message");
  if (!productName || !input) return;
  input.value = "Me interesa " + productName +
    ". ¿Podés orientarme sobre esta fragancia y ayudarme a saber si combina con mis gustos?";
  openAdvisorDialog();
}
prefillAdvisorFromSharedLink();

