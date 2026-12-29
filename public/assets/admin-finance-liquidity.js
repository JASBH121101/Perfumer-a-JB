import { readAdminSessionToken, clearAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);

let inFlight = null;
let initialized = false;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/gu, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

function formatMoney(value, currency) {
  const code = String(currency ?? "NIO").toUpperCase();
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("es-NI", {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

async function api(path) {
  const endpoint = new URL(String(path).replace(/^\\//u, ""), API_ROOT);
  const token = readAdminSessionToken();
  const response = await fetch(endpoint, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) clearAdminSessionToken();
    throw new Error(result.message || "No se pudo consultar la distribución financiera.");
  }
  if (result?.success !== true) throw new Error("La API no confirmó los saldos financieros.");
  return result;
}

function cashBalancesByCurrency(cashState) {
  const session = cashState?.session ?? null;
  const values = new Map();
  for (const balance of session?.balances ?? []) {
    const currency = String(balance.currency ?? "").trim().toUpperCase();
    if (!currency) continue;
    const amount = session.status === "open"
      ? Number(balance.expected ?? 0)
      : Number(balance.closing ?? balance.expected ?? 0);
    values.set(currency, Number.isFinite(amount) ? amount : 0);
  }
  return { values, session };
}

function bankBalancesByCurrency(accounts) {
  const values = new Map();
  for (const account of accounts ?? []) {
    if (account?.isActive === false) continue;
    const currency = String(account?.currency ?? "").trim().toUpperCase();
    if (!currency) continue;
    const amount = Number(account.balance ?? 0);
    values.set(currency, (values.get(currency) ?? 0) + (Number.isFinite(amount) ? amount : 0));
  }
  return values;
}

function renderCurrencyCard(currency, cashAmount, bankAmount, accounts, session) {
  const total = cashAmount + bankAmount;
  const distributionAvailable = total > 0 && cashAmount >= 0 && bankAmount >= 0;
  const cashShare = distributionAvailable ? (cashAmount / total) * 100 : 0;
  const cashPercent = distributionAvailable ? cashShare : null;
  const bankPercent = distributionAvailable ? 100 - cashShare : null;
  const cashLabel = cashAmount < 0
    ? "Saldo esperado de caja · faltante"
    : session?.status === "closed" ? "Último arqueo de caja" : "Saldo esperado de caja";
  const accountRows = (accounts ?? [])
    .filter(account => account?.isActive !== false && String(account?.currency ?? "").toUpperCase() === currency)
    .map(account => '<li><span>' + escapeHtml(account.bankName + " · " + account.accountAlias) +
      '</span><strong>' + escapeHtml(formatMoney(account.balance, currency)) + '</strong></li>')
    .join("");

  const chartStyle = '--cash-share:' + cashShare.toFixed(3) + '%';
  const chartAria = distributionAvailable
    ? 'Distribución de ' + currency + ': saldo de caja registrado ' + cashPercent.toFixed(1) +
      ' por ciento y bancos ' + bankPercent.toFixed(1) + ' por ciento'
    : 'Distribución no disponible para ' + currency +
      ': hay un saldo negativo o no existe un saldo neto positivo.';
  const chart = distributionAvailable
    ? '<div class="finance-liquidity-pie" style="' + chartStyle + '" role="img" aria-label="' +
      escapeHtml(chartAria) + '"></div>'
    : '<div class="finance-liquidity-chart-unavailable" role="status" aria-label="' +
      escapeHtml(chartAria) + '">Distribución no disponible</div>';

  return '<article class="finance-liquidity-currency">' +
    '<div class="finance-liquidity-currency__heading"><div><p class="eyebrow">DISPONIBILIDAD · ' +
    escapeHtml(currency) + '</p><h3>' + escapeHtml(formatMoney(total, currency)) +
    '</h3><small class="muted">Total neto registrado en esta moneda</small></div></div>' +
    '<div class="finance-liquidity-currency__body">' +
      chart +
      '<div class="finance-liquidity-legend">' +
        '<div class="finance-liquidity-legend__item"><span class="finance-liquidity-swatch is-cash"></span>' +
          '<div><span>Saldo de caja</span><strong>' + escapeHtml(formatMoney(cashAmount, currency)) +
          '</strong><small>' + (cashPercent === null ? 'N/D' : cashPercent.toFixed(1) + '%') + '</small></div></div>' +
        '<div class="finance-liquidity-legend__item"><span class="finance-liquidity-swatch is-bank"></span>' +
          '<div><span>Saldo bancario</span><strong>' + escapeHtml(formatMoney(bankAmount, currency)) +
          '</strong><small>' + (bankPercent === null ? 'N/D' : bankPercent.toFixed(1) + '%') + '</small></div></div>' +
      '</div>' +
    '</div>' +
    '<div class="finance-liquidity-details">' +
      '<div><span>' + escapeHtml(cashLabel) + '</span><strong>' + escapeHtml(formatMoney(cashAmount, currency)) + '</strong></div>' +
      '<div><span>Cuentas bancarias activas</span><strong>' + escapeHtml(formatMoney(bankAmount, currency)) + '</strong></div>' +
    '</div>' +
    (accountRows ? '<details class="finance-liquidity-account-details"><summary>Ver desglose por cuenta</summary><ul>' +
      accountRows + '</ul></details>' : '<p class="muted finance-liquidity-empty">No hay cuentas bancarias activas en ' +
      escapeHtml(currency) + '.</p>') +
    '</article>';
}

function renderLiquidity(cashState, bankState) {
  const host = $("#finance-liquidity-content");
  const status = $("#finance-liquidity-status");
  if (!host || !status) return;

  const cashData = cashBalancesByCurrency(cashState);
  const bankData = bankBalancesByCurrency(bankState.accounts);
  const currencies = new Set([
    ...(cashState.currencies ?? []).map(item => String(item.code ?? "").toUpperCase()),
    ...cashData.values.keys(),
    ...bankData.keys(),
  ].filter(Boolean));

  if (!currencies.size) {
    host.innerHTML = '<p class="muted">No hay monedas habilitadas ni saldos para mostrar.</p>';
  } else {
    host.innerHTML = [...currencies].sort().map(currency =>
      renderCurrencyCard(
        currency,
        cashData.values.get(currency) ?? 0,
        bankData.get(currency) ?? 0,
        bankState.accounts ?? [],
        cashData.session,
      )
    ).join("");
  }

  const session = cashData.session;
  const cashStatus = !session
    ? "Sin sesión de caja registrada"
    : session.status === "open"
      ? "Caja abierta · saldo esperado, pendiente de arqueo"
      : "Caja cerrada · último arqueo registrado";
  status.textContent = cashStatus + " · Actualizado " + new Date().toLocaleString("es-NI");
}

async function refreshLiquidity() {
  if (inFlight) return inFlight;
  const host = $("#finance-liquidity-content");
  const status = $("#finance-liquidity-status");
  const button = $("#finance-liquidity-refresh");
  if (button) button.disabled = true;
  if (status) status.textContent = "Actualizando saldos…";
  if (host) host.innerHTML = '<p class="muted">Consultando caja y cuentas bancarias…</p>';

  inFlight = Promise.all([
    api("/api/admin/cash-register/session"),
    api("/api/admin/bank-accounts"),
  ]).then(([cashState, bankState]) => {
    if (!Array.isArray(cashState.currencies) || !Array.isArray(bankState.accounts)) {
      throw new Error("La respuesta financiera está incompleta.");
    }
    renderLiquidity(cashState, bankState);
  }).catch(error => {
    if (status) status.textContent = "No se pudo actualizar la distribución.";
    if (host) host.innerHTML = '<p class="muted" role="alert">' + escapeHtml(error.message) + '</p>';
  }).finally(() => {
    inFlight = null;
    if (button) button.disabled = false;
  });
  return inFlight;
}

function initializeFinanceLiquidity() {
  if (initialized) return;
  const dashboard = $("#dashboard");
  if (!dashboard || !$("#finance-liquidity-panel")) return;
  initialized = true;

  $("#finance-liquidity-refresh")?.addEventListener("click", () => void refreshLiquidity());
  dashboard.addEventListener("jb:admin-surface-change", event => {
    if (event.detail?.surface === "finance-summary") void refreshLiquidity();
  });

  const financeView = dashboard.querySelector('#admin-panel-home [data-operation-view="finance"]');
  if (financeView && !financeView.hidden) void refreshLiquidity();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeFinanceLiquidity, { once: true });
} else {
  initializeFinanceLiquidity();
}
