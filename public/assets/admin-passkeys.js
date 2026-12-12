import {
  readAdminSessionToken,
  saveAdminSessionToken,
} from "./admin-session.js?v=20261122-remember-me-v2";

const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
const API_ROOT = apiBaseUrl
  ? new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/")
  : new URL("../api/", import.meta.url);
const loginButton = document.querySelector("#admin-passkey-login");
const loginMessage = document.querySelector("#admin-passkey-login-message");
const registerForm = document.querySelector("#admin-passkey-register-form");
const passkeyList = document.querySelector("#admin-passkey-list");
const passkeySettingsMessage = document.querySelector("#admin-passkey-settings-message");
const passkeyCard = document.querySelector("#admin-passkey-settings");

function base64UrlToBytes(value) {
  const normalized = String(value ?? "").replace(/-/gu, "+").replace(/_/gu, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function bytesToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const value of bytes) binary += String.fromCharCode(value);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function creationOptions(options) {
  return {
    ...options,
    challenge: base64UrlToBytes(options.challenge),
    user: { ...options.user, id: base64UrlToBytes(options.user.id) },
    excludeCredentials: (options.excludeCredentials ?? []).map(item => ({
      ...item, id: base64UrlToBytes(item.id),
    })),
  };
}

function requestOptions(options) {
  return {
    ...options,
    challenge: base64UrlToBytes(options.challenge),
    allowCredentials: (options.allowCredentials ?? []).map(item => ({
      ...item, id: base64UrlToBytes(item.id),
    })),
  };
}

function registrationResponse(credential) {
  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    response: {
      clientDataJSON: bytesToBase64Url(credential.response.clientDataJSON),
      attestationObject: bytesToBase64Url(credential.response.attestationObject),
      transports: credential.response.getTransports?.() ?? [],
    },
  };
}

function authenticationResponse(credential) {
  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    response: {
      authenticatorData: bytesToBase64Url(credential.response.authenticatorData),
      clientDataJSON: bytesToBase64Url(credential.response.clientDataJSON),
      signature: bytesToBase64Url(credential.response.signature),
      userHandle: credential.response.userHandle
        ? bytesToBase64Url(credential.response.userHandle)
        : null,
    },
  };
}

