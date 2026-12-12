CREATE TABLE bank_accounts (
  id text PRIMARY KEY,
  bank_name text NOT NULL CHECK (char_length(trim(bank_name)) BETWEEN 2 AND 80),
  account_holder text NOT NULL CHECK (char_length(trim(account_holder)) BETWEEN 2 AND 120),
  account_label text NOT NULL DEFAULT '',
  account_number_last4 text NOT NULL DEFAULT '' CHECK (account_number_last4 = '' OR account_number_last4 ~ '^[0-9]{4}$'),
  currency_code text NOT NULL REFERENCES currencies(code),
  opening_balance_minor bigint NOT NULL DEFAULT 0 CHECK (opening_balance_minor >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_bank_accounts_active_currency ON bank_accounts(is_active, currency_code);
CREATE TABLE bank_account_movements (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('inflow','outflow')),
  movement_type text NOT NULL CHECK (movement_type IN ('opening_balance','deposit','withdrawal','transfer_in','transfer_out','sale_payment','purchase_payment','adjustment')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency_code text NOT NULL REFERENCES currencies(code),
  description text NOT NULL DEFAULT '',
  reference_type text NULL,
  reference_id text NULL,
  transfer_group_id text NULL,
  actor_id text NULL REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((reference_type IS NULL) = (reference_id IS NULL))
);
CREATE INDEX idx_bank_movements_account_date ON bank_account_movements(account_id, created_at DESC);
CREATE INDEX idx_bank_movements_reference ON bank_account_movements(reference_type, reference_id);
CREATE INDEX idx_bank_movements_transfer ON bank_account_movements(transfer_group_id) WHERE transfer_group_id IS NOT NULL;
ALTER TABLE sales_order_payments ADD COLUMN bank_account_id text NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT;
ALTER TABLE purchase_order_payments ADD COLUMN bank_account_id text NULL REFERENCES bank_accounts(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX uq_bank_movements_payment_reference ON bank_account_movements(reference_type, reference_id) WHERE reference_type IN ('sale_payment','purchase_payment');
CREATE OR REPLACE FUNCTION record_bank_payment_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_currency text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'sales_order_payments' THEN
    v_currency := NEW.tender_currency_code;
    IF NOT EXISTS (SELECT 1 FROM bank_accounts WHERE id = NEW.bank_account_id AND is_active = true AND currency_code = v_currency) THEN
      RAISE EXCEPTION 'La cuenta bancaria debe estar activa y usar la misma moneda del pago' USING ERRCODE = '23514';
    END IF;
    INSERT INTO bank_account_movements
      (id, account_id, direction, movement_type, amount_minor, currency_code, description, reference_type, reference_id, created_at)
    VALUES ('bank-movement-' || NEW.id, NEW.bank_account_id, 'inflow', 'sale_payment',
      NEW.tender_amount_minor, v_currency, 'Cobro de venta', 'sale_payment', NEW.id,
      COALESCE(NULLIF(NEW.created_at, '')::timestamptz, now()));
  ELSE
    SELECT currency_code INTO v_currency FROM purchase_orders WHERE id = NEW.order_id;
    IF NOT EXISTS (SELECT 1 FROM bank_accounts WHERE id = NEW.bank_account_id AND is_active = true AND currency_code = v_currency) THEN
      RAISE EXCEPTION 'La cuenta bancaria debe estar activa y usar la misma moneda del pago' USING ERRCODE = '23514';
    END IF;
    INSERT INTO bank_account_movements
      (id, account_id, direction, movement_type, amount_minor, currency_code, description, reference_type, reference_id, created_at)
    VALUES ('bank-movement-' || NEW.id, NEW.bank_account_id, 'outflow', 'purchase_payment',
      NEW.amount_minor, v_currency, 'Pago a proveedor', 'purchase_payment', NEW.id,
      COALESCE(NULLIF(NEW.created_at, '')::timestamptz, now()));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_sales_payment_bank_movement AFTER INSERT ON sales_order_payments
FOR EACH ROW EXECUTE FUNCTION record_bank_payment_movement();
CREATE TRIGGER trg_purchase_payment_bank_movement AFTER INSERT ON purchase_order_payments
FOR EACH ROW EXECUTE FUNCTION record_bank_payment_movement();
UPDATE admin_roles
SET permissions_json = permissions_json || '["finance.read","finance.write"]'::jsonb,
    updated_at = now()
WHERE role_key = 'manager'
  AND NOT (permissions_json ? 'finance.read');
