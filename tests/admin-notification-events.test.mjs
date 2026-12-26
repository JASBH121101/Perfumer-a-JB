import test from "node:test";
import assert from "node:assert/strict";
import {
  buildOperationalAdminAlert,
  dispatchOperationalAdminAlert,
} from "../src/platform/admin-notification-events.mjs";

test("ordinary automatic replies and clarification questions never create an Admin alert", () => {
  for (const decision of [
    { status: "ready", action: "send_reply", intent: "greeting", handoff: false },
    { status: "needs_clarification", action: "ask_clarification", intent: "recommendation", handoff: false },
  ]) {
    assert.equal(buildOperationalAdminAlert({
      channel: "whatsapp",
      decision,
      conversationId: "conversation-1",
    }), null);
  }
});

test("customer handoffs map to privacy-safe alert categories and priorities", () => {
  const complaint = buildOperationalAdminAlert({
    channel: "whatsapp",
    conversationId: "conversation-complaint",
    decision: { status: "needs_human", action: "handoff", handoff: true, intent: "complaint", reason: "intent_requires_human" },
    contactName: "Private Customer",
    phone: "+50500000000",
    message: "Contenido privado del cliente",
  });
  assert.equal(complaint.type, "complaint");
  assert.equal(complaint.priority, "critical");
  assert.equal(complaint.channel, "whatsapp");
  assert.equal(complaint.conversationId, "conversation-complaint");
  assert.doesNotMatch(JSON.stringify(complaint), /Private Customer|\+50500000000|Contenido privado/u);

  const payment = buildOperationalAdminAlert({
    channel: "messenger",
    decision: { handoff: true, action: "handoff", intent: "payment_proof", reason: "intent_requires_human" },
  });
  assert.equal(payment.type, "payment_proof");
  assert.equal(payment.priority, "high");

  const advisor = buildOperationalAdminAlert({
    channel: "whatsapp",
    decision: { handoff: true, action: "handoff", intent: "human_request", reason: "intent_requires_human" },
  });
  assert.equal(advisor.type, "advisor_requested");
});

test("manual takeover and automation exceptions are routed as operational handoffs", () => {
  const manual = buildOperationalAdminAlert({
    channel: "messenger",
    decision: { status: "needs_human", handoff: true, intent: "unknown", reason: "manual_takeover" },
  });
  assert.equal(manual.type, "manual_handoff");
  const escalation = buildOperationalAdminAlert({
    channel: "whatsapp",
    decision: { status: "needs_human", handoff: true, intent: "recommendation", reason: "catalog_details_missing" },
  });
  assert.equal(escalation.type, "bot_escalation");
});

test("operational alert fanout persists per authorized admin and sends only a generic lock-screen payload", async () => {
  const persisted = [];
  const pushed = [];
  const removed = [];
  const repository = {
    async listOperationalRecipientIds() {
      return ["owner-1", "support-1", "support-1"];
    },
    async createNotification(input) {
      persisted.push(input);
      return { id: "notification-" + input.adminUserId };
    },
    async listActiveSubscriptions(adminUserId) {
      return [{ id: "subscription-" + adminUserId, endpoint: "https://push.example/" }];
    },
    async removeExpiredSubscription(id) {
      removed.push(id);
    },
  };
  const result = await dispatchOperationalAdminAlert({
    repository,
    event: {
      channel: "whatsapp",
      conversationId: "conversation-9",
      decision: { handoff: true, action: "handoff", intent: "human_request", reason: "intent_requires_human" },
      customerName: "Do not show this",
      customerPhone: "+50500000000",
      rawMessage: "Private message content",
    },
    env: {},
    sendPush: async (subscription, payload) => {
      pushed.push({ subscription, payload });
      return { status: "sent" };
    },
  });
  assert.equal(result.status, "processed");
  assert.equal(result.recipients, 2);
  assert.equal(result.notificationsCreated, 2);
  assert.equal(result.push.sent, 2);
  assert.equal(persisted.length, 2);
  assert.equal(pushed.length, 2);
  assert.ok(persisted.every(item => item.body === "Una conversación necesita atención del equipo."));
  assert.ok(pushed.every(item => item.payload.body === "Hay una conversación pendiente en tu panel."));
  assert.ok(pushed.every(item => item.payload.title === "MAISON JB · Aviso"));
  assert.doesNotMatch(JSON.stringify({ persisted, pushed }), /Do not show this|\+50500000000|Private message content/u);
});

test("Push expiration removes stale device subscriptions but keeps the Admin alert", async () => {
  const removed = [];
  const repository = {
    async listOperationalRecipientIds() { return ["owner-1"]; },
    async createNotification() { return { id: "notification-1" }; },
    async listActiveSubscriptions() { return [{ id: "expired-device" }]; },
    async removeExpiredSubscription(id) { removed.push(id); },
  };
  const result = await dispatchOperationalAdminAlert({
    repository,
    event: {
      channel: "messenger",
      decision: { handoff: true, action: "handoff", intent: "complaint", reason: "intent_requires_human" },
    },
    sendPush: async () => ({ status: "expired", httpStatus: 410 }),
  });
  assert.equal(result.notificationsCreated, 1);
  assert.equal(result.push.expired, 1);
  assert.deepEqual(removed, ["expired-device"]);
});

test("no active Admin recipients leaves the event recorded as unassigned without sending Push", async () => {
  let pushCalled = false;
  const repository = {
    async listOperationalRecipientIds() { return []; },
    async createNotification() { throw new Error("not expected"); },
    async listActiveSubscriptions() { return []; },
  };
  const result = await dispatchOperationalAdminAlert({
    repository,
    event: {
      channel: "whatsapp",
      decision: { handoff: true, action: "handoff", intent: "payment_proof", reason: "intent_requires_human" },
    },
    sendPush: async () => { pushCalled = true; return { status: "sent" }; },
  });
  assert.equal(result.reason, "no_active_admin_recipients");
  assert.equal(result.notificationsCreated, 0);
  assert.equal(pushCalled, false);
});

test("Automation source event identity is passed through for one persistent Admin notification per event", async () => {
  const persisted = [];
  const repository = {
    async listOperationalRecipientIds() { return ["owner-1"]; },
    async createNotification(input) { persisted.push(input); return { id: "notification-1" }; },
    async listActiveSubscriptions() { return []; },
  };
  const result = await dispatchOperationalAdminAlert({
    repository,
    event: {
      sourceEventId: "automation-alert-event-1",
      webhookEventId: "meta-webhook-1",
      channel: "whatsapp",
      conversationId: "conversation-1",
      decision: {
        status: "needs_human",
        action: "handoff",
        handoff: true,
        intent: "complaint",
        reason: "messaging_window_closed",
      },
    },
    sendPush: async () => ({ status: "disabled" }),
  });
  assert.equal(result.notificationsCreated, 1);
  assert.equal(persisted[0].sourceEventId, "automation-alert-event-1");
  assert.equal(persisted[0].type, "complaint");
});
