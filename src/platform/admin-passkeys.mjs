import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import {
  createAdminSession,
  sessionCookie,
  verifyPassword,
} from "./admin-auth.mjs";

const PASSKEY_TIMEOUT_MS = 60_000;
const CHALLENGE_TTL_MS = 5 * 60_000;
const SUPPORTED_ALGORITHMS = [-7, -257];

function rows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

async function first(database, sql, values = []) {
  let query = database.prepare(sql);
  if (values.length) query = query.bind(...values);
  return query.first();
}

async function run(database, sql, values = []) {
  let query = database.prepare(sql);
  if (values.length) query = query.bind(...values);
  return query.run();
}

function base64Url(bytes) {
  let binary = "";
  for (const value of bytes) binary += String.fromCharCode(value);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function randomHandle() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

function safeOrigin(request, url, env, assertSameOrigin, HttpError) {
  assertSameOrigin(request, url, env);
  const origin = request.headers.get("Origin");
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new HttpError(403, "passkey_origin_rejected", "El origen de la passkey no es válido.");
  }
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (!isSecurePasskeyOrigin(origin)) {
    throw new HttpError(403, "passkey_origin_rejected", "Las passkeys requieren un origen HTTPS seguro.");
  }
  return { origin, rpId: parsed.hostname };
}

function ownerOnly(session, HttpError) {
  if (session?.isOwner !== true && session?.user?.isOwner !== true) {
    throw new HttpError(403, "passkey_owner_required", "Solo el propietario puede administrar passkeys.");
  }
  return session;
}

async function requireOwner(request, database, now, requireAdmin, HttpError) {
  return ownerOnly(await requireAdmin(request, database, now), HttpError);
}

async function requireFreshPassword(database, session, password, env, HttpError) {
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new HttpError(403, "passkey_reauthentication_required", "Confirmá tu contraseña para realizar este cambio.");
  }
  const user = await first(database,
    "SELECT password_hash FROM admin_users WHERE id = ? AND is_owner = 1 AND is_active = 1 LIMIT 1",
    [String(session.user.id)]);
  const valid = user && await verifyPassword(password, user.password_hash, env?.AUTH_PEPPER);
  if (!valid) {
    throw new HttpError(403, "passkey_reauthentication_failed", "La contraseña de confirmación no es correcta.");
  }
}

async function storeChallenge(database, { challenge, ceremony, userId = null, origin, rpId }, now) {
  const createdAt = now.toISOString();
  const challengeId = crypto.randomUUID();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString();
  await run(database,
    "DELETE FROM admin_webauthn_challenges WHERE expires_at <= ? OR consumed_at IS NOT NULL",
    [createdAt]);
  await run(database,
    "INSERT INTO admin_webauthn_challenges (challenge_id, challenge, ceremony, user_id, origin, rp_id, created_at, expires_at, consumed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)",
    [challengeId, challenge, ceremony, userId, origin, rpId, createdAt, expiresAt]);
  return { challengeId, expiresAt };
}

async function consumeChallenge(database, challengeId, ceremony, now) {
  const result = await run(database,
    "UPDATE admin_webauthn_challenges SET consumed_at = ? WHERE challenge_id = ? AND ceremony = ? AND consumed_at IS NULL AND expires_at > ? RETURNING challenge, user_id, origin, rp_id",
    [now.toISOString(), challengeId, ceremony, now.toISOString()]);
  return rows(result)[0] ?? null;
}

