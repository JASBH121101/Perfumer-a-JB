import test from "node:test";
import assert from "node:assert/strict";
import {
  encryptWebPushPayload,
  getWebPushConfig,
  normalizePushSubscription,
  sendWebPushNotification,
} from "../src/platform/admin-web-push.mjs";

function fromBase64Url(value) {
  const normalized = String(value).replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function concatBytes(...parts) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

async function hkdfExtract(salt, inputKeyMaterial) {
  const key = await crypto.subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, inputKeyMaterial));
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

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/gu, "");
}

async function fixtures() {
  const receiver = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const receiverPublic = new Uint8Array(await crypto.subtle.exportKey("raw", receiver.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const vapid = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicKey = new Uint8Array(await crypto.subtle.exportKey("raw", vapid.publicKey));
  const privateKey = new Uint8Array(await crypto.subtle.exportKey("pkcs8", vapid.privateKey));
  return {
    subscription: {
      endpoint: "https://fcm.googleapis.com/fcm/send/test-endpoint-token",
      expirationTime: null,
      keys: { p256dh: toBase64Url(receiverPublic), auth: toBase64Url(auth) },
    },
    receiverPrivateKey: receiver.privateKey,
    receiverPublicKey: receiverPublic,
    receiverAuthSecret: auth,
    vapidPublicKey: publicKey,
    env: {
      WEB_PUSH_VAPID_PUBLIC_KEY: toBase64Url(publicKey),
      WEB_PUSH_VAPID_PRIVATE_KEY: toBase64Url(privateKey),
      WEB_PUSH_SUBJECT: "mailto:admin@maison-jb.example",
    },
  };
}

test("Push subscription accepts supported HTTPS providers and normalizes keys", async () => {
  const { subscription } = await fixtures();
  const normalized = normalizePushSubscription(subscription);
  assert.equal(normalized.endpoint, subscription.endpoint);
  assert.match(normalized.p256dh, /^[A-Za-z0-9_-]+$/u);
  assert.match(normalized.auth, /^[A-Za-z0-9_-]+$/u);
  assert.equal(normalized.expirationTime, null);
});

test("Push subscription rejects arbitrary hosts, insecure endpoints and malformed key material", () => {
  assert.throws(() => normalizePushSubscription({
    endpoint: "http://fcm.googleapis.com/fcm/send/test",
    keys: { p256dh: "abcd", auth: "abcd" },
  }), /endpoint/u);
  assert.throws(() => normalizePushSubscription({
    endpoint: "https://attacker.example/push/endpoint",
    keys: { p256dh: "abcd", auth: "abcd" },
  }), /endpoint/u);
  assert.throws(() => normalizePushSubscription({
    endpoint: "https://fcm.googleapis.com/fcm/send/test",
    keys: { p256dh: "abcd", auth: "abcd" },
  }), /Base64URL|P-256/u);
});

test("Web Push encryption emits an aes128gcm record with salt, record size and ephemeral P-256 key", async () => {
  const { subscription } = await fixtures();
  const body = await encryptWebPushPayload(subscription, {
    title: "Solicitud de asesor",
    body: "Hay una notificación pendiente.",
  });
  assert.ok(body instanceof Uint8Array);
  assert.equal(body.length > 16 + 4 + 1 + 65 + 16, true);
  assert.equal(body[20], 65);
  assert.equal(body[21], 4);
  assert.deepEqual([...body.slice(16, 20)], [0, 0, 16, 0]);
});

test("Web Push aes128gcm payload decrypts with the receiving device keys", async () => {
  const { subscription, receiverPrivateKey, receiverPublicKey, receiverAuthSecret } = await fixtures();
  const payload = { title: "MAISON JB", body: "Hay una notificación pendiente." };
  const body = await encryptWebPushPayload(subscription, payload);
  const salt = body.slice(0, 16);
  const recordSize = body.slice(16, 20);
  const keyIdLength = body[20];
  const serverPublicKey = body.slice(21, 21 + keyIdLength);
  const cipherText = body.slice(21 + keyIdLength);
  assert.deepEqual([...recordSize], [0, 0, 16, 0]);
  assert.equal(keyIdLength, 65);

  const serverKey = await crypto.subtle.importKey(
    "raw",
    serverPublicKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: serverKey },
    receiverPrivateKey,
    256,
  ));
  const context = concatBytes(
    new TextEncoder().encode("WebPush: info\\0"),
    receiverPublicKey,
    serverPublicKey,
  );
  const authPrk = await hkdfExtract(receiverAuthSecret, sharedSecret);
  const inputKeyMaterial = await hkdfExpand(authPrk, context, 32);
  const contentPrk = await hkdfExtract(salt, inputKeyMaterial);
  const contentKey = await hkdfExpand(contentPrk, new TextEncoder().encode("Content-Encoding: aes128gcm\\0"), 16);
  const nonce = await hkdfExpand(contentPrk, new TextEncoder().encode("Content-Encoding: nonce\\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", contentKey, { name: "AES-GCM" }, false, ["decrypt"]);
  const plainText = new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: nonce, tagLength: 128 },
    aesKey,
    cipherText,
  ));
  assert.equal(plainText[plainText.length - 1], 2);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(plainText.slice(0, -1))), payload);
});

