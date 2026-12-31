import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ADMIN_ROLE_DEFINITIONS, permissionsForRole } from "../src/domain/admin-rbac.mjs";
import {
  ADMIN_ROUTE_KEYS,
  ADMIN_ROUTE_PANEL_MAP,
  canAccessAdminPanel,
  getAdminRouteAccess,
} from "../public/assets/admin-route-access.mjs";

const EXPECTED_ROUTES = [
  "home", "catalog", "organization", "promotions", "purchases", "inventory", "sales", "orders", "logistics",
  "customers", "credits", "finance", "reports", "settings", "security", "creative",
];

test("the route access registry contains exactly the fourteen Admin destinations", () => {
  assert.deepEqual(ADMIN_ROUTE_KEYS, EXPECTED_ROUTES);
  assert.equal(Object.isFrozen(ADMIN_ROUTE_PANEL_MAP), true);
  for (const panels of Object.values(ADMIN_ROUTE_PANEL_MAP)) assert.equal(Object.isFrozen(panels), true);
});

test("route visibility preserves the existing least-privilege role matrix", () => {
  const expected = {
    manager: EXPECTED_ROUTES.filter(route => route !== "security"),
    warehouse: ["home", "catalog", "purchases", "inventory"],
    sales: ["home", "catalog", "sales", "orders", "logistics", "customers", "credits", "finance", "reports"],
    support: ["home", "catalog", "orders", "logistics", "customers", "reports"],
    catalog: ["home", "catalog", "organization", "promotions", "reports", "creative"],
  };

  for (const role of ADMIN_ROLE_DEFINITIONS) {
    const access = getAdminRouteAccess({ isOwner: false, permissions: permissionsForRole(role.key) });
    assert.deepEqual(
      EXPECTED_ROUTES.filter(route => access[route] === true),
      expected[role.key],
      "route visibility for role " + role.key,
    );
  }

  const ownerAccess = getAdminRouteAccess({ isOwner: true, permissions: [] });
  assert.deepEqual(EXPECTED_ROUTES.filter(route => ownerAccess[route] === true), EXPECTED_ROUTES);
  assert.deepEqual(
    EXPECTED_ROUTES.filter(route => getAdminRouteAccess(null)[route] === true),
    [],
    "missing user context must fail closed",
  );
});

test("shared physical panels are visible only through an allowed logical route", () => {
  const inventoryOnly = getAdminRouteAccess({ isOwner: false, permissions: ["inventory.read"] });
  const catalogRole = getAdminRouteAccess({
    isOwner: false,
    permissions: permissionsForRole("catalog"),
  });
  const support = getAdminRouteAccess({
    isOwner: false,
    permissions: permissionsForRole("support"),
  });

  assert.equal(inventoryOnly.catalog, false, "inventory access must not grant Catalog route access");
  assert.equal(inventoryOnly.purchases, true, "inventory access may open purchase/inventory operations");
  assert.equal(canAccessAdminPanel(inventoryOnly, "catalog"), true, "purchases still uses the shared Catalog panel");
  assert.equal(canAccessAdminPanel(inventoryOnly, "pdf"), false, "inventory access must not reveal PDF");
  assert.equal(canAccessAdminPanel(catalogRole, "catalog"), true);
  assert.equal(catalogRole.organization, true, "catalog writers can manage commercial organization");
  assert.equal(catalogRole.promotions, true, "catalog writers can manage promotions");
  assert.equal(canAccessAdminPanel(catalogRole, "organization"), true);
  assert.equal(canAccessAdminPanel(catalogRole, "promotions"), true);
  assert.equal(inventoryOnly.organization, false, "inventory access must not grant commercial organization management");
  assert.equal(inventoryOnly.promotions, false, "inventory access must not grant promotion management");
  assert.equal(canAccessAdminPanel(inventoryOnly, "organization"), false);
  assert.equal(canAccessAdminPanel(inventoryOnly, "promotions"), false);
  assert.equal(canAccessAdminPanel(catalogRole, "pdf"), true);
  assert.equal(catalogRole.creative, true, "catalog writers can create marketing assets");
  assert.equal(canAccessAdminPanel(catalogRole, "creative"), true);
  assert.equal(inventoryOnly.creative, false, "inventory access alone must not expose Creative Studio");
  assert.equal(canAccessAdminPanel(inventoryOnly, "creative"), false);
  assert.equal(canAccessAdminPanel(catalogRole, "settings"), false);
  assert.equal(canAccessAdminPanel(catalogRole, "security"), false);
  assert.equal(ADMIN_ROUTE_PANEL_MAP.security.includes("security"), true);
  assert.equal(ADMIN_ROUTE_PANEL_MAP.security.includes("settings"), false);
  const settingsOnly = getAdminRouteAccess({ isOwner: false, permissions: ["settings.read"] });
  assert.equal(settingsOnly.settings, true, "general settings permission keeps the Settings route");
  assert.equal(settingsOnly.security, false, "general settings permission must not expose the independent Security route");
  const auditOnly = getAdminRouteAccess({ isOwner: false, permissions: ["audit.read"] });
  assert.equal(auditOnly.settings, false, "audit permission must not reveal general Settings");
  assert.equal(auditOnly.security, true, "audit permission opens only the Security route");
  assert.equal(canAccessAdminPanel(auditOnly, "security"), true);
  assert.equal(canAccessAdminPanel(auditOnly, "settings"), false);
  assert.equal(canAccessAdminPanel(inventoryOnly, "security"), false);
  assert.equal(canAccessAdminPanel(support, "security"), false);
  assert.equal(canAccessAdminPanel(support, "orders"), true);
  assert.equal(canAccessAdminPanel(support, "credits"), true, "customer reviews share the existing Credits panel");
  assert.equal(canAccessAdminPanel(support, "expenses"), false);
  assert.equal(canAccessAdminPanel({}, "unknown"), false);
});

test("staff permission controller and PWA cache use the same pure route access module", async () => {
  const [staff, html, serviceWorker, navigation] = await Promise.all([
    readFile(new URL("../public/assets/admin-staff-management.js", import.meta.url), "utf8"),
    readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
    readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
    readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8"),
  ]);
  assert.match(staff, /getAdminRouteAccess\(user\)/u);
  assert.match(staff, /canAccessAdminPanel\(routeAccess, panelKey\)/u);
  assert.doesNotMatch(staff, /canInventory/u);
  assert.match(html, /admin-staff-management\.js\?v=20261221-split-security-routes-rbac-v7/u);
  assert.match(serviceWorker, /"\/assets\/admin-route-access\.mjs"/u);
  for (const route of EXPECTED_ROUTES) {
    assert.match(navigation, new RegExp("\\b" + route + "\\s*:", "u"), "navigation defines route " + route);
  }
});
