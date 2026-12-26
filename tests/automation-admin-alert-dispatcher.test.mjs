import test from "node:test";
import assert from "node:assert/strict";
import { dispatchPendingAutomationAdminAlerts } from "../src/platform/automation-admin-alert-dispatcher.mjs";

function fixture(items) {
  const calls = { listed: [], dispatched: [], retried: [] };
  return {
    calls,
    async listPendingAdminAlertEvents(args) {
      calls.listed.push(args);
      return items;
    },
    async markAdminAlertDispatched(id, at) {
      calls.dispatched.push({ id, at });
      return true;
    },
    async markAdminAlertRetry(id, args) {
      calls.retried.push({ id, ...args });
      return true;
    },
  };
}

const notificationsRepository = {
  async listOperationalRecipientIds() { return ["owner-1"]; },
  async createNotification() { return { id: "notification-1" }; },
  async listActiveSubscriptions() { return []; },
};

test("scheduled Admin alert dispatcher persists an idempotent privacy-safe complaint notification", async () => {
  const automationRepository = fixture([{
    id: "alert-event-1",
    webhook_event_id: "webhook-1",
    conversation_id: "conversation-1",
    channel: "whatsapp",
    alert_type: "complaint",
    priority: "critical",
    reason: "intent_requires_human",
    attempts: 0,
  }]);
  const seen = [];
  const result = await dispatchPendingAutomationAdminAlerts({
    automationRepository,
    notificationsRepository,
    env: {},
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
    dispatchAlert: async input => {
      seen.push(input);
      return {
        status: "processed",
        recipients: 1,
        notificationsCreated: 1,
        notificationsFailed: 0,
        push: { sent: 0, failed: 0, disabled: 0 },
      };
    },
  });
  assert.deepEqual(result, {
    inspected: 1,
    dispatched: 1,
    retried: 0,
    deadLettered: 0,
    notificationRecords: 1,
    pushSent: 0,
    pushFailed: 0,
    pushDisabled: 0,
  });
  assert.equal(automationRepository.calls.dispatched[0].id, "alert-event-1");
  assert.equal(seen[0].event.sourceEventId, "alert-event-1");
  assert.equal(seen[0].event.webhookEventId, "webhook-1");
  assert.equal(seen[0].event.decision.intent, "complaint");
  assert.equal(seen[0].event.decision.handoff, true);
  assert.doesNotMatch(JSON.stringify(seen), /customerName|customerPhone|rawMessage|505888/u);
});

test("no active recipients schedules an exponential retry instead of losing the handoff", async () => {
  const automationRepository = fixture([{
    id: "alert-no-recipient",
    webhook_event_id: "webhook-2",
    conversation_id: "conversation-2",
    channel: "messenger",
    alert_type: "advisor_requested",
    priority: "high",
    reason: "intent_requires_human",
    attempts: 0,
  }]);
  const result = await dispatchPendingAutomationAdminAlerts({
    automationRepository,
    notificationsRepository,
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
    dispatchAlert: async () => ({
      status: "processed",
      reason: "no_active_admin_recipients",
      recipients: 0,
      notificationsCreated: 0,
      notificationsFailed: 0,
      push: { sent: 0, failed: 0, disabled: 0 },
    }),
  });
  assert.equal(result.retried, 1);
  assert.equal(result.dispatched, 0);
  assert.equal(automationRepository.calls.retried[0].errorCode, "no_active_admin_recipients");
  assert.equal(automationRepository.calls.retried[0].nextAttemptAt, "2026-12-25T18:00:30.000Z");
});

test("alert dispatch stops after the bounded retry budget and dead-letters the event", async () => {
  const automationRepository = fixture([{
    id: "alert-dead-letter",
    webhook_event_id: "webhook-3",
    conversation_id: "conversation-3",
    channel: "whatsapp",
    alert_type: "bot_escalation",
    priority: "high",
    reason: "handoff_required",
    attempts: 9,
  }]);
  const result = await dispatchPendingAutomationAdminAlerts({
    automationRepository,
    notificationsRepository,
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
    maxAttempts: 10,
    dispatchAlert: async () => ({
      status: "processed",
      reason: "no_active_admin_recipients",
      recipients: 0,
      notificationsCreated: 0,
      notificationsFailed: 0,
      push: { sent: 0, failed: 0, disabled: 0 },
    }),
  });
  assert.equal(result.deadLettered, 1);
  assert.equal(result.retried, 0);
  assert.equal(automationRepository.calls.retried[0].maxAttempts, 10);
});

test("invalid alert rows are not dispatched and are moved through the bounded retry policy", async () => {
  const automationRepository = fixture([{
    id: "alert-invalid",
    webhook_event_id: "webhook-4",
    conversation_id: "conversation-4",
    channel: "sms",
    alert_type: "unknown",
    attempts: 0,
  }]);
  let dispatchCalled = false;
  const result = await dispatchPendingAutomationAdminAlerts({
    automationRepository,
    notificationsRepository,
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
    dispatchAlert: async () => { dispatchCalled = true; return {}; },
  });
  assert.equal(dispatchCalled, false);
  assert.equal(result.retried, 1);
  assert.equal(automationRepository.calls.retried[0].errorCode, "invalid_alert_event");
});

test("partial Push failure retries the same persistent alert without creating a second Admin notification", async () => {
  const automationRepository = fixture([{
    id: "alert-push-retry",
    webhook_event_id: "webhook-push-retry",
    conversation_id: "conversation-push-retry",
    channel: "whatsapp",
    alert_type: "advisor_requested",
    priority: "high",
    reason: "intent_requires_human",
    attempts: 2,
  }]);
  const calls = [];
  const result = await dispatchPendingAutomationAdminAlerts({
    automationRepository,
    notificationsRepository,
    clock: () => new Date("2026-12-25T18:00:00.000Z"),
    dispatchAlert: async input => {
      calls.push(input);
      return {
        status: "processed",
        recipients: 1,
        notificationsCreated: 0,
        notificationsFailed: 0,
        push: { sent: 0, failed: 1, disabled: 0 },
      };
    },
  });
  assert.equal(result.retried, 1);
  assert.equal(result.dispatched, 0);
  assert.equal(result.pushFailed, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].event.sourceEventId, "alert-push-retry");
  assert.equal(automationRepository.calls.retried[0].errorCode, "push_delivery_failed");
});
