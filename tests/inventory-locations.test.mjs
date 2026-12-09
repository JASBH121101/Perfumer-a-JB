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
