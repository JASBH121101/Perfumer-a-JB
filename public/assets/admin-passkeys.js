import {
  readAdminSessionToken,
  saveAdminSessionToken,
  clearAdminSessionToken,
} from "./admin-session.js?v=20261122-remember-me-v2";

const $ = selector => document.querySelector(selector);
const loginButton = $("#passkey-login-button");
const registerButton = $("#admin-passkey-register");
const passkeyList = $("#admin-passkey-list");
const dashboard = $("#dashboard");
const loginPanel = $("#login-panel");
const setupPanel = $("#setup-panel");
const API_BASE_URL = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = API_BASE_URL
  ? new URL(API_BASE_URL.endsWith("/") ? API_BASE_URL : API_BASE_URL + "/")
  : new URL("../api/", import.meta.url);
const API_NOT_CONFIGURED = !API_BASE_URL;

function setText(selector, value, isError = false) {
  const element = $(selector);
  if (!element) return;
  element.textContent = String(value ?? "");
  element.dataset.tone = isError ? "error" : "success";
}

function encodeBase64Url(value) {
  const bytes = value instanceof ArrayBuffer
    ? new Uint8Array(value)
    : ArrayBuffer.isView(value)
      ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
      : new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function decodeBase64Url(value) {
  const normalized = String(value ?? "").replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function nativeCreationOptions(options) {
  return {
    ...options,
    challenge: decodeBase64Url(options.challenge),
    user: { ...options.user, id: decodeBase64Url(options.user.id) },
    excludeCredentials: (options.excludeCredentials ?? []).map(item => ({
      ...item,
      id: decodeBase64Url(item.id),
    })),
  };
}

function nativeRequestOptions(options) {
  return {
    ...options,
    challenge: decodeBase64Url(options.challenge),
    ...(Array.isArray(options.allowCredentials) ? {
      allowCredentials: options.allowCredentials.map(item => ({
        ...item,
        id: decodeBase64Url(item.id),
      })),
    } : {}),
  };
}

function serializeCredential(credential) {
  const response = credential.response;
  const base = {
    id: credential.id,
    rawId: encodeBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? null,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
  };
  if ("attestationObject" in response) {
    return {
      ...base,
      response: {
        clientDataJSON: encodeBase64Url(response.clientDataJSON),
        attestationObject: encodeBase64Url(response.attestationObject),
        transports: response.getTransports?.() ?? [],
        publicKeyAlgorithm: response.getPublicKeyAlgorithm?.() ?? undefined,
      },
    };
  }
  return {
    ...base,
    response: {
      clientDataJSON: encodeBase64Url(response.clientDataJSON),
      authenticatorData: encodeBase64Url(response.authenticatorData),
      signature: encodeBase64Url(response.signature),
      userHandle: response.userHandle ? encodeBase64Url(response.userHandle) : null,
    },
  };
}

async function api(path, options = {}) {
  if (API_NOT_CONFIGURED) throw new Error("La API segura de MAISON JB no está configurada.");
  const endpoint = new URL(String(path).replace("/api/", ""), API_ROOT);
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
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    if (response.status === 401 && token) clearAdminSessionToken();
    const error = new Error(payload.message || "No se pudo completar la operación.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

function browserSupportsPasskeys() {
  return Boolean(
    window.isSecureContext &&
    window.PublicKeyCredential &&
    navigator.credentials?.get &&
    navigator.credentials?.create,
  );
}

async function configureControls() {
  if (!browserSupportsPasskeys() || API_NOT_CONFIGURED) return;
  loginButton.hidden = false;
  try {
    const platformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.();
    if (platformAvailable === false && registerButton) {
      registerButton.disabled = true;
      setText("#admin-passkey-management-message", "Este navegador no detectó un autenticador integrado compatible. Podés usar tu contraseña o una Passkey ya sincronizada.");
    }
  } catch {
    // Keep login available; the browser will report authenticator availability.
  }
}

function showAuthenticatedDashboard() {
  if (setupPanel) setupPanel.hidden = true;
  if (loginPanel) loginPanel.hidden = true;
  if (dashboard) {
    dashboard.hidden = false;
    dashboard.dispatchEvent(new CustomEvent("jb:admin-session-ready"));
  }
  const loginForm = $("#login-form");
  const password = loginForm?.querySelector('input[name="password"]');
  if (password) password.value = "";
  const remember = $("#login-remember-me");
  const rememberSetting = $("#remember-session-setting");
  if (rememberSetting && remember) rememberSetting.checked = remember.checked;
}

function errorMessage(error, fallback) {
  if (error?.name === "NotAllowedError") return "La operación se canceló o el dispositivo no completó la verificación.";
  if (error?.name === "NotSupportedError") return "Este dispositivo o navegador no admite esta Passkey.";
  return error instanceof Error ? error.message : fallback;
}

async function loginWithPasskey() {
  if (!loginButton || loginButton.disabled) return;
  loginButton.disabled = true;
  setText("#login-message", "Solicitando verificación del dispositivo…");
  try {
    const optionsResult = await api("/api/auth/passkeys/login/options", {
      method: "POST",
      body: "{}",
    });
    const options = optionsResult.options;
    const credential = await navigator.credentials.get({
      publicKey: nativeRequestOptions(options),
    });
    if (!credential) throw new Error("El dispositivo no devolvió una credencial.");
    const rememberMe = $("#login-remember-me")?.checked === true;
    const result = await api("/api/auth/passkeys/login/verify", {
      method: "POST",
      body: JSON.stringify({
        challenge: options.challenge,
        response: serializeCredential(credential),
        rememberMe,
      }),
    });
    if (typeof result.sessionToken !== "string") throw new Error("La API no devolvió una sesión válida.");
    let saved = saveAdminSessionToken(result.sessionToken, rememberMe);
    if (!saved && rememberMe) {
      saveAdminSessionToken(result.sessionToken, false);
      setText("#login-message", "Acceso correcto. El navegador no permitió recordar el dispositivo; la sesión quedó limitada a esta pestaña.");
    } else {
      setText("#login-message", "Acceso verificado con Passkey.");
    }
    // Re-run the existing Admin boot flow so it validates the session with /api/auth/me
    // and loads the same dashboard data as the password login path.
    window.location.reload();
    return;
  } catch (error) {
    setText("#login-message", errorMessage(error, "No se pudo iniciar sesión con Passkey."), true);
  } finally {
    loginButton.disabled = false;
  }
}

function formatDate(value) {
  if (!value) return "Todavía no utilizada";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("es-NI", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "Fecha no disponible";
}

function renderCredentials(credentials) {
  if (!passkeyList) return;
  passkeyList.replaceChildren();
  if (!credentials.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Todavía no hay Passkeys registradas para este dominio.";
    passkeyList.append(empty);
    return;
  }
  const list = document.createElement("div");
  list.className = "admin-security-event-list";
  for (const credential of credentials) {
    const card = document.createElement("article");
    card.className = "admin-security-event";
    const heading = document.createElement("div");
    heading.className = "card-heading";
    const title = document.createElement("strong");
    title.textContent = credential.label || "Este dispositivo";
    const status = document.createElement("span");
    status.className = "muted";
    status.textContent = credential.backedUp ? "Sincronizada" : "En este dispositivo";
    heading.append(title, status);
    const meta = document.createElement("p");
    meta.className = "muted";
    meta.textContent = "Registrada: " + formatDate(credential.createdAt) + " · Último uso: " + formatDate(credential.lastUsedAt);
    const revoke = document.createElement("button");
    revoke.type = "button";
    revoke.className = "button button-outline";
    revoke.textContent = "Revocar Passkey";
    revoke.dataset.revokePasskey = credential.id;
    card.append(heading, meta, revoke);
    list.append(card);
  }
  passkeyList.append(list);
}

async function refreshCredentials() {
  if (!passkeyList || API_NOT_CONFIGURED || !readAdminSessionToken()) return;
  passkeyList.textContent = "Cargando Passkeys…";
  try {
    const result = await api("/api/auth/passkeys");
    renderCredentials(result.credentials ?? []);
  } catch (error) {
    passkeyList.textContent = error.status === 401
      ? "Tu sesión expiró. Iniciá sesión nuevamente."
      : "La administración de Passkeys todavía no está disponible en este entorno. Verificá que la migración 0039 esté aplicada y que el Worker esté actualizado.";
  }
}

async function registerPasskey() {
  if (!registerButton || registerButton.disabled) return;
  registerButton.disabled = true;
  setText("#admin-passkey-management-message", "Preparando el registro seguro…");
  try {
    const optionsResult = await api("/api/auth/passkeys/register/options", {
      method: "POST",
      body: "{}",
    });
    const options = optionsResult.options;
    const credential = await navigator.credentials.create({
      publicKey: nativeCreationOptions(options),
    });
    if (!credential) throw new Error("El dispositivo no devolvió una credencial.");
    const label = $("#admin-passkey-label")?.value.trim() || "Este dispositivo";
    const result = await api("/api/auth/passkeys/register/verify", {
      method: "POST",
      body: JSON.stringify({
        challenge: options.challenge,
        response: serializeCredential(credential),
        label,
      }),
    });
    setText("#admin-passkey-management-message", "Passkey registrada correctamente.");
    if ($("#admin-passkey-label")) $("#admin-passkey-label").value = "";
    await refreshCredentials();
  } catch (error) {
    setText("#admin-passkey-management-message", errorMessage(error, "No se pudo registrar la Passkey."), true);
  } finally {
    registerButton.disabled = false;
  }
}

loginButton?.addEventListener("click", loginWithPasskey);
registerButton?.addEventListener("click", registerPasskey);
$("#admin-passkeys-refresh")?.addEventListener("click", refreshCredentials);
passkeyList?.addEventListener("click", async event => {
  const button = event.target.closest("[data-revoke-passkey]");
  if (!button) return;
  const credentialId = button.dataset.revokePasskey;
  if (!credentialId || !window.confirm("¿Revocar la Passkey de este dispositivo? Ya no podrá iniciar sesión con esta credencial.")) return;
  button.disabled = true;
  try {
    await api("/api/auth/passkeys/" + encodeURIComponent(credentialId), { method: "DELETE" });
    setText("#admin-passkey-management-message", "Passkey revocada.");
    await refreshCredentials();
  } catch (error) {
    setText("#admin-passkey-management-message", errorMessage(error, "No se pudo revocar la Passkey."), true);
    button.disabled = false;
  }
});

dashboard?.addEventListener("jb:admin-session-ready", refreshCredentials);
dashboard?.addEventListener("jb:admin-passkeys-updated", refreshCredentials);
void configureControls();
