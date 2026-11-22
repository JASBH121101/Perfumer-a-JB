const SESSION_TOKEN_KEY = "jb_session_token";
const REMEMBERED_SESSION_TOKEN_KEY = "jb_remembered_session_token";
const REMEMBER_SESSION_PREFERENCE_KEY = "jb_remember_admin_session";

function browserStorage(name) {
  try {
    return globalThis[name] ?? null;
  } catch {
    return null;
  }
}

function resolveStorage(provided, name) {
  return provided === undefined ? browserStorage(name) : provided;
}

function read(storage, key) {
  try {
    const value = storage?.getItem?.(key);
    return typeof value === "string" && value ? value : null;
  } catch {
    return null;
  }
}

function remove(storage, key) {
  try {
    storage?.removeItem?.(key);
  } catch {
    // Browser storage may be blocked by privacy settings.
  }
}

export function isAdminSessionRemembered({ localStorage = undefined } = {}) {
  return read(resolveStorage(localStorage, "localStorage"), REMEMBER_SESSION_PREFERENCE_KEY) === "true";
}

export function setAdminSessionRememberedPreference(enabled, { localStorage = undefined } = {}) {
  const persistent = resolveStorage(localStorage, "localStorage");
  try {
    if (enabled === true) {
      if (!persistent?.setItem) return false;
      persistent.setItem(REMEMBER_SESSION_PREFERENCE_KEY, "true");
    } else {
      remove(persistent, REMEMBER_SESSION_PREFERENCE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function readAdminSessionToken({
  sessionStorage = undefined,
  localStorage = undefined,
} = {}) {
  const temporary = resolveStorage(sessionStorage, "sessionStorage");
  const persistent = resolveStorage(localStorage, "localStorage");
  return read(persistent, REMEMBERED_SESSION_TOKEN_KEY) || read(temporary, SESSION_TOKEN_KEY);
}

/**
 * Moves the current opaque token between tab-only and persistent browser storage.
 * A password or username is never stored. Returns false when the requested
 * storage mode could not be applied safely.
 */
export function switchAdminSessionPersistence(token, rememberMe = false, {
  sessionStorage = undefined,
  localStorage = undefined,
} = {}) {
  if (typeof token !== "string" || !token.trim() || token.length > 128) {
    throw new TypeError("A valid admin session token is required");
  }
  const temporary = resolveStorage(sessionStorage, "sessionStorage");
  const persistent = resolveStorage(localStorage, "localStorage");
  const normalized = token.trim();

  if (rememberMe === true) {
    try {
      if (!persistent?.setItem) throw new Error("Persistent storage is unavailable");
      persistent.setItem(REMEMBERED_SESSION_TOKEN_KEY, normalized);
      persistent.setItem(REMEMBER_SESSION_PREFERENCE_KEY, "true");
      remove(temporary, SESSION_TOKEN_KEY);
      return true;
    } catch {
      remove(persistent, REMEMBERED_SESSION_TOKEN_KEY);
      remove(persistent, REMEMBER_SESSION_PREFERENCE_KEY);
      return false;
    }
  }

  try {
    if (!temporary?.setItem) return false;
    temporary.setItem(SESSION_TOKEN_KEY, normalized);
    remove(persistent, REMEMBERED_SESSION_TOKEN_KEY);
    remove(persistent, REMEMBER_SESSION_PREFERENCE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function saveAdminSessionToken(token, rememberMe = false, options = {}) {
  const saved = switchAdminSessionPersistence(token, rememberMe, options);
  if (saved || rememberMe !== true) return saved;

  // If persistent storage is unavailable, keep this login tab-only.
  const temporary = resolveStorage(options.sessionStorage, "sessionStorage");
  try {
    if (!temporary?.setItem) return false;
    temporary.setItem(SESSION_TOKEN_KEY, token.trim());
    return false;
  } catch {
    return false;
  }
}

export function clearAdminSessionToken({
  sessionStorage = undefined,
  localStorage = undefined,
} = {}) {
  remove(resolveStorage(sessionStorage, "sessionStorage"), SESSION_TOKEN_KEY);
  remove(resolveStorage(localStorage, "localStorage"), REMEMBERED_SESSION_TOKEN_KEY);
  // Keep the preference so the login checkbox remains selected for the next login.
}
