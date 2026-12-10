-- Tienda JB — atomic inventory reservations for public orders.
-- Manual migration: review and validate against an isolated Neon development branch first.
-- Never apply automatically to the production Neon database.

CREATE TABLE IF NOT EXISTS inventory_reservations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN (
    'active', 'committed', 'released', 'expired', 'return_pending', 'restocked'
  )),
  ttl_hours INTEGER CHECK (ttl_hours IS NULL OR ttl_hours BETWEEN 1 AND 168),
  extension_count SMALLINT NOT NULL DEFAULT 0 CHECK (extension_count BETWEEN 0 AND 1),
  expires_at TIMESTAMPTZ,
  committed_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  return_pending_at TIMESTAMPTZ,
  restocked_at TIMESTAMPTZ,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (expires_at IS NULL OR expires_at > created_at),
  CHECK (
    (status <> 'committed' OR committed_at IS NOT NULL) AND
    (status <> 'released' OR released_at IS NOT NULL) AND
    (status <> 'return_pending' OR return_pending_at IS NOT NULL) AND
    (status <> 'restocked' OR restocked_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS inventory_reservation_items (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES inventory_reservations(id) ON DELETE RESTRICT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name_snapshot TEXT NOT NULL CHECK (char_length(product_name_snapshot) BETWEEN 1 AND 180),
  sku_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (reservation_id, product_id)
);

CREATE TABLE IF NOT EXISTS inventory_reservation_events (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL REFERENCES inventory_reservations(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'created', 'extended', 'released', 'expired', 'committed', 'return_pending', 'restocked'
  )),
  from_status TEXT,
  to_status TEXT NOT NULL CHECK (to_status IN (
    'active', 'committed', 'released', 'expired', 'return_pending', 'restocked'
  )),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'system')),
  actor_id TEXT,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (reservation_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_inventory_reservations_status_expiry
  ON inventory_reservations(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_created
  ON inventory_reservations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_reservation_items_product
  ON inventory_reservation_items(product_id, reservation_id);
CREATE INDEX IF NOT EXISTS idx_inventory_reservation_events_sequence
  ON inventory_reservation_events(reservation_id, sequence);

-- Stock ledger entries distinguish the physical deduction from a verified return.
ALTER TABLE inventory_stock_movements
  DROP CONSTRAINT IF EXISTS inventory_stock_movements_movement_type_check;

ALTER TABLE inventory_stock_movements
  ADD CONSTRAINT inventory_stock_movements_movement_type_check
  CHECK (movement_type IN (
    'initial', 'adjustment', 'sale', 'sale_reversal', 'product_removed', 'purchase',
    'reservation_commit', 'order_return'
  ));

-- Explicit unique FK index: one reservation belongs to one public order.
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_reservations_order_unique
  ON inventory_reservations(order_id);
