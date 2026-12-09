import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  ADMIN_PERMISSIONS,
  assertAdminPermission,
  canAccessAdminSecurityRoute,
  hasAdminPermission,
  normalizeSecurityAuditEvent,
  filterAdminBootstrapDataForSession,
  filterAdminPurchaseForSession,
  filterInventoryIntelligenceForSession,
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
  assert.equal(canAccessAdminSecurityRoute({ user: { isOwner: true } }, "/api/admin/security/backups/create"), true);
  assert.equal(canAccessAdminSecurityRoute({ user: { isOwner: true } }, "/api/admin/security/backups/backup-1/restore"), true);
  assert.equal(canAccessAdminSecurityRoute(warehouse, "/api/admin/security/backups/backup-1/restore"), false);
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
  assert.match(worker, /filterAdminBootstrapDataForSession\(bootstrap, session\)/u);
  assert.match(worker, /filterAdminProductForSession\(product, session\)/u);
  assert.match(worker, /canReadFinancialData: canReadAdminFinancialData\(session\)/u);
  assert.match(worker, /application\.createProduct\(input, \{ allowZeroPurchaseCost: !canReadFinancial \}\)/u);
  assert.match(worker, /preserveFinancials: !canReadFinancial/u);
  assert.match(worker, /filterAdminProductForSession\(product, session\) \}, 201\)/u);
  assert.match(worker, /filterAdminPurchaseForSession\(purchase, session\)/u);
  assert.match(worker, /filterInventoryIntelligenceForSession\(intelligence, session\)/u);
  assert.match(worker, /recordSecurityEvent\(/u);
  assert.match(worker, /\/api\/admin\/security\/audit/u);
  assert.match(worker, /\/api\/admin\/security\/backups/u);
  assert.match(worker, /verificationEvidence: body\.verificationEvidence/u);
  assert.match(worker, /manualRegistryOnly: true/u);
  assert.match(worker, /createEncryptedDatabaseBackup/u);
  assert.match(worker, /restoreEncryptedDatabaseBackup/u);
  assert.match(worker, /backup_restore_owner_required/u);
  assert.match(worker, /backup_create_owner_required/u);
  assert.match(worker, /admin\.mutation_succeeded/u);
  assert.match(worker, /RESTORE PERFUMERIA JB DATABASE/u);
  assert.match(worker, /preRestoreSnapshotSaved: true/u);
  assert.match(worker, /backup\.restored/u);
  assert.match(worker, /DELETE FROM auth_sessions/u);
  assert.match(worker, /allSessionsRevoked: true/u);
  assert.match(worker, /const restorationActor = \{ id: null, displayName: "Restauración de respaldo" \}/u);
  assert.match(worker, /AdminSecurityConflictError/u);
});

test("owner security panel exposes encrypted backup and guarded restore separately from manual references", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/assets/admin-security-management.js", import.meta.url), "utf8");
  assert.match(html, /id="admin-security-management"[^>]*hidden/u);
  assert.match(html, /id="admin-security-audit-list"/u);
  assert.match(html, /id="security-backup-register-form"/u);
  assert.match(html, /admin-security-management\.js/u);
  assert.match(html, /id="security-backup-create"/u);
  assert.match(html, /cifrada AES-256-GCM de PostgreSQL en el espacio privado de R2/u);
  assert.match(script, /currentUser\?\.isOwner === true/u);
  assert.match(script, /verificationEvidence/u);
  assert.match(script, /security\/backups\/create/u);
  assert.match(script, /security\/backups\//u);
  assert.match(script, /RESTORE PERFUMERIA JB DATABASE/u);
  assert.match(script, /window\.confirm/u);
  assert.match(script, /window\.prompt/u);
  assert.match(script, /clearAdminSessionToken\(\)/u);
  assert.match(script, /window\.location\.assign\("\/admin\/"\)/u);
  assert.match(html, /Registro externo manual/u);
  assert.match(script, /api\/admin\/security\/audit/u);
  assert.match(script, /api\/admin\/security\/backups/u);
});

test("catalog role can edit catalog but cannot read finance or order data", async () => {
  const { ADMIN_ROLE_DEFINITIONS, permissionsForRole } = await import("../src/domain/admin-rbac.mjs");
  const catalog = permissionsForRole("catalog");
  assert.ok(catalog.includes("catalog.read"));
  assert.ok(catalog.includes("catalog.write"));
  assert.ok(!catalog.includes("sales.read"));
  assert.ok(!catalog.includes("finance.read"));
  assert.ok(!catalog.includes("orders.read"));
  const warehouse = permissionsForRole("warehouse");
  assert.ok(!warehouse.includes("orders.read"));
  assert.equal(ADMIN_ROLE_DEFINITIONS.find(role => role.key === "warehouse").permissions.includes("orders.read"), false);
});

