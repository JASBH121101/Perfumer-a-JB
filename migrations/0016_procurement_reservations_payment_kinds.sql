-- Perfumería JB — supplier reservations and payment purposes.
-- Manual migration: review and apply to Neon only after explicit approval.
-- Existing purchases remain received; existing payments are classified as additional installments.
ALTER TABLE purchase_orders
  DROP CONSTRAINT IF EXISTS purchase_orders_status_check;

ALTER TABLE purchase_orders
  ADD CONSTRAINT purchase_orders_status_check
  CHECK (status IN ('reserved', 'received'));

ALTER TABLE purchase_order_payments
  ADD COLUMN IF NOT EXISTS payment_kind TEXT NOT NULL DEFAULT 'installment';

ALTER TABLE purchase_order_payments
  DROP CONSTRAINT IF EXISTS purchase_order_payments_payment_kind_check;

ALTER TABLE purchase_order_payments
  ADD CONSTRAINT purchase_order_payments_payment_kind_check
  CHECK (payment_kind IN ('reservation', 'pickup', 'installment'));
