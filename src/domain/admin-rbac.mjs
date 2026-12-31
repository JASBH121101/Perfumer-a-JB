export const ADMIN_ROLE_DEFINITIONS = Object.freeze([
  Object.freeze({
    key: "manager",
    label: "Gerencia",
    permissions: Object.freeze([
      "admin.access", "catalog.read", "catalog.write", "inventory.read", "inventory.write",
      "sales.read", "sales.write", "credits.read", "credits.write", "orders.read", "orders.write",
      "analytics.read", "settings.read", "settings.write", "procurement.read", "procurement.write",
      "finance.read", "finance.write",
    ]),
  }),
  Object.freeze({
    key: "warehouse",
    label: "Bodega",
    permissions: Object.freeze([
      "admin.access", "catalog.read", "inventory.read", "inventory.write",
    ]),
  }),
  Object.freeze({
    key: "sales",
    label: "Ventas",
    permissions: Object.freeze([
      "admin.access", "catalog.read", "sales.read", "sales.write", "credits.read", "credits.write",
      "orders.read", "orders.write", "analytics.read",
    ]),
  }),
  Object.freeze({
    key: "support",
    label: "Atención",
    permissions: Object.freeze([
      "admin.access", "catalog.read", "orders.read", "orders.write", "analytics.read",
    ]),
  }),
  Object.freeze({
    key: "catalog",
    label: "Catálogo",
    permissions: Object.freeze([
      "admin.access", "catalog.read", "catalog.write", "analytics.read",
    ]),
  }),
]);

const ROLE_MAP = new Map(ADMIN_ROLE_DEFINITIONS.map(role => [role.key, role]));
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

export function normalizeAdminRoleKey(value) {
  const roleKey = String(value ?? "").trim().toLowerCase();
  if (!ROLE_MAP.has(roleKey)) throw new TypeError("El rol seleccionado no existe.");
  return roleKey;
}

export function normalizeAdminStaffInput(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Los datos del colaborador no son válidos.");
  }
  const username = String(input.username ?? "").trim().toLowerCase();
  const displayName = String(input.displayName ?? "").trim().replace(/\s+/gu, " ");
  const email = String(input.email ?? "").trim().toLowerCase() || null;
  const password = input.password;
  const roleKey = normalizeAdminRoleKey(input.roleKey);
  if (!USERNAME_PATTERN.test(username)) throw new TypeError("El usuario debe tener entre 3 y 32 caracteres: letras, números, punto, guion o guion bajo.");
  if (displayName.length < 2 || displayName.length > 100) throw new TypeError("El nombre debe contener entre 2 y 100 caracteres.");
  if (email && (email.length > 160 || !EMAIL_PATTERN.test(email))) throw new TypeError("El correo electrónico no es válido.");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new TypeError("La contraseña debe contener entre 8 y 128 caracteres.");
  }
  return Object.freeze({ username, displayName, email, password, roleKey });
}

export function permissionsForRole(roleKey) {
  return [...ROLE_MAP.get(normalizeAdminRoleKey(roleKey)).permissions];
}

export function hasAdminPermission(session, permission) {
  if (session?.user?.isOwner === true || session?.isOwner === true) return true;
  const permissions = Array.isArray(session?.user?.permissions)
    ? session.user.permissions
    : Array.isArray(session?.permissions) ? session.permissions : [];
  return permissions.includes(permission);
}

