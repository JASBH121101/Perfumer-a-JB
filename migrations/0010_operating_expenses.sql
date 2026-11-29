-- Perfumería JB — independent operating-expense ledger.
-- Review and apply manually to Neon only after QA and explicit approval.
CREATE TABLE IF NOT EXISTS operating_expenses (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 160),
  category TEXT NOT NULL CHECK (category IN (
    'delivery', 'marketing', 'rent', 'utilities', 'supplies',
    'packaging', 'fees', 'transport', 'taxes', 'other'
  )),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  expense_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_operating_expenses_date_currency
  ON operating_expenses (expense_date DESC, currency_code);
CREATE INDEX IF NOT EXISTS idx_operating_expenses_category_date
  ON operating_expenses (category, expense_date DESC);
