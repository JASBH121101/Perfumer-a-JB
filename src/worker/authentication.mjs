import { HttpError, json } from "./http-errors.mjs";
import { assertSameOrigin, readJson } from "./http-requests.mjs";
import { createAdminSession, sessionCookie, hashPassword, verifyPassword } from "../platform/admin-auth.mjs";

const DUMMY_PASSWORD_HASH = "pbkdf2-sha256-peppered$100000$MDEyMzQ1Njc4OWFiY2RlZg$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const LOGIN_MAX_FAILURES = 6;
const LOGIN_LOCK_MINUTES = 15;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;

function requireAuthPepper(env) {
  const pepper = env?.AUTH_PEPPER;
  if (typeof pepper !== "string" || pepper.length < 32) {
    throw new HttpError(503, "auth_secret_unavailable", "El servicio de autenticación no está configurado.");
  }
  return pepper;
}

export async function setupOwner(request, database, now, env = {}) {
  const url = new URL(request.url);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  const displayName = String(body.displayName ?? "").trim();
  const username = String(body.username ?? "").trim().toLowerCase();
  const password = body.password;
  if (displayName.length < 2 || displayName.length > 100) throw new HttpError(400, "invalid_display_name", "El nombre debe tener entre 2 y 100 caracteres.");
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_username", "El usuario debe tener entre 3 y 32 caracteres válidos.");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) throw new HttpError(400, "weak_password", "La contraseña debe tener entre 8 y 128 caracteres.");
  if (password !== body.passwordConfirmation) throw new HttpError(400, "password_mismatch", "Las contraseñas no coinciden.");
  const passwordHash = await hashPassword(password, requireAuthPepper(env));
  const id = crypto.randomUUID();
  const timestamp = now.toISOString();
  const result = await database.prepare(`
    INSERT INTO admin_users
      (id, username, email, display_name, password_hash, is_owner, is_active, created_at, updated_at)
    SELECT ?, ?, NULL, ?, ?, 1, 1, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE is_owner = 1)
    ON CONFLICT DO NOTHING
  `).bind(id, username, displayName, passwordHash, timestamp, timestamp).run();
  if (Number(result?.meta?.changes ?? 0) !== 1) throw new HttpError(409, "owner_already_initialized", "El propietario ya fue registrado.");
  const session = await createAdminSession(database, id, now);
  return json({ success: true, owner: { id, username, displayName }, sessionToken: session.token }, 201, { "Set-Cookie": sessionCookie(session.token) });
}

export async function getSetupStatus(database) {
  const row = await database.prepare("SELECT COUNT(*) AS owner_count FROM admin_users WHERE is_owner = 1").first();
  return json({ success: true, setupRequired: Number(row?.owner_count ?? 0) === 0 });
}

async function recordLoginFailure(database, username, now) {
  const previous = await database.prepare(
    "SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?",
  ).bind(username).first();
  const activeLock = previous?.locked_until && previous.locked_until > now.toISOString();
  if (activeLock) return;
  const failures = previous?.locked_until && previous.locked_until <= now.toISOString()
    ? 1
    : (previous?.failed_attempts ?? 0) + 1;
  const lockedUntil = failures >= LOGIN_MAX_FAILURES
    ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000).toISOString()
    : null;
  await database.prepare(`
    INSERT INTO auth_login_attempts (username, failed_attempts, locked_until, last_attempt_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(username) DO UPDATE SET
      failed_attempts = excluded.failed_attempts,
      locked_until = excluded.locked_until,
      last_attempt_at = excluded.last_attempt_at
  `).bind(username, failures, lockedUntil, now.toISOString()).run();
}

export async function login(request, database, now, env = {}) {
  assertSameOrigin(request, new URL(request.url), env);
  const body = await readJson(request);
  if (body.rememberMe !== undefined && typeof body.rememberMe !== "boolean") {
    throw new HttpError(400, "invalid_remember_me", "La opción Recordarme debe ser verdadera o falsa.");
  }
  const rememberMe = body.rememberMe === true;
  const username = String(body.username ?? "").trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) throw new HttpError(400, "invalid_credentials", "Usuario o contraseña incorrectos.");
  const attempt = await database.prepare("SELECT failed_attempts, locked_until FROM auth_login_attempts WHERE username = ?").bind(username).first();
  if (attempt?.locked_until && attempt.locked_until > now.toISOString()) throw new HttpError(429, "login_temporarily_locked", "Demasiados intentos. Probá de nuevo más tarde.");
  const user = await database.prepare("SELECT id, username, email, display_name, password_hash, is_active FROM admin_users WHERE username = ? LIMIT 1").bind(username).first();
  const password = typeof body.password === "string" ? body.password : "";
  const passwordMatches = await verifyPassword(password, user?.password_hash || DUMMY_PASSWORD_HASH, requireAuthPepper(env));
  if (!user || !passwordMatches || Number(user.is_active) !== 1) {
    await recordLoginFailure(database, username, now);
    throw new HttpError(401, "invalid_credentials", "Usuario o contraseña incorrectos.");
  }
  await database.prepare("DELETE FROM auth_login_attempts WHERE username = ?").bind(username).run();
  const session = await createAdminSession(database, user.id, now, { rememberMe });
  return json({ success: true, user: { id: user.id, username: user.username, displayName: user.display_name }, sessionToken: session.token, rememberMe: session.rememberMe }, 200, { "Set-Cookie": sessionCookie(session.token, session.ttlSeconds) });
}

