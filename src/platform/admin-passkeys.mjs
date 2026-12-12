import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { createAdminSession } from "./admin-auth.mjs";

const encoder = new TextEncoder();
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const PASSKEY_NAME_MAX_LENGTH = 80;

function passkeyError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function fromBase64Url(value) {
  const normalized = String(value ?? "").replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export function getPasskeyRpContext(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin) throw passkeyError(403, "passkey_origin_required", "No se pudo validar el origen de esta solicitud.");
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw passkeyError(403, "passkey_origin_invalid", "El origen de autenticación no es válido.");
  }
  const requestOrigin = new URL(request.url).origin;
  const configured = Array.isArray(env.ALLOWED_ORIGINS)
    ? env.ALLOWED_ORIGINS
    : typeof env.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS.split(",") : [];
  const allowed = new Set([
    "https://perfumeria-jb.pages.dev",
    "https://jasbh121101.github.io",
    "http://localhost:8788",
    "http://127.0.0.1:8788",
    ...configured.map(value => String(value).trim()).filter(Boolean),
  ]);
  if (origin !== requestOrigin && !allowed.has(origin)) {
    throw passkeyError(403, "passkey_origin_rejected", "Este dominio no está autorizado para autenticar MAISON JB.");
  }
  if (parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
    throw passkeyError(403, "passkey_secure_context_required", "La autenticación biométrica requiere una conexión segura.");
  }
  return { origin: parsed.origin, rpID: parsed.hostname, rpName: "MAISON JB" };
}

async function saveChallenge(database, { userId, sessionTokenHash = null, purpose, challenge, origin, rpID, now }) {
  const id = crypto.randomUUID();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString();
  await database.prepare(
    "DELETE FROM admin_webauthn_challenges WHERE expires_at <= ? OR (used_at IS NOT NULL AND created_at < ?)",
  ).bind(createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString()).run();
  await database.prepare(`
    INSERT INTO admin_webauthn_challenges
      (challenge_id, user_id, session_token_hash, purpose, challenge, origin, rp_id, expires_at, created_at, used_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
  `).bind(id, userId, sessionTokenHash, purpose, challenge, origin, rpID, expiresAt, createdAt).run();
  return id;
}

async function consumeChallenge(database, { challengeId, userId, sessionTokenHash = null, purpose, origin, rpID, now }) {
  const sessionPredicate = sessionTokenHash === null
    ? "session_token_hash IS NULL"
    : "session_token_hash = ?";
  const parameters = [
    now.toISOString(), challengeId, userId, purpose, origin, rpID, now.toISOString(),
  ];
  if (sessionTokenHash !== null) parameters.push(sessionTokenHash);
  const result = await database.prepare(`
    UPDATE admin_webauthn_challenges
    SET used_at = ?
    WHERE challenge_id = ? AND user_id = ? AND purpose = ?
      AND origin = ? AND rp_id = ?
      AND used_at IS NULL AND expires_at > ?
      AND ${sessionPredicate}
    RETURNING challenge
  `).bind(...parameters).first();
  return result?.challenge ? result : null;
}

function parseTransports(value) {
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

export async function createAdminPasskeyRegistrationOptions(database, session, rp, now) {
  const userId = String(session.user.id);
  const existing = await database.prepare(`
    SELECT credential_id, transports_json
    FROM admin_webauthn_credentials
    WHERE user_id = ? AND rp_id = ? AND origin = ?
  `).bind(userId, rp.rpID, rp.origin).all();
  const excludeCredentials = (existing?.results ?? []).map(row => ({
    id: row.credential_id,
    transports: parseTransports(row.transports_json),
  }));
  const options = await generateRegistrationOptions({
    rpName: rp.rpName,
    rpID: rp.rpID,
    userName: session.user.username,
    userDisplayName: session.user.displayName || session.user.username,
    userID: encoder.encode(userId),
    timeout: 60_000,
    attestationType: "none",
    excludeCredentials,
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required",
      authenticatorAttachment: "platform",
    },
    preferredAuthenticatorType: "localDevice",
  });
  const challengeId = await saveChallenge(database, {
    userId,
    sessionTokenHash: session.tokenHash,
    purpose: "registration",
    challenge: options.challenge,
    origin: rp.origin,
    rpID: rp.rpID,
    now,
  });
  return { options, challengeId };
}

