-- Inventory movement integrity fixes for procurement and historical coverage.
-- This migration is manual: review before applying to Neon.

ALTER TABLE inventory_stock_movements
  DROP CONSTRAINT IF EXISTS inventory_stock_movements_movement_type_check;

ALTER TABLE inventory_stock_movements
  ADD CONSTRAINT inventory_stock_movements_movement_type_check
  CHECK (movement_type IN (
    'initial', 'adjustment', 'sale', 'sale_reversal', 'product_removed', 'purchase'
  ));

-- The original backfill used product.updated_at, which can predate the moment
-- movement tracking was enabled. Reset those opening snapshots to this migration's
-- execution time so turnover never assumes movement history that was not recorded.
-- Update the reason as a one-time marker to keep the migration safely repeatable.
UPDATE inventory_stock_movements
SET created_at = CURRENT_TIMESTAMP::text,
    reason = 'Saldo inicial al habilitar el historial de inventario (fecha de inicio corregida)'
WHERE id LIKE 'stock-backfill-%'
  AND movement_type = 'initial'
  AND reason = 'Saldo inicial al habilitar el historial de inventario';
