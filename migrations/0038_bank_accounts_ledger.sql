-- MAISON JB — Bank accounts and immutable movement ledger.
-- Bank balances are cached transactionally from ledger movements; cash register remains separate.
-- Existing payments remain unlinked. Never infer a destination account for historical transfers.

CREATE TABLE public.bank_accounts (
  id text PRIMARY KEY,
  bank_name text NOT NULL CHECK (char_length(btrim(bank_name)) BETWEEN 2 AND 60),
  account_holder text NOT NULL CHECK (char_length(btrim(account_holder)) BETWEEN 2 AND 120),
  account_suffix text NOT NULL DEFAULT '' CHECK (account_suffix ~ '^[0-9]{0,4}$'),
  currency_code text NOT NULL REFERENCES public.currencies(code),
  opening_balance_minor bigint NOT NULL DEFAULT 0 CHECK (opening_balance_minor >= 0),
  current_balance_minor bigint NOT NULL DEFAULT 0 CHECK (current_balance_minor >= 0),
  is_active smallint NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_by text NULL REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at text NOT NULL,
  updated_at text NOT NULL,
  UNIQUE (id, currency_code)
);

CREATE INDEX idx_bank_accounts_active_currency
  ON public.bank_accounts (is_active, currency_code, bank_name);

CREATE TABLE public.bank_account_transfers (
  id text PRIMARY KEY,
  from_account_id text NOT NULL,
  to_account_id text NOT NULL,
  currency_code text NOT NULL REFERENCES public.currencies(code),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 160),
  transferred_at text NOT NULL,
  created_by text NULL REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at text NOT NULL,
  CHECK (from_account_id <> to_account_id),
  FOREIGN KEY (from_account_id, currency_code)
    REFERENCES public.bank_accounts(id, currency_code) ON DELETE RESTRICT,
  FOREIGN KEY (to_account_id, currency_code)
    REFERENCES public.bank_accounts(id, currency_code) ON DELETE RESTRICT
);

CREATE INDEX idx_bank_account_transfers_date
  ON public.bank_account_transfers (transferred_at DESC);

CREATE TABLE public.bank_account_movements (
  id text PRIMARY KEY,
  account_id text NOT NULL,
  currency_code text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 2 AND 160),
  source_type text NOT NULL CHECK (source_type IN ('manual', 'sale_payment', 'purchase_payment', 'operating_expense', 'transfer')),
  source_id text NULL,
  transfer_id text NULL REFERENCES public.bank_account_transfers(id) ON DELETE RESTRICT,
  occurred_at text NOT NULL,
  created_by text NULL REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at text NOT NULL,
  CHECK ((source_type = 'transfer' AND transfer_id IS NOT NULL) OR (source_type <> 'transfer' AND transfer_id IS NULL)),
  FOREIGN KEY (account_id, currency_code)
    REFERENCES public.bank_accounts(id, currency_code) ON DELETE RESTRICT
);

CREATE INDEX idx_bank_account_movements_account_date
  ON public.bank_account_movements (account_id, occurred_at DESC, created_at DESC);
CREATE INDEX idx_bank_account_movements_source
  ON public.bank_account_movements (source_type, source_id) WHERE source_id IS NOT NULL;
CREATE UNIQUE INDEX idx_bank_account_movements_source_account_uq
  ON public.bank_account_movements (source_type, source_id, account_id)
  WHERE source_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.prevent_bank_account_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Bank account ledger records are immutable; post a correcting movement instead'
    USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER bank_account_movements_immutable
BEFORE UPDATE OR DELETE ON public.bank_account_movements
FOR EACH ROW EXECUTE FUNCTION public.prevent_bank_account_ledger_mutation();

CREATE TRIGGER bank_account_transfers_immutable
BEFORE UPDATE OR DELETE ON public.bank_account_transfers
FOR EACH ROW EXECUTE FUNCTION public.prevent_bank_account_ledger_mutation();

ALTER TABLE public.sales_order_payments
  ADD COLUMN bank_account_id text NULL;
ALTER TABLE public.sales_order_payments
  ADD CONSTRAINT sales_order_payments_bank_account_currency_fkey
  FOREIGN KEY (bank_account_id, tender_currency_code)
  REFERENCES public.bank_accounts(id, currency_code) ON DELETE RESTRICT;

ALTER TABLE public.purchase_order_payments
  ADD COLUMN bank_account_id text NULL;
ALTER TABLE public.purchase_order_payments
  ADD CONSTRAINT purchase_order_payments_bank_account_fkey
  FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE RESTRICT;