const ROUTE_AREAS = Object.freeze([
  [/^\/api\/admin\/analytics(?:\/|$)/u, "analytics"],
  [/^\/api\/admin\/(?:public-orders|order-deliveries|deliveries)(?:\/|$)/u, "orders"],
  [/^\/api\/admin\/bank-accounts(?:\/|$)/u, "finance"],
  [/^\/api\/admin\/finance\/reconciliation(?:\/|$)/u, "finance"],
  [/^\/api\/admin\/payments\/reconciliation(?:\/|$)/u, "sales"],
  [/^\/api\/admin\/(?:products|categories|catalog|catalog-settings|photos|product-templates|promotions)(?:\/|$)/u, "catalog"],
  [/^\/api\/admin\/(?:stock|stock-movements|inventory|inventory-reservations)(?:\/|$)/u, "inventory"],
  [/^\/api\/admin\/locations\/(?:branches|warehouses|stock|transfers)(?:\/|$)/u, "inventory"],
  [/^\/api\/admin\/commerce\/(?:products|bundles)(?:\/|$)/u, "catalog"],
  [/^\/api\/admin\/after-sales(?:\/|$)/u, "orders"],
  [/^\/api\/admin\/(?:credits|customers|sales\/orders|sales\/credit-summary)(?:\/|$)/u, "credits"],
  [/^\/api\/admin\/(?:sales|operating-expenses|expenses|cash-register)(?:\/|$)/u, "sales"],
  [/^\/api\/admin\/(?:suppliers|purchases)(?:\/|$)/u, "inventory"],
  [/^\/api\/admin\/(?:notifications|push)(?:\/|$)/u, "orders"],
  [/^\/api\/admin\/(?:settings|currencies|currency-settings|storefront-settings|contacts)(?:\/|$)/u, "settings"],
]);

export function permissionForAdminRoute(pathname, method = "GET") {
  const path = String(pathname ?? "");
  const verb = String(method).toUpperCase();
  if (path === "/api/admin/advisor/fragrance-search") return verb === "GET" ? "catalog.read" : "catalog.write";
  if (path === "/api/admin/bootstrap-data" && verb === "GET") return "admin.access";
  if (/^\/api\/admin\/reviews(?:\/|$)/u.test(path)) return verb === "GET" ? "orders.read" : "orders.write";
  // Security endpoints have a second, narrower audit/backups permission guard in the Worker.
  if (path.startsWith("/api/admin/security/")) return "admin.access";
  if (path === "/api/admin/bank-accounts/options" && verb === "GET") {
    return "sales.read";
  }
  if (/^\/api\/admin\/public-orders\/[^/]+\/payments$/u.test(path) ||
      /^\/api\/admin\/payments\/reconciliation$/u.test(path)) {
    return "sales." + (String(method).toUpperCase() === "GET" ? "read" : "write");
  }
  if (path.startsWith("/api/admin/purchases/") && path.endsWith("/receive") && String(method).toUpperCase() === "POST") {
    return "inventory.write";
  }
  if (path.startsWith("/api/admin/purchases/") && path.endsWith("/payments")) {
    return "procurement." + (String(method).toUpperCase() === "GET" ? "read" : "write");
  }
  if (path === "/api/admin/purchases") {
    return String(method).toUpperCase() === "GET" ? "inventory.read" : "procurement.write";
  }
  if (path === "/api/admin/suppliers" || path.startsWith("/api/admin/suppliers/")) {
    return String(method).toUpperCase() === "GET" ? "procurement.read" : "procurement.write";
  }
  if (/^\/api\/admin\/after-sales-policy(?:\/|$)/u.test(path)) {
    return "settings." + (String(method).toUpperCase() === "GET" ? "read" : "write");
  }
  if (/^\/api\/admin\/(?:delivery-zones|delivery-carriers)(?:\/|$)/u.test(path)) {
    return String(method).toUpperCase() === "GET" ? "orders.read" : "settings.write";
  }
  if (/^\/api\/admin\/(?:staff|roles|audit)(?:\/|$)/u.test(path)) return "staff.manage";
  const area = ROUTE_AREAS.find(([pattern]) => pattern.test(path))?.[1];
  if (!area) return "admin.unknown";
  return area + (String(method).toUpperCase() === "GET" ? ".read" : ".write");
}

export function canAccessAdminRoute(session, pathname, method = "GET") {
  const path = String(pathname ?? "");
  const verb = String(method).toUpperCase();

  // The read-only cash-register session endpoint is also a finance data source.
  // Finance readers may inspect the expected/last-counted balance, but sales
  // permissions remain required for opening, closing, or recording cash movements.
  if (path === "/api/admin/cash-register/session" && verb === "GET") {
    return hasAdminPermission(session, "sales.read") ||
      hasAdminPermission(session, "finance.read");
  }

  return hasAdminPermission(session, permissionForAdminRoute(path, verb));
}
