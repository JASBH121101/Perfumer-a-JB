-- MAISON JB Fase 3: commercial fragrance line, additive and legacy-safe.
-- Existing products remain unassigned (NULL); no automatic classification is performed.
BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS commercial_line_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_commercial_line_id_check'
      AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products
      ADD CONSTRAINT products_commercial_line_id_check
      CHECK (
        commercial_line_id IS NULL
        OR commercial_line_id IN ('essences-privees', 'maison-jb-signature', 'fragancias')
      );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_products_commercial_line_public
  ON products (commercial_line_id, status, is_featured DESC, sort_order)
  WHERE commercial_line_id IS NOT NULL;

COMMIT;
