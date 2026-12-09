export const ADMIN_PERMISSIONS = Object.freeze([
  "dashboard.read", "catalog.read", "catalog.write", "orders.read", "orders.write",
  "sales.read", "sales.write", "customers.read", "customers.write",
  "inventory.read", "inventory.write", "inventory.transfer", "delivery.write",
  "finance.read", "finance.write", "procurement.read", "procurement.write", "staff.read", "staff.write",
  "audit.read", "backups.manage", "settings.read", "settings.write",
]);

const SECURITY_ROUTE_RULES = Object.freeze([
  [/^\/api\/admin\/security\/audit(?:\/|$)/u, "audit.read"],
  [/^\/api\/admin\/security\/backups(?:\/|$)/u, "backups.manage"],
]);

function readSessionPermissions(session) {
  const permissions = Array.isArray(session?.user?.permissions)
    ? session.user.permissions
    : Array.isArray(session?.permissions) ? session.permissions : [];
  return permissions.filter(permission => typeof permission === "string");
}

export function hasAdminPermission(session, permission) {
  if (!ADMIN_PERMISSIONS.includes(permission)) throw new TypeError("Permiso desconocido");
  if (session?.user?.isOwner === true || session?.isOwner === true) return true;
  return readSessionPermissions(session).includes(permission);
}

export function canReadAdminFinancialData(session) {
  return hasAdminPermission(session, "sales.read") || hasAdminPermission(session, "finance.read");
}

export function filterAdminProductForSession(product, session) {
  if (!product || typeof product !== "object" || Array.isArray(product) ||
      canReadAdminFinancialData(session)) return product;
  const {
    purchaseCost,
    purchaseCostCurrencyCode,
    ...safeProduct
  } = product;
  return safeProduct;
}

export function filterAdminBootstrapDataForSession(data, session) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const canReadSettings = hasAdminPermission(session, "settings.read");
  const safe = {
    ...data,
    products: Array.isArray(data.products)
      ? data.products.map(product => filterAdminProductForSession(product, session))
      : data.products,
  };
  if (!canReadSettings) {
    delete safe.currencySettings;
    delete safe.contacts;
  }
  return safe;
}

export function filterInventoryIntelligenceForSession(items, session) {
  if (!Array.isArray(items) || canReadAdminFinancialData(session)) return items;
  return items.map(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    const {
      currency,
      stockValue,
      currentUnitCost,
      lastPurchaseCost,
      lastPurchaseCurrency,
      lastSupplierName,
      ...operational
    } = item;
    return operational;
  });
}

export function canReadProcurementFinancialData(session) {
  return hasAdminPermission(session, "procurement.read");
}

export function filterAdminPurchaseForSession(purchase, session) {
  if (!purchase || typeof purchase !== "object" || Array.isArray(purchase) ||
      canReadProcurementFinancialData(session)) return purchase;
  const {
    currency, baseCurrency, exchangeRate, subtotal, discount, total,
    baseSubtotal, baseDiscount, baseTotal, paid, balance, dueDate, notes,
    payments, ...operational
  } = purchase;
  operational.items = Array.isArray(purchase.items)
    ? purchase.items.map(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const {
        unitCost, lineTotal, unitCostBase, lineTotalBase, ...safeItem
      } = item;
      return safeItem;
    })
    : purchase.items;
  return operational;
}

export function assertAdminPermission(session, permission) {
  if (!hasAdminPermission(session, permission)) {
    const error = new Error("No tenés permiso para realizar esta acción");
    error.code = "permission_denied";
    throw error;
  }
  return true;
}

export function permissionForSecurityRoute(pathname) {
  const path = String(pathname ?? "");
  return SECURITY_ROUTE_RULES.find(([pattern]) => pattern.test(path))?.[1] ?? null;
}

export function canAccessAdminSecurityRoute(session, pathname) {
  const permission = permissionForSecurityRoute(pathname);
  return permission !== null && hasAdminPermission(session, permission);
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
