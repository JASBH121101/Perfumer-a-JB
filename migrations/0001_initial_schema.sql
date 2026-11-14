-- Perfumería JB — Cloudflare D1 initial schema
-- Apply only to a new, dedicated Perfumería JB D1 database.
-- No production database is created or modified by this migration file.

-- D1 enforces foreign-key constraints by default for queries and migrations.

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(username) BETWEEN 3 AND 32),
  email TEXT UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiry ON auth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  username TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TEXT,
  last_attempt_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS catalog_categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  slug TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE IF NOT EXISTS currencies (
  code TEXT PRIMARY KEY NOT NULL CHECK (length(code) = 3 AND code GLOB '[A-Z][A-Z][A-Z]'),
  name TEXT NOT NULL,
  minor_unit INTEGER NOT NULL DEFAULT 2 CHECK (minor_unit BETWEEN 0 AND 3),
  is_enabled INTEGER NOT NULL DEFAULT 0 CHECK (is_enabled IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0)
) STRICT;

CREATE TABLE IF NOT EXISTS business_settings (
  setting_key TEXT PRIMARY KEY NOT NULL,
  setting_value TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS product_field_definitions (
  id TEXT PRIMARY KEY NOT NULL,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN ('text', 'textarea', 'number', 'select', 'multiselect', 'boolean', 'date')),
  options_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)),
  category_id TEXT,
  is_required INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0, 1)),
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  is_searchable INTEGER NOT NULL DEFAULT 0 CHECK (is_searchable IN (0, 1)),
  unit_code TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_fields_category_key
  ON product_field_definitions(COALESCE(category_id, ''), field_key);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY NOT NULL,
  sku TEXT UNIQUE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  template_category_id TEXT NOT NULL CHECK (template_category_id IN ('perfumes', 'body-mist', 'sets', 'decants')),
  catalog_category_id TEXT REFERENCES catalog_categories(id) ON DELETE SET NULL,
  product_type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  attributes_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(attributes_json)),
  images_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(images_json)),
  tags_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags_json)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS idx_products_public_listing
  ON products(status, catalog_category_id, is_featured DESC, sort_order, name);
CREATE INDEX IF NOT EXISTS idx_products_catalog_category_id
  ON products(catalog_category_id);
CREATE INDEX IF NOT EXISTS idx_products_template_category ON products(template_category_id);

CREATE TABLE IF NOT EXISTS product_prices (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON UPDATE CASCADE,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  PRIMARY KEY (product_id, currency_code)
) STRICT;
CREATE INDEX IF NOT EXISTS idx_product_prices_currency ON product_prices(currency_code);

CREATE TABLE IF NOT EXISTS business_contacts (
  id TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL,
  phone TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
  show_public INTEGER NOT NULL DEFAULT 1 CHECK (show_public IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_contacts_one_primary
  ON business_contacts(is_primary) WHERE is_primary = 1;

INSERT OR IGNORE INTO catalog_categories (id, name, slug, is_active, sort_order)
VALUES
  ('category-perfumes', 'Perfumes', 'perfumes', 1, 0),
  ('category-body-mist', 'Body mist', 'body-mist', 1, 1),
  ('category-sets', 'Sets', 'sets', 1, 2),
  ('category-decants', 'Decants', 'decants', 1, 3);

INSERT OR IGNORE INTO currencies (code, name, is_enabled, sort_order)
VALUES ('USD', 'Dólar estadounidense', 1, 0),
       ('NIO', 'Córdoba nicaragüense', 1, 1);

INSERT OR IGNORE INTO business_settings (setting_key, setting_value)
VALUES ('primaryCurrency', 'USD'),
       ('photosEnabled', 'true'),
       ('businessName', 'Perfumería JB'),
       ('locale', 'es');
