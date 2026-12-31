import {
  clearAdminSessionToken,
  readAdminSessionToken,
  saveAdminSessionToken,
} from "./admin-session.js?v=20261122-remember-me-v2";

const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const loginButton = document.querySelector("#passkey-login-button");
const registerButton = document.querySelector("#admin-passkey-register");
const refreshButton = document.querySelector("#admin-passkey-refresh");
const nameInput = document.querySelector("#admin-passkey-name");
const listHost = document.querySelector("#admin-passkeys-list");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#login-message");
const managementMessage = document.querySelector("#admin-passkeys-message");
let loadingListPromise = null;
let knownPasskeys = [];

function message(node, text, error = false) {
  if (!node) return;
  node.textContent = text;
  node.style.color = error ? "#a34436" : "";
}

function b64urlToBytes(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function bytesToB64url(value) {
  const bytes = new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function creationOptions(options) {
  return {
    ...options,
    challenge: b64urlToBytes(options.challenge),
    user: { ...options.user, id: b64urlToBytes(options.user.id) },
    excludeCredentials: (options.excludeCredentials ?? []).map(item => ({
      ...item,
      id: b64urlToBytes(item.id),
    })),
  };
}

function requestOptions(options) {
  return {
    ...options,
    challenge: b64urlToBytes(options.challenge),
    allowCredentials: (options.allowCredentials ?? []).map(item => ({
      ...item,
      id: b64urlToBytes(item.id),
    })),
  };
}

function credentialToJSON(credential, kind) {
  if (!credential?.response) throw new Error("El dispositivo no devolvió una respuesta WebAuthn.");
  const common = {
    id: credential.id,
    rawId: bytesToB64url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? null,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
  };
  if (kind === "registration") {
    return {
      ...common,
      response: {
        clientDataJSON: bytesToB64url(credential.response.clientDataJSON),
        attestationObject: bytesToB64url(credential.response.attestationObject),
        transports: credential.response.getTransports?.() ?? [],
      },
    };
  }
  return {
    ...common,
    response: {
      clientDataJSON: bytesToB64url(credential.response.clientDataJSON),
      authenticatorData: bytesToB64url(credential.response.authenticatorData),
      signature: bytesToB64url(credential.response.signature),
      userHandle: credential.response.userHandle
        ? bytesToB64url(credential.response.userHandle)
        : null,
    },
  };
}

async function api(path, { method = "GET", body } = {}) {
  const route = String(path).replace("/api/", "");
  const endpoint = new URL(route, API_ROOT);
  const token = readAdminSessionToken();
  let response;
  try {
    response = await fetch(endpoint, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      const networkError = new Error("No se pudo obtener respuesta del Worker. Puede ser un bloqueo de CORS o una verificación de Cloudflare Access. Abrí el dominio del Worker en este mismo navegador y completá Access si aparece.");
      networkError.code = "admin_api_network_or_access";
      throw networkError;
    }
    throw error;
  }
  const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
  const isJson = contentType.includes("application/json") || /\+json(?:\s*;|$)/u.test(contentType);
  let redirectedAcrossOrigins = false;
  try {
    redirectedAcrossOrigins = Boolean(response.url && new URL(response.url).origin !== endpoint.origin);
  } catch {
    redirectedAcrossOrigins = true;
  }
  if (response.redirected || redirectedAcrossOrigins || !isJson) {
    const error = new Error("La API de autenticación devolvió una página web o redirigió la solicitud. Cloudflare Access puede estar solicitando una verificación. Abrí el dominio del Worker en este mismo navegador, completá Access si aparece y luego volvé al Admin.");
    error.status = response.status;
    error.code = "admin_api_intercepted";
    throw error;
  }
  let result;
  try {
    result = await response.json();
  } catch {
    const error = new Error("La API de autenticación devolvió una respuesta JSON inválida. Volvé a intentar.");
    error.status = response.status;
    error.code = "admin_api_invalid_json";
    throw error;
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("La API de autenticación devolvió un formato inesperado.");
  }
  if (!response.ok) {
    if (response.status === 401 && token && !path.includes("/login/")) clearAdminSessionToken();
    const error = new Error(result.message || "No se pudo completar la operación.");
    error.status = response.status;
    error.code = result.error || "admin_api_request_failed";
    throw error;
  }
  return result;
}

function supportsWebAuthn() {
  return Boolean(globalThis.isSecureContext && navigator.credentials &&
    typeof navigator.credentials.create === "function" &&
    typeof navigator.credentials.get === "function" &&
    globalThis.PublicKeyCredential);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/gu, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function renderPasskeys(items) {
  knownPasskeys = Array.isArray(items) ? items : [];
  if (!listHost) return;
  if (!knownPasskeys.length) {
    listHost.innerHTML = '<p class="muted">Todavía no registraste llaves de acceso en esta cuenta.</p>';
    return;
  }
  listHost.innerHTML = knownPasskeys.map(item => {
    const date = item.createdAt ? new Date(item.createdAt).toLocaleString("es-NI") : "Fecha no disponible";
    const lastUsed = item.lastUsedAt ? new Date(item.lastUsedAt).toLocaleString("es-NI") : "Aún no utilizada";
    return '<article class="admin-passkey-item">' +
      '<div><strong>' + escapeHtml(item.name) + '</strong>' +
      '<p class="muted">Registrada: ' + escapeHtml(date) + '</p>' +
      '<p class="muted">Último uso: ' + escapeHtml(lastUsed) + '</p>' +
      '<p class="muted">' + (item.backedUp ? "Sincronizada entre dispositivos" : "Guardada en el dispositivo") + '</p></div>' +
      '<button class="button button-outline" type="button" data-passkey-revoke="' + escapeHtml(item.id) + '">Revocar</button>' +
      '</article>';
  }).join("");
}

async function loadPasskeys({ quiet = false } = {}) {
  if (!listHost) return;
  if (!quiet) message(managementMessage, "Actualizando llaves de acceso…");

  // A quiet dashboard bootstrap must never swallow a deliberate refresh tap.
  // Wait for the active request, then run a fresh request for the explicit action.
  while (loadingListPromise) {
    const pendingRequest = loadingListPromise;
    await pendingRequest;
    if (quiet) return;
  }

  const requestPromise = (async () => {
    try {
      const result = await api("/api/auth/passkeys");
      renderPasskeys(result.passkeys);
      return { ok: true };
    } catch (error) {
      if (error.message.includes("No se encontró") || error.message.includes("autenticación")) {
        renderPasskeys([]);
        return { ok: false, ignored: true };
      }
      return { ok: false, error };
    }
  })();

  loadingListPromise = requestPromise;
  try {
    const outcome = await requestPromise;
    if (!quiet) {
      if (outcome.ok) message(managementMessage, "Llaves de acceso actualizadas.");
      else if (outcome.error) message(managementMessage, outcome.error.message, true);
    }
  } finally {
    if (loadingListPromise === requestPromise) loadingListPromise = null;
  }
}

if (loginButton) {
  loginButton.hidden = !supportsWebAuthn();
  loginButton.addEventListener("click", async () => {
    if (!supportsWebAuthn()) {
      message(loginMessage, "Este navegador o dispositivo no admite llaves de acceso.", true);
      return;
    }
    loginButton.disabled = true;
    message(loginMessage, "Esperando la verificación del dispositivo…");
    try {
      const optionsResult = await api("/api/auth/passkeys/login/options", { method: "POST", body: {} });
      const credential = await navigator.credentials.get({
        publicKey: requestOptions(optionsResult.options),
      });
      const rememberMe = Boolean(document.querySelector("#login-remember-me")?.checked);
      const result = await api("/api/auth/passkeys/login/verify", {
        method: "POST",
        body: {
          flowId: optionsResult.flowId,
          credential: credentialToJSON(credential, "authentication"),
          rememberMe,
        },
      });
      if (typeof result.sessionToken !== "string") throw new Error("El servidor no confirmó la sesión de administrador.");
      saveAdminSessionToken(result.sessionToken, rememberMe);
      if (readAdminSessionToken() !== result.sessionToken) {
        throw new Error("El dispositivo no pudo conservar la sesión segura. Permití el almacenamiento del navegador e intentá de nuevo.");
      }
      message(loginMessage, "Verificando la sesión de administrador…");
      const session = await api("/api/auth/me");
      if (!session.user) {
        clearAdminSessionToken();
        throw new Error("La llave fue verificada, pero el servidor no confirmó una sesión activa. Ingresá con tu contraseña y volvé a registrar la llave.");
      }
      message(loginMessage, "Acceso confirmado. Abriendo MAISON JB…");
      window.location.reload();
    } catch (error) {
      const detail = error?.name === "NotAllowedError"
        ? "No se completó la verificación o no hay una llave registrada para este dominio. Las llaves de acceso están vinculadas al dominio donde se registran. Ingresá con tu contraseña y registrá otra llave desde este mismo dominio."
        : error.message;
      message(loginMessage, detail, true);
    } finally {
      loginButton.disabled = false;
    }
  });
}

if (registerButton) {
  registerButton.disabled = !supportsWebAuthn();
  registerButton.addEventListener("click", async () => {
    registerButton.disabled = true;
    message(managementMessage, "Preparando el registro seguro de este dispositivo…");
    try {
      const optionsResult = await api("/api/auth/passkeys/register/options", {
        method: "POST",
        body: {},
      });
      const credential = await navigator.credentials.create({
        publicKey: creationOptions(optionsResult.options),
      });
      const result = await api("/api/auth/passkeys/register/verify", {
        method: "POST",
        body: {
          flowId: optionsResult.flowId,
          name: nameInput?.value.trim() || "Este dispositivo",
          credential: credentialToJSON(credential, "registration"),
        },
      });
      renderPasskeys(result.passkeys);
      if (nameInput) nameInput.value = "";
      message(managementMessage, "Llave de acceso registrada correctamente en este dispositivo.");
    } catch (error) {
      const detail = error?.name === "NotAllowedError"
        ? "El registro fue cancelado o no se completó en el dispositivo."
        : error.message;
      message(managementMessage, detail, true);
    } finally {
      registerButton.disabled = !supportsWebAuthn();
    }
  });
}

refreshButton?.addEventListener("click", () => loadPasskeys());

listHost?.addEventListener("click", async event => {
  const button = event.target.closest("[data-passkey-revoke]");
  if (!button) return;
  const id = button.dataset.passkeyRevoke;
  const lastCredential = knownPasskeys.length <= 1;
  if (!window.confirm("¿Revocar esta llave de acceso? Este dispositivo ya no podrá iniciar sesión con esa credencial.")) return;
  let password;
  if (lastCredential) {
    password = window.prompt("Estás por eliminar tu última llave de acceso. Confirmá tu contraseña actual:");
    if (password === null) return;
  }
  button.disabled = true;
  try {
    const result = await api("/api/auth/passkeys/" + encodeURIComponent(id), {
      method: "DELETE",
      body: { password },
    });
    renderPasskeys(result.passkeys);
    message(managementMessage, "Llave de acceso revocada.");
  } catch (error) {
    message(managementMessage, error.message, true);
    button.disabled = false;
  }
});

if (dashboard && listHost) {
  const observer = new MutationObserver(() => {
    if (!dashboard.hidden) loadPasskeys({ quiet: true });
  });
  observer.observe(dashboard, { attributes: true, attributeFilter: ["hidden"] });
  if (!dashboard.hidden) loadPasskeys({ quiet: true });
}
