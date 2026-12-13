-- MAISON JB — dated partial payments for operating expenses.
-- Existing expense totals remain the accounting expense; payments track cash actually disbursed.
-- Historical records are represented as one fully paid legacy installment. Existing bank ledger
-- entries are intentionally left untouched; only new transfer payments create bank movements.
ALTER TABLE operating_expenses
  ADD COLUMN planned_payment_count smallint NOT NULL DEFAULT 1
    CHECK (planned_payment_count BETWEEN 1 AND 24);

CREATE TABLE operating_expense_payments (
  id text PRIMARY KEY,
  expense_id text NOT NULL REFERENCES operating_expenses(id) ON DELETE CASCADE,
  payment_number smallint NOT NULL CHECK (payment_number BETWEEN 1 AND 100),
  currency_code text NOT NULL REFERENCES currencies(code),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'card', 'other')),
  bank_account_id text REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  paid_at date NOT NULL,
  base_currency_code text REFERENCES currencies(code),
  base_amount_minor bigint CHECK (base_amount_minor IS NULL OR base_amount_minor >= 0),
  exchange_rate_to_base numeric(20,10) CHECK (exchange_rate_to_base IS NULL OR exchange_rate_to_base > 0),
  created_at text NOT NULL,
  UNIQUE (expense_id, payment_number),
  CHECK (
    (payment_method = 'transfer' AND bank_account_id IS NOT NULL)
    OR (payment_method <> 'transfer' AND bank_account_id IS NULL)
  )
);

CREATE INDEX idx_operating_expense_payments_expense_date
  ON operating_expense_payments(expense_id, paid_at, payment_number);
CREATE INDEX idx_operating_expense_payments_bank_account
  ON operating_expense_payments(bank_account_id, paid_at DESC)
  WHERE bank_account_id IS NOT NULL;

INSERT INTO operating_expense_payments (
  id, expense_id, payment_number, currency_code, amount_minor,
  payment_method, bank_account_id, paid_at, base_currency_code,
  base_amount_minor, exchange_rate_to_base, created_at
)
SELECT
  'legacy-expense-payment-' || e.id,
  e.id,
  1,
  e.currency_code,
  e.amount_minor,
  CASE
    WHEN e.payment_method = 'transfer' AND e.bank_account_id IS NULL THEN 'other'
    ELSE COALESCE(e.payment_method, 'other')
  END,
  CASE WHEN e.payment_method = 'transfer' THEN e.bank_account_id ELSE NULL END,
  e.expense_date,
  e.base_currency_code,
  e.base_amount_minor,
  e.exchange_rate_to_base,
  e.created_at
FROM operating_expenses e
WHERE NOT EXISTS (
  SELECT 1
  FROM operating_expense_payments p
  WHERE p.expense_id = e.id
);
