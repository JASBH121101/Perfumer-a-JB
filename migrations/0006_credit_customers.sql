-- Perfumería JB — customer directory for credit-account groundwork.
-- Apply before enabling the customer module in a deployed environment.
-- This migration creates customer profiles only; no credit sales or balances are written here.
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_active SMALLINT NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_customers_active_name
  ON customers (is_active DESC, lower(full_name), id);
CREATE INDEX IF NOT EXISTS idx_customers_phone
  ON customers (phone)
  WHERE phone <> '';
