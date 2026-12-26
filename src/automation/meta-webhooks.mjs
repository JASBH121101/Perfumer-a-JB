function constantTimeEqual(left, right) {
  const a = String(left ?? "");
  const b = String(right ?? "");
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (a.charCodeAt(index % (a.length || 1)) || 0) ^ (b.charCodeAt(index % (b.length || 1)) || 0);
  }
  return difference === 0;
}

export function verifyMetaWebhookChallenge(url, verifyToken) {
  const parsed = url instanceof URL ? url : new URL(String(url));
  const mode = parsed.searchParams.get("hub.mode");
  const token = parsed.searchParams.get("hub.verify_token");
  const challenge = parsed.searchParams.get("hub.challenge");
  if (mode !== "subscribe" || !verifyToken || !challenge || !constantTimeEqual(token, verifyToken)) return null;
  return challenge;
}

export async function verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret) {
  if (typeof rawBody !== "string" || !signatureHeader?.startsWith("sha256=") || !appSecret) return false;
  const expectedHex = signatureHeader.slice(7).toLowerCase();
  if (!/^[a-f0-9]{64}$/u.test(expectedHex)) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  const actualHex = [...digest].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(actualHex, expectedHex);
}

function textFromMessage(message) {
  if (typeof message?.text === "string") return message.text;
  if (typeof message?.text?.body === "string") return message.text.body;
  const interactive = message?.interactive;
  if (interactive?.button_reply?.title) return interactive.button_reply.title;
  if (interactive?.list_reply?.title) return interactive.list_reply.title;
  const button = message?.button?.text;
  if (button) return button;
  for (const attachmentType of ["image", "document", "video"]) {
    const attachment = message?.[attachmentType];
    const caption = attachment?.caption;
    if (typeof caption === "string" && caption.trim()) return caption.trim();
    if (attachment && typeof attachment === "object") return "[El cliente envió un archivo adjunto]";
  }
  if (message?.audio || message?.sticker) return "[El cliente envió un archivo adjunto]";
  if (Array.isArray(message?.attachments) && message.attachments.length) return "[El cliente envió un archivo adjunto]";
  if (message?.type && message.type !== "text") return "[Mensaje de tipo " + String(message.type) + "]";
  return "";
}

function isoTimestamp(value, multiplier = 1) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const date = new Date(numeric * multiplier);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function extractMetaIncomingMessages(channel, payload) {
  if (!payload || typeof payload !== "object") return [];
  const messages = [];
  if (channel === "whatsapp") {
    for (const entry of Array.isArray(payload.entry) ? payload.entry : []) {
      for (const change of Array.isArray(entry.changes) ? entry.changes : []) {
        const value = change?.value ?? {};
        const contacts = Array.isArray(value.contacts) ? value.contacts : [];
        for (const message of Array.isArray(value.messages) ? value.messages : []) {
          const contact = contacts.find(item => item.wa_id === message.from) ?? {};
          messages.push({
            channel: "whatsapp",
            externalContactId: String(message.from ?? ""),
            contactName: String(contact.profile?.name ?? ""),
            externalMessageId: String(message.id ?? ""),
            text: textFromMessage(message),
            messageType: String(message.type ?? "unknown"),
            timestamp: isoTimestamp(message.timestamp, 1000),
            phoneNumberId: String(value.metadata?.phone_number_id ?? ""),
          });
        }
      }
    }
    return messages.filter(item => item.externalContactId && item.externalMessageId);
  }
  if (channel === "messenger") {
    for (const entry of Array.isArray(payload.entry) ? payload.entry : []) {
      for (const event of Array.isArray(entry.messaging) ? entry.messaging : []) {
        if (!event?.message || event.message.is_echo === true) continue;
        const senderId = event.sender?.id;
        const messageId = event.message?.mid;
        if (!senderId || !messageId) continue;
        messages.push({
          channel: "messenger",
          externalContactId: String(senderId),
          contactName: "",
          externalMessageId: String(messageId),
          text: textFromMessage(event.message),
          messageType: Array.isArray(event.message.attachments) ? "attachment" : "text",
          timestamp: isoTimestamp(event.timestamp),
          pageId: String(event.recipient?.id ?? ""),
        });
      }
    }
    return messages;
  }
  throw new TypeError("Unsupported Meta messaging channel");
}