export async function verifyAdminPasskeyRegistration(database, session, rp, body, now) {
  if (!body || typeof body.challengeId !== "string" || !body.credential || typeof body.credential.id !== "string") {
    throw passkeyError(400, "invalid_passkey_registration", "La respuesta de registro biométrico está incompleta.");
  }
  const challenge = await consumeChallenge(database, {
    challengeId: body.challengeId,
    userId: String(session.user.id),
    sessionTokenHash: session.tokenHash,
    purpose: "registration",
    origin: rp.origin,
    rpID: rp.rpID,
    now,
  });
  if (!challenge) throw passkeyError(400, "passkey_challenge_expired", "La solicitud de registro venció. Intentá de nuevo.");
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body.credential,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
    });
  } catch {
    throw passkeyError(400, "passkey_registration_verification_failed", "No se pudo verificar la huella o passkey. Intentá registrarla nuevamente.");
  }
  if (!verification.verified || !verification.registrationInfo?.credential) {
    throw passkeyError(400, "passkey_registration_not_verified", "El dispositivo no confirmó el registro biométrico.");
  }
  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
  const label = String(body.name ?? "").trim().replace(/\s+/gu, " ").slice(0, PASSKEY_NAME_MAX_LENGTH) || "Mi dispositivo";
  const transports = parseTransports(credential.transports);
  const result = await database.prepare(`
    INSERT INTO admin_webauthn_credentials
      (credential_id, user_id, public_key_base64url, counter, transports_json,
       device_type, backed_up, origin, rp_id, display_name, created_at, last_used_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    ON CONFLICT (credential_id) DO NOTHING
  `).bind(
    credential.id,
    String(session.user.id),
    toBase64Url(credential.publicKey),
    Number(credential.counter ?? 0),
    JSON.stringify(transports),
    String(credentialDeviceType ?? "singleDevice"),
    credentialBackedUp === true,
    rp.origin,
    rp.rpID,
    label,
    now.toISOString(),
  ).run();
  if (Number(result?.meta?.changes ?? 0) !== 1) {
    throw passkeyError(409, "passkey_already_registered", "Esta passkey ya está registrada en una cuenta de MAISON JB.");
  }
  return { success: true, name: label };
}

export async function createAdminPasskeyAuthenticationOptions(database, username, rp, now) {
  const normalized = String(username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/u.test(normalized)) {
    throw passkeyError(401, "invalid_credentials", "Usuario o passkey no válidos.");
  }
  const user = await database.prepare(
    "SELECT id, is_active FROM admin_users WHERE username = ? LIMIT 1",
  ).bind(normalized).first();
  if (!user || Number(user.is_active) !== 1) {
    throw passkeyError(401, "invalid_credentials", "Usuario o passkey no válidos.");
  }
  const rows = await database.prepare(`
    SELECT credential_id, transports_json
    FROM admin_webauthn_credentials
    WHERE user_id = ? AND rp_id = ? AND origin = ?
  `).bind(String(user.id), rp.rpID, rp.origin).all();
  const credentials = rows?.results ?? [];
  if (!credentials.length) {
    throw passkeyError(401, "passkey_not_registered", "Este usuario todavía no tiene una passkey registrada en este dominio. Iniciá sesión con tu contraseña.");
  }
  const options = await generateAuthenticationOptions({
    rpID: rp.rpID,
    allowCredentials: credentials.map(row => ({
      id: row.credential_id,
      transports: parseTransports(row.transports_json),
    })),
    userVerification: "required",
    timeout: 60_000,
  });
  const challengeId = await saveChallenge(database, {
    userId: String(user.id),
    purpose: "authentication",
    challenge: options.challenge,
    origin: rp.origin,
    rpID: rp.rpID,
    now,
  });
  return { options, challengeId };
}

