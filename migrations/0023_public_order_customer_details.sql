-- Customer details for persisted storefront purchase requests.
-- Apply manually after 0021_public_orders.sql in a development database first.
ALTER TABLE public_orders
  ADD COLUMN IF NOT EXISTS customer_name TEXT
    CHECK (customer_name IS NULL OR char_length(customer_name) BETWEEN 2 AND 120),
  ADD COLUMN IF NOT EXISTS customer_phone TEXT
    CHECK (customer_phone IS NULL OR customer_phone ~ '^\+?[0-9]{8,15}),
  ADD COLUMN IF NOT EXISTS customer_email TEXT
    CHECK (customer_email IS NULL OR char_length(customer_email) <= 160),
  ADD COLUMN IF NOT EXISTS delivery_address TEXT
    CHECK (delivery_address IS NULL OR char_length(delivery_address) <= 250),
  ADD COLUMN IF NOT EXISTS customer_note TEXT
    CHECK (customer_note IS NULL OR char_length(customer_note) <= 500);

CREATE INDEX IF NOT EXISTS idx_public_orders_phone_created
  ON public_orders(customer_phone, created_at DESC);
),
  ADD COLUMN IF NOT EXISTS customer_email TEXT
    CHECK (customer_email IS NULL OR char_length(customer_email) <= 160),
  ADD COLUMN IF NOT EXISTS delivery_address TEXT
    CHECK (delivery_address IS NULL OR char_length(delivery_address) <= 250),
  ADD COLUMN IF NOT EXISTS customer_note TEXT
    CHECK (customer_note IS NULL OR char_length(customer_note) <= 500);

CREATE INDEX IF NOT EXISTS idx_public_orders_phone_created
  ON public_orders(customer_phone, created_at DESC);
