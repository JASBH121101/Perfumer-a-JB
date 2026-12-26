const encoder = new TextEncoder();
const VAPID_AUDIENCE_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

function concatBytes(...parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function base64UrlEncode(input) {
  let binary = "";
  for (const byte of input) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

function base64UrlDecode(value) {
  const source = String(value ?? "").trim();
  if (!/^[A-Za-z0-9_-]+={0,2}$/u.test(source)) {
    throw new TypeError("El valor Base64URL no es válido.");
  }
  const normalized = source.replace(/-/gu, "+").replace(/_/gu, "/").replace(/=+$/gu, "");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  let binary;
  try {
    binary = atob(padded);
  } catch {
    throw new TypeError("El valor Base64URL no es válido.");
  }
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function isAllowedPushEndpoint(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (VAPID_AUDIENCE_HOSTS.has(url.hostname) ||
        url.hostname.endsWith(".push.services.mozilla.com"));
  } catch {
    return false;
  }
}

export function normalizePushSubscription(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La suscripción Push no es válida.");
  }
  const endpoint = String(input.endpoint ?? "").trim();
  if (endpoint.length < 20 || endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint)) {
    throw new TypeError("El endpoint de notificaciones no pertenece a un proveedor Push HTTPS admitido.");
  }
  const keys = input.keys;
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) {
    throw new TypeError("Faltan las claves de la suscripción Push.");
  }
  const p256dh = String(keys.p256dh ?? "").trim();
  const auth = String(keys.auth ?? "").trim();
  const publicKey = base64UrlDecode(p256dh);
  const authSecret = base64UrlDecode(auth);
  if (publicKey.length !== 65 || publicKey[0] !== 4) {
    throw new TypeError("La clave pública Push no tiene el formato P-256 esperado.");
  }
  if (authSecret.length < 16 || authSecret.length > 64) {
    throw new TypeError("El secreto de autenticación Push no tiene una longitud válida.");
  }
  const expirationTime = input.expirationTime === null || input.expirationTime === undefined
    ? null
    : Number(input.expirationTime);
  if (expirationTime !== null && (!Number.isFinite(expirationTime) || expirationTime <= 0)) {
    throw new TypeError("La expiración de la suscripción Push no es válida.");
  }
  return Object.freeze({
    endpoint,
    p256dh: base64UrlEncode(publicKey),
    auth: base64UrlEncode(authSecret),
    expirationTime,
  });
}

async function hkdfExpand(prk, info, length) {
  const key = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const blocks = [];
  let previous = new Uint8Array();
  let total = 0;
  for (let counter = 1; total < length; counter += 1) {
    previous = new Uint8Array(await crypto.subtle.sign("HMAC", key, concatBytes(previous, info, new Uint8Array([counter]))));
    blocks.push(previous);
    total += previous.length;
  }
  return concatBytes(...blocks).slice(0, length);
}

async function hkdfExtract(salt, inputKeyMaterial) {
  const key = await crypto.subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, inputKeyMaterial));
}

function uint32BigEndian(value) {
  return new Uint8Array([
    (value >>> 24) & 255,
    (value >>> 16) & 255,
    (value >>> 8) & 255,
    value & 255,
  ]);
}

export function getWebPushConfig(env = {}) {
  const publicKey = String(env.WEB_PUSH_VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = String(env.WEB_PUSH_VAPID_PRIVATE_KEY ?? "").trim();
  const subject = String(env.WEB_PUSH_SUBJECT ?? "").trim();
  let publicKeyValid = false;
  let privateKeyValid = false;
  try {
    const decoded = base64UrlDecode(publicKey);
    publicKeyValid = decoded.length === 65 && decoded[0] === 4;
  } catch {
    publicKeyValid = false;
  }
  try {
    const decoded = base64UrlDecode(privateKey);
    privateKeyValid = decoded.length >= 80 && decoded.length <= 256;
  } catch {
    privateKeyValid = false;
  }
  const subjectValid = subject.length <= 256 && /^(mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)$/u.test(subject);
  return Object.freeze({
    enabled: publicKeyValid && privateKeyValid && subjectValid,
    publicKey: publicKeyValid ? publicKey : null,
  });
}

async function createVapidToken(endpoint, env, nowSeconds = Math.floor(Date.now() / 1000)) {
  const config = getWebPushConfig(env);
  if (!config.enabled) throw new Error("La configuración VAPID no está completa.");
  const url = new URL(endpoint);
  const audience = url.origin;
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = base64UrlEncode(encoder.encode(JSON.stringify({
    aud: audience,
    exp: nowSeconds + 12 * 60 * 60,
    sub: String(env.WEB_PUSH_SUBJECT).trim(),
  })));
  const signingInput = header + "." + payload;
  const privateBytes = base64UrlDecode(env.WEB_PUSH_VAPID_PRIVATE_KEY);
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    privateBytes,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    encoder.encode(signingInput),
  ));
  return signingInput + "." + base64UrlEncode(signature);
}

export async function encryptWebPushPayload(subscriptionInput, payload) {
  const subscription = normalizePushSubscription(subscriptionInput);
  const userPublicKey = base64UrlDecode(subscription.p256dh);
  const authSecret = base64UrlDecode(subscription.auth);
  const userKey = await crypto.subtle.importKey(
    "raw",
    userPublicKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ephemeral = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: userKey },
    ephemeral.privateKey,
    256,
  ));
  const serverPublicKey = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));
  const context = concatBytes(encoder.encode("WebPush: info\0"), userPublicKey, serverPublicKey);
  const authPrk = await hkdfExtract(authSecret, sharedSecret);
  const inputKeyMaterial = await hkdfExpand(authPrk, context, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const contentPrk = await hkdfExtract(salt, inputKeyMaterial);
  const contentKey = await hkdfExpand(contentPrk, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(contentPrk, encoder.encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", contentKey, { name: "AES-GCM" }, false, ["encrypt"]);
  const plainText = typeof payload === "string" ? encoder.encode(payload) : encoder.encode(JSON.stringify(payload));
  if (plainText.length > 3800) throw new TypeError("La notificación Push supera el tamaño permitido.");
  const paddedPlainText = concatBytes(plainText, new Uint8Array([2]));
  const cipherText = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, tagLength: 128 },
    aesKey,
    paddedPlainText,
  ));
  return concatBytes(salt, uint32BigEndian(4096), new Uint8Array([serverPublicKey.length]), serverPublicKey, cipherText);
}

export async function sendWebPushNotification(subscriptionInput, payload, env = {}, {
  fetcher = fetch,
  nowSeconds = Math.floor(Date.now() / 1000),
} = {}) {
  const subscription = normalizePushSubscription(subscriptionInput);
  const config = getWebPushConfig(env);
  if (!config.enabled) return { status: "disabled", reason: "vapid_not_configured" };
  const body = await encryptWebPushPayload({
    endpoint: subscription.endpoint,
    expirationTime: subscription.expirationTime,
    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
  }, payload);
  const token = await createVapidToken(subscription.endpoint, env, nowSeconds);
  const response = await fetcher(subscription.endpoint, {
    method: "POST",
    redirect: "manual",
    headers: {
      Authorization: "vapid t=" + token + ", k=" + config.publicKey,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "3600",
      Urgency: "high",
    },
    body,
  });
  if (response.status === 404 || response.status === 410) {
    return { status: "expired", httpStatus: response.status };
  }
  if (!response.ok) {
    return { status: "failed", httpStatus: response.status };
  }
  return { status: "sent", httpStatus: response.status };
}
