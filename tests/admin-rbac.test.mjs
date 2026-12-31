import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const STAFF_PASSWORD_FIXTURE = ["staff", "test", "password", "123"].join("-");

import {
  ADMIN_ROLE_DEFINITIONS,
  canAccessAdminRoute,
  normalizeAdminStaffInput,
  permissionForAdminRoute,
  permissionsForRole,
} from "../src/domain/admin-rbac.mjs";
import {
  AdminStaffConflictError,
  PostgresAdminStaffRepository,
} from "../src/platform/postgres-admin-staff-repository.mjs";

test("role matrix follows least privilege and reserves personnel administration for owner", () => {
  assert.deepEqual(ADMIN_ROLE_DEFINITIONS.map(role => role.key), [
    "manager", "warehouse", "sales", "support", "catalog",
  ]);
  assert.ok(permissionsForRole("warehouse").includes("inventory.write"));
  assert.ok(!permissionsForRole("warehouse").includes("sales.write"));
  assert.ok(!permissionsForRole("warehouse").includes("orders.read"), "Warehouse must not read customer orders");
  assert.ok(!permissionsForRole("manager").includes("staff.manage"));
  assert.ok(permissionsForRole("manager").includes("procurement.read"));
  assert.ok(permissionsForRole("manager").includes("procurement.write"));
  assert.ok(permissionsForRole("manager").includes("finance.read"));
  assert.ok(permissionsForRole("manager").includes("finance.write"));
  assert.ok(!permissionsForRole("sales").includes("finance.read"));
  assert.ok(!permissionsForRole("warehouse").includes("finance.write"));
  assert.ok(!permissionsForRole("sales").includes("settings.write"));
});

