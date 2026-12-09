export const ADMIN_PERMISSIONS = Object.freeze([
  "dashboard.read",
  "catalog.read", "catalog.write",
  "orders.read", "orders.write",
  "sales.read", "sales.write",
  "customers.read", "customers.write",
  "inventory.read", "inventory.write", "inventory.transfer",
  "delivery.write",
  "finance.read", "finance.write",
  "staff.read", "staff.write",
  "audit.read",
  "settings.read", "settings.write",
]);

export const SYSTEM_ROLE_PERMISSIONS = Object.freeze({
  owner: ADMIN_PERMISSIONS,
  manager: [
    "dashboard.read", "catalog.read", "catalog.write",
    "orders.read", "orders.write", "sales.read", "sales.write",
    "customers.read", "customers.write", "inventory.read", "inventory.write",
    "inventory.transfer", "delivery.write", "finance.read", "finance.write",
    "settings.read",
  ],
  warehouse: [
    "dashboard.read", "catalog.read", "inventory.read", "inventory.write",
    "inventory.transfer",
  ],
  sales: [
    "dashboard.read", "catalog.read", "orders.read", "orders.write",
    "sales.read", "sales.write", "customers.read", "customers.write",
    "delivery.write",
  ],
  auditor: [
    "dashboard.read", "catalog.read", "orders.read", "sales.read",
    "customers.read", "inventory.read", "finance.read", "staff.read",
    "audit.read", "settings.read",
  ],
});

export const ADMIN_ROLE_DEFINITIONS = Object.freeze(
  Object.entries(SYSTEM_ROLE_PERMISSIONS)
    .filter(([role]) => role !== "owner")
    .map(([roleKey, permissions]) => Object.freeze({
      roleKey,
      label: ({ manager: "Administrador", warehouse: "Bodega", sales: "Ventas", auditor: "Auditor" })[roleKey],
      permissions: Object.freeze([...permissions]),
    })),
);

const ROLE_KEYS = new Set(Object.keys(SYSTEM_ROLE_PERMISSIONS).filter(role => role !== "owner"));
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

export function normalizeAdminRoleKey(value) {
  const key = String(value ?? "").trim().toLowerCase();
  if (!ROLE_KEYS.has(key)) throw new TypeError("El rol seleccionado no existe o no puede asignarse.");
  return key;
}

export function permissionsForRole(roleKey) {
  return [...SYSTEM_ROLE_PERMISSIONS[normalizeAdminRoleKey(roleKey)]];
}

export function normalizeAdminStaffInput(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Los datos del colaborador no son válidos.");
  }
  const username = String(input.username ?? "").trim().toLowerCase();
  const displayName = String(input.displayName ?? "").trim().replace(/\s+/gu, " ");
  const email = String(input.email ?? "").trim().toLowerCase() || null;
  const roleKey = normalizeAdminRoleKey(input.roleKey);
  const password = input.password;
  if (!USERNAME_PATTERN.test(username)) throw new TypeError("El usuario debe tener entre 3 y 32 caracteres válidos.");
  if (displayName.length < 2 || displayName.length > 100) throw new TypeError("El nombre debe contener entre 2 y 100 caracteres.");
  if (email && (email.length > 160 || !EMAIL_PATTERN.test(email))) throw new TypeError("El correo electrónico no es válido.");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new TypeError("La contraseña debe contener entre 8 y 128 caracteres.");
  }
  return Object.freeze({ username, displayName, email, password, roleKey });
}

const ROUTE_RULES = Object.freeze([
  [/^\/api\/admin\/security\/audit(?:\/|$)/u, "audit.read"],
  [/^\/api\/admin\/security\/backups(?:\/|$)/u, "staff.write"],
  [/^\/api\/admin\/audit(?:\/|$)/u, "audit.read"],
  [/^\/api\/admin\/staff(?:\/|$)/u, "staff"],
  [/^\/api\/admin\/analytics(?:\/|$)/u, "dashboard"],
  [/^\/api\/admin\/locations\/transfers\/[^/]+\/(?:dispatch|receive|cancel)$/u, "inventory.transfer"],
  [/^\/api\/admin\/locations\/transfers$/u, "inventory.transfer"],
  [/^\/api\/admin\/locations\/(?:branches|warehouses)$/u, "inventory"],
  [/^\/api\/admin\/locations\/stock$/u, "inventory"],
  [/^\/api\/admin\/(?:stock|stock-movements|inventory|inventory-reservations)(?:\/|$)/u, "inventory"],
  [/^\/api\/admin\/(?:suppliers|purchases)(?:\/|$)/u, "inventory"],
  [/^\/api\/admin\/(?:products|categories|catalog|catalog-settings|photos|product-templates)(?:\/|$)/u, "catalog"],
  [/^\/api\/admin\/(?:public-orders|order-deliveries|deliveries)(?:\/|$)/u, "orders"],
  [/^\/api\/admin\/(?:delivery-zones|delivery-carriers)(?:\/|$)/u, "delivery"],
  [/^\/api\/admin\/(?:customers|credits)(?:\/|$)/u, "customers"],
  [/^\/api\/admin\/(?:sales|operating-expenses|expenses|cash-register)(?:\/|$)/u, "finance"],
  [/^\/api\/admin\/(?:payments\/reconciliation|finance\/reconciliation)(?:\/|$)/u, "finance"],
  [/^\/api\/admin\/(?:settings|currencies|currency-settings|storefront-settings|contacts|after-sales-policy)(?:\/|$)/u, "settings"],
  [/^\/api\/admin\/reviews(?:\/|$)/u, "customers"],
  [/^\/api\/admin\/bootstrap-data$/u, "dashboard"],
]);

