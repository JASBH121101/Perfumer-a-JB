const encoder = new TextEncoder();
const SESSION_COOKIE = "jb_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60;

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

export async function sha256Base64Url(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(String(value)));
  return toBase64Url(new Uint8Array(digest));
}

export function readSessionCookie(request) {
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
  return SESSION_COOKIE + "=" + encodeURIComponent(token) +
    "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge;
}

export async function createAdminSession(database, userId, now = new Date()) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Base64Url(token);
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
  await database.prepare(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)",
  ).bind(tokenHash, String(userId), expiresAt, createdAt, createdAt).run();
  return { token, tokenHash, expiresAt };
}

export async function resolveAdminSession(database, request, now = new Date()) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return null;
  const tokenHash = await sha256Base64Url(token);
  const row = await database.prepare(`
    SELECT u.id, u.email, u.display_name, u.is_active, s.token_hash, s.expires_at
    FROM auth_sessions s
    INNER JOIN admin_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1
    LIMIT 1
  `).bind(tokenHash, now.toISOString()).first();
  if (!row) return null;
  return {
    user: { id: row.id, email: row.email, displayName: row.display_name },
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
  };
}

export async function revokeAdminSession(database, request) {
  const token = readSessionCookie(request);
  if (!token || token.length > 128) return false;
  const tokenHash = await sha256Base64Url(token);
  const result = await database.prepare("DELETE FROM auth_sessions WHERE token_hash = ?")
    .bind(tokenHash).run();
  return Number(result?.meta?.changes ?? 0) > 0;
}

export const AUTH_CONSTANTS = Object.freeze({
  sessionTtlSeconds: SESSION_TTL_SECONDS,
  cookieName: SESSION_COOKIE,
});
