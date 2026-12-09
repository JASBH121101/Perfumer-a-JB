-- Tienda JB — role-based Admin access and personnel audit trail.
-- Versioned only. Apply manually in a development database after review.

CREATE TABLE IF NOT EXISTS admin_roles (
  role_key TEXT PRIMARY KEY CHECK (role_key ~ '^[a-z][a-z0-9_-]{2,31}$'),
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 2 AND 80),
  permissions_json JSONB NOT NULL CHECK (jsonb_typeof(permissions_json) = 'array'),
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_user_roles (
  user_id TEXT PRIMARY KEY REFERENCES admin_users(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL REFERENCES admin_roles(role_key) ON DELETE RESTRICT,
  assigned_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (action ~ '^[a-z][a-z0-9_.-]{2,80}$'),
  resource_type TEXT NOT NULL CHECK (char_length(resource_type) BETWEEN 2 AND 80),
  resource_id TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_user_roles_role ON admin_user_roles(role_key);
-- Support the nullable assignment actor FK and payment currency FK used by joins and lookups.
-- admin_user_roles(user_id) is already indexed by its PRIMARY KEY.
CREATE INDEX IF NOT EXISTS idx_admin_user_roles_assigned_by ON admin_user_roles(assigned_by);
CREATE INDEX IF NOT EXISTS idx_public_order_payments_currency ON public_order_payments(currency_code);
CREATE INDEX IF NOT EXISTS idx_admin_audit_actor_date ON admin_audit_log(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_resource_date ON admin_audit_log(resource_type, resource_id, created_at DESC);

INSERT INTO admin_roles (role_key, label, permissions_json, is_system, created_at, updated_at)
VALUES
  ('manager', 'Gerencia', '["admin.access","catalog.read","catalog.write","inventory.read","inventory.write","sales.read","sales.write","credits.read","credits.write","orders.read","orders.write","analytics.read","settings.read","settings.write","procurement.read","procurement.write"]'::jsonb, TRUE, NOW(), NOW()),
  ('warehouse', 'Bodega', '["admin.access","catalog.read","inventory.read","inventory.write"]'::jsonb, TRUE, NOW(), NOW()),
  ('sales', 'Ventas', '["admin.access","catalog.read","sales.read","sales.write","credits.read","credits.write","orders.read","orders.write","analytics.read"]'::jsonb, TRUE, NOW(), NOW()),
  ('support', 'Atención', '["admin.access","catalog.read","orders.read","orders.write","analytics.read"]'::jsonb, TRUE, NOW(), NOW()),
  ('catalog', 'Catálogo', '["admin.access","catalog.read","catalog.write","analytics.read"]'::jsonb, TRUE, NOW(), NOW())
ON CONFLICT (role_key) DO UPDATE SET
  label = EXCLUDED.label,
  permissions_json = EXCLUDED.permissions_json,
  updated_at = NOW();

-- Existing non-owner Admin users receive the least-privilege support role.
-- The owner remains an implicit superuser and is never assigned a staff role.
INSERT INTO admin_user_roles (user_id, role_key, assigned_by, assigned_at)
SELECT id, 'support', NULL, NOW()
FROM admin_users
WHERE is_owner = 0
ON CONFLICT (user_id) DO NOTHING;
