import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";
import { deliverySettings } from "./admin-delivery-settings.js?v=20261226-delivery-settings-v8";
import { setDayFirstDateInputValue, readDayFirstDateInputValue } from "./admin-date-format.js?v=20261204-date-segments-v1";

const $ = selector => document.querySelector(selector);
const dashboard = $("#dashboard");
const panel = $("#admin-panel-orders");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !API_BASE_URL;

const STATUS_LABELS = Object.freeze({
  received: "Recibido",
  reviewing: "En revisión",
  awaiting_customer_acceptance: "Pendiente de confirmación",
  accepted: "Aceptado",
  preparing: "En preparación",
  in_transit: "En camino",
  delivered: "Entregado",
  completed: "Completado",
  cancelled: "Cancelado",
  rejected: "Rechazado",
});
const RESERVATION_LABELS = Object.freeze({
  active: "Activa",
  committed: "Comprometida",
  released: "Liberada",
  expired: "Vencida",
  return_pending: "Devolución pendiente",
  restocked: "Reposición verificada",
});
const TRANSITIONS = Object.freeze({
  received: ["reviewing", "cancelled", "rejected"],
  reviewing: ["awaiting_customer_acceptance", "cancelled", "rejected"],
  awaiting_customer_acceptance: ["accepted", "cancelled", "rejected"],
  accepted: ["preparing", "cancelled"],
  preparing: ["in_transit", "delivered", "cancelled"],
  in_transit: ["delivered", "cancelled"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
});

let currentOrderId = null;
let currentOrder = null;
let currentReservation = null;
let currentDelivery = null;
let currentPayments = null;
let orders = [];
let loading = false;
let orderLoadSequence = 0;

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.classList.add(...String(className).split(/\s+/u).filter(Boolean));
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}
function setMessage(message, tone = "") {
  const target = $("#public-orders-message");
  if (!target) return;
  target.textContent = String(message || "");
  target.dataset.tone = tone;
}
function formatDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-NI", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
function formatMoney(minor, currencyCode = "NIO", minorUnit = 2) {
  const amount = Number(minor) / (10 ** Math.max(0, Math.min(4, Number(minorUnit) || 0)));
  if (!Number.isFinite(amount)) return "—";
  const formatted = amount.toLocaleString("es-NI", { minimumFractionDigits: minorUnit, maximumFractionDigits: minorUnit });
  if (currencyCode === "NIO") return "C$" + formatted;
  if (currencyCode === "USD") return "$" + formatted;
  try {
    return new Intl.NumberFormat("es-NI", { style: "currency", currency: currencyCode }).format(amount);
  } catch {
    return currencyCode + " " + formatted;
  }
}
const PENDING_ADMIN_ORDER_STATUSES = new Set(["received", "reviewing"]);
let pendingOrderCountLoading = false;
let previousPendingOrderIds = new Set();
let hasPendingOrderSnapshot = false;
let pendingOrderAudioContext = null;

function unlockPendingOrderSound() {
  if (pendingOrderAudioContext) return;
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (typeof AudioContextConstructor !== "function") return;
  try {
    pendingOrderAudioContext = new AudioContextConstructor();
    if (pendingOrderAudioContext.state === "suspended") {
      void pendingOrderAudioContext.resume().catch(() => {});
    }
  } catch {
    pendingOrderAudioContext = null;
  }
}

function playPendingOrderSound() {
  const context = pendingOrderAudioContext;
  if (!context || context.state !== "running") return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(587.33, start);
    oscillator.frequency.exponentialRampToValueAtTime(880, start + 0.15);
    gain.gain.setValueAtTime(0.11, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.4);
  } catch {
    // Browsers without an active audio output still receive the visual count.
  }
}

function renderPendingOrderCount(count) {
  const safeCount = Math.max(0, Number(count) || 0);
  const navButton = $("#admin-nav-orders");
  const badge = navButton?.querySelector("[data-admin-pending-orders-count]");
  const dashboardStat = $("#stat-pending-orders");
  if (badge) {
    badge.textContent = safeCount > 99 ? "99+" : String(safeCount);
    badge.hidden = safeCount === 0;
  }
  if (dashboardStat) dashboardStat.textContent = String(safeCount);
  if (navButton) {
    navButton.setAttribute("aria-label", safeCount
      ? "Pedidos, " + safeCount + " por atender"
      : "Pedidos");
  }
}

async function refreshPendingOrderCount() {
  if (dashboard?.hidden || pendingOrderCountLoading || API_NOT_CONFIGURED) return;
  if (!$("#admin-nav-orders")?.querySelector("[data-admin-pending-orders-count]") && !$("#stat-pending-orders")) return;
  pendingOrderCountLoading = true;
  try {
    const result = await adminApi("/api/admin/public-orders?limit=100");
    const pendingOrders = (Array.isArray(result.orders) ? result.orders : [])
      .filter(order => PENDING_ADMIN_ORDER_STATUSES.has(String(order?.status || "")));
    const currentIds = new Set(pendingOrders.map(order => String(order?.id || "")).filter(Boolean));
    if (hasPendingOrderSnapshot && [...currentIds].some(id => !previousPendingOrderIds.has(id))) {
      playPendingOrderSound();
    }
    previousPendingOrderIds = currentIds;
    hasPendingOrderSnapshot = true;
    renderPendingOrderCount(pendingOrders.length);
  } catch (error) {
    if (error?.status !== 401) {
      // Leave the last confirmed count visible when the network is unavailable.
    }
  } finally {
    pendingOrderCountLoading = false;
  }
}

