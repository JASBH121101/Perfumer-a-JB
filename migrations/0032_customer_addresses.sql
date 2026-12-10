-- Block 11 — saved customer delivery addresses.
-- Versioned only. Validate on a separate Neon development branch before any manual rollout.
-- This migration is intentionally not applied by code or CI.
CREATE TABLE IF NOT EXISTS customer_addresses (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(btrim(label)) BETWEEN 2 AND 60),
  department TEXT NOT NULL CHECK (char_length(btrim(department)) BETWEEN 2 AND 80),
  municipality TEXT NOT NULL CHECK (char_length(btrim(municipality)) BETWEEN 2 AND 80),
  neighborhood TEXT NOT NULL DEFAULT '' CHECK (char_length(neighborhood) <= 100),
  residential TEXT NOT NULL DEFAULT '' CHECK (char_length(residential) <= 100),
  address_line TEXT NOT NULL CHECK (char_length(btrim(address_line)) BETWEEN 3 AND 300),
  references_text TEXT NOT NULL DEFAULT '' CHECK (char_length(references_text) <= 300),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer
  ON customer_addresses(customer_id, is_default DESC, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_addresses_one_default
  ON customer_addresses(customer_id) WHERE is_default = TRUE;
