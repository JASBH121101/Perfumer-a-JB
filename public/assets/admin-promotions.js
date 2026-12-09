import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const panel = document.querySelector('[data-operation-view="promotions"]');
const form = document.querySelector("#promotion-form");
const list = document.querySelector("#promotion-list");
const message = document.querySelector("#promotion-form-message");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
let loaded = false;
let saving = false;

function setMessage(value, error = false) {
  if (!message) return;
  message.textContent = String(value || "");
  message.dataset.tone = error ? "error" : "success";
}
function localDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = part => String(part).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
    "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
}
function toIso(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const date = new Date(text);
  if (!Number.isFinite(date.getTime())) throw new Error("La fecha de vigencia no es válida.");
  return date.toISOString();
}
function optionalInteger(value, label, min, max) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const number = Number(text);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(label + " debe ser un número entero entre " + min + " y " + max + ".");
  }
  return number;
}
function idList(value) {
  return [...new Set(String(value || "").split(/[\n,;]+/u).map(item => item.trim()).filter(Boolean))];
}
async function api(path, options = {}) {
  const token = readAdminSessionToken();
  if (!token) throw new Error("Iniciá sesión para administrar promociones.");
  const response = await fetch(new URL(String(path).replace(/^\/api\//u, ""), API_ROOT), {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: "Bearer " + token,
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "No se pudo completar la operación.");
  return result;
}
function resetForm() {
  if (!form) return;
  form.reset();
  form.elements.id.value = "";
  form.elements.discountType.value = "percentage";
  form.elements.discountPercent.value = "10";
  form.elements.isActive.checked = false;
  syncDiscountFields();
  setMessage("Nueva promoción. Guardala como borrador o activala.");
}
function syncDiscountFields() {
  if (!form) return;
  const fixed = form.elements.discountType.value === "fixed";
  for (const selector of ["[data-promotion-percent-field]"]) {
    const node = form.querySelector(selector);
    if (node) node.hidden = fixed;
  }
  for (const selector of ["[data-promotion-fixed-field]", "[data-promotion-currency-field]", "[data-promotion-minimum-field]"]) {
    const node = form.querySelector(selector);
    if (node) node.hidden = !fixed;
  }
}
function fillForm(promotion) {
  form.elements.id.value = promotion.id || "";
  form.elements.code.value = promotion.code || "";
  form.elements.description.value = promotion.description || "";
  form.elements.discountType.value = promotion.discountType || "percentage";
  form.elements.discountPercent.value = promotion.discountBasisPoints == null ? "" : String(promotion.discountBasisPoints / 100);
  form.elements.discountAmount.value = promotion.discountAmountMinor == null ? "" :
    String(promotion.discountAmountMinor / (10 ** Number(promotion.minorUnit ?? 2)));
  form.elements.currencyCode.value = promotion.currencyCode || "NIO";
  form.elements.minimumSubtotal.value = String(Number(promotion.minimumSubtotalMinor || 0) / (10 ** Number(promotion.minorUnit ?? 2)));
  form.elements.startsAt.value = localDateTime(promotion.startsAt);
  form.elements.endsAt.value = localDateTime(promotion.endsAt);
  form.elements.usageLimit.value = promotion.usageLimit == null ? "" : String(promotion.usageLimit);
  form.elements.perCustomerLimit.value = promotion.perCustomerLimit == null ? "" : String(promotion.perCustomerLimit);
  form.elements.productIds.value = (promotion.productIds || []).join("\n");
  form.elements.categoryIds.value = (promotion.categoryIds || []).join("\n");
  form.elements.isActive.checked = promotion.isActive === true;
  syncDiscountFields();
  setMessage("Editando " + promotion.code + ". Guardá para aplicar los cambios.");
}
function renderPromotions(promotions) {
  list.replaceChildren();
  if (!promotions.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Todavía no hay promociones registradas.";
    list.append(empty);
    return;
  }
  for (const promotion of promotions) {
    const card = document.createElement("article");
    card.className = "promotion-item";
    const copy = document.createElement("div");
    copy.className = "promotion-item-copy";
    const title = document.createElement("strong");
    title.textContent = promotion.code + " · " + (promotion.isActive ? "Activa" : "Inactiva");
    const description = document.createElement("small");
    const value = promotion.discountType === "percentage"
      ? (Number(promotion.discountBasisPoints || 0) / 100) + "%"
      : new Intl.NumberFormat("es-NI", { style: "currency", currency: promotion.currencyCode || "NIO" })
          .format(Number(promotion.discountAmountMinor || 0) / (10 ** Number(promotion.minorUnit ?? 2)));
    description.textContent = value + " de descuento · Usos " + promotion.usageCount +
      (promotion.usageLimit == null ? "" : "/" + promotion.usageLimit) +
      (promotion.perCustomerLimit == null ? "" : " · " + promotion.perCustomerLimit + " por cliente") +
      (promotion.description ? " · " + promotion.description : "");
    const scope = document.createElement("small");
    scope.textContent = (promotion.productIds?.length || promotion.categoryIds?.length)
      ? "Aplicación limitada a productos o categorías configurados."
      : "Aplicable a todos los productos elegibles.";
    copy.append(title, description, scope);
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "button button-outline";
    edit.textContent = "Editar";
    edit.addEventListener("click", () => fillForm(promotion));
    card.append(copy, edit);
    list.append(card);
  }
}
async function loadPromotions() {
  if (!panel || !list) return;
  const refresh = panel.querySelector("#promotion-refresh");
  if (refresh) refresh.disabled = true;
  try {
    const result = await api("/api/admin/promotions");
    renderPromotions(Array.isArray(result.promotions) ? result.promotions : []);
    loaded = true;
  } catch (error) {
    list.textContent = error.message || "No se pudieron cargar las promociones.";
  } finally {
    if (refresh) refresh.disabled = false;
  }
}
form?.addEventListener("submit", async event => {
  event.preventDefault();
  if (saving) return;
  const data = new FormData(form);
  const fixed = data.get("discountType") === "fixed";
  let payload;
  try {
    payload = {
      code: String(data.get("code") || "").trim().toUpperCase(),
      description: String(data.get("description") || "").trim(),
      discountType: fixed ? "fixed" : "percentage",
      ...(fixed ? {
        discountAmount: Number(data.get("discountAmount")),
        currencyCode: String(data.get("currencyCode") || "NIO"),
        minimumSubtotalMajor: String(data.get("minimumSubtotal") || "").trim()
          ? Number(data.get("minimumSubtotal")) : 0,
      } : { discountPercent: Number(data.get("discountPercent")) }),
      startsAt: toIso(data.get("startsAt")),
      endsAt: toIso(data.get("endsAt")),
      usageLimit: optionalInteger(data.get("usageLimit"), "El límite total", 1, 1000000),
      perCustomerLimit: optionalInteger(data.get("perCustomerLimit"), "El límite por cliente", 1, 1000),
      productIds: idList(data.get("productIds")),
      categoryIds: idList(data.get("categoryIds")),
      isActive: data.get("isActive") === "on",
    };
    if (!payload.code) throw new Error("Ingresá el código de la promoción.");
    if (payload.productIds.length > 100 || payload.categoryIds.length > 100) throw new Error("El alcance admite hasta 100 IDs por tipo.");
  } catch (error) {
    setMessage(error.message || "Revisá los datos de la promoción.", true);
    return;
  }
  const id = String(data.get("id") || "").trim();
  saving = true;
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    const result = await api(id ? "/api/admin/promotions/" + encodeURIComponent(id) : "/api/admin/promotions", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
    setMessage("Promoción " + (result.promotion?.code || payload.code) + " guardada.");
    resetForm();
    await loadPromotions();
  } catch (error) {
    setMessage(error.message || "No se pudo guardar la promoción.", true);
  } finally {
    saving = false;
    if (button) button.disabled = false;
  }
});
form?.elements.discountType?.addEventListener("change", syncDiscountFields);
panel?.querySelector("#promotion-new")?.addEventListener("click", resetForm);
panel?.querySelector("#promotion-refresh")?.addEventListener("click", loadPromotions);
panel?.addEventListener("focusin", () => {
  if (!loaded) void loadPromotions();
}, { once: true });
document.querySelector('[data-operation-open="promotions"]')?.addEventListener("click", () => {
  void loadPromotions();
});
if (panel && !panel.hidden && document.querySelector("#dashboard")?.dataset.activeModule === "credits") void loadPromotions();
