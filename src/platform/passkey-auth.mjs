import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import {
  createAdminSession,
  sha256Base64Url,
} from "./admin-auth.mjs";

const encoder = new TextEncoder();
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export class PasskeyAuthError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "PasskeyAuthError";
    this.status = status;
    this.code = code;
  }
}

function rows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

function parseJson(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function fromBase64Url(value) {
  const normalized = String(value ?? "").replace(/-/gu, "+").replace(/_/gu, "/");
  if (!normalized || !/^[A-Za-z0-9+/]*={0,2}$/u.test(normalized)) {
    throw new PasskeyAuthError(400, "invalid_passkey_payload", "La respuesta biométrica no es válida.");
  }
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function validNow(now) {
  const date = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Passkey timestamp is invalid");
  return date;
}

/**
 * Bind a WebAuthn ceremony to the actual approved frontend origin.
 * RP IDs are an explicit allowlist; never derive a relying-party ID from the
 * Worker hostname because the API runs on a different origin from the PWA.
 */
export function getPasskeyContext(request, env = {}) {
  const origin = request.headers.get("Origin");
  if (!origin) throw new PasskeyAuthError(403, "passkey_origin_required", "El origen de la solicitud no es válido.");
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new PasskeyAuthError(403, "passkey_origin_rejected", "El origen de la solicitud no es válido.");
  }
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new PasskeyAuthError(403, "passkey_origin_rejected", "La autenticación biométrica requiere un origen seguro.");
  }
  const configured = String(env.WEBAUTHN_RP_IDS ?? env.WEBAUTHN_RP_ID ?? "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  const rpID = parsed.hostname.toLowerCase();
  if (!configured.includes(rpID)) {
    throw new PasskeyAuthError(503, "passkey_not_configured", "La autenticación con Passkeys todavía no está habilitada para este dominio.");
  }
  return { origin: parsed.origin, rpID };
}

async function saveChallenge(database, challenge, purpose, userId, context, now) {
  const timestamp = validNow(now).toISOString();
  const expiresAt = new Date(validNow(now).getTime() + CHALLENGE_TTL_MS).toISOString();
  const challengeHash = await sha256Base64Url(challenge);
  // Bound table growth under repeated or abandoned ceremonies.
  await database.prepare(
    "DELETE FROM admin_passkey_challenges WHERE expires_at <= ?",
  ).bind(timestamp).run();
  await database.prepare(
    "INSERT INTO admin_passkey_challenges (challenge_hash, purpose, user_id, rp_id, origin, created_at, expires_at, consumed_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)",
  ).bind(challengeHash, purpose, userId, context.rpID, context.origin, timestamp, expiresAt).run();
}

async function consumeChallenge(database, challenge, purpose, userId, context, now) {
  if (typeof challenge !== "string" || challenge.length < 32 || challenge.length > 256) {
    throw new PasskeyAuthError(400, "passkey_challenge_invalid", "La solicitud de autenticación expiró o no es válida. Intentá de nuevo.");
  }
  const challengeHash = await sha256Base64Url(challenge);
  const consumed = await database.prepare(
    "UPDATE admin_passkey_challenges SET consumed_at = ? WHERE challenge_hash = ? AND purpose = ? AND user_id IS NOT DISTINCT FROM ? AND rp_id = ? AND origin = ? AND expires_at > ? AND consumed_at IS NULL RETURNING challenge_hash",
  ).bind(validNow(now).toISOString(), challengeHash, purpose, userId, context.rpID, context.origin, validNow(now).toISOString()).first();
  if (!consumed) {
    throw new PasskeyAuthError(400, "passkey_challenge_invalid", "La solicitud de autenticación expiró o ya fue utilizada. Intentá de nuevo.");
  }
}

export async function createPasskeyRegistrationOptions(database, user, request, env, now) {
  const context = getPasskeyContext(request, env);
  const existing = rows(await database.prepare(
    "SELECT credential_id, transports_json FROM admin_passkey_credentials WHERE user_id = ? AND rp_id = ?",
  ).bind(user.id, context.rpID).all());
  const options = await generateRegistrationOptions({
    rpName: "MAISON JB",
    rpID: context.rpID,
    userID: encoder.encode(String(user.id)),
    userName: String(user.username),
    userDisplayName: String(user.displayName || user.username),
    attestationType: "none",
    timeout: 60_000,
    supportedAlgorithmIDs: [-7, -257],
    excludeCredentials: existing.map(credential => ({
      id: credential.credential_id,
      transports: parseJson(credential.transports_json),
    })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "required",
    },
  });
  await saveChallenge(database, options.challenge, "registration", user.id, context, now);
  return options;
}

export async function verifyPasskeyRegistration(database, user, request, env, body, now) {
  const context = getPasskeyContext(request, env);
  const challenge = body?.challenge;
  await consumeChallenge(database, challenge, "registration", user.id, context, now);

  const label = String(body?.label ?? "Este dispositivo").trim().replace(/\s+/gu, " ").slice(0, 60) || "Este dispositivo";
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: body?.response,
      expectedChallenge: challenge,
      expectedOrigin: context.origin,
      expectedRPID: context.rpID,
      requireUserVerification: true,
    });
  } catch {
    throw new PasskeyAuthError(400, "passkey_registration_failed", "No se pudo verificar la credencial. Volvé a iniciar el registro.");
  }

  const info = verification?.registrationInfo;
  const credential = info?.credential;
  if (verification?.verified !== true || !credential?.id || !(credential.publicKey instanceof Uint8Array)) {
    throw new PasskeyAuthError(400, "passkey_registration_failed", "El dispositivo no completó una verificación válida.");
  }

  const inserted = await database.prepare(
    "INSERT INTO admin_passkey_credentials (credential_id, user_id, rp_id, public_key, sign_count, transports_json, device_type, backed_up, credential_name, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL) ON CONFLICT (credential_id) DO NOTHING RETURNING credential_id",
  ).bind(
    credential.id,
    user.id,
    context.rpID,
    toBase64Url(credential.publicKey),
    Number(credential.counter || 0),
    JSON.stringify(credential.transports || []),
    info.credentialDeviceType === "multiDevice" ? "multiDevice" : "singleDevice",
    info.credentialBackedUp === true ? 1 : 0,
    label,
    validNow(now).toISOString(),
  ).first();

  if (!inserted) throw new PasskeyAuthError(409, "passkey_already_registered", "Esta Passkey ya está registrada en una cuenta.");
  return { verified: true, credentialId: credential.id, label };
}

