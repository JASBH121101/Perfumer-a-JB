import test from "node:test";
import assert from "node:assert/strict";
import {
  extractMetaIncomingMessages,
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "../src/automation/meta-webhooks.mjs";

test("verifies Meta webhook subscription challenge", () => {
  const url = new URL("https://example.com/webhooks/meta?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc123");
  assert.equal(verifyMetaWebhookChallenge(url, "verify-me"), "abc123");
  assert.equal(verifyMetaWebhookChallenge(url, "wrong"), null);
});

test("validates X-Hub-Signature-256 against the exact raw body", async () => {
  const secret = "test-app-secret";
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const hex = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
  assert.equal(await verifyMetaWebhookSignature(body, "sha256=" + hex, secret), true);
  assert.equal(await verifyMetaWebhookSignature(body + " ", "sha256=" + hex, secret), false);
  assert.equal(await verifyMetaWebhookSignature(body, "sha256=bad", secret), false);
});

test("normalizes WhatsApp Cloud API inbound text messages", () => {
  const messages = extractMetaIncomingMessages("whatsapp", {
    entry: [{ changes: [{ value: {
      metadata: { phone_number_id: "phone-1" },
      contacts: [{ wa_id: "5058888", profile: { name: "Ana" } }],
      messages: [{ id: "wamid.1", from: "5058888", timestamp: "1798243200", type: "text", text: { body: "Hola" } }],
    } }] }],
  });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].externalContactId, "5058888");
  assert.equal(messages[0].contactName, "Ana");
  assert.equal(messages[0].text, "Hola");
  assert.equal(messages[0].phoneNumberId, "phone-1");
});

test("normalizes Messenger messages and ignores echo events", () => {
  const messages = extractMetaIncomingMessages("messenger", {
    entry: [{ messaging: [
      { sender: { id: "user-1" }, recipient: { id: "page-1" }, timestamp: 1798243200000, message: { mid: "mid.1", text: "Buenas" } },
      { sender: { id: "page-1" }, message: { mid: "mid.echo", text: "sent", is_echo: true } },
    ] }],
  });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].externalContactId, "user-1");
  assert.equal(messages[0].pageId, "page-1");
  assert.equal(messages[0].text, "Buenas");
});

test("normalizes WhatsApp attachment captions before human-review classification", () => {
  const messages = extractMetaIncomingMessages("whatsapp", {
    entry: [{ changes: [{ value: {
      metadata: { phone_number_id: "phone-1" },
      messages: [
        { id: "wamid.caption", from: "5058888", timestamp: "1798243200", type: "image", image: { id: "media-1", caption: "Este es mi comprobante de pago" } },
        { id: "wamid.attachment", from: "5058888", timestamp: "1798243200", type: "image", image: { id: "media-2" } },
      ],
    } }] }],
  });
  assert.equal(messages[0].text, "Este es mi comprobante de pago");
  assert.equal(messages[0].messageType, "image");
  assert.equal(messages[1].text, "[El cliente envió un archivo adjunto]");
});