function parseRecords(value) {
  if (Array.isArray(value)) return value.filter(item => item && typeof item === "object" && !Array.isArray(item));
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === "object" && !Array.isArray(item)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseArray(value) {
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

function safeLabel(value) {
  const label = String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/gu, "").slice(0, 80);
  return label.length >= 2 ? label : "Este dispositivo";
}

function auditStatement(database, action, userId, label, now) {
  const id = crypto.randomUUID();
  return database.prepare(
    "INSERT INTO security_audit_log (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, ip_fingerprint, metadata, occurred_at) VALUES (?, ?, ?, ?, 'admin_passkey', NULL, 'success', '', ?::jsonb, ?)",
  ).bind(id, userId, label, action, JSON.stringify({ factor: "webauthn" }), now.toISOString());
}

async function registrationOptions(request, url, env, now, context) {
  const { database, HttpError, assertSameOrigin, readJson, requireAdmin } = context;
  const session = await requireOwner(request, database, now, requireAdmin, HttpError);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  await requireFreshPassword(database, session, body.password, env, HttpError);
  const { origin, rpId } = safeOrigin(request, url, env, assertSameOrigin, HttpError);
  const userId = String(session.user.id);
  const existingHandle = await first(database,
    "SELECT user_handle FROM admin_webauthn_users WHERE user_id = ? LIMIT 1", [userId]);
  const userHandle = existingHandle?.user_handle ?? randomHandle();
  if (!existingHandle) {
    await run(database,
      "INSERT INTO admin_webauthn_users (user_id, user_handle, created_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
      [userId, userHandle, now.toISOString()]);
  }
  const stableHandle = existingHandle?.user_handle ?? (await first(database,
    "SELECT user_handle FROM admin_webauthn_users WHERE user_id = ? LIMIT 1", [userId]))?.user_handle;
  if (!stableHandle) throw new HttpError(500, "passkey_user_handle_failed", "No se pudo preparar el registro seguro.");
  const stored = await first(database,
    "SELECT COALESCE(json_agg(json_build_object('id', credential_id, 'transports', transports)) FILTER (WHERE credential_id IS NOT NULL), '[]'::json) AS credentials FROM admin_passkeys WHERE user_id = ? AND revoked_at IS NULL",
    [userId]);
  const options = await generateRegistrationOptions({
    rpName: "MAISON JB",
    rpID: rpId,
    userName: String(session.user.username),
    userDisplayName: String(session.user.displayName || session.user.username),
    userID: Uint8Array.from(atob(stableHandle.replace(/-/gu, "+").replace(/_/gu, "/") + "=".repeat((4 - stableHandle.length % 4) % 4)), value => value.charCodeAt(0)),
    timeout: PASSKEY_TIMEOUT_MS,
    attestationType: "none",
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
      authenticatorAttachment: "platform",
    },
    supportedAlgorithmIDs: SUPPORTED_ALGORITHMS,
    excludeCredentials: parseRecords(stored?.credentials).map(item => ({
      id: item.id,
      transports: parseArray(item.transports),
    })),
  });
  const saved = await storeChallenge(database, {
    challenge: options.challenge, ceremony: "registration", userId, origin, rpId,
  }, now);
  return context.json({ success: true, challengeId: saved.challengeId, options });
}

async function registrationVerify(request, url, env, now, context) {
  const { database, HttpError, assertSameOrigin, readJson, requireAdmin } = context;
  const session = await requireOwner(request, database, now, requireAdmin, HttpError);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  const { origin, rpId } = safeOrigin(request, url, env, assertSameOrigin, HttpError);
  const challengeId = String(body.challengeId ?? "");
  const challenge = await consumeChallenge(database, challengeId, "registration", now);
  if (!challenge || String(challenge.user_id) !== String(session.user.id) ||
      challenge.origin !== origin || challenge.rp_id !== rpId) {
    throw new HttpError(400, "passkey_challenge_invalid", "El registro expiró o no coincide con este sitio. Volvé a intentarlo.");
  }
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.credential,
      expectedChallenge: challenge.challenge,
      expectedOrigin: challenge.origin,
      expectedRPID: challenge.rp_id,
      requireUserVerification: true,
      supportedAlgorithmIDs: SUPPORTED_ALGORITHMS,
    });
  } catch {
    throw new HttpError(400, "passkey_registration_invalid", "El autenticador no pudo verificarse. Intentá nuevamente.");
  }
  if (!verification.verified || !verification.registrationInfo?.credential) {
    throw new HttpError(400, "passkey_registration_invalid", "No se pudo verificar el registro de la passkey.");
  }
  const registration = verification.registrationInfo;
  const credential = registration.credential;
  const createdAt = now.toISOString();
  const label = safeLabel(body.displayName);
  try {
    const statements = [
      database.prepare(
        "INSERT INTO admin_passkeys (credential_id, user_id, public_key, signature_counter, transports, device_type, backed_up, display_name, created_at, last_used_at, revoked_at) VALUES (?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, NULL, NULL)",
      ).bind(
        credential.id,
        String(session.user.id),
        credential.publicKey,
        credential.counter,
        JSON.stringify(credential.transports ?? []),
        registration.credentialDeviceType,
        registration.credentialBackedUp === true,
        label,
        createdAt,
      ),
      auditStatement(database, "passkey.registered", String(session.user.id), session.user.displayName, now),
    ];
    await database.batch(statements, {
      validateResults(results) {
        if (Number(results[0]?.meta?.changes ?? 0) !== 1 || Number(results[1]?.meta?.changes ?? 0) !== 1) {
          throw new Error("Passkey registration transaction failed");
        }
      },
    });
  } catch {
    throw new HttpError(409, "passkey_already_registered", "Esta passkey ya está registrada o no se pudo guardar.");
  }
  return context.json({ success: true, passkey: {
    id: credential.id, displayName: label, deviceType: registration.credentialDeviceType,
    backedUp: registration.credentialBackedUp === true, createdAt,
  } }, 201);
}