test("route permissions distinguish read and write operations", () => {
  assert.equal(permissionForAdminRoute("/api/admin/products", "GET"), "catalog.read");
  assert.equal(permissionForAdminRoute("/api/admin/categories", "GET"), "catalog.read");
  assert.equal(permissionForAdminRoute("/api/admin/categories", "POST"), "catalog.write");
  assert.equal(permissionForAdminRoute("/api/admin/categories/category-1/parent", "PATCH"), "catalog.write");
  assert.equal(permissionForAdminRoute("/api/admin/products", "POST"), "catalog.write");
  assert.equal(permissionForAdminRoute("/api/admin/advisor/fragrance-search", "POST"), "catalog.write");
  assert.equal(permissionForAdminRoute("/api/admin/advisor/fragrance-search", "GET"), "catalog.read");
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("catalog") } }, "/api/admin/advisor/fragrance-search", "POST"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/advisor/fragrance-search", "POST"), false);
  assert.equal(permissionForAdminRoute("/api/admin/credits", "GET"), "credits.read");
  assert.equal(permissionForAdminRoute("/api/admin/sales/orders/order-123/adjustments", "GET"), "credits.read");
  assert.equal(permissionForAdminRoute("/api/admin/sales/orders/order-123/adjustments", "POST"), "credits.write");
  assert.equal(permissionForAdminRoute("/api/admin/public-orders/123/payments", "GET"), "sales.read");
  assert.equal(permissionForAdminRoute("/api/admin/public-orders/123/payments", "POST"), "sales.write");
  assert.equal(permissionForAdminRoute("/api/admin/staff", "GET"), "staff.manage");
  assert.equal(permissionForAdminRoute("/api/admin/catalog-settings", "PUT"), "catalog.write");
  assert.equal(permissionForAdminRoute("/api/admin/operating-expenses", "POST"), "sales.write");
  assert.equal(permissionForAdminRoute("/api/admin/bank-accounts", "GET"), "finance.read");
  assert.equal(permissionForAdminRoute("/api/admin/bank-accounts", "POST"), "finance.write");
  assert.equal(permissionForAdminRoute("/api/admin/bank-accounts/transfers", "POST"), "finance.write");
  assert.equal(permissionForAdminRoute("/api/admin/finance/reconciliation", "GET"), "finance.read");
  assert.equal(permissionForAdminRoute("/api/admin/purchases", "POST"), "procurement.write");
  assert.equal(permissionForAdminRoute("/api/admin/locations/branches", "GET"), "inventory.read");
  assert.equal(permissionForAdminRoute("/api/admin/locations/warehouses", "POST"), "inventory.write");
  assert.equal(permissionForAdminRoute("/api/admin/locations/transfers/transfer-1/status", "PATCH"), "inventory.write");
  assert.equal(permissionForAdminRoute("/api/admin/purchases", "GET"), "inventory.read");
  assert.equal(permissionForAdminRoute("/api/admin/purchases", "POST"), "procurement.write");
  assert.equal(permissionForAdminRoute("/api/admin/purchases/purchase-1/receive", "POST"), "inventory.write");
  assert.equal(permissionForAdminRoute("/api/admin/purchases/purchase-1/payments", "GET"), "procurement.read");
  assert.equal(permissionForAdminRoute("/api/admin/purchases/purchase-1/payments", "POST"), "procurement.write");
  assert.equal(permissionForAdminRoute("/api/admin/suppliers", "GET"), "procurement.read");
  assert.equal(permissionForAdminRoute("/api/admin/suppliers/supplier-1", "PUT"), "procurement.write");
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/purchases/purchase-1/receive", "POST"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/purchases", "GET"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/purchases", "POST"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/purchases/purchase-1/payments", "GET"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/suppliers", "GET"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("manager") } }, "/api/admin/purchases", "POST"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("manager") } }, "/api/admin/bank-accounts", "POST"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("sales") } }, "/api/admin/bank-accounts", "GET"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("sales") } }, "/api/admin/purchases", "POST"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("sales") } }, "/api/admin/suppliers", "GET"), false);
  const warehouseSession = {
    user: { isOwner: false, permissions: permissionsForRole("warehouse") },
  };
  assert.equal(canAccessAdminRoute(warehouseSession, "/api/admin/locations/branches", "GET"), true);
  assert.equal(canAccessAdminRoute(warehouseSession, "/api/admin/locations/transfers", "POST"), true);
  assert.equal(canAccessAdminRoute(warehouseSession, "/api/admin/staff", "GET"), false);
  assert.equal(permissionForAdminRoute("/api/admin/after-sales-policy", "GET"), "settings.read");
  assert.equal(permissionForAdminRoute("/api/admin/after-sales-policy", "PUT"), "settings.write");
  assert.equal(permissionForAdminRoute("/api/admin/delivery-zones", "GET"), "orders.read");
  assert.equal(permissionForAdminRoute("/api/admin/delivery-zones", "POST"), "settings.write");
  assert.equal(permissionForAdminRoute("/api/admin/notifications", "GET"), "orders.read");
  assert.equal(permissionForAdminRoute("/api/admin/notifications/notification-1/resolve", "PATCH"), "orders.write");
  assert.equal(permissionForAdminRoute("/api/admin/push/subscriptions", "POST"), "orders.write");
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("support") } }, "/api/admin/notifications", "GET"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: permissionsForRole("warehouse") } }, "/api/admin/notifications", "GET"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: true } }, "/api/admin/staff", "GET"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: ["inventory.read"] } }, "/api/admin/stock", "GET"), true);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: ["inventory.read"] } }, "/api/admin/stock", "POST"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: ["orders.read"] } }, "/api/admin/public-orders/123/payments", "GET"), false);
  assert.equal(canAccessAdminRoute({ user: { isOwner: false, permissions: ["sales.read"] } }, "/api/admin/public-orders/123/payments", "GET"), true);
});

test("finance readers may read the cash-register liquidity snapshot without sales write access", () => {
  const financeReader = {
    user: { isOwner: false, permissions: ["finance.read"] },
  };
  const salesReader = {
    user: { isOwner: false, permissions: ["sales.read"] },
  };
  const warehouse = {
    user: { isOwner: false, permissions: ["inventory.read"] },
  };

  assert.equal(canAccessAdminRoute(financeReader, "/api/admin/cash-register/session", "GET"), true);
  assert.equal(canAccessAdminRoute(salesReader, "/api/admin/cash-register/session", "GET"), true);
  assert.equal(canAccessAdminRoute(warehouse, "/api/admin/cash-register/session", "GET"), false);
  assert.equal(canAccessAdminRoute(financeReader, "/api/admin/cash-register/open", "POST"), false);
  assert.equal(canAccessAdminRoute(financeReader, "/api/admin/cash-register/movements", "POST"), false);
});

