import test from "node:test";
import assert from "node:assert/strict";
import {ADMIN_PERMISSIONS,assertAdminPermission,hasAdminPermission,normalizeSecurityAuditEvent} from "../src/domain/admin-access-control.mjs";
test("least-privilege role matrix grants only explicit permissions",()=>{
 assert.equal(hasAdminPermission(["warehouse"],"inventory.transfer"),true);
 assert.equal(hasAdminPermission(["warehouse"],"finance.write"),false);
 assert.equal(hasAdminPermission(["auditor"],"finance.read"),true);
 assert.equal(hasAdminPermission(["auditor"],"finance.write"),false);
 assert.equal(ADMIN_PERMISSIONS.includes("staff.write"),true);
});
test("permission checks fail closed for unauthorized users and unknown permissions",()=>{
 assert.throws(()=>assertAdminPermission(["sales"],"staff.write"),error=>error.code==="permission_denied");
 assert.throws(()=>hasAdminPermission(["owner"],"unlisted.permission"),TypeError);
});
test("security audit events validate actor, action, outcome and bound metadata",()=>{
 const event=normalizeSecurityAuditEvent({actorId:"user-1",action:"orders.update",resourceType:"public_order",resourceId:"order-1",outcome:"success",metadata:{from:"received",to:"reviewing"}},{idFactory:()=>"event-1",now:"2026-12-09T02:00:00Z"});
 assert.equal(event.id,"event-1");
 assert.equal(event.metadata.to,"reviewing");
 assert.throws(()=>normalizeSecurityAuditEvent({action:"DROP TABLE",resourceType:"order"}),TypeError);
 assert.throws(()=>normalizeSecurityAuditEvent({action:"orders.update",resourceType:"order",metadata:{large:"x".repeat(5000)}}),TypeError);
});
