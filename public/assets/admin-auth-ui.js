import {
  clearAdminSessionToken,
  readAdminSessionToken,
  saveAdminSessionToken,
} from "./admin-session.js?v=20261122-remember-me-v2";

const apiBaseUrl = String(globalThis.PERFUMERIA_CONFIG?.apiBaseUrl ?? "").trim();
let apiRoot = null;
try {
  if (apiBaseUrl) apiRoot = new URL(apiBaseUrl.endsWith("/") ? apiBaseUrl : apiBaseUrl + "/");
} catch {
  apiRoot = null;
}

const form = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const submitButton = form?.querySelector('button[type="submit"]');
const BOOT_STATUS = "Conectando con el servicio de administración…";

function showLoginMessage(text, isError = false) {
  if (!loginMessage) return;
  loginMessage.textContent = text;
  loginMessage.style.color = isError ? "#a34436" : "";
}

async function requestJson(url, { method = "GET", body, token, timeoutMs = 10000 } = {}) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetch(url, {
      method,
      credentials: "include",
      ...(controller ? { signal: controller.signal } : {}),
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(result.message || "La operación no pudo completarse. Intentá nuevamente.");
      error.status = response.status;
      throw error;
    }
    return result;
  } catch (error) {
    if (controller?.signal.aborted) {
      throw new Error("El servicio de administración no respondió en 10 segundos. Verificá tu conexión e intentá nuevamente.");
    }
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar con el servicio de administración. Revisá tu conexión e intentá nuevamente.");
    }
    throw error;
  } finally {
    if (timeout !== null) clearTimeout(timeout);
  }
}

if (form && submitButton) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;

    if (!apiRoot) {
      showLoginMessage("El servicio de administración no está configurado. Recargá la página e intentá nuevamente.", true);
      return;
    }

    const values = new FormData(form);
    const username = String(values.get("username") ?? "").trim();
    const password = String(values.get("password") ?? "");
    const rememberMe = values.get("rememberMe") === "on";
    if (!username || !password) {
      showLoginMessage("Ingresá tu usuario y contraseña.", true);
      return;
    }

    submitButton.disabled = true;
    showLoginMessage("Verificando acceso…");
    try {
      const login = await requestJson(new URL("auth/login", apiRoot), {
        method: "POST",
        body: { username, password, rememberMe },
      });
      if (typeof login.sessionToken !== "string" || !login.sessionToken || !login.user) {
        throw new Error("El servidor no devolvió una sesión válida. No se abrió el panel.");
      }

      saveAdminSessionToken(login.sessionToken, rememberMe);
      if (readAdminSessionToken() !== login.sessionToken) {
        clearAdminSessionToken();
        throw new Error("El servidor validó el acceso, pero el navegador no pudo guardar la sesión. Revisá el almacenamiento del sitio e intentá nuevamente.");
      }

      const session = await requestJson(new URL("auth/me", apiRoot), {
        token: login.sessionToken,
      });
      if (!session.user) {
        clearAdminSessionToken();
        throw new Error("El servidor no confirmó una sesión activa. Ingresá nuevamente con tu contraseña.");
      }

      const passwordInput = form.querySelector('input[name="password"]');
      if (passwordInput) passwordInput.value = "";
      showLoginMessage("Acceso confirmado. Abriendo MAISON JB…");
      window.location.reload();
    } catch (error) {
      if (error?.status === 401) clearAdminSessionToken();
      showLoginMessage(error instanceof Error ? error.message : "No se pudo iniciar sesión. Intentá nuevamente.", true);
    } finally {
      submitButton.disabled = false;
    }
  });
}

// The large Admin module is intentionally not a dependency of the login form.
// If it fails to load or execute, replace the static "connecting" text with a
// visible recovery instruction instead of leaving the PWA apparently frozen.
if (loginMessage) {
  window.setTimeout(() => {
    if (
      globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ !== true &&
      loginMessage.textContent?.trim() === BOOT_STATUS
    ) {
      showLoginMessage(
        "La interfaz de administración no terminó de inicializarse. Cerrá completamente MAISON JB, volvé a abrirla y probá de nuevo. No se modificaron tus credenciales ni tu huella.",
        true,
      );
    }
  }, 12000);
}