async function listPasskeys(request, url, env, now, context) {
  const { database, HttpError, requireAdmin } = context;
  const session = await requireOwner(request, database, now, requireAdmin, HttpError);
  const result = await database.prepare(
    "SELECT credential_id, display_name, device_type, backed_up, transports, created_at, last_used_at FROM admin_passkeys WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC",
  ).bind(String(session.user.id)).all();
  return context.json({ success: true, passkeys: rows(result).map(item => ({
    id: item.credential_id,
    displayName: item.display_name,
    deviceType: item.device_type,
    backedUp: item.backed_up === true,
    transports: parseArray(item.transports),
    createdAt: item.created_at,
    lastUsedAt: item.last_used_at,
  })) });
}

async function revokePasskey(request, url, passkeyId, env, now, context) {
  const { database, HttpError, assertSameOrigin, readJson, requireAdmin } = context;
  const session = await requireOwner(request, database, now, requireAdmin, HttpError);
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  await requireFreshPassword(database, session, body.password, env, HttpError);
  const statements = [
    database.prepare(
      "UPDATE admin_passkeys SET revoked_at = ? WHERE credential_id = ? AND user_id = ? AND revoked_at IS NULL RETURNING credential_id",
    ).bind(now.toISOString(), passkeyId, String(session.user.id)),
    database.prepare(
      "INSERT INTO security_audit_log (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, ip_fingerprint, metadata, occurred_at) VALUES (?, ?, ?, 'passkey.revoked', 'admin_passkey', ?, 'success', '', ?::jsonb, ?)",
    ).bind(crypto.randomUUID(), String(session.user.id), session.user.displayName, passkeyId, JSON.stringify({ factor: "webauthn" }), now.toISOString()),
  ];
  try {
    await database.batch(statements, {
      validateResults(results) {
        if (Number(results[0]?.meta?.changes ?? 0) !== 1 || Number(results[1]?.meta?.changes ?? 0) !== 1) {
          throw new Error("Passkey revocation transaction failed");
        }
      },
    });
  } catch {
    throw new HttpError(404, "passkey_not_found", "La passkey no existe o ya fue revocada.");
  }
  return context.json({ success: true });
}

async function authenticationOptions(request, url, env, now, context) {
  const { database, HttpError, assertSameOrigin } = context;
  assertSameOrigin(request, url, env);
  const { origin, rpId } = safeOrigin(request, url, env, assertSameOrigin, HttpError);
  const available = await first(database,
    "SELECT EXISTS (SELECT 1 FROM admin_passkeys p INNER JOIN admin_users u ON u.id = p.user_id WHERE p.revoked_at IS NULL AND u.is_active = 1 AND u.is_owner = 1) AS available");
  if (available?.available !== true) {
    throw new HttpError(409, "passkey_not_configured", "Todavía no hay una passkey registrada. Ingresá con tu contraseña y registrá este dispositivo desde Seguridad.");
  }
  const options = await generateAuthenticationOptions({
    rpID: rpId,
    timeout: PASSKEY_TIMEOUT_MS,
    userVerification: "required",
  });
  const saved = await storeChallenge(database, {
    challenge: options.challenge, ceremony: "authentication", origin, rpId,
  }, now);
  return context.json({ success: true, challengeId: saved.challengeId, options });
}

