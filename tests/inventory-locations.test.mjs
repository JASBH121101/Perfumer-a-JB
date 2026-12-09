import test from "node:test";
import assert from "node:assert/strict";
import {calculateAvailableLocationStock,normalizeInventoryTransfer,normalizeWarehouse,transitionInventoryTransfer} from "../src/domain/inventory-locations.mjs";
test("warehouse requires a stable branch, normalized code and readable name",()=>{
 assert.equal(normalizeWarehouse({branchId:"branch-1",code:"main-01",name:"Bodega central"}).code,"MAIN-01");
 assert.throws(()=>normalizeWarehouse({branchId:"b",code:"?",name:"x"}),TypeError);
});
test("transfer requires distinct warehouses, unique products and positive quantities",()=>{
 const transfer=normalizeInventoryTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w2",items:[{productId:"p1",quantity:3}]});
 assert.equal(transfer.items[0].quantity,3);
 assert.throws(()=>normalizeInventoryTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w1",items:[{productId:"p1",quantity:1}]}),/distinta/u);
});
test("available stock always subtracts reservations and validates invariants",()=>{
 assert.equal(calculateAvailableLocationStock({quantity:10,reservedQuantity:4}),6);
 assert.throws(()=>calculateAvailableLocationStock({quantity:2,reservedQuantity:3}),TypeError);
});
test("transfer lifecycle is explicit and cannot skip dispatch",()=>{
 assert.equal(transitionInventoryTransfer({status:"draft"},"in_transit").status,"in_transit");
 assert.throws(()=>transitionInventoryTransfer({status:"draft"},"received"),/Transición/u);
});

test("branch normalization enforces unique-code format and bounded identity", async () => {
 const {normalizeBranch}=await import("../src/domain/inventory-locations.mjs");
 assert.deepEqual(normalizeBranch({code:" granada_01 ",name:" Sucursal   Granada ",address:"Centro",phone:"8888"}),{
  id:null,code:"GRANADA_01",name:"Sucursal Granada",address:"Centro",phone:"8888",isActive:true,
 });
 assert.throws(()=>normalizeBranch({code:"?",name:"X"}),/Código/u);
});
test("transfer receipt requires every planned product and rejects over-receipt", async () => {
 const {normalizeInventoryTransferReceipt}=await import("../src/domain/inventory-locations.mjs");
 const planned=[{productId:"p1",quantity:5},{productId:"p2",quantity:2}];
 assert.deepEqual(normalizeInventoryTransferReceipt({items:[{productId:"p1",receivedQuantity:4},{productId:"p2",receivedQuantity:2}]},planned),{
  items:[{productId:"p1",receivedQuantity:4},{productId:"p2",receivedQuantity:2}],
 });
 assert.throws(()=>normalizeInventoryTransferReceipt({items:[{productId:"p1",receivedQuantity:6},{productId:"p2",receivedQuantity:2}]},planned),/rango/u);
 assert.throws(()=>normalizeInventoryTransferReceipt({items:[{productId:"p1",receivedQuantity:1}]},planned),/todos/u);
});
