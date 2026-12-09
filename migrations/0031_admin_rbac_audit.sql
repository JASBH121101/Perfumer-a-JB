-- Block 14 — RBAC, least-privilege permissions and security audit trail.
-- No users are promoted automatically except the existing owner account.
CREATE TABLE IF NOT EXISTS admin_roles (
  id TEXT PRIMARY KEY,
  role_key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_permissions (
  permission_key TEXT PRIMARY KEY,
  description TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_id TEXT NOT NULL REFERENCES admin_roles(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES admin_permissions(permission_key) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_key)
);
CREATE TABLE IF NOT EXISTS admin_user_roles (
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES admin_roles(id) ON DELETE RESTRICT,
  assigned_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (user_id, role_id)
);
CREATE TABLE IF NOT EXISTS security_audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_label TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'denied', 'failure')),
  ip_fingerprint TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  occurred_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_security_audit_actor_time
  ON security_audit_log (actor_user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_resource_time
  ON security_audit_log (resource_type, resource_id, occurred_at DESC);
CREATE TABLE IF NOT EXISTS security_backup_register (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('started', 'succeeded', 'failed', 'verified')),
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object')
);

INSERT INTO admin_roles (id, role_key, label, description, created_at)
VALUES
 ('role-owner','owner','Propietario','Acceso completo a todas las áreas.',NOW()),
 ('role-manager','manager','Administrador','Gestión operativa y comercial.',NOW()),
 ('role-warehouse','warehouse','Bodega','Inventario y transferencias.',NOW()),
 ('role-sales','sales','Ventas','Pedidos, clientes y ventas.',NOW()),
 ('role-auditor','auditor','Auditor','Lectura y revisión sin cambios.',NOW())
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO admin_permissions (permission_key, description)
VALUES
 ('dashboard.read','Consultar panel y métricas'),
 ('catalog.read','Consultar catálogo'),
 ('catalog.write','Crear y modificar catálogo'),
 ('orders.read','Consultar pedidos'),
 ('orders.write','Gestionar pedidos'),
 ('sales.read','Consultar ventas'),
 ('sales.write','Registrar ventas y cobros'),
 ('customers.read','Consultar clientes'),
 ('customers.write','Gestionar clientes'),
 ('inventory.read','Consultar inventario'),
 ('inventory.write','Ajustar inventario'),
 ('inventory.transfer','Transferir inventario entre bodegas'),
 ('delivery.write','Gestionar entregas'),
 ('finance.read','Consultar finanzas'),
 ('finance.write','Registrar gastos y conciliaciones'),
 ('staff.read','Consultar personal y permisos'),
 ('staff.write','Gestionar personal y permisos'),
 ('audit.read','Consultar auditoría'),
 ('settings.write','Modificar configuración')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO admin_role_permissions (role_id, permission_key)
SELECT 'role-owner', permission_key FROM admin_permissions
ON CONFLICT DO NOTHING;
INSERT INTO admin_role_permissions (role_id, permission_key)
VALUES
 ('role-manager','dashboard.read'),('role-manager','catalog.read'),('role-manager','catalog.write'),
 ('role-manager','orders.read'),('role-manager','orders.write'),('role-manager','sales.read'),
 ('role-manager','sales.write'),('role-manager','customers.read'),('role-manager','customers.write'),
 ('role-manager','inventory.read'),('role-manager','inventory.write'),('role-manager','inventory.transfer'),
 ('role-manager','delivery.write'),('role-manager','finance.read'),('role-manager','finance.write'),
 ('role-warehouse','dashboard.read'),('role-warehouse','catalog.read'),('role-warehouse','inventory.read'),
 ('role-warehouse','inventory.write'),('role-warehouse','inventory.transfer'),
 ('role-sales','dashboard.read'),('role-sales','catalog.read'),('role-sales','orders.read'),
 ('role-sales','orders.write'),('role-sales','sales.read'),('role-sales','sales.write'),
 ('role-sales','customers.read'),('role-sales','customers.write'),('role-sales','delivery.write'),
 ('role-auditor','dashboard.read'),('role-auditor','catalog.read'),('role-auditor','orders.read'),
 ('role-auditor','sales.read'),('role-auditor','customers.read'),('role-auditor','inventory.read'),
 ('role-auditor','finance.read'),('role-auditor','staff.read'),('role-auditor','audit.read')
ON CONFLICT DO NOTHING;

INSERT INTO admin_user_roles (user_id, role_id, assigned_at)
SELECT id, 'role-owner', NOW() FROM admin_users WHERE is_owner = 1
ON CONFLICT DO NOTHING;

-- Explicit FK indexes for permission matrix and role-assignment maintenance.
CREATE INDEX IF NOT EXISTS idx_admin_role_permissions_role
  ON admin_role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_admin_role_permissions_permission
  ON admin_role_permissions(permission_key);
CREATE INDEX IF NOT EXISTS idx_admin_user_roles_role
  ON admin_user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_admin_user_roles_assigned_by
  ON admin_user_roles(assigned_by);
