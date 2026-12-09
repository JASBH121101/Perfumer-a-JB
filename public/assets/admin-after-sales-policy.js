import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const form = document.querySelector("#after-sales-policy-form");
const dashboard = document.querySelector("#dashboard");
const message = document.querySelector("#after-sales-policy-message");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
let loading = false;
let policyPermissionChecked = false;
let canManagePolicy = false;

function setMessage(value, error = false) {
  if (!message) return;
  message.textContent = String(value || "");
  message.dataset.tone = error ? "error" : "success";
}
async function adminApi(path, options = {}) {
  const token = readAdminSessionToken();
  if (!token) throw new Error("Iniciá sesión para administrar la política posventa.");
  const endpoint = new URL(String(path).replace(/^\/api\//u, ""), API_ROOT);
  const response = await fetch(endpoint, {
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
  if (!response.ok) {
    const error = new Error(result.message || "No se pudo guardar la política posventa.");
    error.status = response.status;
    throw error;
  }
  return result;
}
function setForm(policy = {}) {
  if (!form) return;
  for (const key of ["returnWindowDays", "returnTerms", "exchangeWindowDays", "exchangeTerms",
    "warrantyWindowDays", "warrantyTerms", "contactInstructions"]) {
    form.elements[key].value = policy[key] == null ? "" : String(policy[key]);
  }
  form.elements.isPublished.checked = policy.isPublished === true;
}
async function loadPolicy() {
  if (!form || loading) return;
  loading = true;
  try {
    if (!policyPermissionChecked) {
      const session = await adminApi("/api/auth/me");
      canManagePolicy = session.user?.isOwner === true ||
        (Array.isArray(session.user?.permissions) && session.user.permissions.includes("settings.read"));
      policyPermissionChecked = true;
    }
    const settings = document.querySelector("#after-sales-policy-settings");
    if (!canManagePolicy) {
      if (settings) settings.hidden = true;
      return;
    }
    const result = await adminApi("/api/admin/after-sales-policy");
    setForm(result.policy || {});
    setMessage(result.policy?.isPublished ? "Política publicada en la tienda." : "Política guardada como borrador.");
  } catch (error) {
    setMessage(error?.message || "No se pudo cargar la política posventa.", true);
  } finally {
    loading = false;
  }
}
function optionalDays(value, label) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const days = Number(raw);
  if (!Number.isSafeInteger(days) || days < 1 || days > 365) {
    throw new Error(label + " debe estar entre 1 y 365 días.");
  }
  return days;
}
form?.addEventListener("submit", async event => {
  event.preventDefault();
  const data = new FormData(form);
  const body = {
    returnWindowDays: optionalDays(data.get("returnWindowDays"), "El plazo de devolución"),
    returnTerms: String(data.get("returnTerms") || "").trim(),
    exchangeWindowDays: optionalDays(data.get("exchangeWindowDays"), "El plazo de cambios"),
    exchangeTerms: String(data.get("exchangeTerms") || "").trim(),
    warrantyWindowDays: optionalDays(data.get("warrantyWindowDays"), "El plazo de garantía"),
    warrantyTerms: String(data.get("warrantyTerms") || "").trim(),
    contactInstructions: String(data.get("contactInstructions") || "").trim(),
    isPublished: data.get("isPublished") === "on",
  };
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    const result = await adminApi("/api/admin/after-sales-policy", {
      method: "PUT",
      body: JSON.stringify(body),
    });
    setForm(result.policy || body);
    setMessage(body.isPublished ? "Política publicada y disponible en la tienda." : "Borrador posventa guardado.");
  } catch (error) {
    setMessage(error?.message || "No se pudo guardar la política posventa.", true);
  } finally {
    if (button) button.disabled = false;
  }
});
dashboard?.addEventListener("jb:admin-session-ready", () => {
  if (dashboard.dataset.activeModule === "orders") void loadPolicy();
});
dashboard?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "orders") void loadPolicy();
});
if (dashboard?.dataset.activeModule === "orders" && !dashboard.hidden) void loadPolicy();
