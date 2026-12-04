-- Perfumería JB — allow products to be saved without public publication.
-- Apply after 0017_procurement_receipt_date.sql.
-- This migration only changes the accepted status values; it does not update product rows.
ALTER TABLE products
  DROP CONSTRAINT IF EXISTS products_status_check;

ALTER TABLE products
  ADD CONSTRAINT products_status_check
  CHECK (status IN ('draft', 'published', 'inactive'));
