-- MAISON JB — bank accounts and append-only bank movement ledger.
-- This schema intentionally stores no full bank account number. account_number_last4 is
-- retained as a legacy optional field for compatibility and is always written as empty.
-- Existing balances and payment rows are preserved; historical payments are not backfilled.

CREATE TABLE IF NOT EXISTS bank_accounts (
  id TEXT PRIMARY KEY,
  bank_name TEXT NOT NULL CHECK (length(btrim(bank_name)) BETWEEN 2 AND 80),
  account_holder TEXT NOT NULL CHECK (length(btrim(account_holder)) BETWEEN 2 AND 120),
  account_label TEXT NOT NULL DEFAULT '' CHECK (length(account_label) <= 80),
  account_number_last4 TEXT NOT NULL DEFAULT '' CHECK (account_number_last4 = '' OR account_number_last4 ~ '^[0-9]{4}$'),
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON DELETE RESTRICT,
  opening_balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (opening_balance_minor >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_active_currency
  ON bank_accounts (is_active, currency_code);

CREATE TABLE IF NOT EXISTS bank_account_movements (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'opening_balance', 'deposit', 'withdrawal', 'transfer_in', 'transfer_out',
    'sale_payment', 'purchase_payment', 'adjustment'
  )),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code TEXT NOT NULL REFERENCES currencies(code) ON DELETE RESTRICT,
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  reference_type TEXT,
  reference_id TEXT,
  transfer_group_id TEXT,
  actor_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((reference_type IS NULL) = (reference_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_bank_movements_account_date
  ON bank_account_movements (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bank_movements_reference
  ON bank_account_movements (reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_bank_movements_transfer
  ON bank_account_movements (transfer_group_id) WHERE transfer_group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_bank_movements_payment_reference
  ON bank_account_movements (reference_type, reference_id)
  WHERE reference_type IN ('sale_payment', 'purchase_payment');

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
