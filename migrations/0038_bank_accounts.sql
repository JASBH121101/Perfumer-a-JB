-- Bank accounts and append-only movement ledger.
-- Historical payments remain valid; only new payments explicitly linked to a bank
-- account create ledger movements. No production data is backfilled.

CREATE TABLE bank_accounts (
  id text PRIMARY KEY,
  bank_name text NOT NULL CHECK (length(btrim(bank_name)) BETWEEN 2 AND 80),
  holder_name text NOT NULL CHECK (length(btrim(holder_name)) BETWEEN 2 AND 120),
  account_alias text NOT NULL CHECK (length(btrim(account_alias)) BETWEEN 2 AND 80),
  currency_code text NOT NULL REFERENCES currencies(code),
  is_active smallint NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  balance_minor bigint NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  created_at text NOT NULL,
  updated_at text NOT NULL
);

CREATE INDEX idx_bank_accounts_currency_active
  ON bank_accounts(currency_code, is_active, bank_name);

CREATE TABLE bank_transactions (
  id text PRIMARY KEY,
  bank_account_id text NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  currency_code text NOT NULL REFERENCES currencies(code),
  direction text NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  transaction_type text NOT NULL CHECK (transaction_type IN (
    'opening_balance', 'deposit', 'withdrawal', 'transfer_in', 'transfer_out',
    'sale_payment', 'supplier_payment', 'operating_expense'
  )),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 2 AND 160),
  source_type text NOT NULL CHECK (source_type IN (
    'opening_balance', 'manual', 'internal_transfer', 'sale_payment',
    'supplier_payment', 'operating_expense'
  )),
  source_id text,
  transfer_id text,
  actor_user_id text REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_label text NOT NULL DEFAULT '',
  created_at text NOT NULL,
  CHECK (
    (transaction_type IN ('transfer_in', 'transfer_out') AND transfer_id IS NOT NULL)
    OR (transaction_type NOT IN ('transfer_in', 'transfer_out') AND transfer_id IS NULL)
  )
);

CREATE UNIQUE INDEX idx_bank_transactions_source
  ON bank_transactions(source_type, source_id) WHERE source_id IS NOT NULL;
CREATE UNIQUE INDEX idx_bank_transactions_transfer_direction
  ON bank_transactions(transfer_id, direction) WHERE transfer_id IS NOT NULL;
CREATE INDEX idx_bank_transactions_account_date
  ON bank_transactions(bank_account_id, created_at DESC, id DESC);
CREATE INDEX idx_bank_transactions_currency_date
  ON bank_transactions(currency_code, created_at DESC);

ALTER TABLE sales_order_payments
  ADD COLUMN bank_account_id text REFERENCES bank_accounts(id) ON DELETE RESTRICT;
ALTER TABLE purchase_order_payments
  ADD COLUMN bank_account_id text REFERENCES bank_accounts(id) ON DELETE RESTRICT;
ALTER TABLE operating_expenses
  ADD COLUMN bank_account_id text REFERENCES bank_accounts(id) ON DELETE RESTRICT;

CREATE INDEX idx_sales_order_payments_bank_account
  ON sales_order_payments(bank_account_id, paid_at DESC) WHERE bank_account_id IS NOT NULL;
CREATE INDEX idx_purchase_order_payments_bank_account
  ON purchase_order_payments(bank_account_id, paid_at DESC) WHERE bank_account_id IS NOT NULL;
CREATE INDEX idx_operating_expenses_bank_account
  ON operating_expenses(bank_account_id, expense_date DESC) WHERE bank_account_id IS NOT NULL;

CREATE OR REPLACE FUNCTION validate_bank_transaction_account()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
  account_active smallint;
BEGIN
  UPDATE bank_accounts
  SET balance_minor = balance_minor +
      CASE WHEN NEW.direction = 'inflow' THEN NEW.amount_minor ELSE -NEW.amount_minor END,
      updated_at = NEW.created_at
  WHERE id = NEW.bank_account_id
    AND currency_code = NEW.currency_code
    AND is_active = 1
    AND (NEW.direction = 'inflow' OR balance_minor >= NEW.amount_minor)
  RETURNING currency_code INTO account_currency;

  IF account_currency IS NULL THEN
    SELECT currency_code, is_active
      INTO account_currency, account_active
    FROM bank_accounts WHERE id = NEW.bank_account_id;

    IF account_currency IS NULL THEN
      RAISE EXCEPTION 'La cuenta bancaria no existe';
    END IF;
    IF account_currency <> NEW.currency_code THEN
      RAISE EXCEPTION 'La moneda del movimiento no coincide con la cuenta bancaria';
    END IF;
    IF account_active <> 1 THEN
      RAISE EXCEPTION 'La cuenta bancaria está inactiva';
    END IF;
    RAISE EXCEPTION 'Fondos insuficientes en la cuenta bancaria';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_bank_transaction_account
