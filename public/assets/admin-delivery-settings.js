import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !API_BASE_URL;
let deliveryZones = [];
let deliveryCarriers = [];
let bound = false;

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}
async function adminApi(path, options = {}) {
  if (API_NOT_CONFIGURED) throw new Error("La API segura no está configurada en este entorno.");
  const endpoint = new URL(String(path).replace(/^\/api\//u, ""), API_ROOT);
  const token = readAdminSessionToken();
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "La operación no pudo completarse.");
  return result;
}
function setMessage(message, tone = "") {
  const target = $("#delivery-settings-message");
  if (!target) return;
  target.textContent = String(message || "");
  target.dataset.tone = tone;
}
function ratesFromForm(data) {
  const rates = [];
  const nio = String(data.get("nioRate") || "").trim();
  const usd = String(data.get("usdRate") || "").trim();
  if (nio !== "") rates.push({ currencyCode: "NIO", amountMinor: Number(nio) });
  if (usd !== "") rates.push({ currencyCode: "USD", amountMinor: Number(usd) });
  return rates;
}
function zonePayload(data, active = true) {
  return {
    name: String(data.get("name") || "").trim(),
    coverage: String(data.get("coverage") || "").split(",").map(value => value.trim()).filter(Boolean),
    rates: ratesFromForm(data),
    notes: String(data.get("notes") || "").trim(),
    active,
  };
}
function carrierPayload(data, active = true) {
  const min = String(data.get("estimatedMinDays") || "").trim();
  const max = String(data.get("estimatedMaxDays") || "").trim();
  return {
    name: String(data.get("name") || "").trim(),
    estimatedMinDays: min === "" ? null : Number(min),
    estimatedMaxDays: max === "" ? null : Number(max),
    notes: String(data.get("notes") || "").trim(),
    active,
  };
}
function appendAction(container, label, action, id, type) {
  const button = node("button", "button button-secondary", label);
  button.type = "button";
  button.dataset[type + "Action"] = action;
  button.dataset[type + "Id"] = id;
  container.append(button);
}
function renderSettings() {
  const zoneHost = $("#delivery-zone-list");
  const carrierHost = $("#delivery-carrier-list");
  if (zoneHost) {
    zoneHost.replaceChildren();
    if (!deliveryZones.length) zoneHost.append(node("p", "muted", "Todavía no hay zonas registradas."));
    for (const zone of deliveryZones) {
      const row = node("article", "delivery-setting-item");
      const rates = (zone.rates || []).map(rate => rate.currencyCode + ": " + rate.amountMinor + " unidades menores").join(" · ") || "Sin tarifas";
      row.append(node("strong", "", zone.name),
        node("small", "", (zone.active ? "Activa" : "Inactiva") + " · " + zone.coverage.join(", ")),
        node("small", "", rates));
      appendAction(row, "Editar", "edit", zone.id, "zone");
      appendAction(row, zone.active ? "Desactivar" : "Activar", "toggle", zone.id, "zone");
      zoneHost.append(row);
    }
  }
  if (carrierHost) {
    carrierHost.replaceChildren();
    if (!deliveryCarriers.length) carrierHost.append(node("p", "muted", "Todavía no hay operadores registrados."));
    for (const carrier of deliveryCarriers) {
      const row = node("article", "delivery-setting-item");
      const eta = carrier.estimatedMinDays == null ? "Plazo no configurado" :
        carrier.estimatedMinDays + "–" + carrier.estimatedMaxDays + " día(s)";
      row.append(node("strong", "", carrier.name), node("small", "", (carrier.active ? "Activo" : "Inactivo") + " · " + eta));
      appendAction(row, "Editar", "edit", carrier.id, "carrier");
      appendAction(row, carrier.active ? "Desactivar" : "Activar", "toggle", carrier.id, "carrier");
      carrierHost.append(row);
    }
  }
}
async function load() {
  try {
    const [zones, carriers] = await Promise.all([
      adminApi("/api/admin/delivery-zones"),
      adminApi("/api/admin/delivery-carriers"),
    ]);
    deliveryZones = Array.isArray(zones.zones) ? zones.zones : [];
    deliveryCarriers = Array.isArray(carriers.carriers) ? carriers.carriers : [];
    renderSettings();
  } catch (error) {
    setMessage(error?.message || "No se pudo cargar la configuración de entregas.", "error");
  }
}
function beginZoneEdit(zone) {
  const form = $("#delivery-zone-form");
  if (!form) return;
  form.dataset.editId = zone.id;
  form.elements.namedItem("name").value = zone.name;
  form.elements.namedItem("coverage").value = zone.coverage.join(", ");
  form.elements.namedItem("nioRate").value = zone.rates.find(rate => rate.currencyCode === "NIO")?.amountMinor ?? "";
  form.elements.namedItem("usdRate").value = zone.rates.find(rate => rate.currencyCode === "USD")?.amountMinor ?? "";
  form.elements.namedItem("notes").value = zone.notes || "";
  setMessage("Editando la zona " + zone.name + ". Guardá los cambios o limpiá el formulario para cancelar.", "info");
}
function beginCarrierEdit(carrier) {
  const form = $("#delivery-carrier-form");
  if (!form) return;
  form.dataset.editId = carrier.id;
  form.elements.namedItem("name").value = carrier.name;
  form.elements.namedItem("estimatedMinDays").value = carrier.estimatedMinDays ?? "";
  form.elements.namedItem("estimatedMaxDays").value = carrier.estimatedMaxDays ?? "";
  form.elements.namedItem("notes").value = carrier.notes || "";
  setMessage("Editando el operador " + carrier.name + ".", "info");
}
async function saveZone(form) {
  const data = new FormData(form);
  const id = form.dataset.editId || "";
  const payload = zonePayload(data, true);
  await adminApi(id ? "/api/admin/delivery-zones/" + encodeURIComponent(id) : "/api/admin/delivery-zones", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
  delete form.dataset.editId;
  form.reset();
  setMessage(id ? "Zona actualizada correctamente." : "Zona guardada correctamente.", "success");
  await load();
}
async function saveCarrier(form) {
  const data = new FormData(form);
  const id = form.dataset.editId || "";
  const payload = carrierPayload(data, true);
  await adminApi(id ? "/api/admin/delivery-carriers/" + encodeURIComponent(id) : "/api/admin/delivery-carriers", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
  delete form.dataset.editId;
  form.reset();
  setMessage(id ? "Operador actualizado correctamente." : "Operador guardado correctamente.", "success");
  await load();
}
async function toggleZone(zone) {
  await adminApi("/api/admin/delivery-zones/" + encodeURIComponent(zone.id), {
    method: "PATCH",
    body: JSON.stringify({ ...zone, active: !zone.active }),
  });
  setMessage("Estado de la zona actualizado.", "success");
  await load();
}
async function toggleCarrier(carrier) {
  await adminApi("/api/admin/delivery-carriers/" + encodeURIComponent(carrier.id), {
    method: "PATCH",
    body: JSON.stringify({ ...carrier, active: !carrier.active }),
  });
  setMessage("Estado del operador actualizado.", "success");
  await load();
}
function bind() {
  if (bound) return;
  bound = true;
  $("#delivery-zone-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try { await saveZone(form); }
    catch (error) { setMessage(error?.message || "No se pudo guardar la zona.", "error"); }
    finally { if (button) button.disabled = false; }
  });
  $("#delivery-carrier-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try { await saveCarrier(form); }
    catch (error) { setMessage(error?.message || "No se pudo guardar el operador.", "error"); }
    finally { if (button) button.disabled = false; }
  });
  $("#delivery-zone-form")?.addEventListener("reset", event => { delete event.target.dataset.editId; });
  $("#delivery-carrier-form")?.addEventListener("reset", event => { delete event.target.dataset.editId; });
  $("#delivery-zone-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-zone-action]");
    if (!button) return;
    const zone = deliveryZones.find(item => item.id === button.dataset.zoneId);
    if (!zone) return;
    try {
      if (button.dataset.zoneAction === "edit") beginZoneEdit(zone);
      else await toggleZone(zone);
    } catch (error) { setMessage(error?.message || "No se pudo actualizar la zona.", "error"); }
  });
  $("#delivery-carrier-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-carrier-action]");
    if (!button) return;
    const carrier = deliveryCarriers.find(item => item.id === button.dataset.carrierId);
    if (!carrier) return;
    try {
      if (button.dataset.carrierAction === "edit") beginCarrierEdit(carrier);
      else await toggleCarrier(carrier);
    } catch (error) { setMessage(error?.message || "No se pudo actualizar el operador.", "error"); }
  });
  $("#delivery-settings")?.addEventListener("toggle", event => {
    if (event.target.open) load();
  });
}
export const deliverySettings = {
  get zones() { return deliveryZones; },
  get carriers() { return deliveryCarriers; },
  load,
  bind,
};
