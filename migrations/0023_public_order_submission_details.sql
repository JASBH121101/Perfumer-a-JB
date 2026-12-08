-- Tienda JB Block 6: customer-submitted public order requests.
-- Additive only. Review and apply manually to an isolated Neon development branch.
-- Never apply automatically to the production database.

ALTER TABLE public_orders
  ADD COLUMN IF NOT EXISTS public_reference TEXT,
  ADD COLUMN IF NOT EXISTS request_fingerprint TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS customer_name TEXT NOT NULL DEFAULT 'Cliente',
  ADD COLUMN IF NOT EXISTS customer_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS customer_email TEXT,
  ADD COLUMN IF NOT EXISTS customer_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS source_channel TEXT NOT NULL DEFAULT 'whatsapp',
  ADD COLUMN IF NOT EXISTS customer_privacy_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS customer_privacy_notice_version TEXT NOT NULL DEFAULT 'legacy';

UPDATE public_orders
SET public_reference = 'JB-' || upper(substr(md5(id), 1, 10))
WHERE public_reference IS NULL OR char_length(trim(public_reference)) = 0;

ALTER TABLE public_orders
  ALTER COLUMN public_reference SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_public_orders_public_reference
  ON public_orders(public_reference);

ALTER TABLE public_order_items
  ADD COLUMN IF NOT EXISTS product_slug_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS availability_snapshot TEXT NOT NULL DEFAULT 'unknown';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_customer_name_length_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_customer_name_length_check CHECK (char_length(customer_name) BETWEEN 1 AND 100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_customer_phone_length_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_customer_phone_length_check CHECK (customer_phone = '' OR customer_phone ~ '^[0-9]{8,15}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_customer_email_length_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_customer_email_length_check CHECK (customer_email IS NULL OR char_length(customer_email) <= 160);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_customer_note_length_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_customer_note_length_check CHECK (char_length(customer_note) <= 500);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_source_channel_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_source_channel_check CHECK (source_channel IN ('whatsapp'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_orders_privacy_version_length_check' AND conrelid = 'public_orders'::regclass) THEN
    ALTER TABLE public_orders ADD CONSTRAINT public_orders_privacy_version_length_check CHECK (char_length(customer_privacy_notice_version) BETWEEN 1 AND 40);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'public_order_items_availability_snapshot_check' AND conrelid = 'public_order_items'::regclass) THEN
    ALTER TABLE public_order_items ADD CONSTRAINT public_order_items_availability_snapshot_check CHECK (availability_snapshot IN ('available', 'on_order', 'out_of_stock', 'unknown'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_public_orders_fingerprint_created
  ON public_orders(request_fingerprint, created_at DESC)
  WHERE request_fingerprint <> '';