test("staff input normalizes usernames and validates credentials and role", () => {
  const input = normalizeAdminStaffInput({
    username: "  Steven.WH ",
    displayName: "  Steven   Blanco ",
    email: " STEVEN@example.com ",
    password: STAFF_PASSWORD_FIXTURE,
    roleKey: "WAREHOUSE",
  });
  assert.equal(input.username, "steven.wh");
  assert.equal(input.displayName, "Steven Blanco");
  assert.equal(input.email, "steven@example.com");
  assert.equal(input.roleKey, "warehouse");
  assert.throws(() => normalizeAdminStaffInput({
    username: "x", displayName: "A", password: "1234567", roleKey: "owner",
  }), /usuario|nombre|contraseña|rol/iu);
  assert.throws(() => normalizeAdminStaffInput({
    username: "valid.user", displayName: "Valid User", email: "invalid", password: STAFF_PASSWORD_FIXTURE, roleKey: "sales",
  }), /correo/u);
});

class StaffDatabase {
  constructor() { this.statements = []; this.batchResults = null; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      sql,
      get values() { return values; },
      bind(...args) { values = args; return this; },
      async all() {
        database.statements.push({ sql, values });
        if (sql.includes("FROM admin_roles")) return { success: true, results: [
          { role_key: "warehouse", label: "Bodega", permissions_json: ["admin.access", "inventory.read"] },
        ] };
        if (sql.includes("FROM admin_users u")) return { success: true, results: [
          { id: "staff-1", username: "staff", display_name: "Colaborador", is_owner: 0, is_active: 1, role_key: "warehouse", role_label: "Bodega" },
        ] };
        if (sql.includes("FROM admin_audit_log")) return { success: true, results: [
          { id: "audit-1", actor_id: "owner-1", actor_name: "Propietario", action: "staff.created", resource_type: "admin_user", resource_id: "staff-1", metadata_json: { roleKey: "warehouse" }, created_at: "2026-12-09T12:00:00.000Z" },
        ] };
        return { success: true, results: [] };
      },
    };
  }
  async batch(statements, { validateResults } = {}) {
    this.statements.push(...statements.map(item => ({ sql: item.sql, values: item.values })));
    const results = this.batchResults || statements.map((item, index) => ({
      success: true, results: index === 0 && item.sql.startsWith("SELECT")
        ? [{ id: "staff-1", is_owner: 0 }]
        : [{ id: "row-" + index }],
    }));
    if (validateResults) await validateResults(results);
    return results;
  }
}

test("staff repository lists roles, users and audit records without password hashes", async () => {
  const database = new StaffDatabase();
  const repository = new PostgresAdminStaffRepository(database);
  assert.equal((await repository.listRoles())[0].roleKey, "warehouse");
  const staff = await repository.listStaff();
  assert.equal(staff[0].roleLabel, "Bodega");
  assert.equal(staff[0].isActive, true);
  assert.equal("passwordHash" in staff[0], false);
  const audit = await repository.listAudit(25);
  assert.equal(audit[0].action, "staff.created");
  assert.equal(audit[0].actorName, "Propietario");
});

test("staff creation writes account, role assignment and audit event in one transaction", async () => {
  const database = new StaffDatabase();
  const repository = new PostgresAdminStaffRepository(database, {
    clock: () => new Date("2026-12-09T12:00:00.000Z"),
    idFactory: () => "audit-123",
  });
  const created = await repository.createStaff({
    id: "staff-1", username: "staff.one", email: null,
    displayName: "Colaborador", passwordHash: "pbkdf2-hash", roleKey: "warehouse",
  }, { actor: { id: "owner-1" } });
  assert.equal(created.roleKey, "warehouse");
  assert.equal(database.statements.length, 3);
  assert.match(database.statements[0].sql, /is_owner, is_active/u);
  assert.match(database.statements[2].sql, /staff\.created/u);
  assert.equal(database.statements[0].values[4], "pbkdf2-hash");
});

test("staff role assignment and activation are transactional and owner-safe", async () => {
  const database = new StaffDatabase();
  const repository = new PostgresAdminStaffRepository(database, {
    clock: () => new Date("2026-12-09T12:00:00.000Z"),
    idFactory: () => "audit-123",
  });
  assert.deepEqual(await repository.assignRole("staff-1", "sales", { actor: { id: "owner-1" } }), {
    id: "staff-1", roleKey: "sales",
  });
  assert.match(database.statements[1].sql, /ON CONFLICT \(user_id\) DO UPDATE/u);
  await repository.setActive("staff-1", false, { actor: { id: "owner-1" } });
  assert.equal(database.statements.at(-1).values[2], "staff.deactivated");
  database.batchResults = [
    { results: [{ id: "owner-1", is_owner: 1 }] },
    { results: [] },
    { results: [] },
  ];
  await assert.rejects(
    () => repository.assignRole("owner-1", "warehouse", { actor: { id: "owner-1" } }),
    error => error instanceof AdminStaffConflictError,
  );
  await assert.rejects(
    () => repository.setActive("owner-1", false, { actor: { id: "owner-1" } }),
    /desactivar tu propia/u,
  );
});

