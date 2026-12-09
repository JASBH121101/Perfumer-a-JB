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
  assert.match(migration, /status IN \('started', 'succeeded', 'failed', 'verified'\)/u);
});


test("Worker enforces RBAC before routes and persists security denials", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(worker, /if \(!canAccessAdminRoute\(session, pathname, request\.method\)\)/u);
  assert.match(worker, /canAccessAdminSecurityRoute\(session, pathname\)/u);
  assert.match(worker, /recordSecurityEvent\(/u);
  assert.match(worker, /\/api\/admin\/security\/audit/u);
  assert.match(worker, /\/api\/admin\/security\/backups/u);
  assert.match(worker, /verificationEvidence: body\.verificationEvidence/u);
  assert.match(worker, /manualRegistryOnly: true/u);
  assert.match(worker, /AdminSecurityConflictError/u);
});

test("owner security registry UI is restricted and discloses manual backup semantics", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/assets/admin-security-management.js", import.meta.url), "utf8");
  assert.match(html, /id="admin-security-management"[^>]*hidden/u);
  assert.match(html, /id="admin-security-audit-list"/u);
  assert.match(html, /id="security-backup-register-form"/u);
  assert.match(html, /admin-security-management\.js/u);
  assert.match(html, /No crea copias en Neon o R2 ni ejecuta restauraciones/u);
  assert.match(script, /currentUser\?\.isOwner === true/u);
  assert.match(script, /verificationEvidence/u);
  assert.match(script, /no ejecuta la restauración/u);
  assert.match(script, /api\/admin\/security\/audit/u);
  assert.match(script, /api\/admin\/security\/backups/u);
});
