(() => {
// Standalone classic-script login controller. Keep password login independent
// from the Admin ES-module graph so a failed dashboard import cannot block access.
const SESSION_TOKEN_KEY = "jb_session_token";
const REMEMBERED_SESSION_TOKEN_KEY = "jb_remembered_session_token";
const REMEMBER_SESSION_PREFERENCE_KEY = "jb_remember_admin_session";

function safeStorage(name) {
  try { return globalThis[name] ?? null; } catch { return null; }
}

function readStored(storage, key) {
  try {
    const value = storage?.getItem?.(key);
    return typeof value === "string" && value ? value : null;
  } catch { return null; }
}

function removeStored(storage, key) {
  try { storage?.removeItem?.(key); } catch {}
}

function readAdminSessionToken() {
  return readStored(safeStorage("localStorage"), REMEMBERED_SESSION_TOKEN_KEY)
    || readStored(safeStorage("sessionStorage"), SESSION_TOKEN_KEY);
}

function saveAdminSessionToken(token, rememberMe = false) {
  if (typeof token !== "string" || !token.trim() || token.length > 128) return false;
  const normalized = token.trim();
  const temporary = safeStorage("sessionStorage");
  const persistent = safeStorage("localStorage");

  if (rememberMe) {
    try {
      if (!persistent?.setItem) throw new Error("Persistent storage unavailable");
      persistent.setItem(REMEMBERED_SESSION_TOKEN_KEY, normalized);
      persistent.setItem(REMEMBER_SESSION_PREFERENCE_KEY, "true");
      removeStored(temporary, SESSION_TOKEN_KEY);
      return true;
    } catch {
      removeStored(persistent, REMEMBERED_SESSION_TOKEN_KEY);
      removeStored(persistent, REMEMBER_SESSION_PREFERENCE_KEY);
    }
  }

  try {
    if (!temporary?.setItem) return false;
    temporary.setItem(SESSION_TOKEN_KEY, normalized);
    removeStored(persistent, REMEMBERED_SESSION_TOKEN_KEY);
    removeStored(persistent, REMEMBER_SESSION_PREFERENCE_KEY);
    return !rememberMe;
  } catch { return false; }
}

function clearAdminSessionToken() {
  removeStored(safeStorage("sessionStorage"), SESSION_TOKEN_KEY);
  removeStored(safeStorage("localStorage"), REMEMBERED_SESSION_TOKEN_KEY);
}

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
    const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
    const isJsonResponse = contentType.includes("application/json") || /\+json(?:\s*;|$)/u.test(contentType);
    let redirectedAcrossOrigins = false;
    try {
      redirectedAcrossOrigins = Boolean(response.url && new URL(response.url).origin !== new URL(url).origin);
    } catch {
      redirectedAcrossOrigins = true;
    }
    if (response.redirected || redirectedAcrossOrigins || !isJsonResponse) {
      const error = new Error(
        "La API de administración devolvió una página web o redirigió la solicitud en vez de responder JSON. Puede que Cloudflare Access esté interceptando el acceso. Abrí el dominio del servicio de API en este mismo navegador, completá la verificación si aparece y volvé a intentar desde el Admin."
      );
      error.status = response.status;
      error.code = "admin_api_intercepted";
      throw error;
    }
    let result;
    try {
      result = await response.json();
    } catch {
      const error = new Error("La API devolvió JSON inválido. No se modificó ningún registro. Recargá el Admin y volvé a intentar.");
      error.status = response.status;
      error.code = "admin_api_invalid_json";
      throw error;
    }
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      const error = new Error("La API devolvió una respuesta con formato inesperado. No se modificó ningún registro.");
      error.status = response.status;
      error.code = "admin_api_invalid_payload";
      throw error;
    }
    if (!response.ok) {
      const error = new Error(result.message || "La operación no pudo completarse. Intentá nuevamente.");
      error.status = response.status;
      error.code = result.error || "admin_api_request_failed";
      throw error;
    }
    return result;
  } catch (error) {
    if (controller?.signal.aborted) {
      throw new Error("El servicio de administración no respondió en 10 segundos. Verificá tu conexión e intentá nuevamente.");
    }
    if (error instanceof TypeError) {
      const networkError = new Error("No se pudo obtener una respuesta del Worker. Puede ser un bloqueo de CORS o una verificación de Cloudflare Access. Abrí el dominio del Worker en este mismo navegador, completá Access si aparece y volvé a intentar desde el Admin.");
      networkError.code = "admin_api_network_or_access";
      throw networkError;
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

// Signal that the independent authentication module executed successfully.
globalThis.__MAISON_JB_ADMIN_AUTH_UI_READY__ = true;

})();
