import test from "node:test";
import assert from "node:assert/strict";
import {calculateBundleStockLimit,normalizeAfterSalesSettlement,normalizeBundleComponents,transitionAfterSalesCase} from "../src/domain/commerce-operations.mjs";
test("combo components are unique, bounded and cannot include the bundle itself",()=>{
 assert.deepEqual(normalizeBundleComponents([{productId:"p1",quantity:2},{productId:"p2",quantity:1}],"bundle"),[{productId:"p1",quantity:2},{productId:"p2",quantity:1}]);
 assert.throws(()=>normalizeBundleComponents([{productId:"p1",quantity:1},{productId:"p1",quantity:2}],"bundle"),/duplicados/u);
 assert.throws(()=>normalizeBundleComponents([{productId:"bundle",quantity:1}],"bundle"),/sí mismo/u);
});
test("bundle stock is calculated from the limiting real component",()=>{
 assert.equal(calculateBundleStockLimit([{productId:"a",quantity:2},{productId:"b",quantity:3}],{a:10,b:7}),2);
 assert.equal(calculateBundleStockLimit([{productId:"a",quantity:2}],{}),0);
});
test("after-sales state transitions reject illegal jumps",()=>{
 const next=transitionAfterSalesCase({id:"case-1",status:"approved"},{status:"received",note:"Producto recibido"});
 assert.equal(next.status,"received");
 assert.throws(()=>transitionAfterSalesCase({status:"requested"},{status:"resolved"}),/Transición/u);
});
test("after-sales settlement supports cash, transfer and store credit without adding sale payment methods",()=>{
 assert.equal(normalizeAfterSalesSettlement({caseId:"case-1",settlementType:"transfer_refund",amountMinor:1200,currencyCode:"NIO"}).amountMinor,1200);
 assert.throws(()=>normalizeAfterSalesSettlement({caseId:"case-1",settlementType:"card",amountMinor:1200,currencyCode:"NIO"}),TypeError);
});
