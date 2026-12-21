-- Add a persisted, two-level catalog category hierarchy.
-- Existing rows remain root categories (parent_category_id = NULL).
-- Products keep their existing catalog_category_id assignments.
BEGIN;

ALTER TABLE catalog_categories
  ADD COLUMN IF NOT EXISTS parent_category_id TEXT
  REFERENCES catalog_categories(id) ON DELETE SET NULL;

ALTER TABLE catalog_categories
  DROP CONSTRAINT IF EXISTS catalog_categories_parent_not_self_check;

ALTER TABLE catalog_categories
  ADD CONSTRAINT catalog_categories_parent_not_self_check
  CHECK (parent_category_id IS NULL OR parent_category_id <> id);

CREATE INDEX IF NOT EXISTS idx_catalog_categories_parent_active_sort
  ON catalog_categories(parent_category_id, is_active, sort_order);

CREATE OR REPLACE FUNCTION enforce_catalog_category_hierarchy_depth()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  selected_parent_parent_id TEXT;
BEGIN
  IF NEW.parent_category_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT parent_category_id
    INTO selected_parent_parent_id
    FROM catalog_categories
    WHERE id = NEW.parent_category_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent category does not exist';
  END IF;

  IF selected_parent_parent_id IS NOT NULL THEN
    RAISE EXCEPTION 'Only one subcategory level is allowed';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM catalog_categories child
      WHERE child.parent_category_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'A category with subcategories cannot become a subcategory';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_catalog_category_hierarchy_depth ON catalog_categories;

CREATE TRIGGER trg_catalog_category_hierarchy_depth
  BEFORE INSERT OR UPDATE ON catalog_categories
  FOR EACH ROW
  EXECUTE FUNCTION enforce_catalog_category_hierarchy_depth();

COMMIT;
