import test from "node:test";
import assert from "node:assert/strict";
import { processMetaWebhookPayload } from "../src/automation/meta-webhook-processor.mjs";
import { DuplicateAutomationWebhookEventError } from "../src/platform/postgres-automation-repository.mjs";

function makePayload(message, { phoneNumberId = "phone-1" } = {}) {
  return {
    object: "whatsapp_business_account",
    entry: [{
      changes: [{
        value: {
          metadata: { phone_number_id: phoneNumberId },
          contacts: [{ wa_id: message.from, profile: { name: "Nombre privado" } }],
          messages: [message],
        },
      }],
    }],
  };
}

function makeRepository({ active = true, duplicate = false, mode = "automatic", finishError = null } = {}) {
  const calls = { ignored: [], begun: [], finished: [], failed: [] };
  return {
    calls,
    async getActiveChannel(channel, externalAccountId) {
      assert.equal(channel, "whatsapp");
      assert.equal(externalAccountId, "phone-1");
      return active ? { id: "channel-1", channel, external_account_id: externalAccountId } : null;
    },
    async listActiveRules() { return []; },
    async getBusinessInfo() { return {}; },
    async recordIgnoredEvent(event) { calls.ignored.push(event); },
    async beginInboundMessage({ message, receivedAt }) {
      calls.begun.push(message);
      if (duplicate) return { duplicate: true };
      const timestamp = message.timestamp || receivedAt;
      return {
        duplicate: false,
        webhookEventId: "event-1",
        conversationId: "conversation-1",
        messageId: "message-1",
        channel: "whatsapp",
        externalContactId: message.externalContactId,
        externalMessageId: message.externalMessageId,
        mode,
        serviceWindowExpiresAt: new Date(new Date(timestamp).getTime() + 24 * 60 * 60 * 1000).toISOString(),
      };
    },
    async finishInboundMessage(input) {
      calls.finished.push(input);
      if (finishError) throw finishError;
      return {
        handoff: input.decision.handoff === true,
        replyQueued: !input.decision.handoff && Boolean(input.decision.reply) && input.replyAllowed,
        alertQueued: input.alert === true,
      };
    },
    async markWebhookEventFailed(id) { calls.failed.push(id); },
  };
}

function message({ id = "wamid.1", text = "Hola", type = "text", now = new Date() } = {}) {
  return {
    id,
    from: "50588880000",
    timestamp: String(Math.floor(now.getTime() / 1000)),
    type,
    ...(type === "text" ? { text: { body: text } } : { image: { id: "media-1" } }),
  };
}

test("WhatsApp greeting creates a queued-reply decision without sending a provider request", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository();
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ now })),
    payloadSha256: "a".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });

  assert.deepEqual(result, {
    accepted: 1, processed: 1, duplicates: 0, ignored: 0, repliesQueued: 1, handoffs: 0,
  });
  assert.equal(repository.calls.finished.length, 1);
  assert.equal(repository.calls.finished[0].decision.action, "send_reply");
  assert.equal(repository.calls.finished[0].decision.handoff, false);
  assert.equal(repository.calls.finished[0].alert, false);
  assert.equal(repository.calls.failed.length, 0);
});

test("complaints are persisted as handoffs and create one Admin alert event", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository();
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ id: "wamid.complaint", text: "Tengo una queja por un perfume defectuoso", now })),
    payloadSha256: "b".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });

  assert.equal(result.handoffs, 1);
  assert.equal(result.repliesQueued, 0);
  assert.equal(repository.calls.finished[0].decision.intent, "complaint");
  assert.equal(repository.calls.finished[0].decision.action, "handoff");
  assert.equal(repository.calls.finished[0].alert, true);
  assert.doesNotMatch(JSON.stringify(repository.calls.finished[0].decision), /Nombre privado|50588880000/u);
});

test("media attachments without captions require a human instead of an invented reply", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository();
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ id: "wamid.image", type: "image", now })),
    payloadSha256: "c".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });
  assert.equal(result.handoffs, 1);
  assert.equal(repository.calls.finished[0].decision.reason, "attachment_requires_human");
  assert.equal(repository.calls.finished[0].decision.reply, null);
});

test("an expired Meta customer service window blocks automatic replies and escalates", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const oldMessageDate = new Date(now.getTime() - 25 * 60 * 60 * 1000);
  const repository = makeRepository();
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ id: "wamid.old", text: "Hola", now: oldMessageDate })),
    payloadSha256: "d".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });
  assert.equal(result.handoffs, 1);
  assert.equal(repository.calls.finished[0].decision.reason, "messaging_window_closed");
  assert.equal(repository.calls.finished[0].replyAllowed, false);
});

test("messages for an inactive channel connection are acknowledged but not evaluated", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository({ active: false });
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ now })),
    payloadSha256: "e".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });
  assert.equal(result.ignored, 1);
  assert.equal(repository.calls.ignored.length, 1);
  assert.equal(repository.calls.begun.length, 0);
});

test("a previously processed provider message is counted as a duplicate", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository({ duplicate: true });
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ now })),
    payloadSha256: "f".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });
  assert.equal(result.duplicates, 1);
  assert.equal(repository.calls.finished.length, 0);
});


test("a concurrent completion is counted as a duplicate without marking the winning event failed", async () => {
  const now = new Date("2026-12-25T18:00:00.000Z");
  const repository = makeRepository({ finishError: new DuplicateAutomationWebhookEventError() });
  const result = await processMetaWebhookPayload({
    channel: "whatsapp",
    payload: makePayload(message({ now })),
    payloadSha256: "9".repeat(64),
    repository,
    catalogRepository: { async listPublicAdvisorProducts() { return []; } },
    clock: () => now,
  });

  assert.deepEqual(result, {
    accepted: 1, processed: 0, duplicates: 1, ignored: 0, repliesQueued: 0, handoffs: 0,
  });
  assert.equal(repository.calls.finished.length, 1);
  assert.equal(repository.calls.failed.length, 0);
});
