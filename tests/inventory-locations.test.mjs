import test from "node:test";
import assert from "node:assert/strict";
import {calculateAvailableLocationStock,normalizeBranch,normalizeInventoryTransfer,normalizeWarehouse,transitionInventoryTransfer} from "../src/domain/inventory-locations.mjs";

test("branch and warehouse identifiers are normalized and bounded",()=>{
 assert.equal(normalizeBranch({code:"granada_1",name:" Sucursal Granada "}).code,"GRANADA_1");
 assert.throws(()=>normalizeBranch({code:"?",name:"x"}),TypeError);
 assert.equal(normalizeWarehouse({branchId:"b1",code:"central",name:"Bodega central"}).code,"CENTRAL");
 assert.throws(()=>normalizeWarehouse({branchId:"b1",code:"?",name:"x"}),TypeError);
});
test("transfer requires distinct warehouses, unique products and bounded quantities",()=>{
 const transfer=normalizeInventoryTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w2",items:[{productId:"p1",quantity:3}]});
 assert.equal(transfer.items[0].quantity,3);
 assert.throws(()=>normalizeInventoryTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w1",items:[{productId:"p1",quantity:1}]}),/distinta/u);
 assert.throws(()=>normalizeInventoryTransfer({sourceWarehouseId:"w1",destinationWarehouseId:"w2",items:[{productId:"p1",quantity:1},{productId:"p1",quantity:2}]}),/duplicados/u);
});
test("available stock subtracts reservations and validates invariants",()=>{
 assert.equal(calculateAvailableLocationStock({quantity:10,reservedQuantity:4}),6);
 assert.throws(()=>calculateAvailableLocationStock({quantity:2,reservedQuantity:3}),TypeError);
});
test("transfer lifecycle requires dispatch before receiving and draft-only cancellation",()=>{
 assert.equal(transitionInventoryTransfer({status:"draft"},"in_transit").status,"in_transit");
 assert.equal(transitionInventoryTransfer({status:"in_transit"},"received").status,"received");
 assert.equal(transitionInventoryTransfer({status:"draft"},"cancelled").status,"cancelled");
 assert.throws(()=>transitionInventoryTransfer({status:"draft"},"received"),/Transición/u);
});
