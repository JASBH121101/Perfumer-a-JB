import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const dashboard = document.querySelector("#dashboard");
const actions = document.querySelector(".admin-actions");
let initialized = false;
let configPromise = null;
let notifications = [];

function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function createElement(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

async function request(path, options = {}) {
  const route = String(path).replace(/^\/api\//u, "");
  const endpoint = new URL(route, API_ROOT);
  const token = readAdminSessionToken();
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || "No se pudo completar la operación.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function setStatus(message, kind = "info") {
  const status = document.querySelector("[data-admin-push-status]");
  if (!status) return;
  status.textContent = message;
  status.dataset.kind = kind;
  status.hidden = !message;
}

function renderCount(count) {
  const badge = document.querySelector("[data-admin-notification-count]");
  const button = document.querySelector("[data-admin-notifications-open]");
  if (!badge || !button) return;
  const safeCount = Math.max(0, Number(count) || 0);
  badge.textContent = safeCount > 99 ? "99+" : String(safeCount);
  badge.hidden = safeCount === 0;
  button.setAttribute("aria-label", safeCount
    ? "Notificaciones, " + safeCount + " sin leer"
    : "Notificaciones");
}

function renderNotifications() {
  const list = document.querySelector("[data-admin-notification-list]");
  const empty = document.querySelector("[data-admin-notification-empty]");
  if (!list || !empty) return;
  list.replaceChildren();
  empty.hidden = notifications.length > 0;
  for (const item of notifications) {
    const row = createElement("article");
    row.className = "admin-notification-item";
    row.dataset.status = item.status;

    const header = createElement("div");
    header.className = "admin-notification-item__header";
    const title = createElement("strong", item.title);
    title.className = "admin-notification-item__title";
    const priority = createElement("span", {
      low: "Baja", normal: "Normal", high: "Alta", critical: "Urgente",
    }[item.priority] || "Normal");
    priority.className = "admin-notification-priority";
    header.append(title, priority);

    const body = createElement("p", item.body);
    body.className = "admin-notification-item__body";
    const channel = createElement("span", {
      whatsapp: "WhatsApp", messenger: "Messenger", admin: "Sistema",
    }[item.channel] || "Sistema");
    channel.className = "admin-notification-item__channel";
    const date = item.createdAt ? new Date(item.createdAt) : null;
    const time = createElement("time",
      date && !Number.isNaN(date.getTime())
        ? new Intl.DateTimeFormat("es-NI", { dateStyle: "short", timeStyle: "short" }).format(date)
        : "");
    time.className = "admin-notification-item__time";
    const meta = createElement("div");
    meta.className = "admin-notification-item__meta";
    meta.append(channel, time);

    const footer = createElement("div");
    footer.className = "admin-notification-item__actions";
    if (item.status !== "resolved" && item.status !== "read") {
      const read = createElement("button", "Marcar leída");
      read.className = "admin-notification-action";
      read.type = "button";
      read.addEventListener("click", () => void updateNotification(item.id, "read"));
      footer.append(read);
    }
    if (item.status !== "resolved") {
      const resolve = createElement("button", "Resolver");
      resolve.className = "admin-notification-action admin-notification-action--primary";
      resolve.type = "button";
      resolve.addEventListener("click", () => void updateNotification(item.id, "resolve"));
      footer.append(resolve);
    } else {
      const resolved = createElement("span", "Atendida");
      resolved.className = "admin-notification-resolved";
      footer.append(resolved);
    }
    row.append(header, body, meta, footer);
    list.append(row);
  }
}

async function loadConfig() {
  if (!configPromise) {
    configPromise = request("/api/push/public-key").catch(error => {
      configPromise = null;
      throw error;
    });
  }
  return configPromise;
}

async function refreshNotifications({ silent = false } = {}) {
  if (dashboard?.hidden) return;
  try {
    const result = await request("/api/admin/notifications?limit=40");
    notifications = Array.isArray(result.notifications) ? result.notifications : [];
    renderNotifications();
    renderCount(result.unreadCount);
    if (!silent) setStatus("Notificaciones actualizadas.", "success");
  } catch (error) {
    if (error.status === 401) return;
    setStatus(error.message, "error");
  }
}

async function updateNotification(id, action) {
  try {
    await request("/api/admin/notifications/" + encodeURIComponent(id) + "/" + action, {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    await refreshNotifications({ silent: true });
  } catch (error) {
    setStatus(error.message, "error");
  }
}

async function syncCurrentSubscription(subscription) {
  await request("/api/admin/push/subscriptions", {
    method: "POST",
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  });
}

async function enablePush() {
  const button = document.querySelector("[data-admin-push-enable]");
  if (button) button.disabled = true;
  try {
    if (!window.isSecureContext || !("serviceWorker" in navigator) ||
        !("PushManager" in window) || !("Notification" in window)) {
      throw new Error("Este navegador no admite Push en esta instalación. Usá la PWA instalada en un navegador compatible.");
    }
    if (Notification.permission === "denied") {
      throw new Error("Las notificaciones están bloqueadas en el navegador. Habilitalas desde los ajustes del sitio.");
    }

    // Request permission directly from the button gesture before awaiting network work.
    const permission = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
    if (permission !== "granted") throw new Error("No se concedió permiso para enviar notificaciones.");

    const config = await loadConfig();
    if (!config.enabled || !config.publicKey) {
      throw new Error("El servidor todavía no tiene configuradas las claves VAPID para activar Push.");
    }

    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(config.publicKey),
      });
    }
    await syncCurrentSubscription(subscription);
    setStatus("Este dispositivo quedó registrado para recibir notificaciones de MAISON JB.", "success");
    await refreshNotifications({ silent: true });
    updatePushControls();
  } catch (error) {
    setStatus(error.message || "No se pudo activar Push en este dispositivo.", "error");
  } finally {
    if (button) button.disabled = false;
  }
}

async function updatePushControls() {
  const button = document.querySelector("[data-admin-push-enable]");
  const hint = document.querySelector("[data-admin-push-hint]");
  const testButton = document.querySelector("[data-admin-push-test]");
  const disableButton = document.querySelector("[data-admin-push-disable]");
  if (!button || !hint) return;
  if (!window.isSecureContext || !("serviceWorker" in navigator) ||
      !("PushManager" in window) || !("Notification" in window)) {
    button.disabled = true;
    hint.textContent = "Push no está disponible en este navegador.";
    if (testButton) testButton.hidden = true;
    if (disableButton) disableButton.hidden = true;
    return;
  }
  try {
    const config = await loadConfig();
    if (!config.enabled) {
      button.disabled = true;
      hint.textContent = "Falta configurar las claves VAPID del servidor. La interfaz ya quedó preparada.";
      if (testButton) testButton.hidden = true;
      if (disableButton) disableButton.hidden = true;
      return;
    }
    if (Notification.permission === "denied") {
      button.disabled = true;
      hint.textContent = "El permiso está bloqueado en los ajustes del navegador.";
      if (testButton) testButton.hidden = true;
      if (disableButton) disableButton.hidden = true;
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) await syncCurrentSubscription(subscription);
    button.disabled = false;
    button.textContent = subscription ? "Sincronizar este dispositivo" : "Activar notificaciones";
    hint.textContent = subscription
      ? "Este dispositivo está listo para recibir alertas."
      : "Activá Push para recibir alertas aunque cierres el panel.";
    if (testButton) testButton.hidden = !subscription;
    if (disableButton) disableButton.hidden = !subscription;
  } catch (error) {
    button.disabled = true;
    hint.textContent = error.message || "No se pudo comprobar la configuración Push.";
    if (testButton) testButton.hidden = true;
    if (disableButton) disableButton.hidden = true;
  }
}

async function disablePush() {
  const disableButton = document.querySelector("[data-admin-push-disable]");
  if (disableButton) disableButton.disabled = true;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      setStatus("Este dispositivo no tiene una suscripción Push activa.", "info");
      return;
    }
    const snapshot = subscription.toJSON();
    const unsubscribed = await subscription.unsubscribe();
    if (!unsubscribed) throw new Error("El navegador no confirmó la desactivación de Push.");
    await request("/api/admin/push/subscriptions/current", {
      method: "DELETE",
      body: JSON.stringify({ subscription: snapshot }),
    });
    setStatus("Este dispositivo ya no recibirá notificaciones de MAISON JB.", "success");
    await updatePushControls();
  } catch (error) {
    setStatus(error.message || "No se pudo desactivar Push en este dispositivo.", "error");
  } finally {
    if (disableButton) disableButton.disabled = false;
  }
}