BEFORE INSERT ON bank_transactions
FOR EACH ROW EXECUTE FUNCTION validate_bank_transaction_account();

CREATE OR REPLACE FUNCTION protect_bank_transaction_ledger()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El libro bancario es inmutable; registrá un movimiento compensatorio';
END;
$$;

CREATE TRIGGER trg_protect_bank_transaction_ledger
BEFORE UPDATE OR DELETE ON bank_transactions
FOR EACH ROW EXECUTE FUNCTION protect_bank_transaction_ledger();

CREATE OR REPLACE FUNCTION record_bank_sale_payment()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    IF NEW.payment_method = 'transfer' THEN
      RAISE EXCEPTION 'Seleccioná la cuenta bancaria donde se recibió el pago';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.payment_method <> 'transfer' THEN
    RAISE EXCEPTION 'Solo una transferencia puede vincularse a una cuenta bancaria';
  END IF;
  SELECT currency_code INTO account_currency
    FROM bank_accounts WHERE id = NEW.bank_account_id AND is_active = 1;
  IF account_currency IS NULL THEN RAISE EXCEPTION 'La cuenta bancaria no existe o está inactiva'; END IF;
  IF account_currency <> NEW.tender_currency_code THEN
    RAISE EXCEPTION 'La cuenta bancaria debe usar la moneda recibida en la venta';
  END IF;
  INSERT INTO bank_transactions (
    id, bank_account_id, currency_code, direction, transaction_type,
    amount_minor, description, source_type, source_id, created_at
  ) VALUES (
    'bank-sale-' || NEW.id, NEW.bank_account_id, NEW.tender_currency_code,
    'inflow', 'sale_payment', NEW.tender_amount_minor,
    'Cobro de venta', 'sale_payment', NEW.id, NEW.created_at
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_record_bank_sale_payment
AFTER INSERT ON sales_order_payments
FOR EACH ROW EXECUTE FUNCTION record_bank_sale_payment();

CREATE OR REPLACE FUNCTION record_bank_supplier_payment()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
  purchase_currency text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    IF NEW.payment_method = 'transfer' THEN
      RAISE EXCEPTION 'Seleccioná la cuenta bancaria donde se recibió el pago';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.payment_method <> 'transfer' THEN
    RAISE EXCEPTION 'Solo una transferencia puede vincularse a una cuenta bancaria';
  END IF;
  SELECT currency_code INTO purchase_currency
    FROM purchase_orders WHERE id = NEW.order_id;
  SELECT currency_code INTO account_currency
    FROM bank_accounts WHERE id = NEW.bank_account_id AND is_active = 1;
  IF account_currency IS NULL THEN RAISE EXCEPTION 'La cuenta bancaria no existe o está inactiva'; END IF;
  IF account_currency <> purchase_currency THEN
    RAISE EXCEPTION 'La cuenta bancaria debe usar la moneda de la compra';
  END IF;
  INSERT INTO bank_transactions (
    id, bank_account_id, currency_code, direction, transaction_type,
    amount_minor, description, source_type, source_id, created_at
  ) VALUES (
    'bank-purchase-' || NEW.id, NEW.bank_account_id, purchase_currency,
    'outflow', 'supplier_payment', NEW.amount_minor,
    'Pago a proveedor', 'supplier_payment', NEW.id, NEW.created_at
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_record_bank_supplier_payment
AFTER INSERT ON purchase_order_payments
FOR EACH ROW EXECUTE FUNCTION record_bank_supplier_payment();

CREATE OR REPLACE FUNCTION record_bank_operating_expense()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  account_currency text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    IF NEW.payment_method = 'transfer' THEN
      RAISE EXCEPTION 'Seleccioná la cuenta bancaria desde la que se pagó el gasto';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.payment_method <> 'transfer' THEN
    RAISE EXCEPTION 'Solo un gasto pagado por transferencia puede vincularse a una cuenta bancaria';
  END IF;
  SELECT currency_code INTO account_currency
    FROM bank_accounts WHERE id = NEW.bank_account_id AND is_active = 1;
  IF account_currency IS NULL THEN RAISE EXCEPTION 'La cuenta bancaria no existe o está inactiva'; END IF;
  IF account_currency <> NEW.currency_code THEN
    RAISE EXCEPTION 'La cuenta bancaria debe usar la moneda del gasto';
  END IF;
  INSERT INTO bank_transactions (
    id, bank_account_id, currency_code, direction, transaction_type,
    amount_minor, description, source_type, source_id, created_at
  ) VALUES (
    'bank-expense-' || NEW.id, NEW.bank_account_id, NEW.currency_code,
    'outflow', 'operating_expense', NEW.amount_minor,
    LEFT('Gasto operativo · ' || NEW.description, 160),
    'operating_expense', NEW.id, NEW.created_at
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_record_bank_operating_expense
AFTER INSERT ON operating_expenses
FOR EACH ROW EXECUTE FUNCTION record_bank_operating_expense();
