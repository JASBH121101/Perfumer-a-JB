import {calculateAvailableLocationStock,normalizeBranch,normalizeInventoryTransfer,normalizeWarehouse,transitionInventoryTransfer} from "../domain/inventory-locations.mjs";

const rows=result=>Array.isArray(result?.results)?result.results:[];
const stmt=(db,sql,values=[])=>{const q=db.prepare(sql);return values.length?q.bind(...values):q;};
const iso=value=>{const d=value instanceof Date?value:new Date(value);if(!Number.isFinite(d.getTime()))throw new TypeError("Fecha inválida");return d.toISOString();};
const safeId=value=>{const v=String(value??"").trim();if(!/^[A-Za-z0-9._:-]{1,128}$/u.test(v))throw new TypeError("Identificador no válido");return v;};

export class PostgresInventoryLocationsRepository {
  constructor(db,{clock=()=>new Date(),idFactory=()=>globalThis.crypto.randomUUID()}={}) {
    if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function")throw new TypeError("Se requiere un adaptador PostgreSQL transaccional");
    this.db=db;this.clock=clock;this.idFactory=idFactory;
  }
  now(){return iso(this.clock());}
  async all(sql,values=[]){const result=await stmt(this.db,sql,values).all();if(result?.success===false)throw new Error("Inventory locations query failed");return rows(result);}
  async first(sql,values=[]){return (await stmt(this.db,sql,values).first())??null;}

