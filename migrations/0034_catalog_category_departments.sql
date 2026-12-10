-- MAISON JB Block 15: separate commercial department from technical product template.
-- Legacy fragrance categories map to BEAUTY; general/custom categories remain unassigned.
ALTER TABLE catalog_categories
  ADD COLUMN IF NOT EXISTS department_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'catalog_categories_department_id_check'
      AND conrelid = 'catalog_categories'::regclass
  ) THEN
    ALTER TABLE catalog_categories
      ADD CONSTRAINT catalog_categories_department_id_check
      CHECK (department_id IS NULL OR department_id IN ('beauty', 'fashion', 'lifestyle'));
  END IF;
END;
$$;

UPDATE catalog_categories
SET department_id = 'beauty'
WHERE department_id IS NULL
  AND template_id IN ('perfumes', 'body-mist', 'sets', 'decants');

CREATE INDEX IF NOT EXISTS idx_catalog_categories_department_active_sort
  ON catalog_categories(department_id, is_active, sort_order);
