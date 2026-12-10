-- Tienda JB — checkpoint master v1.0: customer sales accept transfer, cash and cash on delivery.
-- Preserve legacy payment codes for already recorded historical rows; the application allowlist
-- prevents new sales/credit collections from creating card/other payments.
-- Manual migration: review on an isolated Neon development branch first. Never apply automatically.

ALTER TABLE sales_order_payments
  DROP CONSTRAINT IF EXISTS sales_order_payments_payment_method_check;

ALTER TABLE sales_order_payments
  ADD CONSTRAINT sales_order_payments_payment_method_check
  CHECK (payment_method IN ('transfer', 'cash', 'cash_on_delivery', 'card', 'other'));

-- card/other remain accepted by the storage constraint only for legacy historical ledger rows.