export async function verifyAdminPasskeyAuthentication(database, rp, body, now) {
  if (!body || typeof body.challengeId !== "string" || !body.credential || typeof body.credential.id !== "string") {
    throw passkeyError(400, "invalid_passkey_authentication", "La respuesta de autenticación biométrica está incompleta.");
  }
  const challengePreview = await database.prepare(`
    SELECT c.user_id, c.challenge, u.id, u.username, u.display_name, u.is_active
    FROM admin_webauthn_challenges c
    INNER JOIN admin_users u ON u.id = c.user_id
    WHERE c.challenge_id = ? AND c.purpose = 'authentication'
      AND c.origin = ? AND c.rp_id = ? AND c.used_at IS NULL AND c.expires_at > ?
    LIMIT 1
  `).bind(body.challengeId, rp.origin, rp.rpID, now.toISOString()).first();
  if (!challengePreview || Number(challengePreview.is_active) !== 1) {
    throw passkeyError(400, "passkey_challenge_expired", "La solicitud de autenticación venció. Intentá de nuevo.");
  }
  const passkey = await database.prepare(`
    SELECT credential_id, public_key_base64url, counter, transports_json
    FROM admin_webauthn_credentials
    WHERE credential_id = ? AND user_id = ? AND origin = ? AND rp_id = ?
    LIMIT 1
  `).bind(body.credential.id, String(challengePreview.user_id), rp.origin, rp.rpID).first();
  if (!passkey) throw passkeyError(401, "invalid_credentials", "Usuario o passkey no válidos.");
  const challenge = await consumeChallenge(database, {
    challengeId: body.challengeId,
    userId: String(challengePreview.user_id),
    purpose: "authentication",
    origin: rp.origin,
    rpID: rp.rpID,
    now,
  });
  if (!challenge) throw passkeyError(400, "passkey_challenge_replayed", "La solicitud ya fue utilizada o venció. Intentá de nuevo.");
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: body.credential,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      credential: {
        id: passkey.credential_id,
        publicKey: fromBase64Url(passkey.public_key_base64url),
        counter: Number(passkey.counter ?? 0),
        transports: parseTransports(passkey.transports_json),
      },
      requireUserVerification: true,
    });
  } catch {
    throw passkeyError(401, "invalid_credentials", "La huella o passkey no pudo verificarse.");
  }
  if (!verification.verified) throw passkeyError(401, "invalid_credentials", "La huella o passkey no pudo verificarse.");
  const previousCounter = Number(passkey.counter ?? 0);
  const nextCounter = Number(verification.authenticationInfo.newCounter ?? previousCounter);
  const counterUpdate = await database.prepare(`
    UPDATE admin_webauthn_credentials
    SET counter = ?, last_used_at = ?
    WHERE credential_id = ? AND user_id = ? AND counter = ?
  `).bind(
    nextCounter,
    now.toISOString(),
    passkey.credential_id,
    String(challengePreview.user_id),
    previousCounter,
  ).run();
  if (Number(counterUpdate?.meta?.changes ?? 0) !== 1) {
    throw passkeyError(401, "invalid_credentials", "La passkey dejó de estar disponible. Volvé a iniciar sesión.");
  }
  const session = await createAdminSession(
    database,
    String(challengePreview.user_id),
    now,
    { rememberMe: body.rememberMe === true },
  );
  return {
    success: true,
    user: {
      id: challengePreview.id,
      username: challengePreview.username,
      displayName: challengePreview.display_name,
    },
    session,
  };
}

export async function listAdminPasskeys(database, userId, rp) {
  const result = await database.prepare(`
    SELECT credential_id AS id, display_name AS name, created_at AS createdAt,
      last_used_at AS lastUsedAt, device_type AS deviceType, backed_up AS backedUp
    FROM admin_webauthn_credentials
    WHERE user_id = ? AND origin = ? AND rp_id = ?
    ORDER BY created_at DESC
  `).bind(String(userId), rp.origin, rp.rpID).all();
  return result?.results ?? [];
}

export async function deleteAdminPasskey(database, userId, credentialId, rp) {
  if (typeof credentialId !== "string" || credentialId.length < 8 || credentialId.length > 1024) {
    throw passkeyError(400, "invalid_passkey_id", "El identificador de passkey no es válido.");
  }
  const result = await database.prepare(`
    DELETE FROM admin_webauthn_credentials
    WHERE credential_id = ? AND user_id = ? AND origin = ? AND rp_id = ?
  `).bind(credentialId, String(userId), rp.origin, rp.rpID).run();
  return Number(result?.meta?.changes ?? 0) > 0;
}
