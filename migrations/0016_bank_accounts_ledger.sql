-- MAISON JB — bank accounts and append-only bank movement ledger.
-- Account numbers are intentionally not stored. Use a human-readable label (e.g. "Cuenta principal").
-- Existing payment rows remain unchanged; new bank links are optional for backward compatibility.

CREATE TABLE IF NOT EXISTS bank_accounts (
  id TEXT PRIMARY KEY,
  bank_name TEXT NOT NULL CHECK (length(btrim(bank_name)) BETWEEN 2 AND 80),
  holder_name TEXT NOT NULL CHECK (length(btrim(holder_name)) BETWEEN 2 AND 120),
  account_label TEXT NOT NULL DEFAULT '' CHECK (length(account_label) <= 80),
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON DELETE RESTRICT,
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 300),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_currency_active
  ON bank_accounts (currency_code, is_active, bank_name);

CREATE TABLE IF NOT EXISTS bank_account_movements (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'opening_balance', 'manual_adjustment', 'sale_payment',
    'purchase_payment', 'transfer', 'bank_fee', 'other'
  )),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON DELETE RESTRICT,
  source_type TEXT NOT NULL CHECK (source_type IN (
    'opening_balance', 'manual', 'sale_payment', 'purchase_payment', 'transfer'
  )),
  source_id TEXT,
  transfer_id TEXT,
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  CHECK (
    (movement_type = 'opening_balance' AND direction = 'inflow' AND source_type = 'opening_balance')
    OR movement_type <> 'opening_balance'
  )
);

CREATE INDEX IF NOT EXISTS idx_bank_account_movements_account_date
  ON bank_account_movements (account_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bank_account_movements_currency_date
  ON bank_account_movements (currency_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bank_account_movements_source
  ON bank_account_movements (source_type, source_id);

ALTER TABLE sales_order_payments
  ADD COLUMN IF NOT EXISTS bank_account_id TEXT REFERENCES bank_accounts(id) ON DELETE RESTRICT;

ALTER TABLE purchase_order_payments
  ADD COLUMN IF NOT EXISTS bank_account_id TEXT REFERENCES bank_accounts(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_sales_order_payments_bank_account
  ON sales_order_payments (bank_account_id, paid_at DESC)
  WHERE bank_account_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_purchase_order_payments_bank_account
  ON purchase_order_payments (bank_account_id, paid_at DESC)
  WHERE bank_account_id IS NOT NULL;
