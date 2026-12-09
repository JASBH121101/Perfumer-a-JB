-- Tienda JB — configurable after-sales terms.
-- Versioned only; review and apply manually in an isolated development database.
-- Do not apply automatically to Neon.

CREATE TABLE IF NOT EXISTS storefront_after_sales_policy (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  return_window_days INTEGER CHECK (return_window_days IS NULL OR return_window_days BETWEEN 1 AND 365),
  return_terms TEXT NOT NULL DEFAULT '' CHECK (char_length(return_terms) <= 1500),
  exchange_window_days INTEGER CHECK (exchange_window_days IS NULL OR exchange_window_days BETWEEN 1 AND 365),
  exchange_terms TEXT NOT NULL DEFAULT '' CHECK (char_length(exchange_terms) <= 1500),
  warranty_window_days INTEGER CHECK (warranty_window_days IS NULL OR warranty_window_days BETWEEN 1 AND 365),
  warranty_terms TEXT NOT NULL DEFAULT '' CHECK (char_length(warranty_terms) <= 1500),
  contact_instructions TEXT NOT NULL DEFAULT '' CHECK (char_length(contact_instructions) <= 500),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL
);

INSERT INTO storefront_after_sales_policy (id, is_published, updated_at)
VALUES (1, FALSE, NOW())
ON CONFLICT (id) DO NOTHING;