  async listBranches(){
    const records=await this.all("SELECT b.id,b.code,b.name,b.address,b.phone,b.is_active,b.created_at,b.updated_at,COUNT(w.id)::integer AS warehouse_count FROM store_branches b LEFT JOIN warehouses w ON w.branch_id=b.id GROUP BY b.id ORDER BY b.name,b.code");
    return records.map(b=>({id:String(b.id),code:String(b.code),name:String(b.name),address:String(b.address??""),phone:String(b.phone??""),isActive:b.is_active===true,warehouseCount:Number(b.warehouse_count),createdAt:iso(b.created_at),updatedAt:iso(b.updated_at)}));
  }
  async saveBranch(input){
    const item=normalizeBranch(input),now=this.now(),id=item.id??safeId(this.idFactory());
    const existing=item.id?await this.first("SELECT id FROM store_branches WHERE id=?",[id]):null;
    if(item.id&&!existing)throw new TypeError("La sucursal no existe");
    await stmt(this.db,
      "INSERT INTO store_branches(id,code,name,address,phone,is_active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,name=excluded.name,address=excluded.address,phone=excluded.phone,is_active=excluded.is_active,updated_at=excluded.updated_at",
      [id,item.code,item.name,item.address,item.phone,item.isActive,now,now]).run();
    return (await this.listBranches()).find(x=>x.id===id);
  }
  async listWarehouses(){
    const records=await this.all("SELECT w.id,w.branch_id,w.code,w.name,w.address,w.is_primary,w.is_active,w.created_at,w.updated_at,b.name AS branch_name FROM warehouses w JOIN store_branches b ON b.id=w.branch_id ORDER BY b.name,w.is_primary DESC,w.name");
    return records.map(w=>({id:String(w.id),branchId:String(w.branch_id),branchName:String(w.branch_name),code:String(w.code),name:String(w.name),address:String(w.address??""),isPrimary:w.is_primary===true,isActive:w.is_active===true,createdAt:iso(w.created_at),updatedAt:iso(w.updated_at)}));
  }
  async saveWarehouse(input){
    const item=normalizeWarehouse(input),now=this.now(),id=item.id??safeId(this.idFactory());
    const branch=await this.first("SELECT id,is_active FROM store_branches WHERE id=?",[item.branchId]);
    if(!branch)throw new TypeError("La sucursal seleccionada no existe");
    if(branch.is_active!==true&&item.isActive)throw new TypeError("No se puede activar una bodega en una sucursal inactiva");
    const existing=item.id?await this.first("SELECT id FROM warehouses WHERE id=?",[id]):null;
    if(item.id&&!existing)throw new TypeError("La bodega no existe");
    const statements=[];
    if(item.isPrimary)statements.push(stmt(this.db,"UPDATE warehouses SET is_primary=FALSE,updated_at=? WHERE branch_id=? AND id<>?",[now,item.branchId,id]));
    statements.push(stmt(this.db,
      "INSERT INTO warehouses(id,branch_id,code,name,address,is_primary,is_active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET branch_id=excluded.branch_id,code=excluded.code,name=excluded.name,address=excluded.address,is_primary=excluded.is_primary,is_active=excluded.is_active,updated_at=excluded.updated_at",
      [id,item.branchId,item.code,item.name,item.address,item.isPrimary,item.isActive,now,now]));
    await this.db.batch(statements);
    return (await this.listWarehouses()).find(x=>x.id===id);
  }
  async listStock(warehouseId){
    const values=warehouseId?[safeId(warehouseId)]:[];
    const records=await this.all(
      "SELECT s.warehouse_id,s.product_id,s.quantity,s.reserved_quantity,s.updated_at,p.name,p.sku,p.status FROM inventory_location_stock s JOIN products p ON p.id=s.product_id "+
      (warehouseId?"WHERE s.warehouse_id=? ":"")+"ORDER BY p.name,p.sku",values);
    return records.map(s=>({warehouseId:String(s.warehouse_id),productId:String(s.product_id),productName:String(s.name),sku:String(s.sku??""),status:String(s.status),quantity:Number(s.quantity),reservedQuantity:Number(s.reserved_quantity),availableQuantity:calculateAvailableLocationStock({quantity:Number(s.quantity),reservedQuantity:Number(s.reserved_quantity)}),updatedAt:iso(s.updated_at)}));
  }
  async listTransfers(){
    const records=await this.all("SELECT t.id,t.transfer_number,t.source_warehouse_id,t.destination_warehouse_id,t.status,t.note,t.created_by,t.received_by,t.created_at,t.updated_at,sw.name AS source_name,dw.name AS destination_name FROM inventory_transfers t JOIN warehouses sw ON sw.id=t.source_warehouse_id JOIN warehouses dw ON dw.id=t.destination_warehouse_id ORDER BY t.created_at DESC,t.id DESC LIMIT 200");
    if(!records.length)return [];
    const ids=records.map(x=>String(x.id)),marks=ids.map(()=>"?").join(",");
    const items=await this.all("SELECT i.transfer_id,i.product_id,i.quantity,i.received_quantity,p.name,p.sku FROM inventory_transfer_items i JOIN products p ON p.id=i.product_id WHERE i.transfer_id IN ("+marks+") ORDER BY p.name",ids);
    const grouped=new Map();
    for(const item of items){const key=String(item.transfer_id);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push({productId:String(item.product_id),productName:String(item.name),sku:String(item.sku??""),quantity:Number(item.quantity),receivedQuantity:Number(item.received_quantity)});}
    return records.map(t=>({id:String(t.id),transferNumber:String(t.transfer_number),sourceWarehouseId:String(t.source_warehouse_id),sourceWarehouseName:String(t.source_name),destinationWarehouseId:String(t.destination_warehouse_id),destinationWarehouseName:String(t.destination_name),status:String(t.status),note:String(t.note??""),createdBy:t.created_by??null,receivedBy:t.received_by??null,createdAt:iso(t.created_at),updatedAt:iso(t.updated_at),items:grouped.get(String(t.id))??[]}));
  }
  async createTransfer(input,{actorId=null}={}){
    const item=normalizeInventoryTransfer(input),now=this.now(),id=safeId(this.idFactory());
    const transferNumber="JB-TR-"+now.slice(0,10).replace(/-/gu,"")+"-"+id.replace(/[^A-Za-z0-9]/gu,"").slice(0,8).toUpperCase();
    const [warehouses,products]=await Promise.all([
      this.all("SELECT w.id,w.is_active,b.is_active AS branch_is_active FROM warehouses w JOIN store_branches b ON b.id=w.branch_id WHERE w.id IN (?,?)",[item.sourceWarehouseId,item.destinationWarehouseId]),
      this.all("SELECT id,status FROM products WHERE id IN ("+item.items.map(()=>"?").join(",")+")",item.items.map(x=>x.productId)),
    ]);
    if(warehouses.length!==2||warehouses.some(w=>w.is_active!==true||w.branch_is_active!==true))throw new TypeError("Las dos bodegas y sus sucursales deben estar activas");
    if(products.length!==item.items.length||products.some(p=>!["active","published"].includes(String(p.status))))throw new TypeError("Todos los productos deben existir y estar publicados");
    const statements=[
      stmt(this.db,"INSERT INTO inventory_transfers(id,transfer_number,source_warehouse_id,destination_warehouse_id,status,note,created_by,created_at,updated_at) VALUES(?,?,?,?,'draft',?,?,?,?) RETURNING id",[id,transferNumber,item.sourceWarehouseId,item.destinationWarehouseId,item.note,actorId,now,now]),
      ...item.items.map(line=>stmt(this.db,"INSERT INTO inventory_transfer_items(transfer_id,product_id,quantity,received_quantity) VALUES(?,?,?,0)",[id,line.productId,line.quantity]))
    ];
    await this.db.batch(statements,{validateResults:results=>{if(!rows(results[0]).length)throw new Error("No se pudo crear la transferencia");}});
    return (await this.listTransfers()).find(x=>x.id===id);
  }
  async dispatchTransfer(transferId,{actorId=null}={}){
    const id=safeId(transferId),now=this.now();
    const lines=await this.all("SELECT product_id,quantity FROM inventory_transfer_items WHERE transfer_id=? ORDER BY product_id",[id]);
    if(!lines.length)throw new TypeError("La transferencia no existe o no tiene productos");
    const statements=[
      stmt(this.db,"SELECT id,status,source_warehouse_id FROM inventory_transfers WHERE id=? FOR UPDATE",[id]),
      stmt(this.db,"SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM inventory_transfer_items WHERE transfer_id=?) ORDER BY p.id FOR UPDATE",[id]),
      stmt(this.db,"SELECT s.warehouse_id,s.product_id,s.quantity,s.reserved_quantity FROM inventory_location_stock s JOIN inventory_transfer_items i ON i.product_id=s.product_id WHERE s.warehouse_id=(SELECT source_warehouse_id FROM inventory_transfers WHERE id=?) AND i.transfer_id=? ORDER BY s.product_id FOR UPDATE",[id,id]),
      ...lines.map(line=>stmt(this.db,
        "UPDATE products p SET stock_quantity=p.stock_quantity-?,updated_at=? WHERE p.id=? AND p.stock_quantity-?>=COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri JOIN inventory_reservations r ON r.id=ri.reservation_id WHERE ri.product_id=p.id AND r.status='active'),0) RETURNING p.id",
        [Number(line.quantity),now,String(line.product_id),Number(line.quantity)])),
      ...lines.map(line=>stmt(this.db,
        "UPDATE inventory_location_stock SET quantity=quantity-?,updated_at=? WHERE warehouse_id=(SELECT source_warehouse_id FROM inventory_transfers WHERE id=?) AND product_id=? AND quantity-reserved_quantity>=? RETURNING product_id",
        [Number(line.quantity),now,id,String(line.product_id),Number(line.quantity)])),
      stmt(this.db,"UPDATE inventory_transfers SET status='in_transit',updated_at=? WHERE id=? AND status='draft' RETURNING id",[now,id])
    ];
    await this.db.batch(statements,{validateResults:results=>{
      const transfer=rows(results[0])[0],products=rows(results[1]),stock=rows(results[2]);
      if(!transfer)throw new TypeError("La transferencia no existe");
      transitionInventoryTransfer({status:String(transfer.status)},"in_transit");
      if(products.length!==lines.length)throw new TypeError("No se encontraron todos los productos de la transferencia");
      if(stock.length!==lines.length)throw new TypeError("No hay existencias por ubicación para todos los productos");
      for(let index=0;index<lines.length;index++)if(!rows(results[3+index]).length)throw new TypeError("La existencia agregada está comprometida con pedidos; no se puede despachar");
      for(let index=0;index<lines.length;index++)if(!rows(results[3+lines.length+index]).length)throw new TypeError("Existencia disponible insuficiente; no se descontó inventario");
      if(!rows(results[3+2*lines.length]).length)throw new TypeError("La transferencia cambió de estado; actualizá la lista");
    }});
    return (await this.listTransfers()).find(x=>x.id===id);
  }
  async receiveTransfer(transferId,{receivedQuantities={},actorId=null}={}){
    const id=safeId(transferId),now=this.now();
    const lines=await this.all("SELECT product_id,quantity FROM inventory_transfer_items WHERE transfer_id=? ORDER BY product_id",[id]);
    if(!lines.length)throw new TypeError("La transferencia no existe o no tiene productos");
    const normalized=lines.map(line=>{
      const key=String(line.product_id),value=receivedQuantities[key]===undefined?Number(line.quantity):Number(receivedQuantities[key]);
      if(!Number.isSafeInteger(value)||value!==Number(line.quantity))throw new TypeError("La recepción debe confirmar todas las unidades enviadas; registrá una incidencia antes de cerrar una transferencia con faltantes");
      return {productId:key,quantity:value};
    });
    const statements=[
      stmt(this.db,"SELECT id,status,destination_warehouse_id FROM inventory_transfers WHERE id=? FOR UPDATE",[id]),
      stmt(this.db,"SELECT p.id FROM products p WHERE p.id IN (SELECT product_id FROM inventory_transfer_items WHERE transfer_id=?) ORDER BY p.id FOR UPDATE",[id]),
      ...normalized.map(line=>stmt(this.db,
        "INSERT INTO inventory_location_stock(warehouse_id,product_id,quantity,reserved_quantity,updated_at) " +
        "SELECT destination_warehouse_id,?, ?,0,? FROM inventory_transfers WHERE id=? " +
        "ON CONFLICT(warehouse_id,product_id) DO UPDATE SET quantity=inventory_location_stock.quantity+EXCLUDED.quantity,updated_at=EXCLUDED.updated_at RETURNING product_id",
        [line.productId,line.quantity,now,id])),
      ...normalized.map(line=>stmt(this.db,
        "UPDATE products SET stock_quantity=stock_quantity+?,updated_at=? WHERE id=? AND stock_quantity+?<=1000000 RETURNING id",
        [line.quantity,now,line.productId,line.quantity])),
      ...normalized.map(line=>stmt(this.db,
        "UPDATE inventory_transfer_items SET received_quantity=? WHERE transfer_id=? AND product_id=? RETURNING product_id",
        [line.quantity,id,line.productId])),
      stmt(this.db,"UPDATE inventory_transfers SET status='received',received_by=?,updated_at=? WHERE id=? AND status='in_transit' RETURNING id",[actorId,now,id])
    ];
    await this.db.batch(statements,{validateResults:results=>{
      const transfer=rows(results[0])[0],products=rows(results[1]);
      if(!transfer)throw new TypeError("La transferencia no existe");
      transitionInventoryTransfer({status:String(transfer.status)},"received");
      if(products.length!==normalized.length)throw new TypeError("No se encontraron todos los productos de la transferencia");
      for(let index=0;index<normalized.length;index++)if(!rows(results[2+index]).length)throw new Error("No se pudo registrar el inventario recibido por ubicación");
      for(let index=0;index<normalized.length;index++)if(!rows(results[2+normalized.length+index]).length)throw new Error("No se pudo actualizar el inventario agregado del producto");
      for(let index=0;index<normalized.length;index++)if(!rows(results[2+2*normalized.length+index]).length)throw new Error("No se pudo registrar la cantidad recibida");
      if(!rows(results[2+3*normalized.length]).length)throw new TypeError("La transferencia cambió de estado; actualizá la lista");
    }});
    return (await this.listTransfers()).find(x=>x.id===id);
  }
  async cancelTransfer(transferId){
    const id=safeId(transferId),now=this.now();
    const result=await stmt(this.db,"UPDATE inventory_transfers SET status='cancelled',updated_at=? WHERE id=? AND status='draft' RETURNING id",[now,id]).all();
    if(!rows(result).length)throw new TypeError("Solo se puede cancelar una transferencia en borrador");
    return (await this.listTransfers()).find(x=>x.id===id);
  }
}
