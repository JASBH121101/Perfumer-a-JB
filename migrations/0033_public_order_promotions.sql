-- Block 11 — apply validated promotion discounts to public checkout totals.
-- Versioned only. Review and apply manually on an isolated Neon development branch.
ALTER TABLE public_orders
  ADD COLUMN IF NOT EXISTS discount_minor BIGINT NOT NULL DEFAULT 0 CHECK (discount_minor >= 0),
  ADD COLUMN IF NOT EXISTS promotion_id TEXT REFERENCES promotions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS promotion_code TEXT;

-- Replace the original invariant total_minor = subtotal_minor with a discount-aware invariant.
ALTER TABLE public_orders DROP CONSTRAINT IF EXISTS public_orders_check;
ALTER TABLE public_orders
  ADD CONSTRAINT public_orders_discounted_total_check
  CHECK (discount_minor <= subtotal_minor AND total_minor = subtotal_minor - discount_minor);

CREATE INDEX IF NOT EXISTS idx_public_orders_promotion_id ON public_orders(promotion_id);
CREATE INDEX IF NOT EXISTS idx_promotion_redemptions_promotion_created
  ON promotion_redemptions(promotion_id, created_at DESC);
