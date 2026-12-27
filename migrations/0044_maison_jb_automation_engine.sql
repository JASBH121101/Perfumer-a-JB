-- MAISON JB Automation Engine: isolated conversation automation foundation.
-- Apply only after review and backup. No provider tokens or secrets are stored here.

CREATE TABLE IF NOT EXISTS automation_channel_connections (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  external_account_id TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  connection_status TEXT NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('pending', 'connected', 'disabled', 'error')),
  is_active SMALLINT NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(channel, external_account_id)
);

CREATE TABLE IF NOT EXISTS automation_flows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  trigger_type TEXT NOT NULL DEFAULT 'message_received',
  is_active SMALLINT NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  graph_json TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_automation_flows_created_by
  ON automation_flows(created_by);

CREATE TABLE IF NOT EXISTS automation_rules (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT CHECK (channel IN ('whatsapp', 'messenger', 'all')),
  intent TEXT NOT NULL DEFAULT 'any',
  keywords_any_json TEXT NOT NULL DEFAULT '[]',
  keywords_all_json TEXT NOT NULL DEFAULT '[]',
  action TEXT NOT NULL CHECK (action IN ('reply', 'handoff')),
  response_template TEXT NOT NULL DEFAULT '',
  requires_human SMALLINT NOT NULL DEFAULT 0 CHECK (requires_human IN (0, 1)),
  priority INTEGER NOT NULL DEFAULT 100,
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_automation_rules_active_priority
  ON automation_rules(is_active, priority, channel);

CREATE TABLE IF NOT EXISTS automation_conversations (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  external_contact_id TEXT NOT NULL,
  contact_name TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'automatic' CHECK (mode IN ('automatic', 'manual')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'waiting_human', 'closed')),
  assigned_admin_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  last_customer_message_at TEXT,
  service_window_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(channel, external_contact_id)
);
CREATE INDEX IF NOT EXISTS idx_automation_conversations_status
  ON automation_conversations(status, mode, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_conversations_assigned_admin
  ON automation_conversations(assigned_admin_id);

CREATE TABLE IF NOT EXISTS automation_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES automation_conversations(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound', 'internal')),
  external_message_id TEXT,
  content TEXT NOT NULL DEFAULT '',
  message_type TEXT NOT NULL DEFAULT 'text',
  delivery_status TEXT NOT NULL DEFAULT 'received' CHECK (delivery_status IN ('received', 'queued', 'sent', 'delivered', 'read', 'failed', 'pending_approval')),
  intent TEXT,
  rule_id TEXT REFERENCES automation_rules(id) ON DELETE SET NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_automation_messages_provider_id
  ON automation_messages(channel, external_message_id)
  WHERE external_message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_automation_messages_conversation
  ON automation_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_automation_messages_rule
  ON automation_messages(rule_id);

CREATE TABLE IF NOT EXISTS automation_webhook_events (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  provider_event_id TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received', 'processing', 'processed', 'failed', 'ignored')),
  received_at TEXT NOT NULL,
  processed_at TEXT,
  UNIQUE(channel, provider_event_id)
);

CREATE TABLE IF NOT EXISTS automation_outbox (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES automation_conversations(id) ON DELETE CASCADE,
  message_id TEXT REFERENCES automation_messages(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  recipient_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_automation_outbox_due
  ON automation_outbox(status, next_attempt_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_automation_outbox_message_once
  ON automation_outbox(message_id)
  WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_automation_outbox_conversation
  ON automation_outbox(conversation_id);

CREATE TABLE IF NOT EXISTS automation_flow_runs (
  id TEXT PRIMARY KEY,
  flow_id TEXT NOT NULL REFERENCES automation_flows(id) ON DELETE CASCADE,
  conversation_id TEXT REFERENCES automation_conversations(id) ON DELETE SET NULL,
  trigger_message_id TEXT REFERENCES automation_messages(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'waiting', 'completed', 'failed', 'cancelled')),
  current_node_id TEXT,
  execution_state_json TEXT NOT NULL DEFAULT '{}',
  started_at TEXT NOT NULL,
  finished_at TEXT,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS idx_automation_flow_runs_status
  ON automation_flow_runs(status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_flow_runs_flow
  ON automation_flow_runs(flow_id);
CREATE INDEX IF NOT EXISTS idx_automation_flow_runs_conversation
  ON automation_flow_runs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_automation_flow_runs_trigger_message
  ON automation_flow_runs(trigger_message_id);

-- Privacy-safe bridge between automation handoffs and the Admin notification
-- dispatcher. No customer name, phone number, message text or provider token
-- is copied into this table.
CREATE TABLE IF NOT EXISTS automation_admin_alert_events (
  id TEXT PRIMARY KEY,
  webhook_event_id TEXT NOT NULL UNIQUE REFERENCES automation_webhook_events(id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES automation_conversations(id) ON DELETE CASCADE,
  message_id TEXT REFERENCES automation_messages(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'messenger')),
  alert_type TEXT NOT NULL CHECK (alert_type IN ('advisor_requested', 'complaint', 'payment_proof', 'bot_escalation')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'critical')),
  reason TEXT NOT NULL DEFAULT '',
  dispatch_status TEXT NOT NULL DEFAULT 'pending' CHECK (dispatch_status IN ('pending', 'processing', 'dispatched', 'failed', 'dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TEXT NOT NULL,
  lease_expires_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  dispatched_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_automation_admin_alert_events_pending
  ON automation_admin_alert_events(dispatch_status, next_attempt_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_admin_alert_events_conversation
  ON automation_admin_alert_events(conversation_id);
CREATE INDEX IF NOT EXISTS idx_automation_admin_alert_events_message
  ON automation_admin_alert_events(message_id);
