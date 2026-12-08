import test from "node:test";
import assert from "node:assert/strict";
import { PostgresPublicOrderRepository } from "../src/platform/postgres-public-order-repository.mjs";

function orderRow(status="received"){return{id:"order-1",idempotency_key:"order-key-123456789",status,currency_code:"NIO",subtotal_minor:25000,total_minor:25000,created_at:"2026-12-08T20:00:00.000Z",updated_at:"2026-12-08T20:00:00.000Z",customer_name:"Cliente QA",customer_phone:"+50588887777",customer_email:null,delivery_address:null,customer_note:null};}
class FakeDatabase{
 constructor(){this.order=orderRow();this.events=[{id:"event-1",sequence:1,from_status:null,to_status:"received",actor_type:"system",actor_id:null,reason:"received",metadata_json:"{}",created_at:"2026-12-08T20:00:00.000Z"}];this.batchCalls=[];this.listRows=[];this.lastQuery="";}
 prepare(sql){const db=this;let values=[];return{bind(...args){values=args;return this;},get values(){return values;},async first(){if(sql.includes("FROM public_orders WHERE id = ?"))return db.order;return null;},async all(){db.lastQuery=sql;if(sql.includes("FROM public_orders o INNER JOIN currencies"))return{success:true,results:db.listRows};if(sql.includes("FROM public_order_items"))return{success:true,results:[{id:"item-1",product_id:"p1",product_name_snapshot:"Perfume QA",quantity:1,currency_code:"NIO",unit_price_minor:25000,line_total_minor:25000,minor_unit:2,created_at:"2026-12-08T20:00:00.000Z"}]};if(sql.includes("FROM public_order_events"))return{success:true,results:db.events};return{success:true,results:[]};}};}
 async batch(statements,{validateResults}={}){this.batchCalls.push(statements);const update=statements[0].values,ok=this.order.status===update[3];if(ok){this.order={...this.order,status:update[0],updated_at:update[1]};const e=statements[1].values;this.events.push({id:e[0],sequence:e[2],from_status:e[3],to_status:e[4],actor_type:"admin",actor_id:e[5],reason:e[6],metadata_json:e[7],created_at:e[8]});}const result=[{results:ok?[{id:this.order.id}]:[],meta:{changes:ok?1:0}},{results:ok?[{id:"event-new"}]:[],meta:{changes:ok?1:0}}];if(validateResults)await validateResults(result);return result;}
}
test("admin inbox returns bounded order summaries and accepts valid status filtering",async()=>{
 const db=new FakeDatabase();db.listRows=[{id:"order-1",status:"received",currency_code:"NIO",minor_unit:2,total_minor:25000,created_at:"2026-12-08T20:00:00.000Z",updated_at:"2026-12-08T20:00:00.000Z",customer_name:"Cliente QA",customer_phone:"+50588887777",item_count:1,unit_count:2}];
 const repo=new PostgresPublicOrderRepository(db);const rows=await repo.listOrders({status:"received",query:"Cliente QA",limit:10});
 assert.equal(rows.length,1);assert.equal(rows[0].reference,"JB-ORDER1");assert.equal(rows[0].unitCount,2);assert.equal(rows[0].minorUnit,2);assert.match(db.lastQuery,/ILIKE/u);
});
test("admin inbox rejects unknown statuses and excessive limits",async()=>{
 const repo=new PostgresPublicOrderRepository(new FakeDatabase());
 await assert.rejects(repo.listOrders({status:"unknown"}),/Unknown public order status/u);
 await assert.rejects(repo.listOrders({limit:101}),/safe integer/u);
});
test("admin order transition persists the new status and audit event",async()=>{
 const db=new FakeDatabase();const repo=new PostgresPublicOrderRepository(db,{idFactory:()=>"event-2",clock:()=>new Date("2026-12-08T21:00:00.000Z")});
 const updated=await repo.transitionOrder("order-1",{toStatus:"reviewing",reason:"Contacté al cliente"});
 assert.equal(updated.status,"reviewing");assert.equal(updated.events.length,2);assert.equal(updated.events[1].reason,"Contacté al cliente");assert.equal(updated.events[1].actor.type,"admin");
});
test("admin order transition rejects invalid lifecycle jumps without writing",async()=>{
 const db=new FakeDatabase();const repo=new PostgresPublicOrderRepository(db);
 await assert.rejects(repo.transitionOrder("order-1",{toStatus:"delivered"}),/Invalid public order transition/u);
 assert.equal(db.batchCalls.length,0);
});
