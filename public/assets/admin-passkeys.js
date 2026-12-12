const $ = selector => document.querySelector(selector);

function bytesFromBase64Url(value) {
  const normalized = String(value ?? "").replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function base64UrlFromBuffer(value) {
  const bytes = value instanceof ArrayBuffer ? new Uint8Array(value) : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function registrationCredentialToJSON(credential) {
  return {
    id: credential.id,
    rawId: base64UrlFromBuffer(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || null,
    response: {
      clientDataJSON: base64UrlFromBuffer(credential.response.clientDataJSON),
      attestationObject: base64UrlFromBuffer(credential.response.attestationObject),
      transports: credential.response.getTransports?.() || [],
    },
    clientExtensionResults: credential.getClientExtensionResults?.() || {},
  };
}

function authenticationCredentialToJSON(credential) {
  return {
    id: credential.id,
    rawId: base64UrlFromBuffer(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || null,
    response: {
      clientDataJSON: base64UrlFromBuffer(credential.response.clientDataJSON),
      authenticatorData: base64UrlFromBuffer(credential.response.authenticatorData),
      signature: base64UrlFromBuffer(credential.response.signature),
      userHandle: credential.response.userHandle
        ? base64UrlFromBuffer(credential.response.userHandle)
        : null,
    },
    clientExtensionResults: credential.getClientExtensionResults?.() || {},
  };
}

function prepareRegistrationOptions(source) {
  const options = structuredClone(source);
  options.challenge = bytesFromBase64Url(options.challenge);
  options.user.id = bytesFromBase64Url(options.user.id);
  for (const credential of options.excludeCredentials || []) {
    credential.id = bytesFromBase64Url(credential.id);
  }
  return options;
}

function prepareAuthenticationOptions(source) {
  const options = structuredClone(source);
  options.challenge = bytesFromBase64Url(options.challenge);
  for (const credential of options.allowCredentials || []) {
    credential.id = bytesFromBase64Url(credential.id);
  }
  return options;
}

function setStatus(node, value, isError = false) {
  if (!node) return;
  node.textContent = value;
  node.dataset.state = isError ? "error" : "normal";
}

function describePasskeyError(error) {
  if (error?.name === "NotAllowedError") return "La autenticación se canceló o el dispositivo no completó la verificación.";
  if (error?.name === "SecurityError") return "El dominio o el contexto seguro no permite usar passkeys.";
  if (error?.name === "InvalidStateError") return "Esta passkey ya está registrada en el dispositivo.";
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}

export function initAdminPasskeyUi({ api, onAuthenticated }) {
  const loginButton = $("#passkey-login-button");
  const registerButton = $("#passkey-register-button");
  const supported = Boolean(
    window.isSecureContext &&
    navigator.credentials &&
    typeof navigator.credentials.get === "function" &&
    typeof navigator.credentials.create === "function" &&
    typeof PublicKeyCredential !== "undefined",
  );
  if (loginButton) loginButton.hidden = !supported;
  if (registerButton) registerButton.disabled = !supported;
  const loginStatus = $("#passkey-login-message");
  const managementStatus = $("#passkey-management-message");
  const list = $("#admin-passkey-list");

  async function loadPasskeys() {
    if (!list || !supported) return;
    list.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "muted";
    loading.textContent = "Consultando dispositivos registrados…";
    list.append(loading);
    try {
      const result = await api("/api/auth/passkeys/list");
      list.replaceChildren();
      if (!result.passkeys?.length) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "Todavía no hay una huella o passkey registrada para este dominio.";
        list.append(empty);
        return;
      }
      for (const passkey of result.passkeys) {
        const item = document.createElement("div");
        item.className = "admin-passkey-row";
        const details = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = passkey.name || "Mi dispositivo";
        const meta = document.createElement("p");
        meta.className = "muted";
        const created = passkey.createdAt ? new Date(passkey.createdAt).toLocaleDateString() : "Fecha no disponible";
        const lastUsed = passkey.lastUsedAt ? new Date(passkey.lastUsedAt).toLocaleDateString() : "Aún no utilizada";
        meta.textContent = "Registrada: " + created + " · Último uso: " + lastUsed;
        details.append(name, meta);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "button button-outline";
        remove.textContent = "Eliminar";
        remove.dataset.passkeyId = passkey.id;
        remove.setAttribute("aria-label", "Eliminar passkey " + (passkey.name || "de este dispositivo"));
        item.append(details, remove);
        list.append(item);
      }
    } catch (error) {
      list.replaceChildren();
      const failed = document.createElement("p");
      failed.className = "form-message";
      failed.textContent = describePasskeyError(error);
      list.append(failed);
    }
  }

  loginButton?.addEventListener("click", async () => {
    const username = String($("#login-form input[name='username']")?.value ?? "").trim();
    const rememberMe = Boolean($("#login-remember-me")?.checked);
    if (!username) {
      setStatus(loginStatus, "Escribí tu nombre de usuario antes de iniciar con passkey.", true);
      $("#login-form input[name='username']")?.focus();
      return;
    }
    loginButton.disabled = true;
    setStatus(loginStatus, "Esperando la confirmación del dispositivo…");
    try {
      const challenge = await api("/api/auth/passkeys/authentication-options", {
        method: "POST",
        body: JSON.stringify({ username }),
      });
      const credential = await navigator.credentials.get({
        publicKey: prepareAuthenticationOptions(challenge.options),
      });
      if (!credential) throw new Error("El dispositivo no devolvió una credencial.");
      await api("/api/auth/passkeys/authentication-verify", {
        method: "POST",
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          credential: authenticationCredentialToJSON(credential),
          rememberMe,
        }),
      });
      setStatus(loginStatus, "Acceso verificado. Abriendo MAISON JB…");
      await onAuthenticated?.();
    } catch (error) {
      setStatus(loginStatus, describePasskeyError(error), true);
    } finally {
      loginButton.disabled = false;
    }
  });

  registerButton?.addEventListener("click", async () => {
    registerButton.disabled = true;
    setStatus(managementStatus, "Preparando el registro seguro del dispositivo…");
    try {
      const name = String($("#admin-passkey-name")?.value ?? "").trim();
      const challenge = await api("/api/auth/passkeys/registration-options", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      const credential = await navigator.credentials.create({
        publicKey: prepareRegistrationOptions(challenge.options),
      });
      if (!credential) throw new Error("El dispositivo no devolvió una credencial.");
      await api("/api/auth/passkeys/registration-verify", {
        method: "POST",
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          credential: registrationCredentialToJSON(credential),
          name,
        }),
      });
      if ($("#admin-passkey-name")) $("#admin-passkey-name").value = "";
      setStatus(managementStatus, "Passkey registrada correctamente en este dispositivo.");
      await loadPasskeys();
    } catch (error) {
      setStatus(managementStatus, describePasskeyError(error), true);
    } finally {
      registerButton.disabled = !supported;
    }
  });

  list?.addEventListener("click", async event => {
    const button = event.target.closest("button[data-passkey-id]");
    if (!button) return;
    if (!window.confirm("¿Eliminar esta passkey? Podrás seguir entrando con tu contraseña y registrar otra después.")) return;
    button.disabled = true;
    try {
      await api("/api/auth/passkeys/" + encodeURIComponent(button.dataset.passkeyId), { method: "DELETE" });
      setStatus(managementStatus, "Passkey eliminada.");
      await loadPasskeys();
    } catch (error) {
      setStatus(managementStatus, describePasskeyError(error), true);
      button.disabled = false;
    }
  });

  document.querySelector("#dashboard")?.addEventListener("jb:admin-session-ready", () => {
    void loadPasskeys();
  });

  if (!supported) {
    setStatus(managementStatus, "Este navegador o dispositivo no ofrece passkeys en un contexto seguro. Podés seguir usando tu contraseña.");
  }
  return { refresh: loadPasskeys, supported };
}
