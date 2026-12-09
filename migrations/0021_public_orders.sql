-- Public purchase-request domain for Tienda JB.
-- Review and apply manually in a development database first. Never run automatically against Neon.
CREATE TABLE IF NOT EXISTS public_orders (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN (
    'received', 'reviewing', 'awaiting_customer_acceptance', 'accepted',
    'preparing', 'in_transit', 'delivered', 'completed', 'cancelled', 'rejected'
  )),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  subtotal_minor BIGINT NOT NULL CHECK (subtotal_minor >= 0),
  total_minor BIGINT NOT NULL CHECK (total_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK (total_minor = subtotal_minor)
);

CREATE TABLE IF NOT EXISTS public_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL CHECK (char_length(product_name_snapshot) BETWEEN 1 AND 180),
  category_id_snapshot TEXT,
  sku_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  unit_price_minor BIGINT NOT NULL CHECK (unit_price_minor >= 0),
  line_total_minor BIGINT NOT NULL CHECK (line_total_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL,
  CHECK (line_total_minor = unit_price_minor * quantity)
);

CREATE TABLE IF NOT EXISTS public_order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  from_status TEXT CHECK (from_status IS NULL OR from_status IN (
    'received', 'reviewing', 'awaiting_customer_acceptance', 'accepted',
    'preparing', 'in_transit', 'delivered', 'completed', 'cancelled', 'rejected'
  )),
  to_status TEXT NOT NULL CHECK (to_status IN (
    'received', 'reviewing', 'awaiting_customer_acceptance', 'accepted',
    'preparing', 'in_transit', 'delivered', 'completed', 'cancelled', 'rejected'
  )),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('customer', 'admin', 'system')),
  actor_id TEXT,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (order_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_public_orders_status_created
  ON public_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_order_items_order
  ON public_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_public_order_items_product
  ON public_order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_public_order_events_order_sequence
  ON public_order_events(order_id, sequence);
