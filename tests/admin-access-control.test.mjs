import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  ADMIN_PERMISSIONS,
  assertAdminPermission,
  hasAdminPermission,
  normalizeSecurityAuditEvent,
} from "../src/domain/admin-access-control.mjs";

test("permission checks consume the resolved session claims supplied by the Block 11 RBAC layer", () => {
  const warehouse = {
    user: {
      isOwner: false,
      permissions: ["dashboard.read", "catalog.read", "inventory.read", "inventory.write", "inventory.transfer"],
    },
  };
  const auditor = {
    user: {
      isOwner: false,
      permissions: ["dashboard.read", "catalog.read", "finance.read", "audit.read"],
    },
  };
  assert.equal(hasAdminPermission(warehouse, "inventory.transfer"), true);
  assert.equal(hasAdminPermission(warehouse, "finance.write"), false);
  assert.equal(hasAdminPermission(auditor, "finance.read"), true);
  assert.equal(hasAdminPermission(auditor, "finance.write"), false);
  assert.equal(hasAdminPermission({ user: { isOwner: true } }, "staff.write"), true);
  assert.equal(ADMIN_PERMISSIONS.includes("staff.write"), true);
});

test("permission checks fail closed for unauthorized users and unknown permissions", () => {
  assert.throws(
    () => assertAdminPermission({ user: { isOwner: false, permissions: ["sales.read"] } }, "staff.write"),
    error => error.code === "permission_denied",
  );
  assert.throws(
    () => hasAdminPermission({ user: { isOwner: true } }, "unlisted.permission"),
    TypeError,
  );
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
});

test("Block 14 migration is additive and does not define a competing RBAC schema", async () => {
  const migration = await readFile(
    new URL("../migrations/0031_admin_rbac_audit.sql", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS admin_roles\s*\(/u);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS admin_user_roles\s*\(/u);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS admin_permissions\s*\(/u);
  assert.doesNotMatch(migration, /CREATE TABLE IF NOT EXISTS admin_role_permissions\s*\(/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS security_audit_log/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS security_backup_register/u);
  assert.match(migration, /migration 0027/u);
  assert.match(migration, /status IN \('started', 'succeeded', 'failed', 'verified'\)/u);
});
