import { permissionsForRole, normalizeAdminRoleKey } from "../domain/admin-rbac.mjs";

function statement(database, sql, values = []) {
  const query = database.prepare(sql);
  return values.length ? query.bind(...values) : query;
}
function rows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}
function parseJson(value, fallback = []) {
  if (Array.isArray(value) || (value && typeof value === "object")) return value;
  if (typeof value === "string") {
    try { return JSON.parse(value); } catch { return fallback; }
  }
  return fallback;
}
function requiredId(value, label = "Staff user id") {
  const id = String(value ?? "").trim();
  if (!id || id.length > 128) throw new TypeError(label + " is required");
  return id;
}
function actorId(value) {
  return value == null ? null : requiredId(value, "Actor id");
}
function timestamp(clock) {
  const value = clock();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Audit timestamp is invalid");
  return date.toISOString();
}

export class AdminStaffConflictError extends Error {
  constructor(message = "El colaborador cambió o ya no está disponible.") {
    super(message);
    this.name = "AdminStaffConflictError";
  }
}

export class PostgresAdminStaffRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async listRoles() {
    const result = await statement(this.db,
      "SELECT role_key, label, permissions_json FROM admin_roles ORDER BY label").all();
    return rows(result).map(row => ({
      roleKey: row.role_key,
      label: row.label,
      permissions: parseJson(row.permissions_json),
    }));
  }

  async listStaff() {
    const result = await statement(this.db,
      "SELECT u.id, u.username, u.email, u.display_name, u.is_owner, u.is_active, u.created_at, " +
      "ur.role_key, r.label AS role_label " +
      "FROM admin_users u LEFT JOIN admin_user_roles ur ON ur.user_id = u.id " +
      "LEFT JOIN admin_roles r ON r.role_key = ur.role_key " +
      "ORDER BY u.is_owner DESC, u.display_name ASC").all();
    return rows(result).map(row => ({
      id: row.id,
      username: row.username,
      email: row.email ?? null,
      displayName: row.display_name,
      isOwner: Number(row.is_owner) === 1,
      isActive: Number(row.is_active) === 1,
      roleKey: Number(row.is_owner) === 1 ? "owner" : row.role_key ?? "unassigned",
      roleLabel: Number(row.is_owner) === 1 ? "Propietario" : row.role_label ?? "Sin rol",
      createdAt: row.created_at,
    }));
  }

  async createStaff(input, { actor } = {}) {
    const id = requiredId(input.id);
    const username = requiredId(input.username, "Username");
    const displayName = requiredId(input.displayName, "Display name");
    const passwordHash = requiredId(input.passwordHash, "Password hash");
    const roleKey = normalizeAdminRoleKey(input.roleKey);
    const email = input.email == null ? null : String(input.email).trim().toLowerCase() || null;
    const actorUserId = actorId(actor?.id);
    const now = timestamp(this.clock);
    const auditId = requiredId(this.idFactory(), "Audit event id");
    const statements = [
      statement(this.db,
        "INSERT INTO admin_users (id, username, email, display_name, password_hash, is_owner, is_active, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?) RETURNING id",
        [id, username, email, displayName, passwordHash, now, now]),
      statement(this.db,
        "INSERT INTO admin_user_roles (user_id, role_key, assigned_by, assigned_at) VALUES (?, ?, ?, ?) RETURNING user_id",
        [id, roleKey, actorUserId, now]),
      statement(this.db,
        "INSERT INTO admin_audit_log (id, actor_id, action, resource_type, resource_id, metadata_json, created_at) " +
        "VALUES (?, ?, 'staff.created', 'admin_user', ?, ?::jsonb, ?) RETURNING id",
        [auditId, actorUserId, id, JSON.stringify({ username, roleKey }), now]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        if (rows(results[0]).length !== 1 || rows(results[1]).length !== 1 || rows(results[2]).length !== 1) {
          throw new AdminStaffConflictError("No se pudo crear el colaborador y registrar su auditoría.");
        }
      },
    });
    return { id, username, email, displayName, roleKey, isOwner: false, isActive: true, createdAt: now };
  }

  async assignRole(userId, roleKeyInput, { actor } = {}) {
    const id = requiredId(userId);
    const roleKey = normalizeAdminRoleKey(roleKeyInput);
    const actorUserId = actorId(actor?.id);
    const now = timestamp(this.clock);
    const auditId = requiredId(this.idFactory(), "Audit event id");
    const statements = [
      statement(this.db, "SELECT id, is_owner FROM admin_users WHERE id = ? FOR UPDATE", [id]),
      statement(this.db,
        "INSERT INTO admin_user_roles (user_id, role_key, assigned_by, assigned_at) " +
        "SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND is_owner = 0) " +
        "ON CONFLICT (user_id) DO UPDATE SET role_key = EXCLUDED.role_key, assigned_by = EXCLUDED.assigned_by, assigned_at = EXCLUDED.assigned_at " +
        "RETURNING user_id",
        [id, roleKey, actorUserId, now, id]),
      statement(this.db,
        "INSERT INTO admin_audit_log (id, actor_id, action, resource_type, resource_id, metadata_json, created_at) " +
        "SELECT ?, ?, 'staff.role_changed', 'admin_user', ?, ?::jsonb, ? " +
        "WHERE EXISTS (SELECT 1 FROM admin_user_roles WHERE user_id = ? AND role_key = ?) RETURNING id",
        [auditId, actorUserId, id, JSON.stringify({ roleKey }), now, id, roleKey]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        const user = rows(results[0])[0];
        if (!user) throw new AdminStaffConflictError("El colaborador no existe.");
        if (Number(user.is_owner) === 1) throw new AdminStaffConflictError("El rol del propietario no se puede modificar.");
        if (rows(results[1]).length !== 1 || rows(results[2]).length !== 1) {
          throw new AdminStaffConflictError("No se pudo asignar el rol y registrar la auditoría.");
        }
      },
    });
    return { id, roleKey };
  }

  async setActive(userId, isActive, { actor } = {}) {
    const id = requiredId(userId);
    if (typeof isActive !== "boolean") throw new TypeError("isActive must be a boolean");
    const actorUserId = actorId(actor?.id);
    if (actorUserId === id && !isActive) throw new TypeError("No podés desactivar tu propia sesión de administrador.");
    const now = timestamp(this.clock);
    const auditId = requiredId(this.idFactory(), "Audit event id");
    const statements = [
      statement(this.db,
        "UPDATE admin_users SET is_active = ?, updated_at = ? WHERE id = ? AND is_owner = 0 RETURNING id",
        [isActive ? 1 : 0, now, id]),
      statement(this.db,
        "INSERT INTO admin_audit_log (id, actor_id, action, resource_type, resource_id, metadata_json, created_at) " +
        "SELECT ?, ?, ?, 'admin_user', ?, ?::jsonb, ? " +
        "WHERE EXISTS (SELECT 1 FROM admin_users WHERE id = ? AND is_owner = 0 AND is_active = ?) RETURNING id",
        [auditId, actorUserId, isActive ? "staff.activated" : "staff.deactivated", id,
          JSON.stringify({ isActive }), now, id, isActive ? 1 : 0]),
    ];
    await this.db.batch(statements, {
      validateResults: results => {
        if (rows(results[0]).length !== 1 || rows(results[1]).length !== 1) {
          throw new AdminStaffConflictError("No se pudo cambiar el estado del colaborador y registrar la auditoría.");
        }
      },
    });
    return { id, isActive };
  }

  async listAudit(limit = 50) {
    const pageSize = Number.isSafeInteger(Number(limit)) ? Math.max(1, Math.min(100, Number(limit))) : 50;
    const result = await statement(this.db,
      "SELECT a.id, a.actor_id, u.display_name AS actor_name, a.action, a.resource_type, a.resource_id, " +
      "a.metadata_json, a.created_at FROM admin_audit_log a " +
      "LEFT JOIN admin_users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT ?",
      [pageSize]).all();
    return rows(result).map(row => ({
      id: row.id,
      actorId: row.actor_id ?? null,
      actorName: row.actor_name ?? "Cuenta eliminada",
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id ?? null,
      metadata: parseJson(row.metadata_json, {}),
      createdAt: row.created_at,
    }));
  }
}
