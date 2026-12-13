-- MAISON JB: staged operating-expense payments.
-- Expense value is recognized once; cash/bank outflows are recorded per installment.
-- Existing expenses remain historical and are not backfilled into the payment ledger.
ALTER TABLE operating_expenses
  ADD COLUMN planned_payment_count integer NOT NULL DEFAULT 1
    CHECK (planned_payment_count BETWEEN 1 AND 50),
  ADD COLUMN payment_schedule_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN paid_amount_minor bigint NOT NULL DEFAULT 0
    CHECK (paid_amount_minor >= 0 AND paid_amount_minor <= amount_minor),
  ADD COLUMN registered_payment_count integer NOT NULL DEFAULT 0
    CHECK (registered_payment_count BETWEEN 0 AND planned_payment_count);

CREATE TABLE operating_expense_payments (
  id text PRIMARY KEY,
  expense_id text NOT NULL REFERENCES operating_expenses(id) ON DELETE RESTRICT,
  currency_code text NOT NULL REFERENCES currencies(code),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'card', 'other')),
  bank_account_id text REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  base_currency_code text NOT NULL REFERENCES currencies(code),
  base_amount_minor bigint NOT NULL CHECK (base_amount_minor >= 0),
  exchange_rate_to_base numeric(24, 10) NOT NULL CHECK (exchange_rate_to_base > 0),
  paid_at date NOT NULL,
  created_at text NOT NULL,
  CHECK ((payment_method = 'transfer' AND bank_account_id IS NOT NULL)
      OR (payment_method <> 'transfer' AND bank_account_id IS NULL))
);

CREATE INDEX idx_operating_expense_payments_expense_date
  ON operating_expense_payments(expense_id, paid_at, created_at, id);
CREATE INDEX idx_operating_expense_payments_bank_account
  ON operating_expense_payments(bank_account_id, paid_at DESC)
  WHERE bank_account_id IS NOT NULL;
CREATE INDEX idx_operating_expense_payments_currency
  ON operating_expense_payments(currency_code);
CREATE INDEX idx_operating_expense_payments_base_currency
  ON operating_expense_payments(base_currency_code);

-- The old trigger debited the entire expense as soon as it was created.
-- New scheduled expenses debit only the amount of each recorded installment.
DROP TRIGGER IF EXISTS trg_record_bank_operating_expense ON operating_expenses;
DROP FUNCTION IF EXISTS record_bank_operating_expense();

CREATE OR REPLACE FUNCTION record_bank_operating_expense_payment()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  expense_description text;
  expense_currency text;
  account_currency text;
  account_active smallint;
BEGIN
  SELECT description, currency_code
    INTO expense_description, expense_currency
    FROM operating_expenses
    WHERE id = NEW.expense_id AND payment_schedule_enabled = true;
  IF expense_description IS NULL THEN
    RAISE EXCEPTION 'El gasto no admite abonos o no existe';
  END IF;
  IF expense_currency <> NEW.currency_code THEN
    RAISE EXCEPTION 'La moneda del abono no coincide con la del gasto';
  END IF;
  IF NEW.payment_method = 'transfer' THEN
    SELECT currency_code, is_active INTO account_currency, account_active
      FROM bank_accounts WHERE id = NEW.bank_account_id;
    IF account_currency IS NULL OR account_active <> 1 THEN
      RAISE EXCEPTION 'La cuenta bancaria no existe o está inactiva';
    END IF;
    IF account_currency <> NEW.currency_code THEN
      RAISE EXCEPTION 'La cuenta bancaria debe usar la moneda del gasto';
    END IF;
    INSERT INTO bank_transactions (
      id, bank_account_id, currency_code, direction, transaction_type,
      amount_minor, description, source_type, source_id, created_at
    ) VALUES (
      'bank-expense-payment-' || NEW.id, NEW.bank_account_id, NEW.currency_code,
      'outflow', 'operating_expense', NEW.amount_minor,
      LEFT('Abono de gasto · ' || expense_description, 160),
      'operating_expense', NEW.id, NEW.created_at
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_record_bank_operating_expense_payment
AFTER INSERT ON operating_expense_payments
FOR EACH ROW EXECUTE FUNCTION record_bank_operating_expense_payment();