function statusBadge(status) {
  return node("span", "public-order-status", STATUS_LABELS[status] || status || "Sin estado");
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/gu, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
const PAYMENT_METHOD_LABELS = Object.freeze({
  transfer: "Transferencia",
  cash: "Efectivo (registro histórico)",
  cash_on_delivery: "Contraentrega",
});
const PAYMENT_METHOD_OPTIONS = Object.freeze({
  transfer: "Transferencia",
  cash_on_delivery: "Contraentrega",
});
function printPaymentReceipt(payment, order) {
  const popup = window.open("", "_blank", "width=720,height=850");
  if (!popup) {
    setMessage("El navegador bloqueó el comprobante. Permití ventanas emergentes para imprimirlo.", "error");
    return;
  }
  const itemRows = (order.items || []).map(item =>
    "<tr><td>" + escapeHtml(item.productName) + "</td><td>" + Number(item.quantity) +
    "</td><td>" + escapeHtml(formatMoney(item.lineTotalMinor, item.currencyCode, item.minorUnit)) + "</td></tr>"
  ).join("");
  const address = order.customer?.address || "No aplica";
  const html = '<!doctype html><html lang="es-NI"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Comprobante ' + escapeHtml(payment.receiptReference) + '</title>' +
    '<style>body{font:15px/1.5 Arial,sans-serif;color:#222;max-width:720px;margin:32px auto;padding:24px}h1{font-size:24px}h2{font-size:17px;margin-top:26px}small{color:#666}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{text-align:left;padding:9px 6px;border-bottom:1px solid #ddd}.total{font-size:20px;font-weight:700;margin-top:20px}.muted{color:#666}@media print{body{margin:0;padding:0}button{display:none}}</style></head><body>' +
    '<h1>JB</h1><p class="muted">Comprobante de pago</p>' +
    '<h2>' + escapeHtml(payment.receiptReference) + '</h2>' +
    '<p>Pedido: <strong>' + escapeHtml(order.reference) + '</strong><br>Fecha: ' + escapeHtml(formatDate(payment.receivedAt)) +
    '<br>Cliente: ' + escapeHtml(order.customer?.name || "No registrado") +
    '<br>Dirección: ' + escapeHtml(address) + '</p>' +
    '<h2>Detalle del pedido</h2><table><thead><tr><th>Producto</th><th>Cant.</th><th>Total</th></tr></thead><tbody>' + itemRows + '</tbody></table>' +
    '<p>Método: ' + escapeHtml(PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod) +
    '<br>Referencia: ' + escapeHtml(payment.reference || "No registrada") + '</p>' +
    '<p class="total">Pago recibido: ' + escapeHtml(formatMoney(payment.amountMinor, payment.currencyCode, order.minorUnit)) + '</p>' +
    '<p class="muted">Este comprobante acredita únicamente el importe recibido que figura en este documento.</p>' +
    '<button type="button">Imprimir / Guardar PDF</button></body></html>';
  popup.opener = null;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.addEventListener("load", () => popup.print(), { once: true });
}
function renderPayments(order, paymentData, delivery = null) {
  const section = node("section", "public-order-payments");
  section.append(node("h4", "", "Pagos y comprobantes"));
  if (dashboard?.dataset.canReadSales !== "true") {
    section.append(node("p", "muted", "Tu perfil no tiene permiso para consultar los datos de pagos de este pedido."));
    return section;
  }
  const summary = paymentData?.summary;
  if (!summary) {
    section.append(node("p", "muted", "La función de pagos requiere que la migración 0025 esté instalada en el entorno de pruebas."));
    return section;
  }
  const summaryGrid = node("div", "public-order-payment-summary");
  summaryGrid.append(
    renderInfoCard("Total por cobrar", [formatMoney(summary.totalDueMinor, summary.currencyCode, summary.minorUnit)]),
    renderInfoCard("Pagado", [formatMoney(summary.paidMinor, summary.currencyCode, summary.minorUnit)]),
    renderInfoCard("Saldo pendiente", [formatMoney(summary.balanceMinor, summary.currencyCode, summary.minorUnit)]),
  );
  section.append(summaryGrid);
  const history = node("div", "public-order-payment-history");
  const payments = Array.isArray(paymentData.payments) ? paymentData.payments : [];
  if (!payments.length) history.append(node("p", "muted", "Todavía no se registran pagos."));
  for (const payment of payments) {
    const entry = node("article", "public-order-payment-item");
    const detail = node("div");
    detail.append(node("strong", "", formatMoney(payment.amountMinor, payment.currencyCode, summary.minorUnit)));
    detail.append(node("small", "", (PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod) +
      " · " + formatDate(payment.receivedAt) + " · " + payment.receiptReference));
    if (payment.reference) detail.append(node("small", "", "Referencia: " + payment.reference));
    if (payment.note) detail.append(node("small", "", payment.note));
    entry.append(detail);
    if (payment.status === "received") {
      const receipt = node("button", "button button-outline", "Comprobante");
      receipt.type = "button";
      receipt.dataset.paymentReceipt = payment.id;
      entry.append(receipt);
    } else {
      entry.append(node("small", "muted", "Anulado: " + (payment.voidReason || "Sin motivo")));
    }
    history.append(entry);
  }
  section.append(history);
  if (dashboard?.dataset.canWriteSales === "true" && summary.balanceMinor > 0 &&
      ["accepted", "preparing", "in_transit", "delivered", "completed"].includes(order.status)) {
    const form = node("form", "public-order-payment-form");
    form.id = "public-order-payment-form";
    const amountLabel = node("label", "", "Importe recibido");
    const amount = node("input");
    amount.name = "amount";
    amount.type = "number";
    amount.required = true;
    amount.min = String(1 / (10 ** summary.minorUnit));
    amount.step = String(1 / (10 ** summary.minorUnit));
    amount.max = String(summary.balanceMinor / (10 ** summary.minorUnit));
    amount.inputMode = "decimal";
    amountLabel.append(amount);
    const methodLabel = node("label", "", "Método de pago");
    const method = node("select");
    method.name = "paymentMethod";
    method.required = true;
    for (const [value, label] of Object.entries(PAYMENT_METHOD_OPTIONS)) {
      const option = node("option", "", label);
      option.value = value;
      if (value === "cash_on_delivery" && (delivery?.status !== "delivered" || delivery?.deliveryMethod !== "delivery")) option.disabled = true;
      method.append(option);
    }
    methodLabel.append(method);
    if (delivery?.status !== "delivered" || delivery?.deliveryMethod !== "delivery") {
      form.append(node("p", "muted", "Contraentrega solo se habilita después de completar una entrega a domicilio y confirmar la recepción del dinero."));
    }
    const referenceLabel = node("label", "", "Referencia externa (opcional)");
    const reference = node("input");
    reference.name = "reference";
    reference.maxLength = 120;
    referenceLabel.append(reference);
    const noteLabel = node("label", "", "Nota interna (opcional)");
    const note = node("textarea");
    note.name = "note";
    note.maxLength = 500;
    note.rows = 2;
    noteLabel.append(note);
    const submit = node("button", "button button-dark", "Registrar pago");
    submit.type = "submit";
    form.append(amountLabel, methodLabel, referenceLabel, noteLabel, submit);
    section.append(form);
  }
  return section;
}

function localDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}
async function loadPaymentReconciliation(from, to) {
  const host = $("#payment-reconciliation-results");
  if (!host) return;
  host.replaceChildren(node("p", "muted", "Consultando pagos…"));
  const params = new URLSearchParams({ from, to });
  const result = await adminApi("/api/admin/payments/reconciliation?" + params.toString());
  const report = result.reconciliation;
  const table = node("table", "admin-table payment-reconciliation-table");
  const head = node("thead");
  const heading = node("tr");
  for (const label of ["Moneda", "Método", "Movimientos", "Importe recibido"]) {
    heading.append(node("th", "", label));
  }
  head.append(heading);
  const body = node("tbody");
  for (const item of report.rows || []) {
    const row = node("tr");
    row.append(
      node("td", "", item.currencyCode),
      node("td", "", PAYMENT_METHOD_LABELS[item.paymentMethod] || item.paymentMethod),
      node("td", "", String(item.paymentCount)),
      node("td", "", formatMoney(item.amountMinor, item.currencyCode, item.minorUnit)),
    );
    body.append(row);
  }
  if (!report.rows?.length) {
    const row = node("tr");
    const cell = node("td", "muted", "No hay pagos recibidos en este período.");
    cell.colSpan = 4;
    row.append(cell);
    body.append(row);
  }
  table.append(head, body);
  const summary = node("p", "payment-reconciliation-total",
    "Total de movimientos: " + report.paymentCount + " · Los importes se presentan separados por moneda, sin conversiones.");
  host.replaceChildren(summary, table);
}
function apiPath(path) {
  return String(path).replace(/^\/api\//u, "");
}
async function adminApi(path, options = {}) {
  if (API_NOT_CONFIGURED) throw new Error("La API segura no está configurada en este entorno.");
  const endpoint = new URL(apiPath(path), API_ROOT);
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
  if (!response.ok) {
    const error = new Error(result.message || "La operación no pudo completarse.");
    error.status = response.status;
    throw error;
  }
  return result;
}
const DELIVERY_LABELS = Object.freeze({
  quoted: "Cotizada",
  assigned: "Operador asignado",
  preparing: "Preparando entrega",
  dispatched: "Despachada",
  attempt_failed: "Intento fallido",
  return_pending: "Retorno pendiente",
  delivered: "Entregada",
  returned: "Devuelta",
  cancelled: "Cancelada",
});
const DELIVERY_TRANSITIONS = Object.freeze({
  quoted: ["assigned", "preparing", "cancelled"],
  assigned: ["preparing", "cancelled"],
  preparing: ["dispatched", "delivered", "cancelled"],
  dispatched: ["attempt_failed", "delivered"],
  attempt_failed: ["return_pending"],
  return_pending: ["returned"],
  delivered: [],
  returned: [],
  cancelled: [],
});
function appendSelectOption(select, value, label) {
  const option = node("option", "", label);
  option.value = value;
  select.append(option);
}
function renderDeliverySection(host, order, delivery) {
  const section = node("section", "delivery-management");
  section.append(node("h4", "", "Logística y seguimiento"));
  if (!delivery) {
    if (dashboard?.dataset.canWriteOrders !== "true") {
      section.append(node("p", "muted", "La entrega todavía no está configurada. Tu perfil puede consultar el pedido, pero no registrar una cotización logística."));
      host.append(section);
      return;
    }
    const form = node("form", "delivery-quote-form");
    form.id = "delivery-quote-form";
    const methodLabel = node("label", "", "Modalidad");
    const method = node("select");
    method.name = "deliveryMethod";
    appendSelectOption(method, "delivery", "Entrega a domicilio");
    appendSelectOption(method, "pickup", "Recogida");
    methodLabel.append(method);
    const destinationLabel = node("label", "", "Municipio / localidad");
    const destination = node("input");
    destination.name = "destinationArea";
    destination.required = true;
    destination.maxLength = 100;
    destination
    destinationLabel.append(destination);
    const zoneLabel = node("label", "", "Zona configurada");
    const zone = node("select");
    zone.name = "zoneId";
    appendSelectOption(zone, "", "Seleccionar zona");
    for (const item of deliverySettings.zones.filter(entry => entry.active)) appendSelectOption(zone, item.id, item.name + " · " + item.coverage.join(", "));
    zone.addEventListener("change", () => {
      if (zone.value) zone.dataset.userSelection = "true";
      else delete zone.dataset.userSelection;
    });
    zoneLabel.append(zone);
    const carrierLabel = node("label", "", "Operador (opcional)");
    const carrier = node("select");
    carrier.name = "carrierId";
    appendSelectOption(carrier, "", "Sin operador asignado");
    for (const item of deliverySettings.carriers.filter(entry => entry.active)) appendSelectOption(carrier, item.id, item.name);
    carrier.addEventListener("change", () => {
      if (carrier.value) carrier.dataset.userSelection = "true";
      else delete carrier.dataset.userSelection;
    });
    carrierLabel.append(carrier);
    const manualLabel = node("label", "checkbox-row", "Cotización manual");
    const manual = node("input");
    manual.type = "checkbox";
    manual.name = "manualQuote";
    manualLabel.prepend(manual);
    const amountLabel = node("label", "", "Tarifa manual (unidades menores)");
    const amount = node("input");
    amount.name = "quotedFeeMinor";
    amount.type = "number";
    amount.min = "0";
    amount.step = "1";
    amountLabel.append(amount);
    const reasonLabel = node("label", "", "Motivo / referencia de tarifa manual");
    const reason = node("textarea");
    reason.name = "manualQuoteReason";
    reason.rows = 2;
    reason.maxLength = 500;
    reasonLabel.append(reason);
    const submit = node("button", "button button-dark", "Guardar cotización");
    submit.type = "submit";
    const toggleManual = () => {
      amountLabel.hidden = !manual.checked;
      reasonLabel.hidden = !manual.checked;
      amount.required = manual.checked;
      reason.required = manual.checked;
      zone.disabled = manual.checked || method.value === "pickup";
      destination.required = method.value === "delivery";
    };
    manual.addEventListener("change", toggleManual);
    method.addEventListener("change", toggleManual);
    form.append(methodLabel, destinationLabel, zoneLabel, carrierLabel, manualLabel, amountLabel, reasonLabel, submit);
    toggleManual();
    section.append(form);
  } else {
    const summary = node("div", "delivery-summary");
    summary.append(node("span", "public-order-status", DELIVERY_LABELS[delivery.status] || delivery.status));
    summary.append(node("p", "", delivery.zoneNameSnapshot + " · " + (delivery.carrierNameSnapshot || "Sin operador")));
    summary.append(node("p", "", "Tarifa: " + formatMoney(delivery.quotedFeeMinor, delivery.currencyCode, order.minorUnit)));
    if (delivery.estimatedMinDays != null) summary.append(node("p", "", "Plazo comunicado: " + delivery.estimatedMinDays + "–" + delivery.estimatedMaxDays + " día(s)"));
    const trackLink = node("a", "public-order-whatsapp", "Abrir seguimiento público ↗");
    trackLink.href = new URL("../seguimiento/?ref=" + encodeURIComponent(delivery.trackingReference), import.meta.url).href;
    trackLink.target = "_blank";
    trackLink.rel = "noopener noreferrer";
    summary.append(trackLink, node("small", "", "Referencia: " + delivery.trackingReference));
    section.append(summary);
    const events = node("div", "delivery-event-list");
    for (const item of delivery.events || []) {
      const row = node("p", "", formatDate(item.createdAt) + " · " + (DELIVERY_LABELS[item.toStatus] || item.toStatus) +
        (item.publicMessage ? " · " + item.publicMessage : ""));
      events.append(row);
    }
    section.append(events);
    const allowed = dashboard?.dataset.canWriteOrders === "true"
      ? [...(DELIVERY_TRANSITIONS[delivery.status] || [])]
      : [];
    if (dashboard?.dataset.canWriteOrders === "true" && delivery.deliveryMethod === "pickup" && delivery.status === "preparing") allowed.push("delivered");
    if (allowed.length) {
      const form = node("form", "delivery-status-form");
      form.id = "delivery-status-form";
      const selectLabel = node("label", "", "Nuevo estado logístico");
      const select = node("select");
      select.name = "toStatus";
      select.required = true;
      for (const value of allowed) appendSelectOption(select, value, DELIVERY_LABELS[value] || value);
      selectLabel.append(select);
      const reasonLabel = node("label", "", "Motivo interno");
      const reason = node("textarea");
      reason.name = "reason";
      reason.required = true;
      reason.minLength = 3;
      reason.maxLength = 500;
      reason.rows = 2;
      reasonLabel.append(reason);
      const publicLabel = node("label", "", "Mensaje visible al cliente");
      const publicMessage = node("textarea");
      publicMessage.name = "publicMessage";
      publicMessage.maxLength = 240;
      publicMessage.rows = 2;
      publicMessage.required = true;
      publicMessage
      publicLabel.append(publicMessage);
      const isPublicLabel = node("label", "checkbox-row", "Publicar este evento en el seguimiento");
      const isPublic = node("input");
      isPublic.type = "checkbox";
      isPublic.name = "isPublic";
      isPublic.checked = true;
      isPublic.addEventListener("change", () => { publicMessage.required = isPublic.checked; });
      isPublicLabel.prepend(isPublic);
      const submit = node("button", "button button-dark", "Actualizar seguimiento");
      submit.type = "submit";
      form.append(selectLabel, reasonLabel, publicLabel, isPublicLabel, submit);
      section.append(form);
    }
  }
  host.append(section);
}

function renderList() {
  const host = $("#public-orders-list");
  const count = $("#public-orders-count");
  if (!host) return;
  if (count) count.textContent = orders.length + (orders.length === 1 ? " solicitud" : " solicitudes");
  host.replaceChildren();
  if (!orders.length) {
    host.append(node("p", "muted", "No hay solicitudes para este filtro."));
    return;
  }
  for (const order of orders) {
    const button = node("button", "public-order-list-item");
    button.type = "button";
    button.dataset.orderId = order.id;
    button.setAttribute("aria-pressed", String(order.id === currentOrderId));
    button.setAttribute("aria-label", "Abrir pedido " + order.reference + " de " + (order.customer?.name || "cliente"));
    const top = node("div", "public-order-list-top");
    top.append(node("strong", "", order.reference));
    top.append(statusBadge(order.status));
    const customer = node("div", "public-order-list-bottom");
    customer.append(node("span", "", order.customer?.name || "Cliente sin nombre"));
    customer.append(node("strong", "", formatMoney(order.totalMinor, order.currencyCode, order.minorUnit)));
    button.append(top, customer, node("small", "", formatDate(order.createdAt) + " · " + order.unitCount + " unidad(es)"));
    host.append(button);
  }
}
function renderInfoCard(title, lines) {
  const card = node("section", "public-order-info-card");
  card.append(node("h4", "", title));
  for (const line of lines) {
    const paragraph = node("p", "", line);
    card.append(paragraph);
  }
  return card;
}
function renderReservation(reservation) {
  const card = node("section", "public-order-reservation-card");
  card.append(node("h4", "", "Reserva de inventario"));
  if (!reservation) {
    card.append(node("p", "", "Todavía no hay reserva. Se creará al aceptar el pedido y validar existencias."));
    return card;
  }
  card.append(node("p", "", "Estado: " + (RESERVATION_LABELS[reservation.status] || reservation.status)));
  card.append(node("p", "muted", reservation.status === "active"
    ? "Retención manual: no vence automáticamente. Liberá el inventario desde esta bandeja cuando corresponda."
    : "Registro de reserva sin vencimiento automático."));
  card.append(node("p", "", reservation.items?.length + " producto(s) reservado(s)"));
  const actions = node("div", "public-order-actions");
  const actionButton = (action, label) => {
    const button = node("button", "button button-outline", label);
    button.type = "button";
    button.dataset.reservationAction = action;
    button.dataset.reservationId = reservation.id;
    actions.append(button);
  };
  if (dashboard?.dataset.canWriteInventory === "true") {
    if (reservation.status === "active") {
      actionButton("commit", "Comprometer inventario");
      actionButton("release", "Liberar reserva");
    } else if (reservation.status === "committed") {
      actionButton("return-pending", "Registrar devolución pendiente");
    }
  }
  if (actions.childElementCount) card.append(actions);
  if (dashboard?.dataset.canWriteInventory === "true" && reservation.status === "return_pending") {
    const form = node("form", "public-order-restock-form");
    form.id = "public-order-restock-form";
    const label = node("label", "", "Referencia de verificación física");
    const input = node("input");
    input.name = "verificationReference";
    input.required = true;
    input.minLength = 4;
    input.maxLength = 120;
    input
    label.append(input);
    const button = node("button", "button button-dark", "Verificar y reponer stock");
    button.type = "submit";
    form.append(label, button);
    card.append(form);
  }
  return card;
}
function renderTimeline(events = []) {
  const section = node("section", "public-order-timeline");
  section.setAttribute("aria-label", "Historial de estados");
  if (!events.length) section.append(node("p", "muted", "Sin eventos registrados."));
  for (const event of events) {
    const item = node("div", "public-order-event");
    item.append(node("strong", "", STATUS_LABELS[event.toStatus] || event.toStatus));
    if (event.reason) item.append(node("span", "", event.reason));
    item.append(node("small", "", formatDate(event.createdAt) + " · " + (event.actor?.type || "sistema")));
    section.append(item);
  }
  return section;
}
function renderDetail(order, reservation, delivery) {
  const host = $("#public-order-detail");
  if (!host) return;
  host.replaceChildren();
  if (!order) {
    const empty = node("div", "public-order-empty");
    empty.append(node("span", "", "▤"), node("h3", "", "Seleccioná un pedido"),
      node("p", "", "Verás los datos del cliente, los artículos, el historial y la reserva de inventario."));
    host.append(empty);
    return;
  }
  const header = node("header", "public-order-detail-header");
  const title = node("div");
  title.append(node("h3", "", order.reference), node("p", "", "Recibido el " + formatDate(order.createdAt)));
  header.append(title, statusBadge(order.status));
  host.append(header);

  const customer = order.customer || {};
  const customerLines = [
    "Nombre: " + (customer.name || "No registrado"),
    "WhatsApp: " + (customer.phone || "No registrado"),
    "Correo: " + (customer.email || "No registrado"),
    "Forma de pago preferida: " + (PAYMENT_METHOD_LABELS[order.paymentMethod] || "No indicada"),
    "Dirección: " + (customer.address || "Pendiente"),
    customer.note ? "Indicaciones: " + customer.note : "Indicaciones: Ninguna",
  ];
  const customerCard = renderInfoCard("Datos del cliente", customerLines);
  const digits = String(customer.phone || "").replace(/\D/gu, "");
  if (digits.length >= 8 && digits.length <= 15) {
    const link = node("a", "public-order-whatsapp", "Contactar por WhatsApp ↗");
    const quoteLines = [
      "Hola " + (customer.name || "") + ", te contactamos por tu solicitud " + order.reference + " de JB.",
      "Productos: " + formatMoney(order.totalMinor, order.currencyCode, order.minorUnit),
    ];
    if (delivery) {
      const estimatedTotal = Number(order.totalMinor) + Number(delivery.quotedFeeMinor);
      quoteLines.push(
        (delivery.deliveryMethod === "pickup" ? "Modalidad: recogida" : "Entrega en: " + delivery.destinationArea),
        "Costo de entrega: " + formatMoney(delivery.quotedFeeMinor, delivery.currencyCode, order.minorUnit),
        "Total estimado: " + formatMoney(estimatedTotal, order.currencyCode, order.minorUnit),
      );
      if (delivery.estimatedMinDays != null) quoteLines.push("Plazo comunicado: " + delivery.estimatedMinDays + "–" + delivery.estimatedMaxDays + " día(s).");
      quoteLines.push("Esta cotización requiere tu confirmación; todavía no representa una venta ni un pago.");
    } else {
      quoteLines.push("Estamos verificando la modalidad y el costo de entrega antes de confirmar el total.");
    }
    link.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent(quoteLines.join("\n"));
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    customerCard.append(link);
  }
  const detailGrid = node("div", "public-order-detail-grid");
  detailGrid.append(customerCard, renderReservation(reservation));
  host.append(renderPayments(order, currentPayments, delivery));
  host.append(detailGrid);

  const itemsSection = node("section", "public-order-items");
  itemsSection.append(node("h4", "", "Productos solicitados"));
  for (const item of order.items || []) {
    const row = node("div", "public-order-item");
    const copy = node("div");
    copy.append(node("strong", "", item.productName),
      node("small", "", "Cantidad: " + item.quantity + " · " + formatMoney(item.unitPriceMinor, item.currencyCode, item.minorUnit)));
    row.append(copy, node("strong", "", formatMoney(item.lineTotalMinor, item.currencyCode, item.minorUnit)));
    itemsSection.append(row);
  }
  if (delivery) {
    const deliveryAmount = Number(delivery.quotedFeeMinor);
    const deliveryLine = node("div", "public-order-total");
    deliveryLine.append(
      node("span", "", delivery.deliveryMethod === "pickup" ? "Recogida" : "Costo de entrega"),
      node("strong", "", formatMoney(deliveryAmount, delivery.currencyCode, order.minorUnit)),
    );
    itemsSection.append(deliveryLine);
  }
  const total = node("div", "public-order-total");
  const estimatedTotal = Number(order.totalMinor) + Number(delivery?.quotedFeeMinor || 0);
  total.append(
    node("span", "", delivery ? "Total estimado" : "Subtotal de productos"),
    node("strong", "", formatMoney(estimatedTotal, order.currencyCode, order.minorUnit)),
  );
  itemsSection.append(total);
  host.append(itemsSection);

  host.append(node("h4", "", "Historial"));
  host.append(renderTimeline(order.events || []));

  const allowed = (TRANSITIONS[order.status] || []).filter(value => {
    if (["awaiting_customer_acceptance", "accepted"].includes(value)) return Boolean(delivery);
    if (value === "in_transit") return delivery?.status === "dispatched";
    if (value === "delivered") return delivery?.status === "delivered";
    return true;
  });
  if (dashboard?.dataset.canWriteOrders === "true" && allowed.length) {
    const form = node("form", "public-order-status-form");
    form.id = "public-order-status-form";
    // The status form is created dynamically each time the selected order changes.
    // Bind its own submit handler so transitions never depend on a parent panel's
    // delegation surviving a detail-panel replacement.
    form.addEventListener("submit", async event => {
      event.preventDefault();
      event.stopPropagation();
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      try {
        await transitionOrder(form);
      } catch (error) {
        setMessage(error?.message || "No se pudo cambiar el estado.", "error");
      } finally {
        if (submit) submit.disabled = false;
      }
    });
    const statusLabel = node("label", "", "Nuevo estado");
    const select = node("select");
    select.name = "toStatus";
    select.required = true;
    for (const value of allowed) {
      const option = node("option", "", STATUS_LABELS[value] || value);
      option.value = value;
      select.append(option);
    }
    statusLabel.append(select);
    const reasonLabel = node("label", "", "Motivo / nota interna");
    const reason = node("textarea");
    reason.name = "reason";
    reason.required = true;
    reason.minLength = 3;
    reason.maxLength = 500;
    reason.rows = 2;
    reason
    reasonLabel.append(reason);
    const submit = node("button", "button button-dark", "Actualizar estado");
    submit.type = "submit";
    form.append(statusLabel, reasonLabel, submit);
    host.append(form);
  }
  renderDeliverySection(host, order, delivery);
  host.append(node("p", "muted", "Las solicitudes no representan pagos confirmados. El stock solo cambia al comprometer una reserva; el cierre logístico respeta las reservas y devoluciones verificadas."));
}
async function loadOrder(orderId) {
  const sequence = ++orderLoadSequence;
  currentOrderId = orderId;
  renderList();
  setMessage("Cargando detalle…");
  const result = await adminApi("/api/admin/public-orders/" + encodeURIComponent(orderId));
  const loadedOrder = result.order;
  const loadedReservation = result.reservation || null;
  const loadedDelivery = result.delivery || null;
  await deliverySettings.load({ force: true });
  let loadedPayments = null;
  if (dashboard?.dataset.canReadSales === "true") {
    try {
      loadedPayments = await adminApi("/api/admin/public-orders/" + encodeURIComponent(orderId) + "/payments");
    } catch (error) {
      if (error?.status !== 404) throw error;
    }
  }
  // A module activation can auto-open the first order while the administrator
  // opens another one. Only the most recent request may update the detail panel.
  if (sequence !== orderLoadSequence || currentOrderId !== orderId) return;
  currentOrder = loadedOrder;
  currentReservation = loadedReservation;
  currentDelivery = loadedDelivery;
  currentPayments = loadedPayments;
  renderDetail(currentOrder, currentReservation, currentDelivery);
  deliverySettings.refreshQuoteSelectors();
  renderList();
  setMessage("");
}
async function loadOrders({ keepSelection = true } = {}) {
  if (loading || !panel) return;
  loading = true;
  const refresh = $("#public-orders-refresh");
  if (refresh) refresh.disabled = true;
  setMessage("Actualizando bandeja…");
  try {
    const status = $("#public-orders-status-filter")?.value || "";
    const query = new URLSearchParams({ limit: "100" });
    if (status) query.set("status", status);
    const result = await adminApi("/api/admin/public-orders?" + query.toString());
    orders = Array.isArray(result.orders) ? result.orders : [];
    renderList();
    const selected = keepSelection && orders.some(order => order.id === currentOrderId) ? currentOrderId : orders[0]?.id || null;
    if (selected) await loadOrder(selected);
    else {
      orderLoadSequence += 1;
      currentOrderId = null;
      currentOrder = null;
      currentReservation = null;
      currentDelivery = null;
      currentPayments = null;
      renderDetail(null, null, null);
      setMessage("");
    }
  } catch (error) {
    setMessage(error?.message || "No se pudo cargar la bandeja de pedidos.", "error");
  } finally {
    loading = false;
    if (refresh) refresh.disabled = false;
  }
}
async function runReservationAction(action, reservationId, extra = {}) {
  const messages = {
    commit: "Inventario comprometido y movimiento registrado.",
    release: "Reserva liberada; la disponibilidad fue restaurada.",
    "return-pending": "Devolución marcada como pendiente. No se repuso stock.",
    restock: "Devolución verificada y stock repuesto.",
  };
  await adminApi("/api/admin/inventory-reservations/" + encodeURIComponent(reservationId) + "/" + action, {
    method: "POST",
    body: JSON.stringify(extra),
  });
  setMessage(messages[action] || "Operación de inventario completada.", "success");
  await loadOrders();
  if (currentOrderId) await loadOrder(currentOrderId);
}
async function transitionOrder(form) {
  const data = new FormData(form);
  const toStatus = String(data.get("toStatus") || "");
  const reason = String(data.get("reason") || "").trim();
  if (!toStatus || reason.length < 3) throw new Error("Seleccioná un estado y escribí un motivo de al menos 3 caracteres.");
  await adminApi("/api/admin/public-orders/" + encodeURIComponent(currentOrderId) + "/status", {
    method: "PATCH",
    body: JSON.stringify({ toStatus, reason }),
  });
  setMessage("Pedido actualizado: " + (STATUS_LABELS[toStatus] || toStatus) + ".", "success");
  await loadOrders();
  if (currentOrderId) await loadOrder(currentOrderId);
}

$("#payment-reconciliation-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const from = readDayFirstDateInputValue(form.elements.from);
  const to = readDayFirstDateInputValue(form.elements.to);
  const button = form.querySelector('button[type="submit"]');
  if (from && to && from > to) {
    setMessage("La fecha inicial no puede ser posterior a la fecha final.", "error");
    return;
  }
  if (button) button.disabled = true;
  try {
    await loadPaymentReconciliation(from, to);
    setMessage("Conciliación actualizada.", "success");
  } catch (error) {
    const host = $("#payment-reconciliation-results");
    if (host) host.replaceChildren(node("p", "form-message", error?.message || "No se pudo consultar la conciliación."));
    setMessage(error?.message || "No se pudo consultar la conciliación.", "error");
  } finally { if (button) button.disabled = false; }
});
const reconciliationForm = $("#payment-reconciliation-form");
if (reconciliationForm) {
  const today = localDateInputValue();
  setDayFirstDateInputValue(reconciliationForm.elements.from, today);
  setDayFirstDateInputValue(reconciliationForm.elements.to, today);
}
panel?.addEventListener("click", async event => {
  const receiptButton = event.target.closest("[data-payment-receipt]");
  if (receiptButton && currentOrder) {
    const payment = (currentPayments?.payments || []).find(item => item.id === receiptButton.dataset.paymentReceipt);
    if (payment) printPaymentReceipt(payment, currentOrder);
    return;
  }
  const orderButton = event.target.closest("[data-order-id]");
  if (orderButton) {
    try { await loadOrder(orderButton.dataset.orderId); }
    catch (error) { setMessage(error?.message || "No se pudo abrir el pedido.", "error"); }
    return;
  }
  const actionButton = event.target.closest("[data-reservation-action]");
  if (actionButton) {
    const action = actionButton.dataset.reservationAction;
    const reservationId = actionButton.dataset.reservationId;
    actionButton.disabled = true;
    try {
      const reason = action === "commit" ? "Inventario entregado a preparación" :
        action === "release" ? "Reserva liberada desde la bandeja administrativa" :
        "Devolución de pedido fallido pendiente de verificación física";
      await runReservationAction(action, reservationId, { reason });
    } catch (error) {
      setMessage(error?.message || "No se pudo actualizar la reserva.", "error");
    } finally {
      actionButton.disabled = false;
    }
  }
});
panel?.addEventListener("submit", async event => {
  if (event.target.id === "public-order-payment-form") {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    const minorUnit = Number(currentPayments?.summary?.minorUnit ?? 2);
    const amountMinor = Math.round(amount * (10 ** minorUnit));
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error("Ingresá un importe válido.");
      await adminApi("/api/admin/public-orders/" + encodeURIComponent(currentOrderId) + "/payments", {
        method: "POST",
        body: JSON.stringify({
          amountMinor,
          paymentMethod: String(data.get("paymentMethod") || ""),
          reference: String(data.get("reference") || "").trim(),
          note: String(data.get("note") || "").trim(),
        }),
      });
      setMessage("Pago registrado y comprobante generado.", "success");
      await loadOrder(currentOrderId);
    } catch (error) {
      setMessage(error?.message || "No se pudo registrar el pago.", "error");
    } finally { if (button) button.disabled = false; }
  }
  if (event.target.id === "delivery-quote-form") {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const manualQuote = data.get("manualQuote") === "on";
    const deliveryMethod = String(data.get("deliveryMethod") || "delivery");
    const body = {
      deliveryMethod,
      destinationArea: String(data.get("destinationArea") || "").trim(),
      zoneId: String(data.get("zoneId") || "") || null,
      carrierId: String(data.get("carrierId") || "") || null,
      manualQuote,
    };
    if (manualQuote) {
      body.quotedFeeMinor = Number(data.get("quotedFeeMinor"));
      body.manualQuoteReason = String(data.get("manualQuoteReason") || "").trim();
    }
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      await adminApi("/api/admin/public-orders/" + encodeURIComponent(currentOrderId) + "/delivery", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setMessage("Cotización de entrega guardada.", "success");
      await loadOrder(currentOrderId);
    } catch (error) {
      setMessage(error?.message || "No se pudo guardar la cotización.", "error");
    } finally { if (button) button.disabled = false; }
  }
  if (event.target.id === "delivery-status-form") {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const toStatus = String(data.get("toStatus") || "");
    const body = {
      toStatus,
      reason: String(data.get("reason") || "").trim(),
      publicMessage: String(data.get("publicMessage") || "").trim(),
      isPublic: data.get("isPublic") === "on",
    };
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      await adminApi("/api/admin/deliveries/" + encodeURIComponent(currentDelivery.id) + "/status", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setMessage("Seguimiento logístico actualizado.", "success");
      await loadOrder(currentOrderId);
    } catch (error) {
      setMessage(error?.message || "No se pudo actualizar el seguimiento.", "error");
    } finally { if (button) button.disabled = false; }
  }
  if (event.target.id === "public-order-restock-form") {
    event.preventDefault();
    const data = new FormData(event.target);
    const verificationReference = String(data.get("verificationReference") || "").trim();
    const button = event.target.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      if (verificationReference.length < 4) throw new Error("Ingresá la referencia de verificación física.");
      await runReservationAction("restock", currentReservation.id, { verificationReference });
    } catch (error) {
      setMessage(error?.message || "No se pudo verificar la devolución.", "error");
    } finally { if (button) button.disabled = false; }
  }
});
deliverySettings.bind();
document.addEventListener("pointerdown", unlockPendingOrderSound, { once: true, capture: true });
$("#public-orders-refresh")?.addEventListener("click", () => {
  void loadOrders();
  void refreshPendingOrderCount();
});
$("#public-orders-status-filter")?.addEventListener("change", () => loadOrders({ keepSelection: false }));
dashboard?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.route === "orders") {
    void loadOrders();
    void refreshPendingOrderCount();
  }
});
dashboard?.addEventListener("jb:admin-session-ready", () => {
  void refreshPendingOrderCount();
  if (dashboard.dataset.activeRoute === "orders") void loadOrders();
});
window.setInterval(() => {
  if (!dashboard?.hidden) void refreshPendingOrderCount();
}, 60_000);
window.addEventListener("focus", () => {
  if (!dashboard?.hidden) void refreshPendingOrderCount();
});
if (dashboard?.dataset.activeRoute === "orders" && !dashboard.hidden) {
  void loadOrders();
  void refreshPendingOrderCount();
}
