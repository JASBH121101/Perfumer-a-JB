export const ADMIN_PERMISSIONS=Object.freeze([
 "dashboard.read","catalog.read","catalog.write","orders.read","orders.write","sales.read","sales.write",
 "customers.read","customers.write","inventory.read","inventory.write","inventory.transfer","delivery.write",
 "finance.read","finance.write","staff.read","staff.write","audit.read","settings.write"
]);
export const SYSTEM_ROLE_PERMISSIONS=Object.freeze({
 owner:ADMIN_PERMISSIONS,
 manager:["dashboard.read","catalog.read","catalog.write","orders.read","orders.write","sales.read","sales.write","customers.read","customers.write","inventory.read","inventory.write","inventory.transfer","delivery.write","finance.read","finance.write"],
 warehouse:["dashboard.read","catalog.read","inventory.read","inventory.write","inventory.transfer"],
 sales:["dashboard.read","catalog.read","orders.read","orders.write","sales.read","sales.write","customers.read","customers.write","delivery.write"],
 auditor:["dashboard.read","catalog.read","orders.read","sales.read","customers.read","inventory.read","finance.read","staff.read","audit.read"]
});
export function hasAdminPermission(roleKeys,permission) {
 if(!ADMIN_PERMISSIONS.includes(permission))throw new TypeError("Permiso desconocido");
 return (Array.isArray(roleKeys)?roleKeys:[]).some(role=>SYSTEM_ROLE_PERMISSIONS[role]?.includes(permission));
}
export function assertAdminPermission(roleKeys,permission) {
 if(!hasAdminPermission(roleKeys,permission)){const error=new Error("No tenés permiso para realizar esta acción");error.code="permission_denied";throw error;}
 return true;
}
export function normalizeSecurityAuditEvent(input,{idFactory=()=>globalThis.crypto.randomUUID(),now=new Date()}={}) {
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Evento de auditoría no válido");
 const actorId=input.actorId==null?null:String(input.actorId).trim();
 if(actorId!==null&&!/^[A-Za-z0-9._:-]{1,128}$/u.test(actorId))throw new TypeError("Actor de auditoría no válido");
 const action=String(input.action??"").trim(),resourceType=String(input.resourceType??"").trim();
 if(!/^[a-z][a-z0-9_.-]{1,80}$/u.test(action)||!/^[a-z][a-z0-9_.-]{1,80}$/u.test(resourceType))throw new TypeError("Acción o recurso de auditoría no válido");
 const outcome=String(input.outcome??"success");
 if(!["success","denied","failure"].includes(outcome))throw new TypeError("Resultado de auditoría no válido");
 const metadata=input.metadata??{};
 if(!metadata||typeof metadata!=="object"||Array.isArray(metadata)||JSON.stringify(metadata).length>4000)throw new TypeError("Metadatos de auditoría no válidos");
 const date=new Date(now);if(!Number.isFinite(date.getTime()))throw new TypeError("Fecha de auditoría no válida");
 return {id:String(idFactory()),actorId,actorLabel:String(input.actorLabel??"").trim().slice(0,120),action,resourceType,resourceId:input.resourceId==null?null:String(input.resourceId).slice(0,128),outcome,ipFingerprint:String(input.ipFingerprint??"").slice(0,128),metadata:JSON.parse(JSON.stringify(metadata)),occurredAt:date.toISOString()};
}
