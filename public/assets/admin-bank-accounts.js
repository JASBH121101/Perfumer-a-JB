import { readAdminSessionToken, clearAdminSessionToken } from "./admin-session.js?v=20261211-remember-me-v2";

const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !apiBaseUrl;

let accounts = [];
let initialized = false;
let selectedAccountId = "";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

function formatMoney(amount, currency) {
  const value = Number(amount);
  try {
    return new Intl.NumberFormat("es-NI", {
      style: "currency",
      currency: String(currency || "NIO"),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return String(currency || "") + " " + (Number.isFinite(value) ? value.toFixed(2) : "0.00");
  }
}

function localDateTimeValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function toIsoDateTime(value) {
  const parsed = new Date(String(value || ""));
  if (!Number.isFinite(parsed.getTime())) throw new TypeError("Ingresá una fecha y hora válida.");
  return parsed.toISOString();
}

function showMessage(selector, value, isError = false) {
  const node = $(selector);
  if (!node) return;
  node.textContent = String(value ?? "");
  node.dataset.tone = isError ? "error" : "success";
}

async function api(path, options = {}) {
  if (API_NOT_CONFIGURED) throw new Error("La API segura no está configurada en este entorno.");
  const route = String(path).replace(/^\/api\//u, "");
  const endpoint = new URL(route, API_ROOT);
  const token = readAdminSessionToken();
  const response = await fetch(endpoint, {
    ...options,
    cache: "no-store",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearAdminSessionToken();
    const error = new Error(payload.message || "La operación bancaria no pudo completarse.");
    error.status = response.status;
    error.code = payload.error || null;
    throw error;
  }
  return payload;
}

function accountOptionLabel(account) {
  return [
    account.bankName,
    account.currency,
    account.accountSuffix ? "•••• " + account.accountSuffix : "",
  ].filter(Boolean).join(" · ");
}

function fillAccountSelect(select, rows, placeholder, selected = "") {
  if (!select) return;
  select.innerHTML = '<option value="">' + escapeHtml(placeholder) + "</option>" +
    rows.map(account => '<option value="' + escapeHtml(account.id) + '">' +
      escapeHtml(accountOptionLabel(account)) + "</option>").join("");
  if (rows.some(account => String(account.id) === String(selected))) select.value = String(selected);
}

function renderCurrencySummary() {
  const host = $("#bank-account-currency-summary");
  if (!host) return;
  const active = accounts.filter(account => account.isActive);
  const currencies = [...new Set(active.map(account => account.currency))].sort();
  if (!currencies.length) {
    host.innerHTML = '<p class="muted">Todavía no hay cuentas bancarias activas.</p>';
    return;
  }
  host.innerHTML = '<div class="bank-account-currency-grid">' + currencies.map(currency => {
    const group = active.filter(account => account.currency === currency);
    const total = group.reduce((sum, account) => sum + Number(account.currentBalance || 0), 0);
    return '<article class="stat-card"><span>Total disponible en ' + escapeHtml(currency) + '</span><strong>' +
      escapeHtml(formatMoney(total, currency)) + '</strong><small>' + group.length +
      (group.length === 1 ? " cuenta activa" : " cuentas activas") + "</small></article>";
  }).join("") + "</div>";
}

function renderAccounts() {
  const host = $("#bank-accounts-list");
  if (!host) return;
  if (!accounts.length) {
    host.innerHTML = '<p class="muted">Aún no se registran cuentas bancarias. Agregá Lafise, Banpro o BAC para comenzar.</p>';
    return;
  }
  host.innerHTML = accounts.map(account =>
    '<article class="bank-account-card' + (account.isActive ? "" : " is-inactive") + '">' +
      '<div class="bank-account-card-main">' +
        '<div class="bank-account-card-heading"><strong>' + escapeHtml(account.bankName) + '</strong>' +
          '<span class="bank-account-status">' + (account.isActive ? "Activa" : "Inactiva") + "</span></div>" +
        '<p class="muted">' + escapeHtml(account.accountHolder) + " · " +
          (account.accountSuffix ? "•••• " + escapeHtml(account.accountSuffix) : "Sin terminación registrada") +
          " · " + escapeHtml(account.currency) + "</p>" +
        '<div class="bank-account-card-balances"><span>Saldo inicial <strong>' +
          escapeHtml(formatMoney(account.openingBalance, account.currency)) +
          '</strong></span><span>Saldo actual <strong>' +
          escapeHtml(formatMoney(account.currentBalance, account.currency)) +
          "</strong></span></div>" +
        '<small class="muted">' + Number(account.movementCount || 0).toLocaleString("es-NI") +
          (Number(account.movementCount || 0) === 1 ? " movimiento registrado" : " movimientos registrados") + "</small>" +
      "</div>" +
      '<div class="bank-account-card-actions">' +
        '<button class="button button-outline" type="button" data-bank-account-movements="' + escapeHtml(account.id) + '">Movimientos</button>' +
        '<button class="button button-outline" type="button" data-bank-account-toggle="' + escapeHtml(account.id) +
          '" data-active="' + (account.isActive ? "false" : "true") + '">' +
          (account.isActive ? "Desactivar" : "Activar") + "</button>" +
      "</div>" +
    "</article>"
  ).join("");

  host.querySelectorAll("[data-bank-account-movements]").forEach(button => {
    button.addEventListener("click", () => {
      const filter = $("#bank-movements-filter");
      if (filter) filter.value = button.dataset.bankAccountMovements;
      void loadMovements(button.dataset.bankAccountMovements);
    });
  });
  host.querySelectorAll("[data-bank-account-toggle]").forEach(button => {
    button.addEventListener("click", () => void setAccountActive(
      button.dataset.bankAccountToggle,
      button.dataset.active === "true",
    ));
  });
}

function renderMovements(rows) {
  const host = $("#bank-account-movements");
  if (!host) return;
  if (!rows.length) {
    host.innerHTML = '<p class="muted">No hay movimientos registrados en esta cuenta.</p>';
    return;
  }
  host.innerHTML = '<div class="table-wrap admin-table-wrap bank-account-movements-wrap"><table>' +
    "<thead><tr><th>Fecha</th><th>Concepto</th><th>Origen</th><th>Entrada</th><th>Salida</th></tr></thead><tbody>" +
    rows.map(movement => {
      const incoming = movement.direction === "inflow";
      const source = {
        manual: "Manual",
        sale_payment: "Cobro de venta",
        purchase_payment: "Pago a proveedor",
        operating_expense: "Gasto operativo",
        transfer: "Transferencia interna",
      }[movement.sourceType] || movement.sourceType;
      return "<tr><td>" + escapeHtml(movement.occurredAt) + "</td><td>" +
        escapeHtml(movement.description) + "</td><td>" + escapeHtml(source) +
        "</td><td>" + (incoming ? escapeHtml(formatMoney(movement.amount, movement.currency)) : "—") +
        "</td><td>" + (!incoming ? escapeHtml(formatMoney(movement.amount, movement.currency)) : "—") +
        "</td></tr>";
    }).join("") + "</tbody></table></div>";
}

function populateAllAccountSelects() {
  const active = accounts.filter(account => account.isActive);
  fillAccountSelect($("#bank-movement-account"), active, "Seleccioná una cuenta", $("#bank-movement-account")?.value);
  fillAccountSelect($("#bank-transfer-from"), active, "Seleccioná cuenta de origen", $("#bank-transfer-from")?.value);
  fillAccountSelect($("#bank-transfer-to"), active, "Seleccioná cuenta de destino", $("#bank-transfer-to")?.value);
  fillAccountSelect($("#bank-movements-filter"), accounts, "Seleccioná una cuenta", selectedAccountId);
}

async function refreshAccounts({ preserveSelection = true } = {}) {
  const previous = preserveSelection ? ($("#bank-movements-filter")?.value || selectedAccountId) : "";
  const result = await api("/api/admin/bank-accounts");
  accounts = Array.isArray(result.accounts) ? result.accounts : [];
  selectedAccountId = accounts.some(account => String(account.id) === String(previous))
    ? String(previous)
    : (accounts.find(account => account.isActive)?.id || "");
  renderCurrencySummary();
  renderAccounts();
  populateAllAccountSelects();
  if (selectedAccountId) {
    const filter = $("#bank-movements-filter");
    if (filter) filter.value = selectedAccountId;
    await loadMovements(selectedAccountId);
  } else {
    const host = $("#bank-account-movements");
    if (host) host.innerHTML = '<p class="muted">Seleccioná una cuenta para consultar sus movimientos.</p>';
  }
}

async function loadMovements(accountId) {
  if (!accountId) return;
  selectedAccountId = String(accountId);
  const host = $("#bank-account-movements");
  if (host) host.innerHTML = '<p class="muted">Cargando movimientos…</p>';
  try {
    const result = await api("/api/admin/bank-accounts/" + encodeURIComponent(accountId) + "/movements?limit=100");
    renderMovements(Array.isArray(result.movements) ? result.movements : []);
  } catch (error) {
    if (host) host.textContent = error.message;
  }
}

async function setAccountActive(accountId, isActive) {
  try {
    const result = await api("/api/admin/bank-accounts/" + encodeURIComponent(accountId) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    });
    if (!result.success) throw new Error("No se confirmó el cambio de estado de la cuenta.");
    await refreshAccounts();
    showMessage("#bank-account-message", isActive ? "Cuenta bancaria activada." : "Cuenta bancaria desactivada.");
  } catch (error) {
    showMessage("#bank-account-message", error.message, true);
  }
}

function initializeForms() {
  const accountForm = $("#bank-account-form");
  const movementForm = $("#bank-movement-form");
  const transferForm = $("#bank-transfer-form");
  if (!accountForm || accountForm.dataset.initialized === "true") return;
  accountForm.dataset.initialized = "true";
  movementForm?.setAttribute("data-initialized", "true");
  transferForm?.setAttribute("data-initialized", "true");

  const movementDate = $("#bank-movement-date");
  const transferDate = $("#bank-transfer-date");
  if (movementDate && !movementDate.value) movementDate.value = localDateTimeValue();
  if (transferDate && !transferDate.value) transferDate.value = localDateTimeValue();

  accountForm.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = accountForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    const payload = {
      bankName: $("#bank-account-bank")?.value,
      accountHolder: $("#bank-account-holder")?.value,
      accountSuffix: $("#bank-account-suffix")?.value,
      currency: $("#bank-account-currency")?.value,
      openingBalance: $("#bank-account-opening-balance")?.value,
    };
    try {
      const result = await api("/api/admin/bank-accounts", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!result.success || !result.account) throw new Error("No se confirmó el registro de la cuenta.");
      accountForm.reset();
      $("#bank-account-opening-balance").value = "0";
      await refreshAccounts({ preserveSelection: false });
      showMessage("#bank-account-message", "Cuenta bancaria registrada correctamente.");
    } catch (error) {
      showMessage("#bank-account-message", error.message, true);
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  movementForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = movementForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const payload = {
        direction: $("#bank-movement-direction")?.value,
        amount: $("#bank-movement-amount")?.value,
        description: $("#bank-movement-description")?.value,
        occurredAt: toIsoDateTime(movementDate?.value),
      };
      const accountId = $("#bank-movement-account")?.value;
      const result = await api("/api/admin/bank-accounts/" + encodeURIComponent(accountId) + "/movements", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!result.success) throw new Error("No se confirmó el movimiento bancario.");
      movementForm.reset();
      if (movementDate) movementDate.value = localDateTimeValue();
      await refreshAccounts();
      showMessage("#bank-movement-message", "Movimiento bancario registrado.");
    } catch (error) {
      showMessage("#bank-movement-message", error.message, true);
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  transferForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = transferForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const result = await api("/api/admin/bank-account-transfers", {
        method: "POST",
        body: JSON.stringify({
          fromAccountId: $("#bank-transfer-from")?.value,
          toAccountId: $("#bank-transfer-to")?.value,
          amount: $("#bank-transfer-amount")?.value,
          description: $("#bank-transfer-description")?.value,
          transferredAt: toIsoDateTime(transferDate?.value),
        }),
      });
      if (!result.success) throw new Error("No se confirmó la transferencia interna.");
      transferForm.reset();
      if (transferDate) transferDate.value = localDateTimeValue();
      await refreshAccounts();
      showMessage("#bank-transfer-message", "Transferencia interna registrada en ambas cuentas.");
    } catch (error) {
      showMessage("#bank-transfer-message", error.message, true);
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  $("#bank-accounts-refresh")?.addEventListener("click", () => void refreshAccounts().catch(error =>
    showMessage("#bank-account-message", error.message, true)));
  $("#bank-movements-filter")?.addEventListener("change", event => void loadMovements(event.currentTarget.value));
}

function boot() {
  if (initialized) return;
  const nav = $("#admin-nav-banks");
  const panel = $("#admin-panel-banks");
  const dashboard = $("#dashboard");
  if (!nav || !panel || !dashboard) return;
  initialized = true;
  initializeForms();
  dashboard.addEventListener("jb:admin-module-change", event => {
    if (event.detail?.module === "banks") void refreshAccounts().catch(error =>
      showMessage("#bank-account-message", error.message, true));
  });
  void refreshAccounts().then(() => {
    nav.hidden = false;
  }).catch(error => {
    nav.hidden = true;
    panel.hidden = true;
    if (error.status !== 403 && error.status !== 401) {
      const host = $("#bank-accounts-list");
      if (host) host.textContent = error.message;
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
