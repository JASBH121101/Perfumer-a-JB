const validId=value=>{const v=String(value??"").trim();if(!/^[A-Za-z0-9._:-]{1,128}$/u.test(v))throw new TypeError("Identificador no válido");return v;};
const positiveInt=(value,label,max=1000000)=>{const v=Number(value);if(!Number.isSafeInteger(v)||v<1||v>max)throw new TypeError(label+" no válida");return v;};
const normalizedText=(value,label,min,max)=>{const v=String(value??"").trim().replace(/\\s+/gu," ");if(v.length<min||v.length>max)throw new TypeError(label+" no válido");return v;};

export function normalizeBranch(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Sucursal no válida");
  const code=normalizedText(input.code,"Código de sucursal",2,20).toUpperCase();
  if(!/^[A-Z0-9_-]+$/u.test(code))throw new TypeError("Código de sucursal no válido");
  return {id:input.id?validId(input.id):null,code,name:normalizedText(input.name,"Nombre de sucursal",2,100),
    address:String(input.address??"").trim().slice(0,300),phone:String(input.phone??"").trim().slice(0,32),
    isActive:input.isActive!==false};
}

export function normalizeWarehouse(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Bodega no válida");
  const code=normalizedText(input.code,"Código de bodega",2,20).toUpperCase();
  if(!/^[A-Z0-9_-]+$/u.test(code))throw new TypeError("Código de bodega no válido");
  return {id:input.id?validId(input.id):null,branchId:validId(input.branchId),code,
    name:normalizedText(input.name,"Nombre de bodega",2,100),address:String(input.address??"").trim().slice(0,300),
    isPrimary:input.isPrimary===true,isActive:input.isActive!==false};
}

export function normalizeInventoryTransfer(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Transferencia no válida");
  const sourceWarehouseId=validId(input.sourceWarehouseId),destinationWarehouseId=validId(input.destinationWarehouseId);
  if(sourceWarehouseId===destinationWarehouseId)throw new TypeError("La bodega de origen debe ser distinta a la de destino");
  if(!Array.isArray(input.items)||input.items.length<1||input.items.length>100)throw new TypeError("La transferencia debe incluir entre 1 y 100 productos");
  const items=input.items.map(item=>({productId:validId(item.productId),quantity:positiveInt(item.quantity,"Cantidad")}));
  if(new Set(items.map(x=>x.productId)).size!==items.length)throw new TypeError("No se permiten productos duplicados en la transferencia");
  return {id:input.id?validId(input.id):null,sourceWarehouseId,destinationWarehouseId,note:String(input.note??"").trim().slice(0,500),items};
}

export function calculateAvailableLocationStock({quantity,reservedQuantity}) {
  const total=Number(quantity),reserved=Number(reservedQuantity);
  if(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(reserved)||reserved<0||reserved>total)throw new TypeError("Existencia o reserva no válida");
  return total-reserved;
}

const transitions=Object.freeze({draft:["in_transit","cancelled"],in_transit:["received"],received:[],cancelled:[]});
export function transitionInventoryTransfer(transfer,status) {
  if(!transfer||!transitions[transfer.status]||!transitions[transfer.status].includes(status))throw new TypeError("Transición de transferencia no permitida");
  return {...transfer,status};
}
