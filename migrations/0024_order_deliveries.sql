-- Tienda JB — configurable delivery coverage, quote snapshots and safe public tracking.
-- Manual migration: validate in an isolated development database first.
-- Never apply automatically to the production Neon database.

CREATE TABLE IF NOT EXISTS delivery_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 80),
  coverage_json JSONB NOT NULL CHECK (
    jsonb_typeof(coverage_json) = 'array' AND jsonb_array_length(coverage_json) BETWEEN 1 AND 40
  ),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS delivery_zone_rates (
  zone_id TEXT NOT NULL REFERENCES delivery_zones(id) ON DELETE RESTRICT,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (zone_id, currency_code)
);

CREATE TABLE IF NOT EXISTS delivery_carriers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 100),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  estimated_min_days SMALLINT,
  estimated_max_days SMALLINT,
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (
    (estimated_min_days IS NULL AND estimated_max_days IS NULL) OR
    (estimated_min_days BETWEEN 0 AND 90 AND estimated_max_days BETWEEN estimated_min_days AND 90)
  )
);

CREATE TABLE IF NOT EXISTS order_deliveries (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  tracking_reference TEXT NOT NULL UNIQUE CHECK (tracking_reference ~ '^[A-F0-9]{32}$'),
  delivery_method TEXT NOT NULL CHECK (delivery_method IN ('delivery', 'pickup')),
  destination_area TEXT NOT NULL CHECK (char_length(destination_area) BETWEEN 2 AND 100),
  zone_id TEXT REFERENCES delivery_zones(id) ON DELETE SET NULL,
  zone_name_snapshot TEXT NOT NULL CHECK (char_length(zone_name_snapshot) BETWEEN 2 AND 100),
  carrier_id TEXT REFERENCES delivery_carriers(id) ON DELETE SET NULL,
  carrier_name_snapshot TEXT,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  quoted_fee_minor BIGINT NOT NULL CHECK (quoted_fee_minor >= 0),
  estimated_min_days SMALLINT,
  estimated_max_days SMALLINT,
  manual_quote BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL CHECK (status IN (
    'quoted', 'assigned', 'preparing', 'dispatched', 'attempt_failed',
    'return_pending', 'delivered', 'returned', 'cancelled'
  )),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  CHECK (
    (estimated_min_days IS NULL AND estimated_max_days IS NULL) OR
    (estimated_min_days BETWEEN 0 AND 90 AND estimated_max_days BETWEEN estimated_min_days AND 90)
  ),
  CHECK ((carrier_id IS NULL AND carrier_name_snapshot IS NULL) OR carrier_name_snapshot IS NOT NULL),
  CHECK ((status <> 'dispatched' AND status <> 'delivered') OR dispatched_at IS NOT NULL),
  CHECK (status <> 'delivered' OR delivered_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS delivery_events (
  id TEXT PRIMARY KEY,
  delivery_id TEXT NOT NULL REFERENCES order_deliveries(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'quoted', 'assigned', 'preparing', 'dispatched', 'attempt_failed',
    'return_pending', 'delivered', 'returned', 'cancelled'
  )),
  from_status TEXT CHECK (from_status IS NULL OR from_status IN (
    'quoted', 'assigned', 'preparing', 'dispatched', 'attempt_failed',
    'return_pending', 'delivered', 'returned', 'cancelled'
  )),
  to_status TEXT NOT NULL CHECK (to_status IN (
    'quoted', 'assigned', 'preparing', 'dispatched', 'attempt_failed',
    'return_pending', 'delivered', 'returned', 'cancelled'
  )),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'system')),
  actor_id TEXT,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  public_message TEXT NOT NULL DEFAULT '' CHECK (char_length(public_message) <= 240),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (delivery_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_delivery_zones_active_name
  ON delivery_zones(active, name);
CREATE INDEX IF NOT EXISTS idx_delivery_carriers_active_name
  ON delivery_carriers(active, name);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_status_updated
  ON order_deliveries(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_tracking_reference
  ON order_deliveries(tracking_reference);
CREATE INDEX IF NOT EXISTS idx_delivery_events_public_sequence
  ON delivery_events(delivery_id, is_public, sequence);
-- Supporting indexes for currency and logistics-zone/carrier foreign-key lookups.
CREATE INDEX IF NOT EXISTS idx_delivery_zone_rates_currency
  ON delivery_zone_rates(currency_code);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_zone
  ON order_deliveries(zone_id);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_carrier
  ON order_deliveries(carrier_id);
CREATE INDEX IF NOT EXISTS idx_order_deliveries_currency
  ON order_deliveries(currency_code);
-- Currency FK support for the public-order and reservation records used by delivery lookups.
CREATE INDEX IF NOT EXISTS idx_public_orders_currency
  ON public_orders(currency_code);
CREATE INDEX IF NOT EXISTS idx_public_order_items_currency
  ON public_order_items(currency_code);
-- Explicit unique FK index: one delivery record belongs to one public order.
-- These additive indexes are part of this migration and are not applied to production here.

CREATE UNIQUE INDEX IF NOT EXISTS idx_order_deliveries_order_unique
  ON order_deliveries(order_id);
