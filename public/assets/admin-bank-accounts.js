import { readAdminSessionToken, clearAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
let accounts = [];
let transactions = [];
let loadingPromise = null;
let initialized = false;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

function formatMoney(value, currency) {
  const code = String(currency ?? "NIO").toUpperCase();
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("es-NI", {
    style: "currency", currency: code, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function notify(selector, message, error = false) {
  const host = $(selector);
  if (!host) return;
  host.textContent = message;
  host.style.color = error ? "#a34436" : "";
}

async function api(path, options = {}) {
  const route = String(path).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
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
    if (response.status === 401) clearAdminSessionToken();
    throw new Error(result.message || "La operación bancaria no pudo completarse.");
  }
  return result;
}

function accountOptions(selected = "", currency = null) {
  const matches = accounts.filter(account => account.isActive && (!currency || account.currency === currency));
  return '<option value="">Seleccioná una cuenta bancaria</option>' +
    matches.map(account => '<option value="' + escapeHtml(account.id) + '"' +
      (String(account.id) === String(selected) ? " selected" : "") + ">" +
      escapeHtml(account.bankName + " · " + account.accountAlias + " · " + account.currency) +
      "</option>").join("");
}

function syncSelect(select, currency = null) {
  if (!select) return;
  const selected = select.value;
  const next = accountOptions(selected, currency);
  select.innerHTML = next;
  if (selected && ![...select.options].some(option => option.value === selected)) select.value = "";
}

function addBankSelect(row, kind) {
  const host = row?.querySelector(".sale-payment-row-fields");
  if (!host) return;
  const attr = kind === "sale" ? "data-sale-bank-account" : "data-credit-bank-account";
  let label = host.querySelector("[data-bank-select-field]");
  if (!label) {
    label = document.createElement("label");
    label.dataset.bankSelectField = kind;
    label.textContent = "Cuenta bancaria";
    const select = document.createElement("select");
    select.setAttribute(attr, "");
    select.required = true;
    label.append(select);
    host.append(label);
  }
  const select = label.querySelector("select");
  select.setAttribute(attr, "");
  const currencySelector = row.querySelector(kind === "sale" ? "[data-sale-payment-currency]" : "[data-credit-payment-currency]");
  syncSelect(select, currencySelector?.value || null);
}

function removeBankSelect(row) {
  row?.querySelector("[data-bank-select-field]")?.remove();
}

function syncSalePaymentRow(row, kind) {
  const methodSelector = row?.querySelector(kind === "sale" ? "[data-sale-payment-method]" : "[data-credit-payment-method]");
  if (!methodSelector) return;
  if (methodSelector.value === "transfer") addBankSelect(row, kind);
  else removeBankSelect(row);
}

function syncPurchaseSelector(methodSelector, fieldId, selectId) {
  const field = $("#" + fieldId);
  const select = $("#" + selectId);
  if (!field || !select || !methodSelector) return;
  const visible = methodSelector.value === "transfer";
  field.hidden = !visible;
  select.required = visible;
  if (visible) syncSelect(select);
  else select.value = "";
}

function syncExpenseSelector() {
  const method = $("#operating-expense-form [name='initialPaymentMethod']");
  const amount = $("#operating-expense-form [name='initialPayment']");
  const field = $("#operating-expense-payment-bank-field");
  const select = $("#operating-expense-payment-bank-account");
  if (!method || !field || !select) return;
  const visible = method.value === "transfer" && Number(amount?.value || 0) > 0;
  field.hidden = !visible;
  select.required = visible;
  if (visible) syncSelect(select, $("#operating-expense-currency")?.value || null);
  else select.value = "";
}

function syncOperatingExpensePaymentSelector() {
  const method = $("#operating-expense-payment-entry-method");
  const field = $("#operating-expense-payment-entry-bank-field");
  const select = $("#operating-expense-payment-entry-bank-account");
  if (!method || !field || !select) return;
  const visible = method.value === "transfer";
  field.hidden = !visible;
  select.required = visible;
  if (visible) syncSelect(select, $("#operating-expense-payment-dialog")?.dataset.currency || null);
  else select.value = "";
}

function syncAllPaymentSelectors() {
  document.querySelectorAll("[data-sale-payment-line]").forEach(row => syncSalePaymentRow(row, "sale"));
  document.querySelectorAll("[data-credit-payment-line]").forEach(row => syncSalePaymentRow(row, "credit"));
  syncPurchaseSelector($("#purchase-initial-payment-method"), "purchase-initial-payment-bank-field", "purchase-initial-payment-bank-account");
  syncPurchaseSelector($("#purchase-payment-method"), "purchase-payment-bank-field", "purchase-payment-bank-account");
  syncExpenseSelector();
  syncOperatingExpensePaymentSelector();
}

function renderAccounts() {
  const active = accounts.filter(account => account.isActive);
  const currencies = [...new Set(accounts.map(account => account.currency))].sort();
  const totals = $("#bank-account-currency-totals");
  if (totals) {
    totals.innerHTML = currencies.length
      ? '<div class="dashboard-finance-grid">' + currencies.map(currency => {
          const total = active.filter(account => account.currency === currency)
            .reduce((sum, account) => sum + Number(account.balance || 0), 0);
          const count = active.filter(account => account.currency === currency).length;
          return '<article class="admin-card"><span class="muted">Saldo bancario activo · ' + escapeHtml(currency) +
            '</span><strong>' + escapeHtml(formatMoney(total, currency)) + '</strong><small class="muted">' +
            count + ' cuenta(s) activa(s)</small></article>';
        }).join("") + "</div>"
      : '<p class="muted">Todavía no hay cuentas registradas.</p>';
  }
  const host = $("#bank-account-list");
  if (host) {
    host.innerHTML = accounts.length
      ? '<div class="bank-account-list">' + accounts.map(account =>
          '<article class="admin-card bank-account-card"><div class="card-heading"><div><p class="eyebrow">' +
          escapeHtml(account.bankName) + ' · ' + escapeHtml(account.currency) + '</p><h3>' +
          escapeHtml(account.accountAlias) + '</h3></div><span class="muted">' +
          (account.isActive ? "Activa" : "Inactiva") + '</span></div><p class="muted">Titular: ' +
          escapeHtml(account.holderName) + '</p><strong>' + escapeHtml(formatMoney(account.balance, account.currency)) +
          '</strong><small class="muted">' + Number(account.movementCount || 0) +
          ' movimientos</small><button type="button" class="button button-outline" data-bank-account-toggle="' +
          escapeHtml(account.id) + '" data-active="' + (account.isActive ? "true" : "false") + '">' +
          (account.isActive ? "Desactivar cuenta" : "Reactivar cuenta") + '</button></article>'
        ).join("") + "</div>"
      : '<p class="muted">Registrá tu primera cuenta bancaria para comenzar a controlar los saldos.</p>';
  }
  ["#bank-movement-account", "#bank-transfer-from", "#bank-transfer-to"].forEach(selector => {
    const select = $(selector);
    if (select) syncSelect(select);
  });
  syncAllPaymentSelectors();
}

function renderTransactions() {
  const host = $("#bank-transaction-history");
  if (!host) return;
  if (!transactions.length) {
    host.innerHTML = '<p class="muted">No hay movimientos registrados.</p>';
    return;
  }
  host.innerHTML = '<div class="table-scroll"><table class="admin-table"><thead><tr><th>Fecha</th><th>Cuenta</th><th>Concepto</th><th>Tipo</th><th>Importe</th></tr></thead><tbody>' +
    transactions.map(item => '<tr><td>' + escapeHtml(new Date(item.createdAt).toLocaleString("es-NI")) +
      '</td><td>' + escapeHtml(item.bankName + " · " + item.accountAlias) + '</td><td>' +
      escapeHtml(item.description) + '</td><td>' + escapeHtml(item.transactionType.replaceAll("_", " ")) +
      '</td><td><strong>' + (item.direction === "outflow" ? "− " : "+ ") +
      escapeHtml(formatMoney(item.amount, item.currency)) + '</strong></td></tr>').join("") +
    "</tbody></table></div>";
}

async function loadAccountOptions() {
  const result = await api("/api/admin/bank-accounts/options");
  accounts = Array.isArray(result.accounts) ? result.accounts : [];
  syncAllPaymentSelectors();
  return accounts;
}

async function loadAccounts({ force = false } = {}) {
  if (loadingPromise && !force) return loadingPromise;
  loadingPromise = api("/api/admin/bank-accounts")
    .then(result => {
      accounts = Array.isArray(result.accounts) ? result.accounts : [];
      transactions = Array.isArray(result.transactions) ? result.transactions : [];
      renderAccounts();
      renderTransactions();
      return accounts;
    })
    .catch(error => {
      notify("#bank-account-create-message", error.message, true);
      throw error;
    })
    .finally(() => { loadingPromise = null; });
  return loadingPromise;
}

function initializeForms() {
  if (initialized) return;
  initialized = true;

  $("#bank-accounts-refresh")?.addEventListener("click", () => loadAccounts({ force: true }).catch(() => {}));

  $("#bank-account-create-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const body = {
        bankName: $("#bank-account-bank").value,
        holderName: $("#bank-account-holder").value,
        accountAlias: $("#bank-account-alias").value,
        currency: $("#bank-account-currency").value,
        openingBalance: Number($("#bank-account-opening").value || 0),
      };
      await api("/api/admin/bank-accounts", { method: "POST", body: JSON.stringify(body) });
      form.reset();
      $("#bank-account-opening").value = "0";
      notify("#bank-account-create-message", "Cuenta bancaria registrada.");
      try {
        await loadAccounts({ force: true });
      } catch {
        notify("#bank-account-create-message", "Cuenta registrada, pero no se pudo actualizar la lista. Usá Actualizar para verificarla.", true);
      }
    } catch (error) {
      notify("#bank-account-create-message", error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $("#bank-movement-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const accountId = $("#bank-movement-account").value;
      if (!accountId) throw new Error("Seleccioná una cuenta bancaria.");
      await api("/api/admin/bank-accounts/" + encodeURIComponent(accountId) + "/movements", {
        method: "POST",
        body: JSON.stringify({
          direction: $("#bank-movement-direction").value,
          amount: Number($("#bank-movement-amount").value),
          description: $("#bank-movement-description").value,
        }),
      });
      event.currentTarget.reset();
      notify("#bank-movement-message", "Movimiento bancario registrado.");
      await loadAccounts({ force: true });
    } catch (error) {
      notify("#bank-movement-message", error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $("#bank-transfer-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api("/api/admin/bank-accounts/transfers", {
        method: "POST",
        body: JSON.stringify({
          fromAccountId: $("#bank-transfer-from").value,
          toAccountId: $("#bank-transfer-to").value,
          amount: Number($("#bank-transfer-amount").value),
          description: $("#bank-transfer-description").value,
        }),
      });
      event.currentTarget.reset();
      $("#bank-transfer-description").value = "Transferencia entre cuentas";
      notify("#bank-transfer-message", "Transferencia registrada en las dos cuentas.");
      await loadAccounts({ force: true });
    } catch (error) {
      notify("#bank-transfer-message", error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $("#bank-account-list")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-bank-account-toggle]");
    if (!button) return;
    button.disabled = true;
    try {
      const isActive = button.dataset.active !== "true";
      await api("/api/admin/bank-accounts/" + encodeURIComponent(button.dataset.bankAccountToggle), {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
      await loadAccounts({ force: true });
    } catch (error) {
      notify("#bank-account-create-message", error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  document.addEventListener("change", event => {
    const target = event.target;
    if (target.matches("[data-sale-payment-method]")) {
      syncSalePaymentRow(target.closest("[data-sale-payment-line]"), "sale");
      if (target.value === "transfer") loadAccountOptions().catch(() => {});
    }
    if (target.matches("[data-credit-payment-method]")) {
      syncSalePaymentRow(target.closest("[data-credit-payment-line]"), "credit");
      if (target.value === "transfer") loadAccountOptions().catch(() => {});
    }
    if (target.matches("[data-sale-payment-currency]") && target.closest("[data-sale-payment-line]")?.querySelector("[data-sale-payment-method]")?.value === "transfer") {
      syncSalePaymentRow(target.closest("[data-sale-payment-line]"), "sale");
    }
    if (target.matches("[data-credit-payment-currency]") && target.closest("[data-credit-payment-line]")?.querySelector("[data-credit-payment-method]")?.value === "transfer") {
      syncSalePaymentRow(target.closest("[data-credit-payment-line]"), "credit");
    }
    if (target.matches("#purchase-initial-payment-method")) {
      syncPurchaseSelector(target, "purchase-initial-payment-bank-field", "purchase-initial-payment-bank-account");
      if (target.value === "transfer") loadAccountOptions().catch(() => {});
    }
    if (target.matches("#purchase-payment-method")) {
      syncPurchaseSelector(target, "purchase-payment-bank-field", "purchase-payment-bank-account");
      if (target.value === "transfer") loadAccountOptions().catch(() => {});
    }
    if (target.matches("#operating-expense-form [name='initialPaymentMethod']")) {
      syncExpenseSelector();
      if (target.value === "transfer" && Number($("#operating-expense-form [name='initialPayment']")?.value || 0) > 0) loadAccountOptions().catch(() => {});
    }
    if (target.matches("#operating-expense-form [name='initialPayment']")) syncExpenseSelector();
    if (target.matches("#operating-expense-currency")) syncExpenseSelector();
    if (target.matches("#operating-expense-payment-entry-method")) {
      syncOperatingExpensePaymentSelector();
      if (target.value === "transfer") loadAccountOptions().catch(() => {});
    }
  });

  document.querySelector("#dashboard")?.addEventListener("jb:admin-operation-view-change", event => {
    if (event.detail?.module === "home" && event.detail?.view === "bank-accounts") {
      loadAccounts({ force: true }).catch(() => {});
    }
  });
  document.querySelector("#dashboard")?.addEventListener("jb:admin-module-change", event => {
    if (["sales", "expenses", "credits", "home", "catalog"].includes(event.detail?.module)) {
      loadAccountOptions().catch(() => {});
    }
  });
  syncAllPaymentSelectors();
  loadAccountOptions().catch(() => {});
}

initializeForms();