test("financial product costs and settings are redacted from sessions without matching permissions", () => {
  const warehouse = {
    user: { isOwner: false, permissions: ["admin.access", "catalog.read", "inventory.read", "inventory.write"] },
  };
  const owner = { user: { isOwner: true, permissions: ["*"] } };
  const source = {
    products: [{
      id: "product-1", name: "Perfume", stockQuantity: 8,
      purchaseCost: 550, purchaseCostCurrencyCode: "NIO", prices: { NIO: 850 },
    }],
    contacts: [{ id: "contact-1", phone: "88880000" }],
    currencySettings: { baseCurrency: "NIO", usdToNioRate: 36.5 },
    settings: { stockLowThreshold: 3 },
  };
  const safe = filterAdminBootstrapDataForSession(source, warehouse);
  assert.equal(safe.products[0].stockQuantity, 8);
  assert.deepEqual(safe.products[0].prices, { NIO: 850 });
  assert.equal("purchaseCost" in safe.products[0], false);
  assert.equal("purchaseCostCurrencyCode" in safe.products[0], false);
  assert.equal("currencySettings" in safe, false);
  assert.equal("contacts" in safe, false);
  assert.equal(source.products[0].purchaseCost, 550, "Redaction must not mutate repository results");

  const ownerData = filterAdminBootstrapDataForSession(source, owner);
  assert.equal(ownerData.products[0].purchaseCost, 550);
  assert.equal(ownerData.currencySettings.usdToNioRate, 36.5);
  assert.equal(ownerData.contacts.length, 1);
});

test("warehouse purchase reads preserve receiving data but never expose costs or payment balances", () => {
  const warehouse = {
    user: { isOwner: false, permissions: ["admin.access", "inventory.read", "inventory.write"] },
  };
  const owner = { user: { isOwner: true } };
  const order = {
    id: "purchase-1", supplierId: "supplier-1", supplierName: "Proveedor",
    status: "reserved", invoiceNumber: "INV-1", receivedAt: null,
    currency: "USD", baseCurrency: "NIO", exchangeRate: 36.5,
    subtotal: 100, discount: 0, total: 100, baseSubtotal: 3650,
    baseDiscount: 0, baseTotal: 3650, paid: 50, balance: 50,
    dueDate: "2026-12-20", notes: "Condiciones de pago",
    items: [{
      id: "item-1", productId: "product-1", productName: "Perfume",
      quantity: 4, unitCost: 25, lineTotal: 100,
      unitCostBase: 912.5, lineTotalBase: 3650,
    }],
  };
  const safe = filterAdminPurchaseForSession(order, warehouse);
  assert.equal(safe.id, "purchase-1");
  assert.equal(safe.status, "reserved");
  assert.equal(safe.items[0].quantity, 4);
  for (const field of ["currency", "baseCurrency", "exchangeRate", "total", "paid", "balance", "dueDate", "notes"]) {
    assert.equal(field in safe, false, field + " must not be returned to warehouse");
  }
  for (const field of ["unitCost", "lineTotal", "unitCostBase", "lineTotalBase"]) {
    assert.equal(field in safe.items[0], false, field + " must not be returned to warehouse");
  }
  assert.equal(filterAdminPurchaseForSession(order, owner).total, 100);
  const manager = { user: { isOwner: false, permissions: ["procurement.read"] } };
  assert.equal(filterAdminPurchaseForSession(order, manager).total, 100);
  const sales = { user: { isOwner: false, permissions: ["sales.read"] } };
  assert.equal("total" in filterAdminPurchaseForSession(order, sales), false);
});

test("warehouse inventory intelligence keeps stock KPIs but removes financial valuation and supplier details", () => {
  const warehouse = {
    user: { isOwner: false, permissions: ["admin.access", "inventory.read", "inventory.write"] },
  };
  const manager = { user: { isOwner: false, permissions: ["sales.read", "settings.read"] } };
  const items = [{
    productId: "product-1", productName: "Perfume", stock: 8, threshold: 3,
    unitsSold30d: 4, coverageDays: 60, suggestedReorder: 0,
    currency: "NIO", stockValue: 4400, currentUnitCost: 550,
    lastPurchaseCost: 540, lastPurchaseCurrency: "NIO", lastSupplierName: "Proveedor confidencial",
  }];
  const safe = filterInventoryIntelligenceForSession(items, warehouse);
  assert.equal(safe[0].stock, 8);
  assert.equal(safe[0].coverageDays, 60);
  for (const field of ["currency", "stockValue", "currentUnitCost", "lastPurchaseCost", "lastPurchaseCurrency", "lastSupplierName"]) {
    assert.equal(field in safe[0], false, field + " must not be returned to warehouse");
  }
  assert.equal(filterInventoryIntelligenceForSession(items, manager)[0].stockValue, 4400);
});