test("Admin auth session query resolves role claims and Worker guards protected routes", async () => {
  const auth = await readFile(new URL("../src/platform/admin-auth.mjs", import.meta.url), "utf8");
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(auth, /LEFT JOIN admin_user_roles/u);
  assert.match(auth, /permissions_json/u);
  assert.match(auth, /isOwner/u);
  const guard = worker.indexOf("if (!canAccessAdminRoute(session, pathname, request.method))");
  const session = worker.indexOf("const session = await requireAdmin(request, database, now)", worker.indexOf("async function handleAdmin"));
  assert.ok(guard > session);
  assert.match(worker, /hashPassword\(input\.password, env\.AUTH_PEPPER\)/u);
  assert.match(worker, /assertSameOrigin\(request, url, env\)/u);
  assert.match(worker, /staffRepository\.listAudit/u);
});

test("RBAC migration seeds fixed least-privilege roles and indexed audit history", async () => {
  const migration = await readFile(new URL("../migrations/0027_admin_roles_permissions_audit.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_roles/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_user_roles/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS admin_audit_log/u);
  assert.match(migration, /WHERE is_owner = 0/u);
  assert.match(migration, /ON CONFLICT \(role_key\) DO UPDATE/u);
});

test("Security panel keeps staff, audit, encrypted backups and passkeys behind their owner and RBAC guards", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/assets/admin-staff-management.js", import.meta.url), "utf8");
  const securityManager = await readFile(new URL("../public/assets/admin-security-management.js", import.meta.url), "utf8");
  const serviceWorker = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  const securityStart = html.indexOf('id="admin-panel-security"');
  const settingsStart = html.indexOf('id="admin-panel-settings"');
  const securityPanel = html.slice(securityStart, html.indexOf('id="product-editor"', securityStart));
  const settingsPanel = html.slice(settingsStart, securityStart);

  assert.match(html, /id="admin-nav-security"[^>]*aria-controls="admin-panel-security"/u);
  assert.match(securityPanel, /data-admin-panel="security"/u);
  assert.match(securityPanel, /data-operation-view="security-menu"/u);
  assert.match(securityPanel, /data-operation-open="staff"/u);
  assert.match(securityPanel, /data-operation-open="audit-backups"/u);
  assert.match(securityPanel, /data-operation-open="account"/u);
  assert.match(securityPanel, /data-operation-view="audit-backups"/u);
  assert.match(securityPanel, /id="admin-staff-form"/u);
  assert.match(securityPanel, /id="admin-staff-audit-list"/u);
  assert.match(securityPanel, /id="admin-security-management"/u);
  assert.match(securityPanel, /id="security-backup-register-form"/u);
  assert.match(securityPanel, /id="admin-passkeys-card"/u);
  assert.match(securityPanel, /id="logout-button"/u);
  assert.match(securityPanel, /id="remember-session-setting"/u);
  assert.match(settingsPanel, /data-operation-open="data"/u);
  assert.match(settingsPanel, /id="export-json"/u);
  assert.doesNotMatch(settingsPanel, /id="admin-security-management"|id="admin-staff-form"|id="admin-passkeys-card"/u);

  assert.match(script, /isOwner !== true/u);
  assert.match(script, /data-staff-role/u);
  assert.match(script, /getAdminRouteAccess\(user\)/u);
  assert.match(script, /canAccessAdminPanel\(routeAccess, panelKey\)/u);
  assert.match(script, /admin-route-access\.mjs\?v=20261231-maison-jb-route-access-organization-promotions-v3/u);
  assert.match(script, /const securityPanel = document\.querySelector\("#admin-panel-security"\)/u);
  assert.match(script, /dashboard\.dataset\.activeModule === "security"/u);
  assert.doesNotMatch(script, /canInventory/u);
  assert.match(securityManager, /currentUser\?\.isOwner/u);
  assert.match(securityManager, /event\.detail\?\.module === "security"/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v125/u);
  assert.match(serviceWorker, /admin-staff-management\.js/u);
  assert.match(serviceWorker, /admin-security-management\.js/u);
  assert.match(serviceWorker, /admin-public-orders\.js/u);
});


test("sales staff can read safe bank account options without finance access", () => {
  const salesSession = { user: { permissions: ["sales.read"] } };
  assert.equal(permissionForAdminRoute("/api/admin/bank-accounts/options", "GET"), "sales.read");
  assert.equal(canAccessAdminRoute(salesSession, "/api/admin/bank-accounts/options", "GET"), true);
  assert.equal(canAccessAdminRoute(salesSession, "/api/admin/bank-accounts", "GET"), false);
});
test("unmapped Admin routes fail closed while known shared and restricted routes retain explicit access", () => {
  const manager = { user: { isOwner: false, permissions: permissionsForRole("manager") } };
  const warehouse = { user: { isOwner: false, permissions: permissionsForRole("warehouse") } };
  const sales = { user: { isOwner: false, permissions: permissionsForRole("sales") } };
  const owner = { user: { isOwner: true, permissions: ["*"] } };

  assert.equal(permissionForAdminRoute("/api/admin/bootstrap-data", "GET"), "admin.access");
  assert.equal(canAccessAdminRoute(warehouse, "/api/admin/bootstrap-data", "GET"), true);
  assert.equal(permissionForAdminRoute("/api/admin/reviews", "GET"), "orders.read");
  assert.equal(permissionForAdminRoute("/api/admin/reviews/review-1", "PATCH"), "orders.write");
  assert.equal(canAccessAdminRoute(sales, "/api/admin/reviews", "GET"), true);
  assert.equal(canAccessAdminRoute(warehouse, "/api/admin/reviews", "GET"), false);
  assert.equal(permissionForAdminRoute("/api/admin/security/audit", "GET"), "admin.access");
  assert.equal(permissionForAdminRoute("/api/admin/future-sensitive-feature", "GET"), "admin.unknown");
  assert.equal(canAccessAdminRoute(manager, "/api/admin/future-sensitive-feature", "GET"), false);
  assert.equal(canAccessAdminRoute(warehouse, "/api/admin/future-sensitive-feature", "POST"), false);
  assert.equal(canAccessAdminRoute(owner, "/api/admin/future-sensitive-feature", "GET"), true);
});

test("migration 0040 aligns the persisted manager role with the TypeScript finance matrix", async () => {
  const migration = await readFile(new URL("../migrations/0040_manager_finance_permissions.sql", import.meta.url), "utf8");
  assert.match(migration, /UPDATE admin_roles/u);
  assert.match(migration, /role_key = 'manager'/u);
  assert.match(migration, /finance\.read/u);
  assert.match(migration, /finance\.write/u);
  assert.match(migration, /jsonb_array_elements_text/u);
  assert.match(migration, /SELECT DISTINCT/u);
  assert.doesNotMatch(migration, /UPDATE admin_user_roles|DELETE FROM admin_roles/u);
});


test("Admin navigation mirrors existing read/write scopes for Finance, Catalog, Orders and Inventory", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const staff = await readFile(new URL("../public/assets/admin-staff-management.js", import.meta.url), "utf8");
  const commerce = await readFile(new URL("../public/assets/admin-commerce-operations.js", import.meta.url), "utf8");
  const orders = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(html, /data-catalog-open="bundles"/u);
  assert.match(staff, /action === "bundles"\) button\.hidden = !canCatalogWrite/u);
  assert.match(staff, /reconciliation\.hidden = !has\("sales\.read"\)/u);
  assert.match(staff, /afterSalesForm\.hidden = !has\("orders\.write"\)/u);
  assert.match(staff, /dashboard\.dataset\.canWriteOrders = has\("orders\.write"\)/u);
  assert.match(staff, /dashboard\.dataset\.canWriteInventory = has\("inventory\.write"\)/u);
  assert.match(orders, /dashboard\?\.dataset\.canWriteInventory === "true"/u);
  assert.match(orders, /dashboard\?\.dataset\.canWriteSales === "true"/u);
  assert.match(commerce, /dashboard\?\.dataset\.canWriteOrders === "true"/u);
});
