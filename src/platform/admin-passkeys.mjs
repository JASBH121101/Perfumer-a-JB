import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { createAdminSession, sha256Base64Url, constantTimeEqual, verifyPassword } from "./admin-auth.mjs";

const encoder = new TextEncoder();
const CHALLENGE_TTL_SECONDS = 5 * 60;
const RP_NAME = "MAISON JB";

export class AdminPasskeyError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "AdminPasskeyError";
    this.status = status;
    this.code = code;
  }
}

function base64UrlEncode(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function base64UrlDecode(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/u.test(value)) {
    throw new AdminPasskeyError(400, "invalid_passkey_response", "La respuesta de la llave de acceso no es válida.");
  }
  const normalized = value.replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function randomToken() {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
}

const GITHUB_PAGES_WEBAUTHN_ORIGIN = "https://jasbh121101.github.io";
const GITHUB_PAGES_WEBAUTHN_RP_ID = "jasbh121101.github.io";

export function webAuthnSettings(request, env) {
  const rpID = String(env?.WEBAUTHN_RP_ID ?? "").trim().toLowerCase();
  const origin = String(env?.WEBAUTHN_ORIGIN ?? "").trim().replace(/\/$/u, "");
  if (!rpID || !origin) {
    throw new AdminPasskeyError(503, "passkeys_not_configured", "La autenticación con llave de acceso todavía no está configurada para este dominio.");
  }
  let parsed;
  try { parsed = new URL(origin); }
  catch { throw new AdminPasskeyError(503, "passkeys_not_configured", "La configuración del dominio de autenticación no es válida."); }
  const hostname = parsed.hostname.toLowerCase();
  const localDevelopment = hostname === "localhost" || hostname === "127.0.0.1";
  // WebAuthn permits an RP ID to be the origin host or a parent domain suffix.
  // This lets an isolated Pages preview use its own exact HTTPS origin while
  // keeping credentials scoped to the MAISON JB Pages RP.
  const rpIDMatchesHostname = hostname === rpID || hostname.endsWith("." + rpID);
  if (parsed.origin !== origin ||
      (!localDevelopment && parsed.protocol !== "https:") ||
      !rpIDMatchesHostname) {
    throw new AdminPasskeyError(503, "passkeys_not_configured", "El dominio y el origen de WebAuthn no coinciden.");
  }

  const requestOrigin = request.headers.get("Origin") || "";
  if (requestOrigin === origin) return { rpID, origin };

  // A second exact Preview alias may share the configured Pages RP only when
  // it is explicitly present in ALLOWED_ORIGINS and remains below that RP ID.
  const configuredAllowedOrigins = Array.isArray(env?.ALLOWED_ORIGINS)
    ? env.ALLOWED_ORIGINS
    : typeof env?.ALLOWED_ORIGINS === "string"
      ? env.ALLOWED_ORIGINS.split(",")
      : [];
  if (configuredAllowedOrigins.some(value => String(value).trim() === requestOrigin)) {
    try {
      const allowedPreview = new URL(requestOrigin);
      const allowedPreviewHost = allowedPreview.hostname.toLowerCase();
      if (allowedPreview.origin === requestOrigin &&
          allowedPreview.protocol === "https:" &&
          (allowedPreviewHost === rpID || allowedPreviewHost.endsWith("." + rpID))) {
        return { rpID, origin: requestOrigin };
      }
    } catch {
      // Continue to the exact GitHub Pages exception or reject below.
    }
  }

  // GitHub Pages is an explicit, separate RP. Never accept arbitrary *.github.io
  // hosts or share credentials between the Pages and pages.dev RP identifiers.
  if (requestOrigin === GITHUB_PAGES_WEBAUTHN_ORIGIN) {
    return {
      rpID: GITHUB_PAGES_WEBAUTHN_RP_ID,
      origin: GITHUB_PAGES_WEBAUTHN_ORIGIN,
    };
  }

  throw new AdminPasskeyError(403, "passkey_origin_rejected", "La llave de acceso solo puede utilizarse desde un dominio autorizado de MAISON JB.");
}

async function storeChallenge(database, { options, purpose, userId = null, sessionTokenHash = null, now }) {
  await database.prepare("DELETE FROM admin_webauthn_challenges WHERE expires_at <= ?").bind(now.toISOString()).run();
  const flowId = randomToken();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_SECONDS * 1000).toISOString();
  await database.prepare(`
    INSERT INTO admin_webauthn_challenges
      (flow_id_hash, challenge_hash, user_id, session_token_hash, purpose, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    await sha256Base64Url(flowId),
    await sha256Base64Url(options.challenge),
    userId,
    sessionTokenHash,
    purpose,
    expiresAt,
    now.toISOString(),
  ).run();
  return { flowId, options, expiresAt };
}

async function consumeChallenge(database, flowId, purpose, now, { userId = null, sessionTokenHash = null } = {}) {
  if (typeof flowId !== "string" || flowId.length < 32 || flowId.length > 128) {
    throw new AdminPasskeyError(400, "passkey_challenge_expired", "La solicitud de autenticación venció. Iniciá el proceso nuevamente.");
  }
  const flowHash = await sha256Base64Url(flowId);
  const row = userId === null
    ? await database.prepare(`
        DELETE FROM admin_webauthn_challenges
        WHERE flow_id_hash = ? AND purpose = ? AND expires_at > ?
          AND user_id IS NULL AND session_token_hash IS NULL
        RETURNING challenge_hash
      `).bind(flowHash, purpose, now.toISOString()).first()
    : await database.prepare(`
        DELETE FROM admin_webauthn_challenges
        WHERE flow_id_hash = ? AND purpose = ? AND expires_at > ?
          AND user_id = ? AND session_token_hash = ?
        RETURNING challenge_hash
      `).bind(flowHash, purpose, now.toISOString(), userId, sessionTokenHash).first();
  if (!row?.challenge_hash) {
    throw new AdminPasskeyError(400, "passkey_challenge_expired", "La solicitud venció o ya fue utilizada. Intentá nuevamente.");
  }
  return row.challenge_hash;
}

async function assertChallenge(challenge, expectedHash) {
  if (typeof challenge !== "string") return false;
  return constantTimeEqual(await sha256Base64Url(challenge), expectedHash);
}

function normalizeCredentialName(value) {
  const name = String(value ?? "").trim().replace(/\s+/gu, " ");
  if (name.length < 2 || name.length > 60) {
    throw new AdminPasskeyError(400, "invalid_passkey_name", "El nombre del dispositivo debe tener entre 2 y 60 caracteres.");
  }
  return name;
}

function parseTransports(value) {
  if (Array.isArray(value)) return value.filter(item => typeof item === "string").slice(0, 8);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string").slice(0, 8) : [];
    } catch { return []; }
  }
  return [];
}

export async function listAdminPasskeys(database, userId) {
  const result = await database.prepare(`
    SELECT credential_id, credential_name, device_type, backed_up, transports_json, created_at, last_used_at
    FROM admin_passkey_credentials
    WHERE user_id = ?
    ORDER BY created_at DESC
  `).bind(String(userId)).all();
  return (result.results ?? []).map(row => ({
    id: row.credential_id,
    name: row.credential_name,
    deviceType: row.device_type,
    backedUp: Number(row.backed_up) === 1,
    transports: parseTransports(row.transports_json),
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
  }));
}

export async function createAdminPasskeyRegistrationOptions(database, session, request, env, now) {
  const { rpID, origin } = webAuthnSettings(request, env);
  const existing = await database.prepare(`
    SELECT credential_id, transports_json
    FROM admin_passkey_credentials WHERE user_id = ?
  `).bind(String(session.user.id)).all();
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userID: encoder.encode(String(session.user.id)),
    userName: session.user.username,
    userDisplayName: session.user.displayName || session.user.username,
    attestationType: "none",
    timeout: 60000,
    excludeCredentials: (existing.results ?? []).map(row => ({
      id: row.credential_id,
      transports: parseTransports(row.transports_json),
    })),
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "required",
    },
  });
  const flow = await storeChallenge(database, {
    options,
    purpose: "registration",
    userId: String(session.user.id),
    sessionTokenHash: session.tokenHash,
    now,
  });
  return { flowId: flow.flowId, options: flow.options, expiresAt: flow.expiresAt };
}

export async function verifyAdminPasskeyRegistration(database, session, request, env, body, now) {
  const { rpID, origin } = webAuthnSettings(request, env);
  const credentialResponse = body?.credential;
  if (!credentialResponse || typeof credentialResponse !== "object" || typeof credentialResponse.id !== "string") {
    throw new AdminPasskeyError(400, "invalid_passkey_response", "El dispositivo no devolvió una credencial válida.");
  }
  const challengeHash = await consumeChallenge(database, body.flowId, "registration", now, {
    userId: String(session.user.id),
    sessionTokenHash: session.tokenHash,
  });
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: credentialResponse,
      expectedChallenge: challenge => assertChallenge(challenge, challengeHash),
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch {
    throw new AdminPasskeyError(400, "passkey_registration_failed", "No se pudo verificar la llave de acceso. Probá nuevamente desde este dispositivo.");
  }
  if (!verification.verified || !verification.registrationInfo?.credential) {
    throw new AdminPasskeyError(400, "passkey_registration_failed", "El dispositivo no completó una verificación válida.");
  }
  const info = verification.registrationInfo;
  const credential = info.credential;
  const credentialName = normalizeCredentialName(body.name || "Este dispositivo");
  const transports = parseTransports(credential.transports ?? credentialResponse.response?.transports);
  try {
    await database.prepare(`
      INSERT INTO admin_passkey_credentials
        (credential_id, user_id, public_key, sign_count, transports_json, device_type, backed_up, credential_name, created_at, last_used_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
    `).bind(
      credential.id,
      String(session.user.id),
      base64UrlEncode(credential.publicKey),
      Number(credential.counter) || 0,
      JSON.stringify(transports),
      info.credentialDeviceType ?? null,
      info.credentialBackedUp === true ? 1 : 0,
      credentialName,
      now.toISOString(),
    ).run();
  } catch (error) {
    if (error?.code === "23505") throw new AdminPasskeyError(409, "passkey_already_registered", "Esta llave de acceso ya está registrada.");
    throw error;
  }
  return { verified: true, passkeys: await listAdminPasskeys(database, session.user.id) };
}

export async function createAdminPasskeyAuthenticationOptions(database, request, env, now) {
  const { rpID } = webAuthnSettings(request, env);
  const count = await database.prepare("SELECT COUNT(*) AS total FROM admin_passkey_credentials").first();
  if (Number(count?.total ?? 0) < 1) {
    throw new AdminPasskeyError(404, "no_passkeys_registered", "Todavía no hay llaves de acceso registradas para MAISON JB.");
  }
  const options = await generateAuthenticationOptions({
    rpID,
    timeout: 60000,
    userVerification: "required",
  });
  const flow = await storeChallenge(database, {
    options,
    purpose: "authentication",
    now,
  });
  return { flowId: flow.flowId, options: flow.options, expiresAt: flow.expiresAt };
}

export async function verifyAdminPasskeyAuthentication(database, request, env, body, now) {
  const { rpID, origin } = webAuthnSettings(request, env);
  const credentialResponse = body?.credential;
  const credentialId = typeof credentialResponse?.id === "string" ? credentialResponse.id : "";
  if (!credentialId || credentialId.length > 2048) {
    throw new AdminPasskeyError(400, "invalid_passkey_response", "El dispositivo no devolvió una credencial válida.");
  }
  const stored = await database.prepare(`
    SELECT p.credential_id, p.user_id, p.public_key, p.sign_count, p.transports_json,
      u.username, u.display_name, u.is_active
    FROM admin_passkey_credentials p
    INNER JOIN admin_users u ON u.id = p.user_id
    WHERE p.credential_id = ?
    LIMIT 1
  `).bind(credentialId).first();
  if (!stored || Number(stored.is_active) !== 1) {
    throw new AdminPasskeyError(401, "invalid_passkey", "No se pudo autenticar este dispositivo.");
  }
  const challengeHash = await consumeChallenge(database, body.flowId, "authentication", now);
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: credentialResponse,
      expectedChallenge: challenge => assertChallenge(challenge, challengeHash),
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: stored.credential_id,
        publicKey: base64UrlDecode(stored.public_key),
        counter: Number(stored.sign_count) || 0,
        transports: parseTransports(stored.transports_json),
      },
    });
  } catch {
    throw new AdminPasskeyError(401, "invalid_passkey", "No se pudo verificar la identidad de este dispositivo.");
  }
  if (!verification.verified) {
    throw new AdminPasskeyError(401, "invalid_passkey", "No se pudo verificar la identidad de este dispositivo.");
  }
  await database.prepare(`
    UPDATE admin_passkey_credentials
    SET sign_count = ?, last_used_at = ?
    WHERE credential_id = ? AND user_id = ?
  `).bind(
    Number(verification.authenticationInfo?.newCounter ?? stored.sign_count) || 0,
    now.toISOString(),
    stored.credential_id,
    stored.user_id,
  ).run();
  const rememberMe = body.rememberMe === true;
  const session = await createAdminSession(database, stored.user_id, now, { rememberMe });
  await database.prepare("DELETE FROM auth_login_attempts WHERE username = ?").bind(stored.username).run();
  return {
    success: true,
    user: { id: stored.user_id, username: stored.username, displayName: stored.display_name },
    sessionToken: session.token,
    rememberMe: session.rememberMe,
    expiresAt: session.expiresAt,
  };
}

export async function revokeAdminPasskey(database, session, credentialId, password, env, now) {
  const passkey = await database.prepare(`
    SELECT credential_id FROM admin_passkey_credentials
    WHERE credential_id = ? AND user_id = ?
    LIMIT 1
  `).bind(String(credentialId), String(session.user.id)).first();
  if (!passkey) throw new AdminPasskeyError(404, "passkey_not_found", "No se encontró esa llave de acceso.");
  const count = await database.prepare("SELECT COUNT(*) AS total FROM admin_passkey_credentials WHERE user_id = ?")
    .bind(String(session.user.id)).first();
  if (Number(count?.total ?? 0) <= 1) {
    const user = await database.prepare("SELECT password_hash FROM admin_users WHERE id = ? LIMIT 1")
      .bind(String(session.user.id)).first();
    const passwordMatches = await verifyPassword(
      typeof password === "string" ? password : "",
      user?.password_hash ?? "",
      String(env?.AUTH_PEPPER ?? ""),
    );
    if (!passwordMatches) {
      throw new AdminPasskeyError(403, "passkey_revoke_reauthentication_required", "Para eliminar tu última llave de acceso, confirmá tu contraseña actual.");
    }
  }
  const result = await database.prepare("DELETE FROM admin_passkey_credentials WHERE credential_id = ? AND user_id = ?")
    .bind(String(credentialId), String(session.user.id)).run();
  if (Number(result?.meta?.changes ?? 0) !== 1) throw new AdminPasskeyError(404, "passkey_not_found", "No se encontró esa llave de acceso.");
  return { revoked: true, passkeys: await listAdminPasskeys(database, session.user.id) };
}
