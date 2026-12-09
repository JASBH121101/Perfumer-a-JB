import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  ADMIN_PERMISSIONS,
  assertAdminPermission,
  canAccessAdminSecurityRoute,
  hasAdminPermission,
  normalizeSecurityAuditEvent,
} from "../src/domain/admin-access-control.mjs";

test("security checks consume effective permissions from the existing admin session", () => {
  const warehouse = {
    user: {
      isOwner: false,
      permissions: ["dashboard.read", "catalog.read", "inventory.read", "inventory.write", "inventory.transfer"],
    },
  };
  const financeAuditor = {
    user: { isOwner: false, permissions: ["finance.read", "audit.read"] },
  };
  assert.equal(hasAdminPermission(warehouse, "inventory.transfer"), true);
  assert.equal(hasAdminPermission(warehouse, "finance.write"), false);
  assert.equal(hasAdminPermission(financeAuditor, "finance.read"), true);
  assert.equal(hasAdminPermission(financeAuditor, "finance.write"), false);
  assert.equal(hasAdminPermission({ user: { isOwner: true } }, "staff.write"), true);
  assert.ok(ADMIN_PERMISSIONS.includes("backups.manage"));
});

test("security endpoints are deny-by-default and require explicit audit or backup permission", () => {
  const auditor = { user: { isOwner: false, permissions: ["audit.read"] } };
  const warehouse = { user: { isOwner: false, permissions: ["inventory.read"] } };
  assert.equal(canAccessAdminSecurityRoute(auditor, "/api/admin/security/audit"), true);
  assert.equal(canAccessAdminSecurityRoute(auditor, "/api/admin/security/backups"), false);
  assert.equal(canAccessAdminSecurityRoute(warehouse, "/api/admin/security/audit"), false);
  assert.equal(canAccessAdminSecurityRoute({ user: { isOwner: true } }, "/api/admin/security/backups"), true);
  assert.equal(canAccessAdminSecurityRoute({ user: { isOwner: false, permissions: ["audit.read"] } }, "/api/admin/bootstrap-data"), false);
  assert.equal(canAccessAdminSecurityRoute(auditor, "/api/admin/security/unknown"), false);
  assert.throws(
    () => assertAdminPermission(warehouse, "backups.manage"),
    error => error.code === "permission_denied",
  );
  assert.throws(() => hasAdminPermission({ user: { isOwner: true } }, "unlisted.permission"), TypeError);
  assert.equal(hasAdminPermission(null, "inventory.read"), false);
});

test("security audit events validate actor, action, outcome and bounded metadata", () => {
  const event = normalizeSecurityAuditEvent({
    actorId: "user-1",
    action: "orders.update",
    resourceType: "public_order",
    resourceId: "order-1",
    outcome: "success",
    metadata: { from: "received", to: "reviewing" },
  }, {
    idFactory: () => "event-1",
    now: "2026-12-09T02:00:00Z",
  });
  assert.equal(event.id, "event-1");
  assert.equal(event.metadata.to, "reviewing");
  assert.throws(() => normalizeSecurityAuditEvent({ action: "DROP TABLE", resourceType: "order" }), TypeError);
  assert.throws(() => normalizeSecurityAuditEvent({
    action: "orders.update",
    resourceType: "order",
    metadata: { large: "x".repeat(5000) },
  }), TypeError);
  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => normalizeSecurityAuditEvent({
    action: "orders.update", resourceType: "order", metadata: cyclic,
  }), TypeError);
});

test("Block 14 migration is additive and does not define or seed competing RBAC tables", async () => {
  const migration = await readFile(
    new URL("../migrations/0031_admin_rbac_audit.sql", import.meta.url),
    "utf8",
  );
  for (const table of ["admin_roles", "admin_user_roles", "admin_permissions", "admin_role_permissions"]) {
    assert.doesNotMatch(migration, new RegExp("CREATE TABLE IF NOT EXISTS " + table + "\\s*\\(", "u"));
    assert.doesNotMatch(migration, new RegExp("INSERT INTO " + table + "\\b", "u"));
  }
  assert.match(migration, /CREATE TABLE IF NOT EXISTS security_audit_log/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS security_backup_register/u);
  assert.match(migration, /migration 0027/u);
  assert.match(migration, /status IN \\('started', 'succeeded', 'failed', 'verified'\\)/u);
});
