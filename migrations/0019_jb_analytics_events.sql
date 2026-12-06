-- JB Analytics G1–G3: first-party, privacy-minimized aggregate event storage.
-- Review and apply manually to Neon only after the owner approves the migration.

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL CHECK (length(session_id) BETWEEN 36 AND 64),
  event_type TEXT NOT NULL CHECK (
    event_type IN ('page_view', 'product_view', 'product_click', 'cart_add', 'whatsapp_click')
  ),
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  page_path TEXT NOT NULL DEFAULT '/' CHECK (length(page_path) BETWEEN 1 AND 300),
  traffic_source TEXT NOT NULL CHECK (
    traffic_source IN ('direct', 'internal', 'search', 'social', 'whatsapp', 'campaign', 'referral')
  ),
  device_type TEXT NOT NULL CHECK (device_type IN ('mobile', 'tablet', 'desktop', 'unknown')),
  country_code TEXT CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  region TEXT,
  city TEXT,
  contact_channel TEXT CHECK (contact_channel IS NULL OR contact_channel IN ('Claro', 'Tigo', 'Otro')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created
  ON analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type_created
  ON analytics_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session_created
  ON analytics_events(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_product_created
  ON analytics_events(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_source_created
  ON analytics_events(traffic_source, created_at DESC);
