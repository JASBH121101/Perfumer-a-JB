export const ADMIN_PERMISSIONS = Object.freeze([
  "dashboard.read", "catalog.read", "catalog.write", "orders.read", "orders.write",
  "sales.read", "sales.write", "customers.read", "customers.write",
  "inventory.read", "inventory.write", "inventory.transfer", "delivery.write",
  "finance.read", "finance.write", "staff.read", "staff.write", "audit.read", "settings.write",
]);

function sessionPermissions(session) {
  const userPermissions = session?.user?.permissions;
  if (Array.isArray(userPermissions)) return userPermissions.filter(value => typeof value === "string");
  const directPermissions = session?.permissions;
  return Array.isArray(directPermissions)
    ? directPermissions.filter(value => typeof value === "string")
    : [];
}

export function hasAdminPermission(session, permission) {
  if (!ADMIN_PERMISSIONS.includes(permission)) throw new TypeError("Permiso desconocido");
  if (session?.user?.isOwner === true || session?.isOwner === true) return true;
  return sessionPermissions(session).includes(permission);
}

export function assertAdminPermission(session, permission) {
  if (!hasAdminPermission(session, permission)) {
    const error = new Error("No tenés permiso para realizar esta acción");
    error.code = "permission_denied";
    throw error;
  }
  return true;
}

export function normalizeSecurityAuditEvent(input, {
  idFactory = () => globalThis.crypto.randomUUID(),
  now = new Date(),
} = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Evento de auditoría no válido");
  }
  const actorId = input.actorId == null ? null : String(input.actorId).trim();
  if (actorId !== null && !/^[A-Za-z0-9._:-]{1,128}$/u.test(actorId)) {
    throw new TypeError("Actor de auditoría no válido");
  }
  const action = String(input.action ?? "").trim();
  const resourceType = String(input.resourceType ?? "").trim();
  if (!/^[a-z][a-z0-9_.-]{1,80}$/u.test(action) ||
      !/^[a-z][a-z0-9_.-]{1,80}$/u.test(resourceType)) {
    throw new TypeError("Acción o recurso de auditoría no válido");
  }
  const outcome = String(input.outcome ?? "success");
  if (!["success", "denied", "failure"].includes(outcome)) {
    throw new TypeError("Resultado de auditoría no válido");
  }
  const metadata = input.metadata ?? {};
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Metadatos de auditoría no válidos");
  }
  let serializedMetadata;
  try {
    serializedMetadata = JSON.stringify(metadata);
  } catch {
    throw new TypeError("Metadatos de auditoría no serializables");
  }
  if (serializedMetadata.length > 4000) throw new TypeError("Metadatos de auditoría no válidos");
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Fecha de auditoría no válida");
  return {
    id: String(idFactory()),
    actorId,
    actorLabel: String(input.actorLabel ?? "").trim().slice(0, 120),
    action,
    resourceType,
    resourceId: input.resourceId == null ? null : String(input.resourceId).slice(0, 128),
    outcome,
    ipFingerprint: String(input.ipFingerprint ?? "").slice(0, 128),
    metadata: JSON.parse(serializedMetadata),
    occurredAt: date.toISOString(),
  };
}