function readPermission(user, key) {
  if (key === "staff") return "staff." + (user?.isOwner === true ? "write" : "read");
  if (key === "inventory" || key === "catalog" || key === "orders" ||
      key === "customers" || key === "finance" || key === "settings" ||
      key === "dashboard") {
    return key + ".read";
  }
  return key;
}

export function permissionForAdminRoute(pathname, method = "GET") {
  const path = String(pathname ?? "");
  const verb = String(method ?? "GET").toUpperCase();
  for (const [pattern, key] of ROUTE_RULES) {
    if (!pattern.test(path)) continue;
    if (key === "staff") return verb === "GET" ? "staff.read" : "staff.write";
    if (key === "inventory") {
      if (/^\/api\/admin\/locations\/(?:branches|warehouses)$/u.test(path) ||
          /^\/api\/admin\/locations\/stock$/u.test(path)) {
        return verb === "GET" ? "inventory.read" : "inventory.write";
      }
      return verb === "GET" ? "inventory.read" : "inventory.write";
    }
    if (key === "catalog" || key === "orders" || key === "customers" ||
        key === "finance" || key === "settings" || key === "delivery") {
      return verb === "GET" ? key + ".read" :
        key === "delivery" ? "delivery.write" : key + ".write";
    }
    return readPermission(null, key);
  }
  return null;
}

export function hasAdminPermission(session, permission) {
  if (!ADMIN_PERMISSIONS.includes(permission)) throw new TypeError("Permiso desconocido");
  if (session?.user?.isOwner === true || session?.isOwner === true) return true;
  const permissions = Array.isArray(session?.user?.permissions)
    ? session.user.permissions
    : Array.isArray(session?.permissions) ? session.permissions : [];
  return permissions.includes("*") || permissions.includes(permission);
}

export function assertAdminPermission(session, permission) {
  if (!hasAdminPermission(session, permission)) {
    const error = new Error("No tenés permiso para realizar esta acción");
    error.code = "permission_denied";
    throw error;
  }
  return true;
}

export function canAccessAdminRoute(session, pathname, method = "GET") {
  const permission = permissionForAdminRoute(pathname, method);
  return permission !== null && hasAdminPermission(session, permission);
}

export function normalizeSecurityAuditEvent(input, {
  idFactory = () => globalThis.crypto.randomUUID(),
  now = new Date(),
} = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Evento de auditoría no válido");
  const actorId = input.actorId == null ? null : String(input.actorId).trim();
  if (actorId !== null && !/^[A-Za-z0-9._:-]{1,128}$/u.test(actorId)) throw new TypeError("Actor de auditoría no válido");
  const action = String(input.action ?? "").trim();
  const resourceType = String(input.resourceType ?? "").trim();
  if (!/^[a-z][a-z0-9_.-]{1,80}$/u.test(action) || !/^[a-z][a-z0-9_.-]{1,80}$/u.test(resourceType)) {
    throw new TypeError("Acción o recurso de auditoría no válido");
  }
  const outcome = String(input.outcome ?? "success");
  if (!["success", "denied", "failure"].includes(outcome)) throw new TypeError("Resultado de auditoría no válido");
  const metadata = input.metadata ?? {};
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) || JSON.stringify(metadata).length > 4000) {
    throw new TypeError("Metadatos de auditoría no válidos");
  }
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Fecha de auditoría no válida");
  return {
    id: String(idFactory()), actorId,
    actorLabel: String(input.actorLabel ?? "").trim().slice(0, 120),
    action, resourceType,
    resourceId: input.resourceId == null ? null : String(input.resourceId).slice(0, 128),
    outcome,
    ipFingerprint: String(input.ipFingerprint ?? "").slice(0, 128),
    metadata: JSON.parse(JSON.stringify(metadata)),
    occurredAt: date.toISOString(),
  };
}
