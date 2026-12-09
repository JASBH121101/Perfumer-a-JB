-- Tienda JB — manual payment ledger, reconciliation and printable receipt references.
-- Validate against an isolated development database before any production migration.
-- Never apply automatically to Neon.

CREATE TABLE IF NOT EXISTS public_order_payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  receipt_reference TEXT NOT NULL UNIQUE
    CHECK (receipt_reference ~ '^JB-PAY-[0-9]{8}-[A-Z0-9]{8,12}$'),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('transfer', 'cash', 'cash_on_delivery')),
  external_reference TEXT CHECK (external_reference IS NULL OR char_length(external_reference) <= 120),
  note TEXT CHECK (note IS NULL OR char_length(note) <= 500),
  received_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'voided')),
  voided_at TIMESTAMPTZ,
  void_reason TEXT CHECK (void_reason IS NULL OR char_length(void_reason) BETWEEN 3 AND 500),
  voided_by TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  CHECK (
    (status = 'received' AND voided_at IS NULL AND void_reason IS NULL AND voided_by IS NULL) OR
    (status = 'voided' AND voided_at IS NOT NULL AND void_reason IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public_order_payment_events (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES public_order_payments(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK (sequence >= 1),
  event_type TEXT NOT NULL CHECK (event_type IN ('received', 'voided')),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('admin', 'system')),
  actor_id TEXT,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (payment_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_public_order_payments_order_date
  ON public_order_payments(order_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_public_order_payments_reconciliation
  ON public_order_payments(received_at, currency_code, payment_method)
  WHERE status = 'received';
CREATE INDEX IF NOT EXISTS idx_public_order_payment_events_order
  ON public_order_payment_events(order_id, created_at DESC);

-- Explicit supporting index for the referenced currency key used by reconciliation.
CREATE INDEX IF NOT EXISTS idx_public_order_payments_currency
  ON public_order_payments(currency_code);
