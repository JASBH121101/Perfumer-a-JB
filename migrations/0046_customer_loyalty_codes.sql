-- MAISON JB — permanent random customer codes.
-- Apply manually after backup/review. This migration backfills existing customers;
-- it does not alter customer identities, names, contact details or purchase history.
BEGIN;

ALTER TABLE customers ADD COLUMN IF NOT EXISTS customer_code TEXT;

DO $$
DECLARE
  customer_row RECORD;
  generated_code TEXT;
BEGIN
  FOR customer_row IN
    SELECT id FROM customers WHERE customer_code IS NULL ORDER BY created_at, id
  LOOP
    LOOP
      generated_code := 'JB-' || lpad(floor(random() * 1000000)::integer::text, 6, '0');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM customers WHERE customer_code = generated_code
      );
    END LOOP;

    UPDATE customers
    SET customer_code = generated_code
    WHERE id = customer_row.id AND customer_code IS NULL;
  END LOOP;
END $$;

ALTER TABLE customers ALTER COLUMN customer_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'customers_customer_code_format_check'
      AND conrelid = 'customers'::regclass
  ) THEN
    ALTER TABLE customers
      ADD CONSTRAINT customers_customer_code_format_check
      CHECK (customer_code ~ '^JB-[0-9]{6}$');
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_customer_code
  ON customers(customer_code);

-- A separate registry preserves every issued code even if a customer profile
-- is ever physically removed. Deletion clears the association, never the code.
CREATE TABLE IF NOT EXISTS customer_code_registry (
  customer_code TEXT PRIMARY KEY CHECK (customer_code ~ '^JB-[0-9]{6}' AND char_length(customer_code) = 9),
  customer_id TEXT UNIQUE REFERENCES customers(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL
);

INSERT INTO customer_code_registry (customer_code, customer_id, assigned_at)
SELECT customer_code, id, created_at::timestamptz
FROM customers
ON CONFLICT (customer_code) DO NOTHING;

COMMIT;
