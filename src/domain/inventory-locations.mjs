const validId=value=>{const v=String(value??"").trim();if(!/^[A-Za-z0-9._:-]{1,128}$/u.test(v))throw new TypeError("Identificador no válido");return v;};
const positiveInt=(value,label)=>{const v=Number(value);if(!Number.isSafeInteger(v)||v<1||v>1000000)throw new TypeError(label+" no válida");return v;};

export function normalizeBranch(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Sucursal no válida");
  const code=String(input.code??"").trim().toUpperCase();
  const name=String(input.name??"").trim().replace(/\\s+/gu," ");
  const address=String(input.address??"").trim();
  const phone=String(input.phone??"").trim();
  if(!/^[A-Z0-9_-]{2,20}$/u.test(code))throw new TypeError("Código de sucursal no válido");
  if(name.length<2||name.length>100)throw new TypeError("Nombre de sucursal no válido");
  if(address.length>300||phone.length>32)throw new TypeError("Datos de contacto de sucursal no válidos");
  return {id:input.id?validId(input.id):null,code,name,address,phone,isActive:input.isActive!==false};
}

export function normalizeWarehouse(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Bodega no válida");
  const code=String(input.code??"").trim().toUpperCase();
  const name=String(input.name??"").trim().replace(/\s+/gu," ");
  if(!/^[A-Z0-9_-]{2,20}$/u.test(code))throw new TypeError("Código de bodega no válido");
  if(name.length<2||name.length>100)throw new TypeError("Nombre de bodega no válido");
  return {id:input.id?validId(input.id):null,branchId:validId(input.branchId),code,name,address:String(input.address??"").trim().slice(0,300),isPrimary:input.isPrimary===true,isActive:input.isActive!==false};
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

export function normalizeInventoryTransferReceipt(input, plannedItems) {
  if(!Array.isArray(plannedItems)||plannedItems.length<1)throw new TypeError("No hay productos planificados para recibir");
  const source= input && typeof input==="object" && Array.isArray(input.items) ? input.items : null;
  const supplied=new Map();
  if(source) {
    for(const item of source) {
      const productId=validId(item?.productId);
      if(supplied.has(productId))throw new TypeError("No se permiten productos duplicados en la recepción");
      supplied.set(productId,Number(item.receivedQuantity));
    }
  }
  const known=new Set(plannedItems.map(item=>String(item.productId)));
  for(const productId of supplied.keys())if(!known.has(productId))throw new TypeError("La recepción contiene un producto ajeno a la transferencia");
  const items=plannedItems.map(item=>{
    const productId=validId(item.productId),planned=positiveInt(item.quantity,"Cantidad planificada");
    const raw=source?supplied.get(productId)??0:planned;
    if(!Number.isSafeInteger(raw)||raw<0||raw>planned)throw new TypeError("La cantidad recibida debe estar entre cero y la cantidad enviada");
    return {productId,receivedQuantity:raw};
  });
  return {items};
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

export function normalizeBranch(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sucursal no válida");
  const code = String(input.code ?? "").trim().toUpperCase();
  const name = String(input.name ?? "").trim().replace(/\\s+/gu, " ");
  const address = String(input.address ?? "").trim().slice(0, 300);
  const phone = String(input.phone ?? "").trim().slice(0, 32);
  if (!/^[A-Z0-9_-]{2,20}$/u.test(code)) throw new TypeError("Código de sucursal no válido");
  if (name.length < 2 || name.length > 100) throw new TypeError("Nombre de sucursal no válido");
  return {
    id: input.id ? validId(input.id) : null,
    code,
    name,
    address,
    phone,
    isActive: input.isActive !== false,
  };
}

export function normalizeInventoryTransferReceipt(input, plannedItems) {
  if (!input || typeof input !== "object" || Array.isArray(input) || !Array.isArray(input.items)) {
    throw new TypeError("Recepción de transferencia no válida");
  }
  if (!Array.isArray(plannedItems) || plannedItems.length < 1 || plannedItems.length > 100) {
    throw new TypeError("Detalle planificado de transferencia no válido");
  }
  const planned = new Map(plannedItems.map(item => [validId(item.productId), positiveInt(item.quantity, "Cantidad planificada")]));
  if (input.items.length !== planned.size) throw new TypeError("La recepción debe declarar todos los productos de la transferencia");
  const seen = new Set();
  const items = input.items.map(item => {
    const productId = validId(item.productId);
    if (!planned.has(productId) || seen.has(productId)) throw new TypeError("La recepción contiene productos desconocidos o duplicados");
    const receivedQuantity = Number(item.receivedQuantity);
    if (!Number.isSafeInteger(receivedQuantity) || receivedQuantity < 0 || receivedQuantity > planned.get(productId)) {
      throw new TypeError("Cantidad recibida fuera del rango transferido");
    }
    seen.add(productId);
    return { productId, receivedQuantity };
  });
  return { items };
}
