import { dispatchOperationalAdminAlert } from "./admin-notification-events.mjs";

const INTENT_BY_ALERT_TYPE = Object.freeze({
  advisor_requested: "human_request",
  complaint: "complaint",
  payment_proof: "payment_proof",
  bot_escalation: "unknown",
});

function validNow(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value ?? Date.now());
  if (!Number.isFinite(date.getTime())) throw new TypeError("Admin alert dispatcher clock is invalid");
  return date;
}

function retryAt(now, attempts) {
  const delayMs = Math.min(60 * 60 * 1000, 30 * 1000 * (2 ** Math.max(0, attempts)));
  return new Date(now.getTime() + delayMs).toISOString();
}

/**
 * Delivers pending Automation Engine handoffs to the persistent Admin inbox.
 * Provider customer messages are never sent here. Push is only an Admin alert.
 */
export async function dispatchPendingAutomationAdminAlerts({
  automationRepository,
  notificationsRepository,
  env = {},
  clock = () => new Date(),
  limit = 25,
  maxAttempts = 10,
  dispatchAlert = dispatchOperationalAdminAlert,
} = {}) {
  if (!automationRepository ||
      typeof automationRepository.listPendingAdminAlertEvents !== "function" ||
      typeof automationRepository.markAdminAlertDispatched !== "function" ||
      typeof automationRepository.markAdminAlertRetry !== "function") {
    throw new TypeError("A persistent Automation alert repository is required.");
  }
  if (!notificationsRepository ||
      typeof notificationsRepository.listOperationalRecipientIds !== "function" ||
      typeof notificationsRepository.createNotification !== "function" ||
      typeof notificationsRepository.listActiveSubscriptions !== "function") {
    throw new TypeError("A persistent Admin notifications repository is required.");
  }

  const now = validNow(clock());
  const nowIso = now.toISOString();
  const pending = await automationRepository.listPendingAdminAlertEvents({
    now: nowIso,
    limit: Math.max(1, Math.min(100, Math.trunc(Number(limit) || 25))),
  });
  const summary = {
    inspected: pending.length,
    dispatched: 0,
    retried: 0,
    deadLettered: 0,
    notificationRecords: 0,
    pushSent: 0,
    pushFailed: 0,
    pushDisabled: 0,
  };

  for (const item of pending) {
    const intent = INTENT_BY_ALERT_TYPE[item.alert_type];
    if (!intent || !["whatsapp", "messenger"].includes(item.channel)) {
      const attempts = Number(item.attempts) || 0;
      const deadLetter = attempts + 1 >= maxAttempts;
      await automationRepository.markAdminAlertRetry(item.id, {
        failedAt: nowIso,
        nextAttemptAt: retryAt(now, attempts),
        errorCode: "invalid_alert_event",
        maxAttempts,
      });
      if (deadLetter) summary.deadLettered += 1;
      else summary.retried += 1;
      continue;
    }

    try {
      const result = await dispatchAlert({
        repository: notificationsRepository,
        env,
        event: {
          channel: item.channel,
          conversationId: item.conversation_id,
          sourceEventId: item.id,
          webhookEventId: item.webhook_event_id,
          decision: {
            status: "needs_human",
            action: "handoff",
            handoff: true,
            intent,
            reason: item.reason,
          },
        },
      });
      summary.notificationRecords += Number(result.notificationsCreated) || 0;
      summary.pushSent += Number(result.push?.sent) || 0;
      summary.pushFailed += Number(result.push?.failed) || 0;
      summary.pushDisabled += Number(result.push?.disabled) || 0;

      const hasRecipients = Number(result.recipients) > 0;
      const notificationFailures = Number(result.notificationsFailed) || 0;
      const pushFailures = Number(result.push?.failed) || 0;
      const needsRetry = !hasRecipients || notificationFailures > 0 || pushFailures > 0 ||
        result.status === "failed" || result.reason === "no_active_admin_recipients";
      if (needsRetry) {
        const attempts = Number(item.attempts) || 0;
        const deadLetter = attempts + 1 >= maxAttempts;
        await automationRepository.markAdminAlertRetry(item.id, {
          failedAt: nowIso,
          nextAttemptAt: retryAt(now, attempts),
          errorCode: !hasRecipients ? "no_active_admin_recipients"
            : pushFailures > 0 ? "push_delivery_failed" : "notification_dispatch_failed",
          maxAttempts,
        });
        if (deadLetter) summary.deadLettered += 1;
        else summary.retried += 1;
        continue;
      }
      await automationRepository.markAdminAlertDispatched(item.id, nowIso);
      summary.dispatched += 1;
    } catch {
      const attempts = Number(item.attempts) || 0;
      const deadLetter = attempts + 1 >= maxAttempts;
      await automationRepository.markAdminAlertRetry(item.id, {
        failedAt: nowIso,
        nextAttemptAt: retryAt(now, attempts),
        errorCode: "notification_dispatch_failed",
        maxAttempts,
      });
      if (deadLetter) summary.deadLettered += 1;
      else summary.retried += 1;
    }
  }
  return summary;
}