ALTER TABLE public.operating_expenses
  ADD COLUMN bank_account_id text NULL;
ALTER TABLE public.operating_expenses
  ADD CONSTRAINT operating_expenses_bank_account_currency_fkey
  FOREIGN KEY (bank_account_id, currency_code)
  REFERENCES public.bank_accounts(id, currency_code) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.apply_bank_account_movement_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_delta bigint;
  v_updated_id text;
BEGIN
  v_delta := CASE WHEN NEW.direction = 'inflow' THEN NEW.amount_minor ELSE -NEW.amount_minor END;
  UPDATE public.bank_accounts
  SET current_balance_minor = current_balance_minor + v_delta,
      updated_at = NEW.created_at
  WHERE id = NEW.account_id
    AND currency_code = NEW.currency_code
    AND is_active = 1
    AND current_balance_minor + v_delta >= 0
  RETURNING id INTO v_updated_id;

  IF v_updated_id IS NULL THEN
    RAISE EXCEPTION 'Bank account is inactive, currency mismatch, or insufficient funds'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER bank_account_movement_balance
AFTER INSERT ON public.bank_account_movements
FOR EACH ROW EXECUTE FUNCTION public.apply_bank_account_movement_balance();

CREATE OR REPLACE FUNCTION public.record_bank_account_payment_movement()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_currency text;
  v_bank_currency text;
  v_amount bigint;
  v_direction text;
  v_source_type text;
  v_description text;
  v_occurred_at text;
BEGIN
  IF NEW.bank_account_id IS NULL THEN
    IF NEW.payment_method = 'transfer' THEN
      RAISE EXCEPTION 'A bank account is required for transfer payments'
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'sales_order_payments' THEN
    v_currency := NEW.tender_currency_code;
    v_amount := NEW.tender_amount_minor;
    v_direction := 'inflow';
    v_source_type := 'sale_payment';
    v_description := 'Cobro de venta';
    v_occurred_at := NEW.paid_at;
  ELSIF TG_TABLE_NAME = 'purchase_order_payments' THEN
    SELECT currency_code INTO v_currency
    FROM public.purchase_orders WHERE id = NEW.order_id;
    v_amount := NEW.amount_minor;
    v_direction := 'outflow';
    v_source_type := 'purchase_payment';
    v_description := 'Pago a proveedor';
    v_occurred_at := NEW.paid_at;
  ELSIF TG_TABLE_NAME = 'operating_expenses' THEN
    v_currency := NEW.currency_code;
    v_amount := NEW.amount_minor;
    v_direction := 'outflow';
    v_source_type := 'operating_expense';
    v_description := NEW.description;
    v_occurred_at := NEW.expense_date::text;
  ELSE
    RAISE EXCEPTION 'Unsupported bank-payment source: %', TG_TABLE_NAME;
  END IF;

  SELECT currency_code INTO v_bank_currency
  FROM public.bank_accounts
  WHERE id = NEW.bank_account_id AND is_active = 1;

  IF v_bank_currency IS NULL OR v_bank_currency <> v_currency THEN
    RAISE EXCEPTION 'The selected bank account is inactive or uses a different currency'
      USING ERRCODE = '23514';
  END IF;
  IF v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Bank movement amount must be positive'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.bank_account_movements
    (id, account_id, currency_code, direction, amount_minor, description,
     source_type, source_id, occurred_at, created_at)
  VALUES
    (gen_random_uuid()::text, NEW.bank_account_id, v_currency, v_direction, v_amount,
     LEFT(COALESCE(v_description, 'Movimiento vinculado'), 160), v_source_type, NEW.id,
     v_occurred_at, NEW.created_at);

  RETURN NEW;
END;
$$;

CREATE TRIGGER sales_order_payment_bank_movement
AFTER INSERT ON public.sales_order_payments
FOR EACH ROW EXECUTE FUNCTION public.record_bank_account_payment_movement();
CREATE TRIGGER purchase_order_payment_bank_movement
AFTER INSERT ON public.purchase_order_payments
FOR EACH ROW EXECUTE FUNCTION public.record_bank_account_payment_movement();
CREATE TRIGGER operating_expense_bank_movement
AFTER INSERT ON public.operating_expenses
FOR EACH ROW EXECUTE FUNCTION public.record_bank_account_payment_movement();

INSERT INTO public.admin_roles (role_key, label, permissions_json, is_system, created_at, updated_at)
VALUES ('finance', 'Finanzas',
  '["admin.access","finance.read","finance.write","sales.read","procurement.read","settings.read"]'::jsonb,
  true, now(), now())
ON CONFLICT (role_key) DO NOTHING;
