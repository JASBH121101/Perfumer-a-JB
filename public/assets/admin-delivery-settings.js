import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const apiBase = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const apiRoot = apiBase ? new URL(apiBase.endsWith("/") ? apiBase : apiBase + "/") : null;
let zones = [];
let carriers = [];
let bound = false;
let loadPromise = null;
let loadSequence = 0;
let selectedQuoteZoneId = "";
let selectedQuoteCarrierId = "";

const el = (tag, text = "", className = "") => {
  const item = document.createElement(tag);
  if (className) item.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  item.textContent = String(text ?? "");
  return item;
};
async function request(path, options = {}) {
  if (!apiRoot) throw new Error("La API segura no está configurada en este entorno.");
  const token = readAdminSessionToken();
  const response = await fetch(new URL(String(path).replace(/^\/api\//u, ""), apiRoot), {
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
function setMessage(text, tone = "") {
  const target = $("#delivery-settings-message");
  if (target) { target.textContent = String(text || ""); target.dataset.tone = tone; }
}
function formZone(data, active) {
  const rates = [];
  const nio = String(data.get("nioRate") || "").trim();
  const usd = String(data.get("usdRate") || "").trim();
  if (nio !== "") rates.push({ currencyCode: "NIO", amountMinor: Number(nio) });
  if (usd !== "") rates.push({ currencyCode: "USD", amountMinor: Number(usd) });
  return {
    name: String(data.get("name") || "").trim(),
    coverage: String(data.get("coverage") || "").split(",").map(value => value.trim()).filter(Boolean),
    rates, notes: String(data.get("notes") || "").trim(), active,
  };
}
function formCarrier(data, active) {
  const min = String(data.get("estimatedMinDays") || "").trim();
  const max = String(data.get("estimatedMaxDays") || "").trim();
  return {
    name: String(data.get("name") || "").trim(),
    estimatedMinDays: min === "" ? null : Number(min),
    estimatedMaxDays: max === "" ? null : Number(max),
    notes: String(data.get("notes") || "").trim(), active,
  };
}
function actionButton(label, kind, action, id) {
  const button = el("button", label, "button button-secondary");
  button.type = "button";
  button.dataset[kind + "Action"] = action;
  button.dataset[kind + "Id"] = id;
  return button;
}
function refreshQuoteSelectors() {
  const form = document.querySelector("#delivery-quote-form");
  const zoneSelect = form?.querySelector('[name="zoneId"]');
  const carrierSelect = form?.querySelector('[name="carrierId"]');
  const rebuild = (select, placeholder, items, labelFor, rememberedValue, remember) => {
    if (!select) return;
    const previous = select.value || rememberedValue || "";
    // Keep an in-progress choice across settings refreshes and order-detail rerenders.
    // An empty response may be transient while the two settings endpoints refresh.
    if (previous && items.length === 0) return;
    const options = [document.createElement("option"), ...items.map(item => document.createElement("option"))];
    options[0].value = "";
    options[0].textContent = placeholder;
    for (let index = 0; index < items.length; index += 1) {
      options[index + 1].value = items[index].id;
      options[index + 1].textContent = labelFor(items[index]);
    }
    select.replaceChildren(...options);
    if (items.some(item => item.id === previous)) {
      select.value = previous;
      select.dataset.userSelection = "true";
      remember(previous);
    } else if (!previous) {
      select.value = "";
    }
  };
  rebuild(zoneSelect, "Seleccionar zona", zones.filter(item => item.active),
    zone => zone.name + " · " + zone.coverage.join(", "), selectedQuoteZoneId,
    value => { selectedQuoteZoneId = value; });
  rebuild(carrierSelect, "Sin operador asignado", carriers.filter(item => item.active),
    carrier => carrier.name, selectedQuoteCarrierId,
    value => { selectedQuoteCarrierId = value; });
}
function render() {
  const zoneHost = $("#delivery-zone-list");
  const carrierHost = $("#delivery-carrier-list");
  if (zoneHost) {
    zoneHost.replaceChildren();
    if (!zones.length) zoneHost.append(el("p", "Todavía no hay zonas registradas.", "muted"));
    for (const zone of zones) {
      const row = el("article", "", "delivery-setting-item");
      row.append(el("strong", zone.name));
      row.append(el("small", (zone.active ? "Activa" : "Inactiva") + " · " + zone.coverage.join(", ")));
      row.append(el("small", (zone.rates || []).map(rate => rate.currencyCode + ": " + rate.amountMinor + " unidades menores").join(" · ") || "Sin tarifas"));
      row.append(actionButton("Editar", "zone", "edit", zone.id), actionButton(zone.active ? "Desactivar" : "Activar", "zone", "toggle", zone.id));
      zoneHost.append(row);
    }
  }
  if (carrierHost) {
    carrierHost.replaceChildren();
    if (!carriers.length) carrierHost.append(el("p", "Todavía no hay operadores registrados.", "muted"));
    for (const carrier of carriers) {
      const row = el("article", "", "delivery-setting-item");
      const eta = carrier.estimatedMinDays == null ? "Plazo no configurado" : carrier.estimatedMinDays + "–" + carrier.estimatedMaxDays + " día(s)";
      row.append(el("strong", carrier.name), el("small", (carrier.active ? "Activo" : "Inactivo") + " · " + eta));
      row.append(actionButton("Editar", "carrier", "edit", carrier.id), actionButton(carrier.active ? "Desactivar" : "Activar", "carrier", "toggle", carrier.id));
      carrierHost.append(row);
    }
  }
  refreshQuoteSelectors();
}
async function load({ force = false } = {}) {
  if (loadPromise && !force) return loadPromise;
  const sequence = ++loadSequence;
  const operation = (async () => {
    try {
      const [zoneResult, carrierResult] = await Promise.all([
        request("/api/admin/delivery-zones"),
        request("/api/admin/delivery-carriers"),
      ]);
      const nextZones = Array.isArray(zoneResult.zones) ? zoneResult.zones : [];
      const nextCarriers = Array.isArray(carrierResult.carriers) ? carrierResult.carriers : [];
      // Multiple Admin panels can request a refresh at once. Only the newest
      // response may replace the in-memory settings and mounted quote selectors.
      if (sequence === loadSequence) {
        zones = nextZones;
        carriers = nextCarriers;
        render();
      }
      return { zones: nextZones, carriers: nextCarriers };
    } catch (error) {
      if (sequence === loadSequence) {
        setMessage(error?.message || "No se pudo cargar la configuración de entregas.", "error");
      }
      return null;
    }
  })();
  loadPromise = operation;
  try {
    return await operation;
  } finally {
    if (loadPromise === operation) loadPromise = null;
  }
}
function fillZone(zone) {
  const form = $("#delivery-zone-form");
  if (!form) return;
  form.dataset.editId = zone.id;
  form.dataset.editActive = String(zone.active);
  form.elements.namedItem("name").value = zone.name;
  form.elements.namedItem("coverage").value = zone.coverage.join(", ");
  form.elements.namedItem("nioRate").value = zone.rates.find(rate => rate.currencyCode === "NIO")?.amountMinor ?? "";
  form.elements.namedItem("usdRate").value = zone.rates.find(rate => rate.currencyCode === "USD")?.amountMinor ?? "";
  form.elements.namedItem("notes").value = zone.notes || "";
  setMessage("Editando la zona " + zone.name + ".", "info");
}
function fillCarrier(carrier) {
  const form = $("#delivery-carrier-form");
  if (!form) return;
  form.dataset.editId = carrier.id;
  form.dataset.editActive = String(carrier.active);
  form.elements.namedItem("name").value = carrier.name;
  form.elements.namedItem("estimatedMinDays").value = carrier.estimatedMinDays ?? "";
  form.elements.namedItem("estimatedMaxDays").value = carrier.estimatedMaxDays ?? "";
  form.elements.namedItem("notes").value = carrier.notes || "";
  setMessage("Editando el operador " + carrier.name + ".", "info");
}
async function save(kind, form) {
  const data = new FormData(form);
  const id = form.dataset.editId || "";
  const active = id ? form.dataset.editActive === "true" : true;
  const base = kind === "zone" ? "/api/admin/delivery-zones" : "/api/admin/delivery-carriers";
  const payload = kind === "zone" ? formZone(data, active) : formCarrier(data, active);
  await request(id ? base + "/" + encodeURIComponent(id) : base, {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
  delete form.dataset.editId;
  delete form.dataset.editActive;
  form.reset();
  setMessage((id ? (kind === "zone" ? "Zona" : "Operador") + " actualizado." : (kind === "zone" ? "Zona" : "Operador") + " guardado.") , "success");
  await load({ force: true });
}
async function toggle(kind, item) {
  const base = kind === "zone" ? "/api/admin/delivery-zones/" : "/api/admin/delivery-carriers/";
  await request(base + encodeURIComponent(item.id), {
    method: "PATCH",
    body: JSON.stringify({ ...item, active: !item.active }),
  });
  setMessage((kind === "zone" ? "Zona" : "Operador") + (item.active ? " desactivado." : " activado."), "success");
  await load({ force: true });
}
function bind() {
  if (bound) return;
  bound = true;
  document.addEventListener("change", event => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || !select.form || select.form.id !== "delivery-quote-form") return;
    if (select.name === "zoneId") selectedQuoteZoneId = select.value;
    if (select.name === "carrierId") selectedQuoteCarrierId = select.value;
  });
  for (const [kind, selector] of [["zone", "#delivery-zone-form"], ["carrier", "#delivery-carrier-form"]]) {
    const form = $(selector);
    form?.addEventListener("submit", async event => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      try { await save(kind, form); }
      catch (error) { setMessage(error?.message || "No se pudo guardar la configuración.", "error"); }
      finally { if (button) button.disabled = false; }
    });
    form?.addEventListener("reset", () => {
      delete form.dataset.editId;
      delete form.dataset.editActive;
    });
  }
  $("#delivery-zone-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-zone-action]");
    if (!button) return;
    const zone = zones.find(item => item.id === button.dataset.zoneId);
    if (!zone) return;
    try { if (button.dataset.zoneAction === "edit") fillZone(zone); else await toggle("zone", zone); }
    catch (error) { setMessage(error?.message || "No se pudo actualizar la zona.", "error"); }
  });
  $("#delivery-carrier-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-carrier-action]");
    if (!button) return;
    const carrier = carriers.find(item => item.id === button.dataset.carrierId);
    if (!carrier) return;
    try { if (button.dataset.carrierAction === "edit") fillCarrier(carrier); else await toggle("carrier", carrier); }
    catch (error) { setMessage(error?.message || "No se pudo actualizar el operador.", "error"); }
  });
  $("#delivery-settings")?.addEventListener("toggle", event => { if (event.target.open) load(); });
}
export const deliverySettings = {
  get zones() { return zones; },
  get carriers() { return carriers; },
  load,
  refreshQuoteSelectors,
  bind,
};
