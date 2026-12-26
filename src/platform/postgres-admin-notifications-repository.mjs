const DEFAULT_NOTIFICATION_LIMIT = 30;
const MAX_NOTIFICATION_LIMIT = 100;

export class AdminNotificationSubscriptionConflictError extends Error {
  constructor() {
    super("Esta suscripción Push ya está asociada a otra cuenta administrativa.");
    this.name = "AdminNotificationSubscriptionConflictError";
  }
}

function parseMetadata(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function mapNotification(row) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    channel: row.channel,
    priority: row.priority,
    title: row.title,
    body: row.body,
    conversationId: row.conversation_id ?? null,
    status: row.status,
    createdAt: row.created_at,
    readAt: row.read_at ?? null,
    resolvedAt: row.resolved_at ?? null,
    metadata: parseMetadata(row.metadata),
  };
}

export class PostgresAdminNotificationsRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    if (!database || typeof database.prepare !== "function") {
      throw new TypeError("A PostgreSQL-compatible database connection is required.");
    }
    this.database = database;
    this.clock = clock;
  }

  async saveSubscription({ adminUserId, subscription, userAgent = "" }) {
    if (!adminUserId || !subscription?.endpoint || !subscription?.p256dh || !subscription?.auth) {
      throw new TypeError("Faltan datos de la suscripción Push.");
    }
    const now = this.clock().toISOString();
    const id = crypto.randomUUID();
    const expirationTime = subscription.expirationTime === null
      ? null
      : new Date(subscription.expirationTime).toISOString();
    const row = await this.database.prepare(`
      INSERT INTO admin_push_subscriptions
        (id, admin_user_id, endpoint, p256dh, auth_secret, expiration_time, user_agent, created_at, updated_at, last_seen_at, revoked_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT (endpoint) DO UPDATE SET
        admin_user_id = EXCLUDED.admin_user_id,
        p256dh = EXCLUDED.p256dh,
        auth_secret = EXCLUDED.auth_secret,
        expiration_time = EXCLUDED.expiration_time,
        user_agent = EXCLUDED.user_agent,
        updated_at = EXCLUDED.updated_at,
        last_seen_at = EXCLUDED.last_seen_at,
        revoked_at = NULL
      WHERE admin_push_subscriptions.admin_user_id = EXCLUDED.admin_user_id
      RETURNING id, expiration_time
    `).bind(
      id,
      adminUserId,
      subscription.endpoint,
      subscription.p256dh,
      subscription.auth,
      expirationTime,
      String(userAgent).slice(0, 500),
      now,
      now,
      now,
    ).first();
    if (!row) throw new AdminNotificationSubscriptionConflictError();
    return { id: row.id, expirationTime: row.expiration_time ?? expirationTime };
  }

  async removeSubscription({ adminUserId, endpoint }) {
    const result = await this.database.prepare(`
      DELETE FROM admin_push_subscriptions
      WHERE admin_user_id = ? AND endpoint = ?
    `).bind(adminUserId, endpoint).run();
    return Number(result?.meta?.changes ?? 0) > 0;
  }

  async countActiveSubscriptions(adminUserId) {
    const row = await this.database.prepare(`
      SELECT COUNT(*) AS count
      FROM admin_push_subscriptions
      WHERE admin_user_id = ? AND revoked_at IS NULL
        AND (expiration_time IS NULL OR expiration_time > now())
    `).bind(adminUserId).first();
    return Number(row?.count ?? 0);
  }

  async listActiveSubscriptions(adminUserId) {
    const rows = await this.database.prepare(`
      SELECT id, endpoint, p256dh, auth_secret AS auth, expiration_time
      FROM admin_push_subscriptions
      WHERE admin_user_id = ? AND revoked_at IS NULL
        AND (expiration_time IS NULL OR expiration_time > now())
      ORDER BY last_seen_at DESC
      LIMIT 20
    `).bind(adminUserId).all();
    return (rows?.results ?? rows ?? []).map(row => ({
      id: row.id,
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
      expirationTime: row.expiration_time ? new Date(row.expiration_time).getTime() : null,
    }));
  }

  async removeExpiredSubscription(id) {
    await this.database.prepare(`
      DELETE FROM admin_push_subscriptions WHERE id = ?
    `).bind(id).run();
  }

  async listOperationalRecipientIds() {
    const rows = await this.database.prepare(`
      SELECT DISTINCT u.id
      FROM admin_users u
      LEFT JOIN admin_user_roles ur ON ur.user_id = u.id
      LEFT JOIN admin_roles r ON r.role_key = ur.role_key
      WHERE u.is_active = 1
        AND (
          u.is_owner = 1
          OR COALESCE(r.permissions_json, '[]'::jsonb) ? 'orders.read'
        )
      ORDER BY u.id
    `).all();
    return (rows?.results ?? rows ?? []).map(row => String(row.id)).filter(Boolean);
  }

  async createNotification(input) {
    const allowedTypes = new Set([
      "advisor_requested", "manual_handoff", "complaint", "payment_proof",
      "order_followup", "bot_escalation", "system_test",
    ]);
    const allowedChannels = new Set(["whatsapp", "messenger", "admin"]);
    const allowedPriorities = new Set(["low", "normal", "high", "critical"]);
    const id = String(input.id ?? crypto.randomUUID());
    const adminUserId = String(input.adminUserId ?? "");
    const type = String(input.type ?? "");
    const channel = String(input.channel ?? "");
    const priority = String(input.priority ?? "normal");
    const title = String(input.title ?? "").trim();
    const body = String(input.body ?? "").trim();
    const conversationId = input.conversationId ? String(input.conversationId).slice(0, 160) : null;
    const sourceEventId = input.sourceEventId ? String(input.sourceEventId).slice(0, 180) : null;
    if (!adminUserId || !allowedTypes.has(type) || !allowedChannels.has(channel) ||
        !allowedPriorities.has(priority) || !title || title.length > 120 ||
        !body || body.length > 240) {
      throw new TypeError("Los datos de la notificación no son válidos.");
    }
    const metadata = input.metadata && typeof input.metadata === "object" && !Array.isArray(input.metadata)
      ? JSON.stringify(input.metadata)
      : "{}";
    const row = await this.database.prepare(`
      INSERT INTO admin_notifications
        (id, admin_user_id, type, channel, priority, title, body, conversation_id,
         source_event_id, status, metadata, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'unread', ?::jsonb, ?)
      ON CONFLICT (admin_user_id, source_event_id) DO NOTHING
      RETURNING id, type, channel, priority, title, body, conversation_id, status,
        created_at, read_at, resolved_at, metadata
    `).bind(
      id,
      adminUserId,
      type,
      channel,
      priority,
      title,
      body,
      conversationId,
      sourceEventId,
      metadata,
      this.clock().toISOString(),
    ).first();
    if (row) return mapNotification(row);
    if (sourceEventId) {
      const existing = await this.database.prepare(`
        SELECT id, type, channel, priority, title, body, conversation_id, status,
          created_at, read_at, resolved_at, metadata
        FROM admin_notifications
        WHERE admin_user_id = ? AND source_event_id = ?
        LIMIT 1
      `).bind(adminUserId, sourceEventId).first();
      if (existing) return mapNotification(existing);
    }
    throw new Error("La notificación no pudo persistirse.");
  }

  async listNotifications(adminUserId, limit = DEFAULT_NOTIFICATION_LIMIT) {
    const boundedLimit = Math.min(MAX_NOTIFICATION_LIMIT, Math.max(1, Number(limit) || DEFAULT_NOTIFICATION_LIMIT));
    const rows = await this.database.prepare(`
      SELECT id, type, channel, priority, title, body, conversation_id, status,
        created_at, read_at, resolved_at, metadata
      FROM admin_notifications
      WHERE admin_user_id = ?
      ORDER BY
        CASE status WHEN 'unread' THEN 0 WHEN 'read' THEN 1 ELSE 2 END,
        created_at DESC
      LIMIT ?
    `).bind(adminUserId, boundedLimit).all();
    return (rows?.results ?? rows ?? []).map(mapNotification);
  }

  async countUnreadNotifications(adminUserId) {
    const row = await this.database.prepare(`
      SELECT COUNT(*) AS count FROM admin_notifications
      WHERE admin_user_id = ? AND status = 'unread'
    `).bind(adminUserId).first();
    return Number(row?.count ?? 0);
  }

  async markNotificationRead(adminUserId, notificationId) {
    const row = await this.database.prepare(`
      UPDATE admin_notifications
      SET status = CASE WHEN status = 'unread' THEN 'read' ELSE status END,
          read_at = COALESCE(read_at, ?)
      WHERE admin_user_id = ? AND id = ? AND status <> 'resolved'
      RETURNING id, type, channel, priority, title, body, conversation_id, status,
        created_at, read_at, resolved_at, metadata
    `).bind(this.clock().toISOString(), adminUserId, notificationId).first();
    return mapNotification(row);
  }

  async resolveNotification(adminUserId, notificationId) {
    const now = this.clock().toISOString();
    const row = await this.database.prepare(`
      UPDATE admin_notifications
      SET status = 'resolved', resolved_at = COALESCE(resolved_at, ?), read_at = COALESCE(read_at, ?)
      WHERE admin_user_id = ? AND id = ? AND status <> 'resolved'
      RETURNING id, type, channel, priority, title, body, conversation_id, status,
        created_at, read_at, resolved_at, metadata
    `).bind(now, now, adminUserId, notificationId).first();
    return mapNotification(row);
  }
}