async function authenticationVerify(request, url, env, now, context) {
  const { database, HttpError, assertSameOrigin, readJson } = context;
  assertSameOrigin(request, url, env);
  const body = await readJson(request);
  if (body.rememberMe !== undefined && typeof body.rememberMe !== "boolean") {
    throw new HttpError(400, "invalid_remember_me", "La opción Recordarme debe ser verdadera o falsa.");
  }
  const { origin, rpId } = safeOrigin(request, url, env, assertSameOrigin, HttpError);
  const challengeId = String(body.challengeId ?? "");
  const challenge = await consumeChallenge(database, challengeId, "authentication", now);
  if (!challenge || challenge.origin !== origin || challenge.rp_id !== rpId) {
    throw new HttpError(400, "passkey_challenge_invalid", "La solicitud expiró o no coincide con este sitio. Volvé a intentarlo.");
  }
  const credentialId = String(body.credential?.id ?? "");
  if (!/^[A-Za-z0-9_-]{16,1024}$/u.test(credentialId)) {
    throw new HttpError(401, "passkey_authentication_failed", "No se pudo verificar la passkey.");
  }
  const record = await first(database,
    "SELECT p.credential_id, p.user_id, p.public_key, p.signature_counter, p.transports, w.user_handle, u.username, u.display_name, u.is_active, u.is_owner FROM admin_passkeys p INNER JOIN admin_users u ON u.id = p.user_id INNER JOIN admin_webauthn_users w ON w.user_id = u.id WHERE p.credential_id = ? AND p.revoked_at IS NULL LIMIT 1",
    [credentialId]);
  if (!record || Number(record.is_active) !== 1 || Number(record.is_owner) !== 1) {
    throw new HttpError(401, "passkey_authentication_failed", "No se pudo verificar la passkey.");
  }
  const userHandle = body.credential?.response?.userHandle;
  if (typeof userHandle !== "string" || userHandle !== record.user_handle) {
    throw new HttpError(401, "passkey_authentication_failed", "No se pudo verificar la passkey.");
  }
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.credential,
      expectedChallenge: challenge.challenge,
      expectedOrigin: challenge.origin,
      expectedRPID: challenge.rp_id,
      requireUserVerification: true,
      credential: {
        id: record.credential_id,
        publicKey: record.public_key instanceof Uint8Array
          ? new Uint8Array(record.public_key)
          : new Uint8Array(record.public_key),
        counter: Number(record.signature_counter),
        transports: parseArray(record.transports),
      },
    });
  } catch {
    throw new HttpError(401, "passkey_authentication_failed", "No se pudo verificar la passkey.");
  }
  if (!verification.verified) {
    throw new HttpError(401, "passkey_authentication_failed", "No se pudo verificar la passkey.");
  }
  const counterUpdate = await database.prepare(
    "UPDATE admin_passkeys SET signature_counter = ?, last_used_at = ? WHERE credential_id = ? AND signature_counter = ? AND revoked_at IS NULL RETURNING credential_id",
  ).bind(
    verification.authenticationInfo.newCounter,
    now.toISOString(),
    record.credential_id,
    Number(record.signature_counter),
  ).run();
  if (rows(counterUpdate).length !== 1) {
    throw new HttpError(401, "passkey_authentication_failed", "La passkey cambió durante el inicio de sesión. Intentá nuevamente.");
  }
  await run(database, "DELETE FROM auth_login_attempts WHERE username = ?", [record.username]);
  const rememberMe = body.rememberMe === true;
  const session = await createAdminSession(database, record.user_id, now, { rememberMe });
  return context.json({
    success: true,
    user: { id: record.user_id, username: record.username, displayName: record.display_name },
    sessionToken: session.token,
    rememberMe: session.rememberMe,
  }, 200, { "Set-Cookie": sessionCookie(session.token, session.ttlSeconds) });
}

export function isSecurePasskeyOrigin(origin) {
  try {
    const parsed = new URL(origin);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    return parsed.origin === origin && (parsed.protocol === "https:" || local);
  } catch {
    return false;
  }
}

/**
 * Handles MAISON JB WebAuthn routes. Returns null when the route is unrelated.
 * All state-changing ceremonies are origin-checked and backed by one-time DB challenges.
 */
export async function handleAdminPasskeyRequest(request, env, now, context) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/auth/passkeys/authentication/options" && request.method === "POST") {
    return authenticationOptions(request, url, env, now, context);
  }
  if (path === "/api/auth/passkeys/authentication/verify" && request.method === "POST") {
    return authenticationVerify(request, url, env, now, context);
  }
  if (path === "/api/admin/passkeys" && request.method === "GET") {
    return listPasskeys(request, url, env, now, context);
  }
  if (path === "/api/admin/passkeys/registration/options" && request.method === "POST") {
    return registrationOptions(request, url, env, now, context);
  }
  if (path === "/api/admin/passkeys/registration/verify" && request.method === "POST") {
    return registrationVerify(request, url, env, now, context);
  }
  const revokeMatch = path.match(/^\/api\/admin\/passkeys\/([A-Za-z0-9_-]{16,1024})\/revoke$/u);
  if (revokeMatch && request.method === "POST") {
    return revokePasskey(request, url, revokeMatch[1], env, now, context);
  }
  return null;
}
