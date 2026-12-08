import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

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
let orders = [];
let loading = false;

function node(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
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
function statusBadge(status) {
  return node("span", "public-order-status", STATUS_LABELS[status] || status || "Sin estado");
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
    card.append(node("p", "", "Todavía no hay reserva. Se crea automáticamente al aceptar el pedido y validar existencias."));
    return card;
  }
  card.append(node("p", "", "Estado: " + (RESERVATION_LABELS[reservation.status] || reservation.status)));
  card.append(node("p", "", "Vence: " + formatDate(reservation.expiresAt)));
  card.append(node("p", "", reservation.items?.length + " producto(s) reservado(s)"));
  const actions = node("div", "public-order-actions");
  const actionButton = (action, label) => {
    const button = node("button", "button button-outline", label);
    button.type = "button";
    button.dataset.reservationAction = action;
    button.dataset.reservationId = reservation.id;
    actions.append(button);
  };
  if (reservation.status === "active") {
    actionButton("commit", "Comprometer inventario");
    actionButton("release", "Liberar reserva");
  } else if (reservation.status === "committed") {
    actionButton("return-pending", "Registrar devolución pendiente");
  }
  if (actions.childElementCount) card.append(actions);
  if (reservation.status === "return_pending") {
    const form = node("form", "public-order-restock-form");
    form.id = "public-order-restock-form";
    const label = node("label", "", "Referencia de verificación física");
    const input = node("input");
    input.name = "verificationReference";
    input.required = true;
    input.minLength = 4;
    input.maxLength = 120;
    input.placeholder = "Ej. REC-2026-0001";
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
function renderDetail(order, reservation) {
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
    "Dirección: " + (customer.address || "Pendiente"),
    customer.note ? "Indicaciones: " + customer.note : "Indicaciones: Ninguna",
  ];
  const customerCard = renderInfoCard("Datos del cliente", customerLines);
  const digits = String(customer.phone || "").replace(/\D/gu, "");
  if (digits.length >= 8 && digits.length <= 15) {
    const link = node("a", "public-order-whatsapp", "Contactar por WhatsApp ↗");
    link.href = "https://wa.me/" + digits + "?text=" + encodeURIComponent("Hola " + (customer.name || "") + ", te contactamos por tu solicitud " + order.reference + " de Perfumería JB.");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    customerCard.append(link);
  }
  const detailGrid = node("div", "public-order-detail-grid");
  detailGrid.append(customerCard, renderReservation(reservation));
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
  const total = node("div", "public-order-total");
  total.append(node("span", "", "Total registrado"), node("strong", "", formatMoney(order.totalMinor, order.currencyCode, order.minorUnit)));
  itemsSection.append(total);
  host.append(itemsSection);

  host.append(node("h4", "", "Historial"));
  host.append(renderTimeline(order.events || []));

  const allowed = TRANSITIONS[order.status] || [];
  if (allowed.length) {
    const form = node("form", "public-order-status-form");
    form.id = "public-order-status-form";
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
    reason.placeholder = "Registrá por qué se cambia el estado";
    reasonLabel.append(reason);
    const submit = node("button", "button button-dark", "Actualizar estado");
    submit.type = "submit";
    form.append(statusLabel, reasonLabel, submit);
    host.append(form);
  }
  host.append(node("p", "muted", "Las solicitudes no representan pagos confirmados. El stock solo cambia al comprometer una reserva; las devoluciones requieren verificación física."));
}
async function loadOrder(orderId) {
  currentOrderId = orderId;
  renderList();
  setMessage("Cargando detalle…");
  const result = await adminApi("/api/admin/public-orders/" + encodeURIComponent(orderId));
  currentOrder = result.order;
  currentReservation = result.reservation || null;
  renderDetail(currentOrder, currentReservation);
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
      currentOrderId = null;
      currentOrder = null;
      currentReservation = null;
      renderDetail(null, null);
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

panel?.addEventListener("click", async event => {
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
  if (event.target.id === "public-order-status-form") {
    event.preventDefault();
    const button = event.target.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try { await transitionOrder(event.target); }
    catch (error) { setMessage(error?.message || "No se pudo cambiar el estado.", "error"); }
    finally { if (button) button.disabled = false; }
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
$("#public-orders-refresh")?.addEventListener("click", () => loadOrders());
$("#public-orders-status-filter")?.addEventListener("change", () => loadOrders({ keepSelection: false }));
dashboard?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "orders") loadOrders();
});
dashboard?.addEventListener("jb:admin-session-ready", () => {
  if (dashboard.dataset.activeModule === "orders") loadOrders();
});
if (dashboard?.dataset.activeModule === "orders" && !dashboard.hidden) {
  loadOrders();
}