async function api(path, { method = "GET", body, authenticated = true } = {}) {
  if (!apiBaseUrl) throw new Error("La API segura no está configurada.");
  const route = String(path).replace(/^\/api\//u, "");
  const endpoint = new URL(route, API_ROOT);
  const token = authenticated ? readAdminSessionToken() : null;
  const response = await fetch(endpoint, {
    method,
    credentials: authenticated ? "include" : "omit",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.message || "No se pudo completar la operación.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function setLoginMessage(value, isError = false) {
  if (!loginMessage) return;
  loginMessage.textContent = String(value ?? "");
  loginMessage.dataset.tone = isError ? "error" : "success";
}

function setSettingsMessage(value, isError = false) {
  if (!passkeySettingsMessage) return;
  passkeySettingsMessage.textContent = String(value ?? "");
  passkeySettingsMessage.dataset.tone = isError ? "error" : "success";
}

const secureWebAuthnAvailable = Boolean(
  globalThis.isSecureContext &&
  globalThis.navigator?.credentials &&
  typeof globalThis.navigator.credentials.get === "function" &&
  typeof globalThis.navigator.credentials.create === "function"
);

if (loginButton && !secureWebAuthnAvailable) {
  loginButton.hidden = true;
}

loginButton?.addEventListener("click", async () => {
  if (!secureWebAuthnAvailable) {
    setLoginMessage("Este navegador no ofrece passkeys en un contexto seguro.", true);
    return;
  }
  loginButton.disabled = true;
  setLoginMessage("Preparando la autenticación segura…");
  try {
    const started = await api("/api/auth/passkeys/authentication/options", {
      method: "POST", body: {}, authenticated: false,
    });
    const credential = await navigator.credentials.get({
      publicKey: requestOptions(started.options),
    });
    if (!credential) throw new Error("No se completó la verificación del dispositivo.");
    const rememberMe = document.querySelector("#login-remember-me")?.checked === true;
    const result = await api("/api/auth/passkeys/authentication/verify", {
      method: "POST",
      authenticated: false,
      body: {
        challengeId: started.challengeId,
        credential: authenticationResponse(credential),
        rememberMe,
      },
    });
    document.dispatchEvent(new CustomEvent("jb:admin-passkey-authenticated", {
      detail: result,
    }));
    setLoginMessage("Acceso verificado. Abriendo MAISON JB…");
  } catch (error) {
    setLoginMessage(error.message || "No se pudo verificar el dispositivo.", true);
  } finally {
    loginButton.disabled = false;
  }
});

function renderPasskeys(passkeys) {
  if (!passkeyList) return;
  passkeyList.replaceChildren();
  if (!passkeys.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Todavía no hay passkeys registradas para esta cuenta.";
    passkeyList.append(empty);
    return;
  }
  const list = document.createElement("div");
  list.className = "admin-passkey-list";
  for (const passkey of passkeys) {
    const item = document.createElement("article");
    item.className = "admin-passkey-item";
    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = passkey.displayName || "Este dispositivo";
    const meta = document.createElement("p");
    meta.className = "muted";
    const created = passkey.createdAt ? new Date(passkey.createdAt).toLocaleDateString() : "fecha no disponible";
    meta.textContent = "Registrada: " + created + (passkey.backedUp ? " · Sincronizada" : " · En este dispositivo");
    details.append(title, meta);
    const revoke = document.createElement("button");
    revoke.type = "button";
    revoke.className = "button button-outline";
    revoke.textContent = "Revocar";
    revoke.dataset.passkeyRevoke = passkey.id;
    item.append(details, revoke);
    list.append(item);
  }
  passkeyList.append(list);
}

async function loadPasskeys() {
  if (!passkeyCard || !readAdminSessionToken()) return;
  try {
    const result = await api("/api/admin/passkeys");
    renderPasskeys(Array.isArray(result.passkeys) ? result.passkeys : []);
    passkeyCard.hidden = false;
  } catch (error) {
    if (error.status === 403) {
      passkeyCard.hidden = true;
      return;
    }
    setSettingsMessage(error.message, true);
  }
}

registerForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const passwordInput = registerForm.querySelector('[name="password"]');
  const nameInput = registerForm.querySelector('[name="displayName"]');
  const button = registerForm.querySelector('button[type="submit"]');
  const password = String(passwordInput?.value ?? "");
  const displayName = String(nameInput?.value ?? "").trim();
  if (!secureWebAuthnAvailable) {
    setSettingsMessage("Este navegador no ofrece passkeys en un contexto seguro.", true);
    return;
  }
  if (password.length < 8) {
    setSettingsMessage("Confirmá tu contraseña actual antes de registrar una passkey.", true);
    passwordInput?.focus();
    return;
  }
  if (button) button.disabled = true;
  setSettingsMessage("Preparando el registro seguro…");
  try {
    const started = await api("/api/admin/passkeys/registration/options", {
      method: "POST", body: { password },
    });
    const credential = await navigator.credentials.create({
      publicKey: creationOptions(started.options),
    });
    if (!credential) throw new Error("No se completó el registro del dispositivo.");
    await api("/api/admin/passkeys/registration/verify", {
      method: "POST",
      body: {
        challengeId: started.challengeId,
        credential: registrationResponse(credential),
        displayName,
      },
    });
    if (passwordInput) passwordInput.value = "";
    setSettingsMessage("Passkey registrada. Ya podés ingresar con la huella o el bloqueo de pantalla de este dispositivo.");
    await loadPasskeys();
  } catch (error) {
    setSettingsMessage(error.message || "No se pudo registrar esta passkey.", true);
  } finally {
    if (button) button.disabled = false;
  }
});

passkeyList?.addEventListener("click", async event => {
  const button = event.target.closest("[data-passkey-revoke]");
  if (!button) return;
  const accepted = window.confirm("¿Revocar esta passkey? Dejará de permitir el inicio de sesión.");
  if (!accepted) return;
  const passwordInput = registerForm?.querySelector('[name="password"]');
  const password = String(passwordInput?.value ?? "");
  if (password.length < 8) {
    setSettingsMessage("Escribí tu contraseña actual en el campo de confirmación antes de revocar.");
    passwordInput?.focus();
    return;
  }
  button.disabled = true;
  try {
    await api("/api/admin/passkeys/" + encodeURIComponent(button.dataset.passkeyRevoke) + "/revoke", {
      method: "POST", body: { password },
    });
    if (passwordInput) passwordInput.value = "";
    setSettingsMessage("Passkey revocada.");
    await loadPasskeys();
  } catch (error) {
    setSettingsMessage(error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#admin-security-refresh")?.addEventListener("click", () => {
  void loadPasskeys();
});
document.querySelector("#dashboard")?.addEventListener("jb:admin-session-ready", () => {
  void loadPasskeys();
});
document.querySelector("#dashboard")?.addEventListener("jb:admin-module-change", event => {
  if (event.detail?.module === "settings") void loadPasskeys();
});
void loadPasskeys();
