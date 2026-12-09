import { normalizeSecurityAuditEvent, normalizeAdminRoleKey } from "../domain/admin-access-control.mjs";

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
function requiredId(value, label = "Identifier") {
  const id = String(value ?? "").trim();
  if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(id)) throw new TypeError(label + " no válido");
  return id;
}
function timestamp(clock) {
  const date = clock();
  const normalized = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(normalized.getTime())) throw new TypeError("Fecha de auditoría no válida");
  return normalized.toISOString();
}
function changes(result) {
  return Number(result?.meta?.changes ?? rows(result).length);
}

export class AdminSecurityConflictError extends Error {
  constructor(message = "El estado de seguridad cambió. Actualizá e intentá nuevamente.") {
    super(message);
    this.name = "AdminSecurityConflictError";
  }
}

export class PostgresAdminSecurityRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async transaction(statements, validate) {
    return this.db.batch(statements, {
      validateResults: results => {
        if (typeof validate === "function") validate(results);
      },
    });
  }

  auditStatement(input, actor = null) {
    const event = normalizeSecurityAuditEvent({
      ...input,
      actorId: actor?.id ?? input.actorId ?? null,
      actorLabel: actor?.displayName ?? input.actorLabel ?? "",
    }, { idFactory: this.idFactory, now: this.clock() });
    return statement(this.db,
      "INSERT INTO security_audit_log(id,actor_user_id,actor_label,action,resource_type,resource_id,outcome,ip_fingerprint,metadata,occurred_at) " +
      "VALUES(?,?,?,?,?,?,?,?,?::jsonb,?) RETURNING id",
      [event.id, event.actorId, event.actorLabel, event.action, event.resourceType,
        event.resourceId, event.outcome, event.ipFingerprint, JSON.stringify(event.metadata), event.occurredAt]);
  }

  async recordSecurityEvent(input, actor = null) {
    const result = await this.auditStatement(input, actor).run();
    if (result?.success === false) throw new Error("No se pudo registrar el evento de seguridad.");
    return true;
  }

  async listRoles() {
    const result = await statement(this.db,
      "SELECT r.role_key,r.label,r.description,COALESCE(jsonb_agg(rp.permission_key) FILTER (WHERE rp.permission_key IS NOT NULL),'[]'::jsonb) AS permissions " +
      "FROM admin_roles r LEFT JOIN admin_role_permissions rp ON rp.role_id=r.id " +
      "WHERE r.role_key <> 'owner' GROUP BY r.id ORDER BY r.label").all();
    return rows(result).map(row => ({
      roleKey: String(row.role_key), label: String(row.label),
      description: String(row.description ?? ""), permissions: parseJson(row.permissions),
    }));
  }

  async listStaff() {
    const result = await statement(this.db,
      "SELECT u.id,u.username,u.email,u.display_name,u.is_owner,u.is_active,u.created_at," +
      "r.role_key,r.label AS role_label " +
      "FROM admin_users u LEFT JOIN admin_user_roles ur ON ur.user_id=u.id " +
      "LEFT JOIN admin_roles r ON r.id=ur.role_id " +
      "ORDER BY u.is_owner DESC,u.display_name ASC").all();
    return rows(result).map(row => ({
      id: String(row.id), username: String(row.username),
      email: row.email == null ? null : String(row.email),
      displayName: String(row.display_name),
      isOwner: row.is_owner === true || Number(row.is_owner) === 1,
      isActive: row.is_active === true || Number(row.is_active) === 1,
      roleKey: row.is_owner === true || Number(row.is_owner) === 1 ? "owner" : String(row.role_key ?? "unassigned"),
      roleLabel: row.is_owner === true || Number(row.is_owner) === 1 ? "Propietario" : String(row.role_label ?? "Sin rol"),
      createdAt: row.created_at,
    }));
  }

  async createStaff(input, { actor } = {}) {
    const id = requiredId(input.id, "ID de colaborador");
    const username = String(input.username ?? "").trim().toLowerCase();
    const displayName = String(input.displayName ?? "").trim();
    const passwordHash = String(input.passwordHash ?? "");
    const roleKey = normalizeAdminRoleKey(input.roleKey);
    const email = input.email == null ? null : String(input.email).trim().toLowerCase() || null;
    if (passwordHash.length < 32 || passwordHash.length > 512) throw new TypeError("Hash de contraseña no válido");
    const now = timestamp(this.clock);
    const statements = [
      statement(this.db,
        "INSERT INTO admin_users(id,username,email,display_name,password_hash,is_owner,is_active,created_at,updated_at) " +
        "VALUES(?,?,?,?,?,FALSE,TRUE,?,?) RETURNING id",
        [id, username, email, displayName, passwordHash, now, now]),
      statement(this.db,
        "INSERT INTO admin_user_roles(user_id,role_id,assigned_by,assigned_at) " +
        "SELECT ?,r.id,?,? FROM admin_roles r WHERE r.role_key=? AND r.role_key<>'owner' RETURNING user_id",
        [id, actor?.id ?? null, now, roleKey]),
      this.auditStatement({
        action: "staff.created", resourceType: "admin_user", resourceId: id,
        outcome: "success", metadata: { roleKey },
      }, actor),
    ];
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== 1 || rows(results[1]).length !== 1 || rows(results[2]).length !== 1) {
        throw new AdminSecurityConflictError("No se pudo crear el colaborador, asignar su rol y auditar la operación.");
      }
    });
    return { id, username, email, displayName, roleKey, isOwner: false, isActive: true, createdAt: now };
  }

  async assignRole(userId, roleInput, { actor } = {}) {
    const id = requiredId(userId, "ID de colaborador");
    const roleKey = normalizeAdminRoleKey(roleInput);
    const now = timestamp(this.clock);
    const statements = [
      statement(this.db, "SELECT id,is_owner FROM admin_users WHERE id=? FOR UPDATE", [id]),
      statement(this.db, "DELETE FROM admin_user_roles WHERE user_id=?", [id]),
      statement(this.db,
        "INSERT INTO admin_user_roles(user_id,role_id,assigned_by,assigned_at) " +
        "SELECT ?,r.id,?,? FROM admin_roles r WHERE r.role_key=? AND r.role_key<>'owner' RETURNING user_id",
        [id, actor?.id ?? null, now, roleKey]),
      statement(this.db, "DELETE FROM auth_sessions WHERE user_id=?", [id]),
      this.auditStatement({
        action: "staff.role_changed", resourceType: "admin_user", resourceId: id,
        outcome: "success", metadata: { roleKey, sessionsRevoked: true },
      }, actor),
    ];
    await this.transaction(statements, results => {
      const user = rows(results[0])[0];
      if (!user) throw new AdminSecurityConflictError("El colaborador no existe.");
      if (user.is_owner === true || Number(user.is_owner) === 1) {
        throw new AdminSecurityConflictError("El rol del propietario no se puede modificar.");
      }
      if (rows(results[2]).length !== 1 || rows(results[4]).length !== 1) {
        throw new AdminSecurityConflictError("No se pudo asignar el rol y revocar sesiones anteriores.");
      }
    });
    return { id, roleKey, sessionsRevoked: true };
  }

  async setActive(userId, isActive, { actor } = {}) {
    const id = requiredId(userId, "ID de colaborador");
    if (typeof isActive !== "boolean") throw new TypeError("El estado del colaborador no es válido.");
    if (actor?.id && String(actor.id) === id && !isActive) throw new TypeError("No podés desactivar tu propia sesión.");
    const now = timestamp(this.clock);
    const statements = [
      statement(this.db,
        "UPDATE admin_users SET is_active=?,updated_at=? WHERE id=? AND is_owner=FALSE RETURNING id",
        [isActive, now, id]),
      statement(this.db, "DELETE FROM auth_sessions WHERE user_id=? AND ?=FALSE", [id, isActive]),
      this.auditStatement({
        action: isActive ? "staff.activated" : "staff.deactivated",
        resourceType: "admin_user", resourceId: id, outcome: "success",
        metadata: { isActive, sessionsRevoked: !isActive },
      }, actor),
    ];
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== 1 || rows(results[2]).length !== 1) {
        throw new AdminSecurityConflictError("No se pudo cambiar el estado del colaborador y registrar la auditoría.");
      }
    });
    return { id, isActive, sessionsRevoked: !isActive };
  }

  async listAudit({ limit = 50, outcome = null } = {}) {
    const pageSize = Number.isSafeInteger(Number(limit)) ? Math.max(1, Math.min(100, Number(limit))) : 50;
    const result = await statement(this.db,
      "SELECT id,actor_user_id,actor_label,action,resource_type,resource_id,outcome,metadata,occurred_at " +
      "FROM security_audit_log WHERE (? IS NULL OR outcome=?) ORDER BY occurred_at DESC LIMIT ?",
      [outcome, outcome, pageSize]).all();
    return rows(result).map(row => ({
      id: String(row.id), actorId: row.actor_user_id == null ? null : String(row.actor_user_id),
      actorLabel: String(row.actor_label ?? "Cuenta desconocida"),
      action: String(row.action), resourceType: String(row.resource_type),
      resourceId: row.resource_id == null ? null : String(row.resource_id),
      outcome: String(row.outcome), metadata: parseJson(row.metadata, {}),
      occurredAt: row.occurred_at,
    }));
  }

  async listBackups({ limit = 50 } = {}) {
    const pageSize = Number.isSafeInteger(Number(limit)) ? Math.max(1, Math.min(100, Number(limit))) : 50;
    const result = await statement(this.db,
      "SELECT id,provider,reference,status,started_at,completed_at,verified_at,metadata " +
      "FROM security_backup_register ORDER BY started_at DESC LIMIT ?", [pageSize]).all();
    return rows(result).map(row => ({
      id: String(row.id), provider: String(row.provider), reference: String(row.reference),
      status: String(row.status), startedAt: row.started_at, completedAt: row.completed_at,
      verifiedAt: row.verified_at, metadata: parseJson(row.metadata, {}),
    }));
  }

  async registerBackup(input, { actor } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Registro de respaldo no válido");
    const provider = String(input.provider ?? "").trim().toLowerCase();
    const reference = String(input.reference ?? "").trim();
    if (!["neon", "cloudflare-r2", "cloudflare-pages", "cloudflare-worker", "other"].includes(provider)) {
      throw new TypeError("Proveedor de respaldo no válido");
    }
    if (reference.length < 3 || reference.length > 300 || /[\r\n]/u.test(reference)) throw new TypeError("Referencia de respaldo no válida");
    const id = requiredId(this.idFactory(), "ID de respaldo");
    const now = timestamp(this.clock);
    const statements = [
      statement(this.db,
        "INSERT INTO security_backup_register(id,provider,reference,status,started_at,metadata) " +
        "VALUES(?,?,?,'started',?,?::jsonb) RETURNING id",
        [id, provider, reference, now, JSON.stringify({ recordedManually: true })]),
      this.auditStatement({
        action: "backup.registered", resourceType: "backup", resourceId: id,
        outcome: "success", metadata: { provider, recordedManually: true },
      }, actor),
    ];
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== 1 || rows(results[1]).length !== 1) {
        throw new AdminSecurityConflictError("No se pudo registrar el respaldo.");
      }
    });
    return { id, provider, reference, status: "started", startedAt: now, recordedManually: true };
  }

  async updateBackupStatus(backupId, status, { actor } = {}) {
    const id = requiredId(backupId, "ID de respaldo");
    if (!["succeeded", "failed", "verified"].includes(status)) throw new TypeError("Estado de respaldo no válido");
    const now = timestamp(this.clock);
    const current = await statement(this.db,
      "SELECT id,status FROM security_backup_register WHERE id=?", [id]).first();
    if (!current) return null;
    const allowed = status === "verified"
      ? ["succeeded", "verified"].includes(String(current.status))
      : String(current.status) === "started";
    if (!allowed) throw new AdminSecurityConflictError("La transición del respaldo no está permitida.");
    const statements = [
      statement(this.db,
        "UPDATE security_backup_register SET status=?,completed_at=CASE WHEN ? IN ('succeeded','failed') THEN ? ELSE completed_at END," +
        "verified_at=CASE WHEN ?='verified' THEN ? ELSE verified_at END WHERE id=? AND status=? RETURNING id",
        [status, status, now, status, now, id, current.status]),
      this.auditStatement({
        action: "backup." + status, resourceType: "backup", resourceId: id,
        outcome: "success", metadata: { providerStatus: status },
      }, actor),
    ];
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== 1 || rows(results[1]).length !== 1) {
        throw new AdminSecurityConflictError("El respaldo cambió mientras se actualizaba su estado.");
      }
    });
    return { id, status, updatedAt: now };
  }
}
