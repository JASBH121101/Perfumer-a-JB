import { readAdminSessionToken } from "./admin-session.js?v=20261122-remember-me-v2";

const dashboard = document.querySelector("#dashboard");
const panel = document.querySelector("#admin-security-management");
const auditHost = document.querySelector("#admin-security-audit-list");
const backupHost = document.querySelector("#security-backup-list");
const backupForm = document.querySelector("#security-backup-register-form");
const backupMessage = document.querySelector("#security-backup-message");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
let currentUser = null;
let loading = false;

function node(tag, className = "", value = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined && value !== null) element.textContent = String(value);
  return element;
}

function setMessage(message, isError = false) {
  if (!backupMessage) return;
  backupMessage.textContent = String(message || "");
  backupMessage.dataset.tone = isError ? "error" : "success";
}

async function adminApi(path, options = {}) {
  const token = readAdminSessionToken();
  if (!token) throw new Error("Iniciá sesión para consultar el registro de seguridad.");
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
  let payload = {};
  try { payload = await response.json(); } catch {}
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || payload.error || "No se pudo completar la operación.");
  }
  return payload;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("es-NI", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "Fecha no disponible";
}

function renderAudit(events) {
  if (!auditHost) return;
  if (!events.length) {
    auditHost.replaceChildren(node("p", "muted", "No hay eventos de seguridad registrados."));
    return;
  }
  const list = node("div", "admin-security-event-list");
  for (const event of events) {
    const card = node("article", "admin-security-event");
    const heading = node("div", "card-heading");
    heading.append(
      node("strong", "", event.action || "Evento"),
      node("span", "muted", event.outcome === "denied" ? "Denegado" : event.outcome === "failure" ? "Fallido" : "Permitido"),
    );
    card.append(heading);
    card.append(node("p", "muted", [
      event.actorLabel || "Cuenta desconocida",
      event.resourceType || "recurso",
      event.resourceId || "",
    ].filter(Boolean).join(" · ")));
    card.append(node("p", "muted", formatDate(event.occurredAt)));
    list.append(card);
  }
  auditHost.replaceChildren(list);
}

function backupStatusLabel(status) {
  return ({
    started: "Registrado · pendiente de resultado",
    succeeded: "Copia marcada como realizada",
    failed: "Copia marcada como fallida",
    verified: "Verificación manual documentada",
  })[status] || String(status);
}

function renderBackups(backups) {
  if (!backupHost) return;
  if (!backups.length) {
    backupHost.replaceChildren(node("p", "muted", "Todavía no hay referencias de respaldos."));
    return;
  }
  const list = node("div", "admin-security-backup-list");
  for (const backup of backups) {
    const card = node("article", "admin-security-backup");
    card.append(node("strong", "", backup.provider + " · " + backup.reference));
    card.append(node("p", "muted", backupStatusLabel(backup.status)));
    card.append(node("p", "muted", "Registrado: " + formatDate(backup.startedAt)));
    if (backup.completedAt) card.append(node("p", "muted", "Actualizado: " + formatDate(backup.completedAt)));
    if (backup.verifiedAt) {
      card.append(node("p", "muted", "Verificado manualmente: " + formatDate(backup.verifiedAt)));
      card.append(node("p", "muted", "La evidencia registrada es una declaración administrativa; no equivale a una restauración ejecutada por este panel."));
    }
    const actions = node("div", "admin-security-backup-actions");
    if (backup.status === "started") {
      const success = node("button", "button button-outline", "Marcar copia realizada");
      success.type = "button";
      success.dataset.backupId = backup.id;
      success.dataset.backupStatus = "succeeded";
      const failed = node("button", "button button-outline", "Marcar copia fallida");
      failed.type = "button";
      failed.dataset.backupId = backup.id;
      failed.dataset.backupStatus = "failed";
      actions.append(success, failed);
    } else if (backup.status === "succeeded") {
      const evidence = document.createElement("textarea");
      evidence.rows = 2;
      evidence.maxLength = 1000;
      evidence.minLength = 20;
      evidence.dataset.backupEvidence = backup.id;
      evidence.placeholder = "Evidencia de restauración comprobada (mínimo 20 caracteres)";
      evidence.setAttribute("aria-label", "Evidencia de restauración del respaldo " + backup.reference);
      const verify = node("button", "button button-outline", "Registrar verificación manual");
      verify.type = "button";
      verify.dataset.backupId = backup.id;
      verify.dataset.backupStatus = "verified";
      actions.append(evidence, verify);
    }
    if (actions.childElementCount) card.append(actions);
    list.append(card);
  }
  backupHost.replaceChildren(list);
}

async function loadSecurityData() {
  if (loading || !currentUser?.isOwner) return;
  loading = true;
  if (auditHost) auditHost.replaceChildren(node("p", "muted", "Cargando eventos…"));
  if (backupHost) backupHost.replaceChildren(node("p", "muted", "Cargando respaldos…"));
  try {
    const [auditResult, backupResult] = await Promise.all([
      adminApi("/api/admin/security/audit?limit=50"),
      adminApi("/api/admin/security/backups?limit=50"),
    ]);
    renderAudit(Array.isArray(auditResult.events) ? auditResult.events : []);
    renderBackups(Array.isArray(backupResult.backups) ? backupResult.backups : []);
  } catch (error) {
    if (auditHost) auditHost.replaceChildren(node("p", "form-message", error.message));
    if (backupHost) backupHost.replaceChildren(node("p", "form-message", "No se pudo cargar la bitácora."));
  } finally {
    loading = false;
  }
}

async function loadSession() {
  const token = readAdminSessionToken();
  if (!token) {
    if (panel) panel.hidden = true;
    return null;
  }
  const result = await adminApi("/api/auth/me");
  currentUser = result.user || null;
  const allowed = currentUser?.isOwner === true;
  if (panel) panel.hidden = !allowed;
  if (allowed) void loadSecurityData();
  return currentUser;
}

backupForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const formData = new FormData(backupForm);
  const body = {
    provider: String(formData.get("provider") || ""),
    reference: String(formData.get("reference") || "").trim(),
  };
  const button = backupForm.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    await adminApi("/api/admin/security/backups", {
      method: "POST",
      body: JSON.stringify(body),
    });
    backupForm.reset();
    setMessage("Referencia registrada. La copia debe realizarse y comprobarse fuera de este panel.");
    await loadSecurityData();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
});

backupHost?.addEventListener("click", async event => {
  const button = event.target.closest("[data-backup-status]");
  if (!button) return;
  const status = button.dataset.backupStatus;
  const evidenceField = backupHost.querySelector('[data-backup-evidence="' + CSS.escape(button.dataset.backupId) + '"]');
  const verificationEvidence = evidenceField?.value.trim() || "";
  if (status === "verified" && verificationEvidence.length < 20) {
    setMessage("Documentá al menos 20 caracteres de evidencia de restauración.", true);
    evidenceField?.focus();
    return;
  }
  button.disabled = true;
  try {
    await adminApi("/api/admin/security/backups/" + encodeURIComponent(button.dataset.backupId) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ status, verificationEvidence }),
    });
    setMessage(status === "verified"
      ? "La verificación manual quedó documentada; el panel no ejecuta la restauración."
      : status === "succeeded" ? "El respaldo se marcó como realizado." : "El respaldo se marcó como fallido.");
    await loadSecurityData();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#admin-security-refresh")?.addEventListener("click", () => void loadSecurityData());
dashboard?.addEventListener("jb:admin-session-ready", () => { void loadSession().catch(() => {}); });
dashboard?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "settings") void loadSession().catch(() => {});
});
void loadSession().catch(() => {});