test("VAPID readiness never reports enabled without a valid public and private key and subject", async () => {
  const { env } = await fixtures();
  assert.equal(getWebPushConfig(env).enabled, true);
  assert.equal(getWebPushConfig({ WEB_PUSH_VAPID_PUBLIC_KEY: env.WEB_PUSH_VAPID_PUBLIC_KEY }).enabled, false);
  assert.equal(getWebPushConfig({ ...env, WEB_PUSH_SUBJECT: "not-a-contact" }).enabled, false);
});

test("Push sender signs VAPID, encrypts payload and uses the standard aes128gcm request", async () => {
  const { subscription, env } = await fixtures();
  let captured;
  const result = await sendWebPushNotification(subscription, {
    title: "MAISON JB",
    body: "Hay una notificación pendiente.",
    url: "/admin/",
  }, env, {
    nowSeconds: 1_800_000_000,
    fetcher: async (url, options) => {
      captured = { url, options };
      return new Response(null, { status: 201 });
    },
  });
  assert.deepEqual(result, { status: "sent", httpStatus: 201 });
  assert.equal(captured.url, subscription.endpoint);
  assert.equal(captured.options.method, "POST");
  assert.equal(captured.options.redirect, "manual");
  assert.equal(captured.options.headers["Content-Encoding"], "aes128gcm");
  assert.match(captured.options.headers.Authorization, /^vapid t=[A-Za-z0-9_.-]+, k=[A-Za-z0-9_-]+$/u);
  assert.ok(captured.options.body instanceof Uint8Array);
  const token = captured.options.headers.Authorization.match(/^vapid t=([^,]+), k=/u)?.[1];
  assert.ok(token, "VAPID JWT is present");
  const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
  assert.deepEqual(JSON.parse(new TextDecoder().decode(fromBase64Url(encodedHeader))), { typ: "JWT", alg: "ES256" });
  const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(encodedPayload)));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, env.WEB_PUSH_SUBJECT);
  assert.equal(claims.exp, 1_800_000_000 + 12 * 60 * 60);
  const signingKey = await crypto.subtle.importKey(
    "raw",
    fromBase64Url(env.WEB_PUSH_VAPID_PUBLIC_KEY),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  assert.equal(await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    fromBase64Url(encodedSignature),
    new TextEncoder().encode(encodedHeader + "." + encodedPayload),
  ), true, "VAPID JWT signature verifies with the advertised public key");
});

test("Push sender reports expired subscriptions for 404 and 410 cleanup", async () => {
  const { subscription, env } = await fixtures();
  const result = await sendWebPushNotification(subscription, { title: "MAISON JB" }, env, {
    fetcher: async () => new Response(null, { status: 410 }),
  });
  assert.deepEqual(result, { status: "expired", httpStatus: 410 });
});

test("Push sender stays disabled when VAPID configuration is missing", async () => {
  const { subscription } = await fixtures();
  const result = await sendWebPushNotification(subscription, { title: "MAISON JB" }, {});
  assert.deepEqual(result, { status: "disabled", reason: "vapid_not_configured" });
});

test("Web Push encryption rejects payloads that exceed the bounded record budget", async () => {
  const { subscription } = await fixtures();
  await assert.rejects(
    () => encryptWebPushPayload(subscription, { body: "x".repeat(3801) }),
    /supera el tamaño permitido/u,
  );
});
