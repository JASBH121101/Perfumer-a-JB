import { pbkdf2 } from "node:crypto";

const encoder = new TextEncoder();
const SESSION_COOKIE = "jb_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60;
const PASSWORD_ITERATIONS = 310000;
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


function derivePasswordBits(password, salt, iterations) {
  return new Promise((resolve, reject) => {
    pbkdf2(password, salt, iterations, 32, "sha256", (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

function fromBase64Url(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) throw new TypeError("Password must contain 8 to 128 characters");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derivePasswordBits(password, salt, PASSWORD_ITERATIONS);
  return "pbkdf2-sha256$"+PASSWORD_ITERATIONS+"$"+toBase64Url(salt)+"$"+toBase64Url(bits);
}

export async function verifyPassword(password, encodedHash) {
  if (typeof password !== "string" || typeof encodedHash !== "string") return false;
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) return false;
  const [algorithm,iterationText,saltText,expected] = encodedHash.split("$");
  const iterations = Number(iterationText);
  if (algorithm!=="pbkdf2-sha256" || !Number.isInteger(iterations) || iterations<100000 || iterations>600000 || !saltText || !expected) return false;
  try {
    const salt=fromBase64Url(saltText);
    if(salt.length<16 || salt.length>32) return false;
    const bits = await derivePasswordBits(password, salt, iterations);
    return constantTimeEqual(toBase64Url(bits), expected);
  } catch { return false; }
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
    SELECT u.id, u.username, u.email, u.display_name, u.is_active, s.token_hash, s.expires_at
    FROM auth_sessions s
    INNER JOIN admin_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1
    LIMIT 1
  `).bind(tokenHash, now.toISOString()).first();
  if (!row) return null;
  return {
    user: { id: row.id, username: row.username, email: row.email ?? null, displayName: row.display_name },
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