export async function listPasskeyCredentials(database, userId, request, env) {
  const context = getPasskeyContext(request, env);
  const result = await database.prepare(
    "SELECT credential_id, credential_name AS label, device_type, backed_up, created_at, last_used_at FROM admin_passkey_credentials WHERE user_id = ? AND rp_id = ? ORDER BY created_at DESC",
  ).bind(userId, context.rpID).all();
  return rows(result).map(row => ({
    id: row.credential_id,
    label: row.label,
    deviceType: row.device_type,
    backedUp: Number(row.backed_up) === 1,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at ?? null,
  }));
}

export async function revokePasskeyCredential(database, userId, credentialId, request, env) {
  const context = getPasskeyContext(request, env);
  const result = await database.prepare(
    "DELETE FROM admin_passkey_credentials WHERE credential_id = ? AND user_id = ? AND rp_id = ? RETURNING credential_id",
  ).bind(String(credentialId), userId, context.rpID).first();
  return Boolean(result?.credential_id);
}

export async function createPasskeyAuthenticationOptions(database, request, env, now) {
  const context = getPasskeyContext(request, env);
  const options = await generateAuthenticationOptions({
    rpID: context.rpID,
    userVerification: "required",
    timeout: 60_000,
  });
  await saveChallenge(database, options.challenge, "authentication", null, context, now);
  return options;
}

export async function verifyPasskeyAuthentication(database, request, env, body, now) {
  const context = getPasskeyContext(request, env);
  if (body?.rememberMe !== undefined && typeof body.rememberMe !== "boolean") {
    throw new PasskeyAuthError(400, "invalid_remember_me", "La opción Recordarme debe ser verdadera o falsa.");
  }
  const response = body?.response;
  const credentialId = String(response?.id ?? response?.rawId ?? "");
  if (!credentialId || credentialId.length > 1024) {
    throw new PasskeyAuthError(401, "passkey_not_found", "No se encontró una Passkey activa para este acceso.");
  }

  // A challenge is consumed atomically before cryptographic verification, so
  // concurrent or replayed assertions cannot create multiple sessions.
  await consumeChallenge(database, body?.challenge, "authentication", null, context, now);

  const stored = await database.prepare(
    "SELECT pc.credential_id, pc.user_id, pc.public_key, pc.sign_count, pc.transports_json, u.username, u.display_name, u.is_owner, u.is_active FROM admin_passkey_credentials pc INNER JOIN admin_users u ON u.id = pc.user_id WHERE pc.credential_id = ? AND pc.rp_id = ? LIMIT 1",
  ).bind(credentialId, context.rpID).first();
  if (!stored || Number(stored.is_owner) !== 1 || Number(stored.is_active) !== 1) {
    throw new PasskeyAuthError(401, "passkey_not_found", "No se encontró una Passkey activa para este acceso.");
  }

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: body.challenge,
      expectedOrigin: context.origin,
      expectedRPID: context.rpID,
      requireUserVerification: true,
      credential: {
        id: stored.credential_id,
        publicKey: fromBase64Url(stored.public_key),
        counter: Number(stored.sign_count || 0),
        transports: parseJson(stored.transports_json),
      },
    });
  } catch {
    throw new PasskeyAuthError(401, "passkey_verification_failed", "No se pudo verificar la identidad del dispositivo.");
  }
  if (verification?.verified !== true) {
    throw new PasskeyAuthError(401, "passkey_verification_failed", "No se pudo verificar la identidad del dispositivo.");
  }

  const newCounter = Number(verification.authenticationInfo?.newCounter ?? stored.sign_count ?? 0);
  const updated = await database.prepare(
    "UPDATE admin_passkey_credentials SET sign_count = ?, last_used_at = ? WHERE credential_id = ? AND user_id = ? AND sign_count = ? RETURNING credential_id",
  ).bind(newCounter, validNow(now).toISOString(), stored.credential_id, stored.user_id, Number(stored.sign_count || 0)).first();
  if (!updated) throw new PasskeyAuthError(409, "passkey_counter_conflict", "La credencial cambió durante la verificación. Volvé a intentarlo.");

  const rememberMe = body.rememberMe === true;
  const session = await createAdminSession(database, stored.user_id, validNow(now), { rememberMe });
  return {
    session,
    rememberMe,
    user: {
      id: stored.user_id,
      username: stored.username,
      displayName: stored.display_name,
    },
  };
}