async function sendTestNotification() {
  const button = document.querySelector("[data-admin-push-test]");
  if (button) button.disabled = true;
  try {
    const result = await request("/api/admin/notifications/test", {
      method: "POST",
      body: JSON.stringify({}),
    });
    await refreshNotifications({ silent: true });
    if (result.push?.sent > 0) {
      setStatus("Notificación de prueba enviada a " + result.push.sent + " dispositivo(s).", "success");
    } else {
      setStatus("La notificación quedó en el centro del Admin, pero no se pudo enviar Push. Revisá la configuración del servidor.", "warning");
    }
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    if (button) button.disabled = false;
  }
}

function createPanel() {
  const root = createElement("div");
  root.className = "admin-push-notifications";

  const openButton = createElement("button");
  openButton.className = "admin-notifications-trigger";
  openButton.type = "button";
  openButton.dataset.adminNotificationsOpen = "";
  openButton.setAttribute("aria-expanded", "false");
  openButton.setAttribute("aria-controls", "admin-notifications-panel");
  const bell = createElement("span", "🔔");
  bell.setAttribute("aria-hidden", "true");
  const triggerLabel = createElement("span", "Notificaciones");
  const count = createElement("span");
  count.className = "admin-notification-count";
  count.dataset.adminNotificationCount = "";
  count.hidden = true;
  openButton.append(bell, triggerLabel, count);

  const panel = createElement("section");
  panel.className = "admin-notifications-panel";
  panel.id = "admin-notifications-panel";
  panel.dataset.adminNotificationsPanel = "";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Centro de notificaciones");

  const header = createElement("header");
  header.className = "admin-notifications-panel__header";
  const headingGroup = createElement("div");
  const eyebrow = createElement("p", "MAISON JB");
  eyebrow.className = "eyebrow";
  const heading = createElement("h2", "Notificaciones");
  headingGroup.append(eyebrow, heading);
  const closeButton = createElement("button", "×");
  closeButton.className = "admin-notifications-close";
  closeButton.type = "button";
  closeButton.dataset.adminNotificationsClose = "";
  closeButton.setAttribute("aria-label", "Cerrar notificaciones");
  header.append(headingGroup, closeButton);

  const controls = createElement("div");
  controls.className = "admin-notifications-controls";
  const enableButton = createElement("button", "Activar notificaciones");
  enableButton.className = "button button-outline";
  enableButton.type = "button";
  enableButton.dataset.adminPushEnable = "";
  const testButton = createElement("button", "Enviar prueba");
  testButton.className = "button button-dark";
  testButton.type = "button";
  testButton.dataset.adminPushTest = "";
  testButton.hidden = true;
  const disableButton = createElement("button", "Desactivar en este dispositivo");
  disableButton.className = "button button-outline";
  disableButton.type = "button";
  disableButton.dataset.adminPushDisable = "";
  disableButton.hidden = true;
  controls.append(enableButton, testButton, disableButton);

  const hint = createElement("p", "Comprobando disponibilidad de Push…");
  hint.className = "admin-notifications-hint";
  hint.dataset.adminPushHint = "";
  const status = createElement("p");
  status.className = "admin-notifications-status";
  status.dataset.adminPushStatus = "";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.hidden = true;
  const list = createElement("div");
  list.className = "admin-notifications-list";
  list.dataset.adminNotificationList = "";
  const empty = createElement("p", "No hay notificaciones pendientes.");
  empty.className = "admin-notifications-empty";
  empty.dataset.adminNotificationEmpty = "";
  empty.hidden = true;

  const footer = createElement("footer");
  footer.className = "admin-notifications-panel__footer";
  const refreshButton = createElement("button", "Actualizar");
  refreshButton.className = "admin-notifications-refresh";
  refreshButton.type = "button";
  refreshButton.dataset.adminNotificationsRefresh = "";
  const privacyNote = createElement("span", "Las alertas no muestran datos privados en la pantalla bloqueada.");
  footer.append(refreshButton, privacyNote);

  panel.append(header, controls, hint, status, list, empty, footer);
  root.append(openButton, panel);

  const adminTitle = actions.closest(".admin-title");
  const setOpen = open => {
    panel.hidden = !open;
    adminTitle?.classList.toggle("admin-notifications-open", Boolean(open));
    openButton.setAttribute("aria-expanded", String(open));
    if (open) void refreshNotifications();
  };
  openButton.addEventListener("click", () => setOpen(panel.hidden));
  closeButton.addEventListener("click", () => setOpen(false));
  enableButton.addEventListener("click", () => void enablePush());
  testButton.addEventListener("click", () => void sendTestNotification());
  disableButton.addEventListener("click", () => void disablePush());
  refreshButton.addEventListener("click", () => void refreshNotifications());
  actions.classList.add("has-admin-push-notifications");
  actions.prepend(root);
  if (new URLSearchParams(location.search).has("notification")) setOpen(true);
}

function initialize() {
  if (initialized || !dashboard || !actions) return;
  initialized = true;
  createPanel();
  void updatePushControls();
  void refreshNotifications({ silent: true });
  window.setInterval(() => {
    if (!dashboard.hidden) void refreshNotifications({ silent: true });
  }, 60_000);
  window.addEventListener("focus", () => {
    if (!dashboard.hidden) void refreshNotifications({ silent: true });
  });
  const observer = new MutationObserver(() => {
    if (!dashboard.hidden) {
      void updatePushControls();
      void refreshNotifications({ silent: true });
    }
  });
  observer.observe(dashboard, { attributes: true, attributeFilter: ["hidden"] });
}

if (dashboard && actions) initialize();
