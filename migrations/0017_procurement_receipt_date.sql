-- Perfumería JB — auditable physical receipt date for reserved supplier purchases.
-- Apply after migration 0016_procurement_reservations_payment_kinds.sql.
ALTER TABLE purchase_orders
  ADD COLUMN IF NOT EXISTS received_at TEXT;

-- Historical received orders do not have a separate physical receipt date.
-- Preserve the only known date rather than inventing a timestamp.
UPDATE purchase_orders
SET received_at = purchased_at
WHERE status = 'received' AND received_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_purchase_orders_status_received_at
  ON purchase_orders (status, received_at DESC);
