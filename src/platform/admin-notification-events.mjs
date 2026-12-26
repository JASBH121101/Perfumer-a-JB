import { sendWebPushNotification } from "./admin-web-push.mjs";

const ALERTS = Object.freeze({
  advisor_requested: Object.freeze({
    type: "advisor_requested",
    priority: "high",
    title: "Cliente solicita un asesor",
    body: "Una conversación necesita atención del equipo.",
  }),
  manual_handoff: Object.freeze({
    type: "manual_handoff",
    priority: "high",
    title: "Conversación en atención manual",
    body: "Una conversación quedó pendiente de seguimiento manual.",
  }),
  complaint: Object.freeze({
    type: "complaint",
    priority: "critical",
    title: "Reclamo pendiente de revisión",
    body: "Hay un reclamo que requiere atención del equipo.",
  }),
  payment_proof: Object.freeze({
    type: "payment_proof",
    priority: "high",
    title: "Pago pendiente de validación",
    body: "Un cliente informó un pago que requiere revisión manual.",
  }),
  bot_escalation: Object.freeze({
    type: "bot_escalation",
    priority: "high",
    title: "Automatización necesita apoyo",
    body: "Una conversación no pudo resolverse automáticamente.",
  }),
});

function boundedText(value, limit = 160) {
  const text = String(value ?? "").trim();
  return text.length > limit ? text.slice(0, limit) : text;
}

/**
 * Converts an Automation Engine decision into a privacy-safe Admin alert.
 * Ordinary replies and clarification questions deliberately produce no alert.
 */
export function buildOperationalAdminAlert(event = {}) {
  const result = event.decision && typeof event.decision === "object"
    ? event.decision
    : event;
  const handoff = result?.handoff === true ||
    result?.action === "handoff" ||
    result?.status === "needs_human";
  if (!handoff) return null;

  const channel = String(event.channel ?? result.channel ?? "");
  if (channel !== "whatsapp" && channel !== "messenger") return null;

  const allowedIntents = new Set([
    "human_request", "complaint", "payment_proof", "recommendation",
    "product_information", "price", "price_and_availability", "availability",
    "delivery", "payment_methods", "business_hours", "location", "unknown",
  ]);
  const allowedReasons = new Set([
    "intent_requires_human", "manual_takeover", "automation_paused",
    "custom_rule_handoff", "catalog_price_missing", "catalog_stock_missing",
    "catalog_details_missing", "business_information_not_configured",
    "attachment_requires_human", "messaging_window_closed",
    "empty_message", "handoff_required",
  ]);
  const rawIntent = boundedText(result.intent, 48);
  const rawReason = boundedText(result.reason, 80);
  const intent = allowedIntents.has(rawIntent) ? rawIntent : "unknown";
  const reason = allowedReasons.has(rawReason) ? rawReason : "handoff_required";
  let kind = "bot_escalation";
  if (intent === "complaint") kind = "complaint";
  else if (intent === "payment_proof") kind = "payment_proof";
  else if (intent === "human_request") kind = "advisor_requested";
  else if (reason === "manual_takeover" || reason === "automation_paused") kind = "manual_handoff";

  const definition = ALERTS[kind];
  const conversationId = boundedText(event.conversationId ?? result.conversationId, 160) || null;
  return Object.freeze({
    ...definition,
    channel,
    conversationId,
    sourceEventId: boundedText(event.sourceEventId ?? event.webhookEventId, 180) || null,
    metadata: Object.freeze({
      source: "jb-automation-engine",
      intent,
      reason,
    }),
  });
}

/**
 * Persists one alert per active owner/support-capable Admin account and sends
 * a generic Web Push payload to each registered device. Call only after the
 * webhook/message event has passed the Automation Engine's idempotency gate.
 */
export async function dispatchOperationalAdminAlert({
  repository,
  event,
  env = {},
  sendPush = sendWebPushNotification,
} = {}) {
  if (!repository || typeof repository.listOperationalRecipientIds !== "function" ||
      typeof repository.createNotification !== "function" ||
      typeof repository.listActiveSubscriptions !== "function") {
    throw new TypeError("A compatible Admin notifications repository is required.");
  }
  const alert = buildOperationalAdminAlert(event);
  if (!alert) {
    return {
      status: "ignored",
      reason: "no_admin_handoff",
      recipients: 0,
      notificationsCreated: 0,
      push: { sent: 0, failed: 0, expired: 0, disabled: 0 },
    };
  }

  const recipientIds = [...new Set(await repository.listOperationalRecipientIds())];
  const summary = {
    status: "processed",
    reason: null,
    recipients: recipientIds.length,
    notificationsCreated: 0,
    notificationsFailed: 0,
    push: { sent: 0, failed: 0, expired: 0, disabled: 0 },
  };
  if (!recipientIds.length) {
    summary.reason = "no_active_admin_recipients";
    return summary;
  }

  await Promise.all(recipientIds.map(async adminUserId => {
    let notification;
    try {
      notification = await repository.createNotification({
        adminUserId,
        type: alert.type,
        channel: alert.channel,
        priority: alert.priority,
        title: alert.title,
        body: alert.body,
        conversationId: alert.conversationId,
        sourceEventId: alert.sourceEventId,
        metadata: alert.metadata,
      });
      if (!notification?.id) throw new Error("Notification persistence returned no id.");
      summary.notificationsCreated += 1;
    } catch {
      summary.notificationsFailed += 1;
      return;
    }

    let subscriptions = [];
    try {
      subscriptions = await repository.listActiveSubscriptions(adminUserId);
    } catch {
      summary.push.failed += 1;
      return;
    }

    const payload = {
      title: "MAISON JB · Aviso",
      body: "Hay una conversación pendiente en tu panel.",
      notificationId: notification.id,
      url: "/admin/?notification=" + encodeURIComponent(notification.id),
    };
    await Promise.all(subscriptions.map(async subscription => {
      try {
        const result = await sendPush(subscription, payload, env);
        if (result.status === "sent") summary.push.sent += 1;
        else if (result.status === "expired") {
          summary.push.expired += 1;
          if (subscription.id) await repository.removeExpiredSubscription(subscription.id);
        } else if (result.status === "disabled") summary.push.disabled += 1;
        else summary.push.failed += 1;
      } catch {
        summary.push.failed += 1;
      }
    }));
  }));
  if (summary.notificationsCreated === 0 && summary.notificationsFailed > 0) {
    summary.status = "failed";
    summary.reason = "notification_persistence_failed";
  }
  return summary;
}
