-- MAISON JB Admin PWA notifications and Web Push device subscriptions.
-- This migration is intentionally additive and does not activate external delivery.
BEGIN;

CREATE TABLE IF NOT EXISTS admin_push_subscriptions (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  expiration_time TIMESTAMPTZ,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT admin_push_endpoint_length_check CHECK (length(endpoint) BETWEEN 20 AND 2048),
  CONSTRAINT admin_push_p256dh_length_check CHECK (length(p256dh) BETWEEN 80 AND 100),
  CONSTRAINT admin_push_auth_length_check CHECK (length(auth_secret) BETWEEN 16 AND 100)
);

CREATE INDEX IF NOT EXISTS idx_admin_push_subscriptions_user_active
  ON admin_push_subscriptions(admin_user_id, last_seen_at DESC)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS admin_notifications (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'advisor_requested', 'manual_handoff', 'complaint', 'payment_proof',
    'order_followup', 'bot_escalation', 'system_test'
  )),
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger', 'admin')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 240),
  conversation_id TEXT,
  source_event_id TEXT,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'resolved')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_notifications_source_event_once
  ON admin_notifications(admin_user_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_notifications_user_status_created
  ON admin_notifications(admin_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_conversation
  ON admin_notifications(conversation_id, created_at DESC)
  WHERE conversation_id IS NOT NULL;

COMMIT;
