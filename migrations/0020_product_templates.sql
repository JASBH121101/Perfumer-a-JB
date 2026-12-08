-- Tienda JB — extensible product templates.
-- This migration is intentionally additive; applying it to Neon requires a separately approved release step.
BEGIN;

CREATE TABLE IF NOT EXISTS product_templates (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9-]{1,79}$'),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version BETWEEN 1 AND 100000),
  product_types_json TEXT NOT NULL CHECK (jsonb_typeof(product_types_json::jsonb) = 'array'),
  groups_json TEXT NOT NULL CHECK (jsonb_typeof(groups_json::jsonb) = 'array'),
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_system SMALLINT NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Retain the four historical fragrance templates as system-owned definitions.
INSERT INTO product_templates (id, name, version, product_types_json, groups_json, is_active, is_system)
VALUES
  ('perfumes', 'Perfumes', 1, '["perfume","traditional_attar","concentrated_perfume_oil","attar_labelled_perfume_oil","attar_oil","travel_spray","manufacturer_sample"]', '[]', 1, 1),
  ('body-mist', 'Body mist', 1, '["body_mist","body_spray"]', '[]', 1, 1),
  ('sets', 'Sets', 1, '["perfume_set"]', '[]', 1, 1),
  ('decants', 'Decants', 1, '["decant"]', '[]', 1, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO product_templates (id, name, version, product_types_json, groups_json, is_active, is_system)
VALUES (
  'general-products',
  'Producto general',
  1,
  '["physical_product","clothing","cosmetic","accessory","electronics","home_goods","footwear"]',
  '[{"id":"general-details","name":"Detalles del producto","fields":[{"key":"brand","label":"Marca","type":"text","searchable":true},{"key":"model","label":"Modelo","type":"text","searchable":true},{"key":"condition","label":"Condición","type":"select","options":["Nuevo","Usado","Reacondicionado"],"searchable":true},{"key":"color","label":"Color","type":"text","searchable":true},{"key":"size","label":"Talla / tamaño","type":"text","searchable":true},{"key":"material","label":"Material","type":"text","searchable":true},{"key":"dimensions","label":"Dimensiones","type":"text"},{"key":"weight","label":"Peso","type":"number","minimum":0,"exclusiveMinimum":true,"unitCode":"kg"},{"key":"capacity","label":"Capacidad / contenido","type":"text"},{"key":"warrantyMonths","label":"Garantía (meses)","type":"number","minimum":0},{"key":"manufacturerCountry","label":"País de fabricación","type":"text"},{"key":"details","label":"Detalles adicionales","type":"textarea","width":"full"}]}]',
  1,
  1
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_template_category_id_check;
ALTER TABLE products
  ADD CONSTRAINT products_template_category_id_format_check
  CHECK (template_category_id ~ '^[a-z][a-z0-9-]{1,79}$');

ALTER TABLE catalog_categories
  ADD COLUMN IF NOT EXISTS template_id TEXT REFERENCES product_templates(id) ON UPDATE CASCADE ON DELETE SET NULL;

UPDATE catalog_categories
SET template_id = CASE
  WHEN slug IN ('perfumes', 'body-mist', 'sets', 'decants') THEN slug
  WHEN translate(lower(name), 'áéíóúüñ', 'aeiouun') ~ 'body[ -]?mist|bruma corporal|body[ -]?spray' THEN 'body-mist'
  WHEN translate(lower(name), 'áéíóúüñ', 'aeiouun') ~ '\msets?\M|estuches?' THEN 'sets'
  WHEN translate(lower(name), 'áéíóúüñ', 'aeiouun') ~ 'decants?|muestras fraccionadas?' THEN 'decants'
  ELSE 'perfumes'
END
WHERE template_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_catalog_categories_template_id ON catalog_categories(template_id);

ALTER TABLE catalog_categories
  ALTER COLUMN template_id SET DEFAULT 'general-products',
  ALTER COLUMN template_id SET NOT NULL;

ALTER TABLE products
  ADD CONSTRAINT products_template_category_id_fkey
  FOREIGN KEY (template_category_id)
  REFERENCES product_templates(id)
  ON UPDATE CASCADE
  ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_product_templates_active ON product_templates(is_active, name);

COMMIT;
