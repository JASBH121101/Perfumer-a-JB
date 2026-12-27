function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

function makeStatement(database, sql, values = []) {
  const statement = database.prepare(sql);
  return values.length ? statement.bind(...values) : statement;
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export class DuplicateAutomationWebhookEventError extends Error {
  constructor() {
    super("Meta webhook event has already been accepted");
    this.name = "DuplicateAutomationWebhookEventError";
  }
}

export class PostgresAutomationRepository {
  constructor(database, {
    clock = () => new Date(),
    idFactory = () => globalThis.crypto.randomUUID(),
    processingLeaseMs = 5 * 60 * 1000,
  } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
    this.processingLeaseMs = processingLeaseMs;
  }

  nowIso() {
    const value = this.clock();
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) throw new TypeError("Automation clock returned an invalid date");
    return date.toISOString();
  }

  async queryAll(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Automation repository query failed");
    return asRows(result);
  }

  async queryFirst(sql, values = []) {
    const result = await makeStatement(this.db, sql, values).first();
    return result ?? null;
  }

  async getActiveChannel(channel, externalAccountId) {
    const id = String(externalAccountId ?? "").trim();
    if (!id || id.length > 180) return null;
    return this.queryFirst(
      "SELECT id, channel, external_account_id FROM automation_channel_connections " +
      "WHERE channel = ? AND external_account_id = ? AND connection_status = 'connected' AND is_active = 1 LIMIT 1",
      [channel, id],
    );
  }

  async listActiveRules(channel) {
    const rows = await this.queryAll(
      "SELECT id, channel, intent, keywords_any_json, keywords_all_json, action, response_template, " +
      "requires_human, priority, is_active FROM automation_rules " +
      "WHERE is_active = 1 AND (channel IS NULL OR channel = 'all' OR channel = ?) " +
      "ORDER BY priority ASC, id ASC LIMIT 200",
      [channel],
    );
    return rows.map(row => ({
      id: String(row.id),
      channel: row.channel ?? "all",
      intent: row.intent ?? "any",
      keywordsAny: parseJsonArray(row.keywords_any_json),
      keywordsAll: parseJsonArray(row.keywords_all_json),
      action: row.action,
      responseTemplate: row.response_template ?? "",
      requiresHuman: row.requires_human === true || Number(row.requires_human) === 1,
      priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : 100,
      active: row.is_active === true || Number(row.is_active) === 1,
    }));
  }

  async getBusinessInfo() {
    const rows = await this.queryAll(
      "SELECT setting_key, setting_value FROM business_settings " +
      "WHERE setting_key IN ('businessHours', 'business_hours', 'paymentMethods', 'payment_methods', " +
      "'deliveryPolicy', 'delivery_policy', 'location', 'storeAddress', 'address')",
    );
    const settings = Object.fromEntries(rows.map(row => [String(row.setting_key), String(row.setting_value ?? "")]));
    return {
      businessHours: settings.businessHours || settings.business_hours || "",
      paymentMethods: settings.paymentMethods || settings.payment_methods || "",
      deliveryPolicy: settings.deliveryPolicy || settings.delivery_policy || "",
      location: settings.location || settings.storeAddress || settings.address || "",
    };
  }

  async recordIgnoredEvent({ channel, providerEventId, payloadSha256, receivedAt = this.nowIso() }) {
    const id = this.idFactory();
    await makeStatement(this.db,
      "INSERT INTO automation_webhook_events " +
      "(id, channel, provider_event_id, payload_sha256, processing_status, received_at, processed_at) " +
      "VALUES (?, ?, ?, ?, 'ignored', ?, ?) ON CONFLICT(channel, provider_event_id) DO NOTHING",
      [id, channel, providerEventId, payloadSha256, receivedAt, receivedAt],
    ).run();
  }

  async beginInboundMessage({ message, payloadSha256, connectionId = null, receivedAt = this.nowIso() }) {
    const channel = String(message.channel);
    const externalContactId = String(message.externalContactId ?? "").trim();
    const externalMessageId = String(message.externalMessageId ?? "").trim();
    const contactName = String(message.contactName ?? "").trim().slice(0, 160);
    const text = String(message.text ?? "").slice(0, 4000);
    if (!["whatsapp", "messenger"].includes(channel) || !externalContactId || externalContactId.length > 180 ||
        !externalMessageId || externalMessageId.length > 220) {
      throw new TypeError("Meta inbound message identifiers are invalid");
    }
    const messageAt = message.timestamp || receivedAt;
    const messageDate = new Date(messageAt);
    const normalizedMessageAt = Number.isFinite(messageDate.getTime()) ? messageDate.toISOString() : receivedAt;
    const serviceWindowExpiresAt = new Date(new Date(normalizedMessageAt).getTime() + 24 * 60 * 60 * 1000).toISOString();
    const webhookEventId = this.idFactory();
    const conversationId = this.idFactory();
    const inboundMessageId = this.idFactory();
    const staleProcessingBefore = new Date(new Date(receivedAt).getTime() - this.processingLeaseMs).toISOString();

    let results;
    try {
      results = await this.db.batch([
        makeStatement(this.db,
          "INSERT INTO automation_webhook_events " +
          "(id, channel, provider_event_id, payload_sha256, processing_status, received_at) " +
          "VALUES (?, ?, ?, ?, 'processing', ?) " +
          "ON CONFLICT(channel, provider_event_id) DO UPDATE SET " +
          "processing_status = 'processing', received_at = excluded.received_at " +
          "WHERE automation_webhook_events.processing_status = 'failed' " +
          "OR automation_webhook_events.processing_status = 'received' " +
          "OR (automation_webhook_events.processing_status = 'processing' AND automation_webhook_events.received_at < ?) " +
          "RETURNING id",
          [webhookEventId, channel, externalMessageId, payloadSha256, receivedAt, staleProcessingBefore]),
        makeStatement(this.db,
          "INSERT INTO automation_conversations " +
          "(id, channel, external_contact_id, contact_name, mode, status, last_customer_message_at, service_window_expires_at, created_at, updated_at) " +
          "VALUES (?, ?, ?, ?, 'automatic', 'open', ?, ?, ?, ?) " +
          "ON CONFLICT(channel, external_contact_id) DO UPDATE SET " +
          "contact_name = COALESCE(NULLIF(excluded.contact_name, ''), automation_conversations.contact_name), " +
          "last_customer_message_at = GREATEST(COALESCE(automation_conversations.last_customer_message_at, excluded.last_customer_message_at), excluded.last_customer_message_at), " +
          "service_window_expires_at = GREATEST(COALESCE(automation_conversations.service_window_expires_at, excluded.service_window_expires_at), excluded.service_window_expires_at), " +
          "updated_at = excluded.updated_at " +
          "RETURNING id, mode, status, assigned_admin_id",
          [conversationId, channel, externalContactId, contactName, normalizedMessageAt, serviceWindowExpiresAt, receivedAt, receivedAt]),
        makeStatement(this.db,
          "INSERT INTO automation_messages " +
          "(id, conversation_id, channel, direction, external_message_id, content, message_type, delivery_status, metadata_json, created_at) " +
          "SELECT ?, c.id, ?, 'inbound', ?, ?, ?, 'received', ?::jsonb, ? " +
          "FROM automation_conversations c WHERE c.channel = ? AND c.external_contact_id = ? " +
          "ON CONFLICT(channel, external_message_id) WHERE external_message_id IS NOT NULL DO NOTHING RETURNING id, conversation_id",
          [inboundMessageId, channel, externalMessageId, text, String(message.messageType ?? "text").slice(0, 40),
            JSON.stringify({ provider: "meta", externalAccountId: String(message.phoneNumberId || message.pageId || "") }),
            normalizedMessageAt, channel, externalContactId]),
      ], {
        validateResults: batchResults => {
          if (!asRows(batchResults[0]).length) throw new DuplicateAutomationWebhookEventError();
          if (!asRows(batchResults[1]).length) throw new Error("Automation conversation could not be created");
        },
      });
    } catch (error) {
      if (error instanceof DuplicateAutomationWebhookEventError) {
        return { duplicate: true };
      }
      throw error;
    }

    const conversation = asRows(results[1])[0];
    const persistedMessage = asRows(results[2])[0] ?? await this.queryFirst(
      "SELECT id, conversation_id FROM automation_messages WHERE channel = ? AND external_message_id = ? LIMIT 1",
      [channel, externalMessageId],
    );
    if (!persistedMessage) throw new Error("Meta inbound message could not be found after persistence");
    return {
      duplicate: false,
      webhookEventId: asRows(results[0])[0].id,
      conversationId: conversation.id,
      messageId: persistedMessage.id,
      channel,
      externalContactId,
      externalMessageId,
      mode: conversation.mode,
      conversationStatus: conversation.status,
      messageAt: normalizedMessageAt,
      serviceWindowExpiresAt,
      connectionId,
    };
  }

  async finishInboundMessage({ record, decision, alert = false, replyAllowed = true, processedAt = this.nowIso() }) {
    if (!record?.webhookEventId || !record?.messageId || !record?.conversationId) {
      throw new TypeError("A persisted inbound automation message is required");
    }
    const isHandoff = decision?.handoff === true || decision?.action === "handoff";
    const reply = typeof decision?.reply === "string" ? decision.reply.trim().slice(0, 4000) : "";
    const shouldQueueReply = !isHandoff && replyAllowed && reply.length > 0 &&
      ["send_reply", "ask_clarification"].includes(decision?.action);
    const statements = [
      makeStatement(this.db,
        "UPDATE automation_messages SET intent = ?, rule_id = ?, metadata_json = ?::jsonb " +
        "WHERE id = ? AND conversation_id = ? AND direction = 'inbound'",
        [String(decision?.intent ?? "unknown").slice(0, 80), decision?.matchedRuleId ?? null,
          JSON.stringify({ provider: "meta", decisionStatus: decision?.status ?? "unknown", reason: decision?.reason ?? null }),
          record.messageId, record.conversationId]),
      makeStatement(this.db,
        "UPDATE automation_conversations SET " +
        "mode = CASE WHEN ? = 1 THEN 'manual' ELSE mode END, " +
        "status = CASE WHEN ? = 1 THEN 'waiting_human' ELSE status END, updated_at = ? WHERE id = ?",
        [isHandoff ? 1 : 0, isHandoff ? 1 : 0, processedAt, record.conversationId]),
    ];

    if (shouldQueueReply) {
      statements.push(makeStatement(this.db,
        "WITH outbound AS (" +
        " INSERT INTO automation_messages " +
        "(id, conversation_id, channel, direction, content, message_type, delivery_status, intent, rule_id, metadata_json, created_at) " +
        "VALUES (?, ?, ?, 'outbound', ?, 'text', 'queued', ?, ?, ?::jsonb, ?) RETURNING id" +
        ") " +
        "INSERT INTO automation_outbox " +
        "(id, conversation_id, message_id, channel, recipient_id, payload_json, status, attempts, next_attempt_at, created_at, updated_at) " +
        "SELECT ?, ?, outbound.id, ?, ?, ?::jsonb, 'pending', 0, ?, ?, ? FROM outbound " +
        "ON CONFLICT(message_id) WHERE message_id IS NOT NULL DO NOTHING RETURNING id",
        [this.idFactory(), record.conversationId, record.channel, reply, String(decision.intent ?? "unknown"),
          decision.matchedRuleId ?? null, JSON.stringify({ source: "automation_rule_engine" }), processedAt,
          this.idFactory(), record.conversationId, record.channel, record.externalContactId,
          JSON.stringify({ text: reply }), processedAt, processedAt, processedAt]));
    }

    if (isHandoff && alert) {
      const intent = String(decision?.intent ?? "unknown");
      const alertType = intent === "complaint" ? "complaint"
        : intent === "payment_proof" ? "payment_proof"
        : intent === "human_request" ? "advisor_requested" : "bot_escalation";
      const priority = intent === "complaint" ? "critical"
        : intent === "payment_proof" ? "high" : "normal";
      statements.push(makeStatement(this.db,
        "INSERT INTO automation_admin_alert_events " +
        "(id, webhook_event_id, conversation_id, message_id, channel, alert_type, priority, reason, " +
        "dispatch_status, attempts, next_attempt_at, created_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?) ON CONFLICT(webhook_event_id) DO NOTHING",
        [this.idFactory(), record.webhookEventId, record.conversationId, record.messageId, record.channel,
          alertType, priority, String(decision?.reason ?? "handoff").slice(0, 80), processedAt, processedAt]));
    }

    statements.push(makeStatement(this.db,
      "UPDATE automation_webhook_events SET processing_status = 'processed', processed_at = ? WHERE id = ? AND processing_status = 'processing' RETURNING id",
      [processedAt, record.webhookEventId]));
    await this.db.batch(statements, {
      validateResults: batchResults => {
        if (!asRows(batchResults.at(-1)).length) throw new DuplicateAutomationWebhookEventError();
      },
    });
    return { handoff: isHandoff, replyQueued: shouldQueueReply, alertQueued: isHandoff && alert };
  }

  async listPendingAdminAlertEvents({ now = this.nowIso(), limit = 25, leaseMs = 5 * 60 * 1000 } = {}) {
    const boundedLimit = Math.max(1, Math.min(100, Math.trunc(Number(limit) || 25)));
    const nowDate = new Date(now);
    if (!Number.isFinite(nowDate.getTime())) throw new TypeError("Admin alert outbox clock is invalid");
    const leaseDuration = Math.max(30 * 1000, Math.min(15 * 60 * 1000, Number(leaseMs) || 5 * 60 * 1000));
    const leaseExpiresAt = new Date(nowDate.getTime() + leaseDuration).toISOString();
    return this.queryAll(
      "WITH candidates AS (" +
      " SELECT id FROM automation_admin_alert_events " +
      " WHERE next_attempt_at <= ? AND (" +
      "   dispatch_status IN ('pending', 'failed') OR " +
      "   (dispatch_status = 'processing' AND lease_expires_at <= ?)" +
      " ) ORDER BY next_attempt_at ASC, created_at ASC " +
      " LIMIT ? FOR UPDATE SKIP LOCKED" +
      ") " +
      "UPDATE automation_admin_alert_events AS alert SET " +
      " dispatch_status = 'processing', lease_expires_at = ?, last_error = NULL " +
      "FROM candidates WHERE alert.id = candidates.id " +
      "RETURNING alert.id, alert.webhook_event_id, alert.conversation_id, alert.channel, " +
      "alert.alert_type, alert.priority, alert.reason, alert.attempts, alert.next_attempt_at",
      [now, now, boundedLimit, leaseExpiresAt],
    );
  }

  async markAdminAlertDispatched(alertEventId, dispatchedAt = this.nowIso()) {
    if (!alertEventId) return false;
    const result = await makeStatement(this.db,
      "UPDATE automation_admin_alert_events SET dispatch_status = 'dispatched', " +
      "dispatched_at = ?, lease_expires_at = NULL, last_error = NULL " +
      "WHERE id = ? AND dispatch_status = 'processing'",
      [dispatchedAt, alertEventId],
    ).run();
    return Number(result?.meta?.changes ?? 0) > 0;
  }

  async markAdminAlertRetry(alertEventId, {
    failedAt = this.nowIso(),
    nextAttemptAt,
    errorCode = "dispatch_failed",
    maxAttempts = 10,
  } = {}) {
    if (!alertEventId || !nextAttemptAt) return false;
    const safeErrorCode = /^[a-z0-9_]{1,64}$/u.test(String(errorCode)) ? String(errorCode) : "dispatch_failed";
    const boundedMaxAttempts = Math.max(1, Math.min(20, Math.trunc(Number(maxAttempts) || 10)));
    const result = await makeStatement(this.db,
      "UPDATE automation_admin_alert_events SET attempts = attempts + 1, " +
      "dispatch_status = CASE WHEN attempts + 1 >= ? THEN 'dead_letter' ELSE 'failed' END, " +
      "next_attempt_at = ?, lease_expires_at = NULL, last_error = ? " +
      "WHERE id = ? AND dispatch_status = 'processing'",
      [boundedMaxAttempts, nextAttemptAt, safeErrorCode, alertEventId],
    ).run();
    return Number(result?.meta?.changes ?? 0) > 0;
  }

  async markWebhookEventFailed(webhookEventId) {
    if (!webhookEventId) return;
    await makeStatement(this.db,
      "UPDATE automation_webhook_events SET processing_status = 'failed', processed_at = NULL " +
      "WHERE id = ? AND processing_status = 'processing'",
      [webhookEventId],
    ).run();
  }
}
