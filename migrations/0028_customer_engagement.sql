-- Block 11 — customer accounts, verified reviews, favorites and promotions.
-- Versioned only: review and apply on an isolated Neon development branch before production.
CREATE TABLE IF NOT EXISTS customer_accounts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT customer_accounts_email_normalized CHECK (email = lower(btrim(email))),
  CONSTRAINT customer_accounts_email_length CHECK (char_length(email) BETWEEN 5 AND 160),
  CONSTRAINT customer_accounts_password_hash_length CHECK (char_length(password_hash) BETWEEN 30 AND 512)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_email
  ON customer_accounts (lower(email));
CREATE INDEX IF NOT EXISTS idx_customer_accounts_active
  ON customer_accounts (is_active, customer_id);

CREATE TABLE IF NOT EXISTS customer_favorites (
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (customer_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_customer_favorites_product
  ON customer_favorites (product_id, created_at DESC);

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  public_order_id TEXT REFERENCES public_orders(id) ON DELETE RESTRICT,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '' CHECK (char_length(title) <= 120),
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 10 AND 1500),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  moderation_note TEXT NOT NULL DEFAULT '' CHECK (char_length(moderation_note) <= 500),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CHECK ((status = 'pending' AND moderated_at IS NULL) OR status <> 'pending')
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_reviews_verified_purchase
  ON product_reviews (customer_id, product_id, public_order_id)
  WHERE public_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_product_reviews_public_rating
  ON product_reviews (product_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_reviews_moderation
  ON product_reviews (status, created_at ASC);

CREATE TABLE IF NOT EXISTS promotions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_basis_points INTEGER CHECK (discount_basis_points IS NULL OR discount_basis_points BETWEEN 1 AND 9000),
  discount_amount_minor BIGINT CHECK (discount_amount_minor IS NULL OR discount_amount_minor > 0),
  currency_code TEXT REFERENCES currencies(code),
  minimum_subtotal_minor BIGINT NOT NULL DEFAULT 0 CHECK (minimum_subtotal_minor >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit BETWEEN 1 AND 1000000),
  per_customer_limit INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit BETWEEN 1 AND 1000),
  usage_count INTEGER NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  product_ids JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(product_ids) = 'array'),
  category_ids JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(category_ids) = 'array'),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT promotions_code_normalized CHECK (code = upper(btrim(code))),
  CONSTRAINT promotions_discount_shape CHECK (
    (discount_type = 'percentage' AND discount_basis_points IS NOT NULL
      AND discount_amount_minor IS NULL AND currency_code IS NULL)
    OR
    (discount_type = 'fixed' AND discount_amount_minor IS NOT NULL
      AND discount_basis_points IS NULL AND currency_code IS NOT NULL)
  ),
  CONSTRAINT promotions_valid_window CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_promotions_code
  ON promotions (upper(code));
CREATE INDEX IF NOT EXISTS idx_promotions_active_window
  ON promotions (is_active, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS promotion_redemptions (
  id TEXT PRIMARY KEY,
  promotion_id TEXT NOT NULL REFERENCES promotions(id) ON DELETE RESTRICT,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  public_order_id TEXT NOT NULL REFERENCES public_orders(id) ON DELETE RESTRICT,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  discount_minor BIGINT NOT NULL CHECK (discount_minor >= 0),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_promotion_customer
  ON promotion_redemptions (promotion_id, customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS customer_sessions (
 token_hash TEXT PRIMARY KEY,
 customer_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
 expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL,
 last_seen_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_expiry ON customer_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_customer_sessions_account ON customer_sessions(customer_id);

-- Supporting indexes for foreign-key lookups and retention/moderation joins.
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_accounts_customer_unique
  ON customer_accounts(customer_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_public_order
  ON product_reviews(public_order_id);
CREATE INDEX IF NOT EXISTS idx_promotions_currency
  ON promotions(currency_code);
CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_customer
  ON promotion_redemptions(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_promotion_redemptions_public_order_unique
  ON promotion_redemptions(public_order_id);
CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_currency
  ON promotion_redemptions(currency_code);
