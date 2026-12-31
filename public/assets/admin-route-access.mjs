export const ADMIN_ROUTE_PANEL_MAP = Object.freeze({
  home: Object.freeze(["home"]),
  catalog: Object.freeze(["catalog", "pdf"]),
  organization: Object.freeze(["organization"]),
  promotions: Object.freeze(["promotions"]),
  purchases: Object.freeze(["catalog"]),
  inventory: Object.freeze(["home"]),
  sales: Object.freeze(["sales"]),
  orders: Object.freeze(["orders"]),
  logistics: Object.freeze(["orders"]),
  customers: Object.freeze(["credits"]),
  credits: Object.freeze(["credits"]),
  finance: Object.freeze(["expenses"]),
  reports: Object.freeze(["home"]),
  settings: Object.freeze(["settings"]),
  security: Object.freeze(["security"]),
  creative: Object.freeze(["creative"]),
});

export const ADMIN_ROUTE_KEYS = Object.freeze(Object.keys(ADMIN_ROUTE_PANEL_MAP));

export function getAdminRouteAccess(user) {
  const permissions = new Set(Array.isArray(user?.permissions) ? user.permissions : []);
  const owner = user?.isOwner === true;
  const has = permission => owner || permissions.has(permission);

  return Object.freeze({
    home: has("analytics.read") || has("inventory.read"),
    catalog: has("catalog.read"),
    organization: has("catalog.write"),
    promotions: has("catalog.write"),
    purchases: has("procurement.read") || has("inventory.read"),
    inventory: has("inventory.read"),
    sales: has("sales.read"),
    orders: has("orders.read"),
    logistics: has("orders.read"),
    customers: has("credits.read") || has("orders.read"),
    credits: has("credits.read"),
    finance: has("sales.read") || has("finance.read"),
    reports: has("analytics.read"),
    settings: has("settings.read"),
    security: has("staff.manage") || has("audit.read") || has("backups.manage"),
    creative: has("catalog.write"),
  });
}

export function canAccessAdminPanel(routeAccess, panelKey) {
  return Object.entries(ADMIN_ROUTE_PANEL_MAP).some(([route, panels]) =>
    panels.includes(panelKey) && routeAccess?.[route] === true
  );
}
