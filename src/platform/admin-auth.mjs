const encoder = new TextEncoder();
const SESSION_COOKIE = "jb_session";
export const SESSION_TTL_SECONDS = 10 * 60;
const PASSWORD_ITERATIONS = 100000;
const PASSWORD_HASH_VERSION = "pbkdf2-sha256-peppered";
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

export function constantTimeEqual(left, right) {
  const a = encoder.encode(String(left ?? ""));
  const b = encoder.encode(String(right ?? ""));
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}


async function derivePasswordBits(password, salt, iterations, pepper) {
  if (typeof pepper !== "string" || pepper.length < 32) {
    throw new Error("AUTH_PEPPER is not configured");
  }
  const pepperKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const prehashedPassword = new Uint8Array(await crypto.subtle.sign(
    "HMAC",
    pepperKey,
    encoder.encode(password),
  ));
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    prehashedPassword,
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    passwordKey,
    256,
  );
  return new Uint8Array(bits);
}

function fromBase64Url(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export async function hashPassword(password, pepper) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new TypeError("Password must contain 8 to 128 characters");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derivePasswordBits(password, salt, PASSWORD_ITERATIONS, pepper);
  return PASSWORD_HASH_VERSION + "$" + PASSWORD_ITERATIONS + "$" + toBase64Url(salt) + "$" + toBase64Url(bits);
}

export async function verifyPassword(password, encodedHash, pepper) {
  if (typeof password !== "string" || typeof encodedHash !== "string") return false;
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) return false;
  const [algorithm, iterationText, saltText, expected] = encodedHash.split("$");
  const iterations = Number(iterationText);
  if (
    algorithm !== PASSWORD_HASH_VERSION ||
    iterations !== PASSWORD_ITERATIONS ||
    !saltText ||
    !expected ||
    typeof pepper !== "string" ||
    pepper.length < 32
  ) return false;
  try {
    const salt = fromBase64Url(saltText);
    if (salt.length !== 16) return false;
    const bits = await derivePasswordBits(password, salt, iterations, pepper);
    return constantTimeEqual(toBase64Url(bits), expected);
  } catch {
    return false;
  }
}

export async function sha256Base64Url(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(value)));
  return toBase64Url(new Uint8Array(digest));
}

export function readSessionCookie(request) {
  const authorization = request.headers.get("Authorization") || "";
  const bearer = authorization.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/u);
  if (bearer) return bearer[1];
  const cookie = request.headers.get("Cookie") || "";
  for (const part of cookie.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === SESSION_COOKIE) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function sessionCookie(token, maxAge = SESSION_TTL_SECONDS) {
  const maxAgeAttribute = maxAge === null ? "" : "; Max-Age=" + maxAge;
  return SESSION_COOKIE + "=" + encodeURIComponent(token) +
    "; Path=/; HttpOnly; Secure; SameSite=Strict" + maxAgeAttribute;
}

export async function createAdminSession(database, userId, now = new Date(), { rememberMe = false } = {}) {
  const persistent = rememberMe === true;
  const ttlSeconds = SESSION_TTL_SECONDS;
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Base64Url(token);
  const createdAt = now.toISOString();
  // "Remember this device" stores the opaque token locally; it never disables
  // the server-side inactivity limit.
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  await database.prepare(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(tokenHash, String(userId), expiresAt, createdAt, createdAt).run();
  return { token, tokenHash, expiresAt, ttlSeconds, rememberMe: persistent };
}

function parseSessionPermissions(value) {
  if (Array.isArray(value)) return value.filter(item => typeof item === "string");
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string") : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function resolveAdminSession(database, request, now = new Date()) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return null;
  const tokenHash = await sha256Base64Url(token);
  const idleCutoff = new Date(now.getTime() - SESSION_TTL_SECONDS * 1000).toISOString();
  const row = await database.prepare(`
    SELECT u.id, u.username, u.email, u.display_name, u.is_active, u.is_owner,
      s.token_hash, s.expires_at, s.last_seen_at, r.role_key,
      COALESCE(r.permissions_json, '[]'::jsonb) AS permissions_json
    FROM auth_sessions s
    INNER JOIN admin_users u ON u.id = s.user_id
    LEFT JOIN admin_user_roles ur ON ur.user_id = u.id
    LEFT JOIN admin_roles r ON r.role_key = ur.role_key
    WHERE s.token_hash = ?
      AND s.last_seen_at > ?
      AND (s.expires_at IS NULL OR s.expires_at > ?)
      AND u.is_active = 1
    LIMIT 1
  `).bind(tokenHash, idleCutoff, now.toISOString()).first();
  if (!row) return null;
  const lastSeenAt = row.last_seen_at instanceof Date
    ? row.last_seen_at.getTime()
    : Date.parse(String(row.last_seen_at ?? ""));
  if (!Number.isFinite(lastSeenAt) || now.getTime() - lastSeenAt >= SESSION_TTL_SECONDS * 1000) return null;
  const isOwner = Number(row.is_owner) === 1;
  const permissions = isOwner ? ["*"] : parseSessionPermissions(row.permissions_json);
  return {
    user: {
      id: row.id,
      username: row.username,
      email: row.email ?? null,
      displayName: row.display_name,
      isOwner,
      roleKey: isOwner ? "owner" : row.role_key ?? "unassigned",
      permissions,
    },
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    rememberMe: false,
    isOwner,
    permissions,
  };
}

export async function updateAdminSessionPersistence(database, tokenHash, rememberMe, now = new Date()) {
  if (typeof rememberMe !== "boolean") throw new TypeError("rememberMe must be a boolean");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  const result = await database.prepare(
    "UPDATE auth_sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ?",
  ).bind(expiresAt, now.toISOString(), tokenHash).run();
  return Number(result?.meta?.changes ?? 0) > 0;
}

export async function touchAdminSession(database, tokenHash, now = new Date()) {
  const cutoff = new Date(now.getTime() - SESSION_TTL_SECONDS * 1000).toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  const result = await database.prepare(`
    UPDATE auth_sessions
    SET last_seen_at = ?, expires_at = ?
    WHERE token_hash = ? AND last_seen_at > ?
      AND (expires_at IS NULL OR expires_at > ?)
  `).bind(now.toISOString(), expiresAt, tokenHash, cutoff, now.toISOString()).run();
  return Number(result?.meta?.changes ?? 0) === 1;
}

export async function revokeAdminSession(database, request) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return false;
  const tokenHash = await sha256Base64Url(token);
  const result = await database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?")
    .bind(tokenHash).run();
  return Number(result?.meta?.changes ?? 0) > 0;
}

