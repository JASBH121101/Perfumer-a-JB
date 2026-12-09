import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PostgresInventoryLocationsRepository} from "../src/platform/postgres-inventory-locations-repository.mjs";

class FakeDatabase {
  constructor(results=[]){this.results=[...results];this.calls=[];this.batchCalls=[];}
  prepare(sql){const db=this;let values=[];return{sql,
    bind(...next){values=next;return this;},
    async all(){db.calls.push({type:"all",sql,values});return {success:true,results:db.results.shift()??[]};},
    async first(){db.calls.push({type:"first",sql,values});return db.results.shift()?.[0]??null;},
    async run(){db.calls.push({type:"run",sql,values});return {success:true,meta:{changes:1},results:[]};}
  };}
  async batch(statements,{validateResults}={}) {
    this.batchCalls.push(statements);
    const results=statements.map(statement=>{
      if(statement.sql.includes("SELECT id,status,source_warehouse_id"))return {success:true,results:[{id:"transfer-1",status:"draft",source_warehouse_id:"w1"}]};
      if(statement.sql.includes("SELECT p.id FROM products p"))return {success:true,results:[{id:"p1"}]};
      if(statement.sql.includes("FROM inventory_location_stock s JOIN inventory_transfer_items"))return {success:true,results:[{warehouse_id:"w1",product_id:"p1",quantity:2,reserved_quantity:0}]};
      if(statement.sql.includes("UPDATE products p SET stock_quantity"))return {success:true,results:[{id:"p1"}]};
      if(statement.sql.includes("UPDATE inventory_location_stock"))return {success:true,results:[]};
      if(statement.sql.includes("UPDATE inventory_transfers"))return {success:true,results:[{id:"transfer-1"}]};
      return {success:true,results:[]};
    });
    validateResults?.(results);
    return results;
  }
}

test("invalid transfer payload is rejected before database access",async()=>{
 const db=new FakeDatabase(),repository=new PostgresInventoryLocationsRepository(db);
 await assert.rejects(repository.createTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w1",items:[{productId:"p1",quantity:1}]}),/distinta/u);
 await assert.rejects(repository.createTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w2",items:[{productId:"p1",quantity:1},{productId:"p1",quantity:2}]}),/duplicados/u);
 assert.equal(db.calls.length,0);assert.equal(db.batchCalls.length,0);
});

test("dispatch uses an atomic stock guard and rejects unavailable quantities",async()=>{
 const db=new FakeDatabase([[{product_id:"p1",quantity:5}]]),repository=new PostgresInventoryLocationsRepository(db);
 await assert.rejects(repository.dispatchTransfer("transfer-1"),/insuficiente/u);
 assert.equal(db.batchCalls.length,1);
});

test("receiving rejects quantities above the dispatched amount before writes",async()=>{
 const db=new FakeDatabase([[{product_id:"p1",quantity:3}]]),repository=new PostgresInventoryLocationsRepository(db);
 await assert.rejects(repository.receiveTransfer("transfer-1",{receivedQuantities:{p1:4}}),/todas las unidades enviadas/u);
 assert.equal(db.batchCalls.length,0);
});

test("Worker exposes authenticated endpoints for branches, warehouses, stock and transfer lifecycle",async()=>{
 const source=await readFile(new URL("../src/worker/index.mjs",import.meta.url),"utf8");
 for(const route of [
  'pathname === "/api/admin/locations/branches"',
  'pathname === "/api/admin/locations/warehouses"',
  'pathname === "/api/admin/locations/stock"',
  'pathname === "/api/admin/locations/transfers"',
  "locationTransferDispatchMatch && request.method === \"POST\"",
  "locationTransferReceiveMatch && request.method === \"POST\"",
  "locationTransferCancelMatch && request.method === \"POST\"",
 ])assert.ok(source.includes(route),"Missing authenticated route: "+route);
 assert.ok(source.includes("assertSameOrigin(request, url, env)"));
});

test("location UI is loaded by Admin and migration seeds legacy product stock once",async()=>{
 const [html,migration]=await Promise.all([
  readFile(new URL("../public/admin/index.html",import.meta.url),"utf8"),
  readFile(new URL("../migrations/0030_branches_warehouses_inventory.sql",import.meta.url),"utf8"),
 ]);
 assert.ok(html.includes("admin-inventory-locations.js"));
 assert.ok(html.includes("location-transfer-form"));
 assert.ok(migration.includes("INSERT INTO inventory_location_stock"));
 assert.ok(migration.includes("ON CONFLICT(warehouse_id,product_id) DO NOTHING"));
});

test("reservation lifecycle is coupled to warehouse allocation ledger",async()=>{
 const source=await readFile(new URL("../src/platform/postgres-inventory-reservation-repository.mjs",import.meta.url),"utf8");
 const migration=await readFile(new URL("../migrations/0030_branches_warehouses_inventory.sql",import.meta.url),"utf8");
 assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS inventory_reservation_location_items"));
 assert.ok(migration.includes("inventory_reservation_location_items"));
 assert.ok(source.includes("locationReservationStatements(orderId, now)"));
 assert.ok(source.includes("inventory_reservation_location_items"));
 assert.ok(source.includes("SET is_reserved=TRUE"));
 assert.ok(source.includes("SET is_reserved=FALSE"));
 assert.ok(source.includes("reserved_quantity=s.reserved_quantity-p.quantity"));
 assert.ok(source.includes("quantity=s.quantity-a.quantity,reserved_quantity=s.reserved_quantity-a.quantity"));
 assert.ok(source.includes("quantity=s.quantity+a.quantity"));
});
