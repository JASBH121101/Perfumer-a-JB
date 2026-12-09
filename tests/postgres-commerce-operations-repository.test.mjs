import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PostgresCommerceOperationsRepository } from "../src/platform/postgres-commerce-operations-repository.mjs";

class FakeDatabase {
  constructor(responses = []) { this.responses = [...responses]; this.calls = []; }
  prepare(sql) {
    const database = this;
    let values = [];
    return {
      bind(...items) { values = items; return this; },
      async all() { database.calls.push({ method:"all",sql,values }); return { success:true,results:database.responses.shift() ?? [] }; },
      async first() { database.calls.push({ method:"first",sql,values }); return database.responses.shift() ?? null; },
      async run() { database.calls.push({ method:"run",sql,values }); return { success:true,meta:{changes:1} }; },
    };
  }
  async batch(statements) {
    this.calls.push({ method:"batch",statements });
    return statements.map(() => ({success:true,meta:{changes:1},results:[{id:"saved"}]}));
  }
}

test("combo list derives available quantity from the limiting component", async () => {
  const db = new FakeDatabase([
    [{id:"bundle-1",bundle_product_id:"bundle-product",is_active:true,created_at:"2026-12-09T10:00:00Z",updated_at:"2026-12-09T11:00:00Z",bundle_name:"Dúo JB",bundle_sku:"DUO-1"}],
    [
      {bundle_id:"bundle-1",component_product_id:"p1",quantity:2,sort_order:0,name:"Perfume A",sku:"A",stock_quantity:10},
      {bundle_id:"bundle-1",component_product_id:"p2",quantity:3,sort_order:1,name:"Perfume B",sku:"B",stock_quantity:7},
    ],
  ]);
  const repository = new PostgresCommerceOperationsRepository(db);
  const bundles = await repository.listBundles();
  assert.equal(bundles.length,1);
  assert.equal(bundles[0].stockLimit,2);
  assert.deepEqual(bundles[0].components.map(item=>item.quantity),[2,3]);
});

test("combo writes reject repeated components and self-reference before touching the database", async () => {
  const db = new FakeDatabase();
  const repository = new PostgresCommerceOperationsRepository(db);
  await assert.rejects(repository.saveBundle({
    bundleProductId:"bundle",
    components:[{productId:"p1",quantity:1},{productId:"p1",quantity:2}],
  }),/duplicados/u);
  await assert.rejects(repository.saveBundle({
    bundleProductId:"bundle",
    components:[{productId:"bundle",quantity:1}],
  }),/sí mismo/u);
  assert.equal(db.calls.length,0);
});

test("after-sales cases require exactly one order and at least one bounded item", async () => {
  const repository = new PostgresCommerceOperationsRepository(new FakeDatabase());
  await assert.rejects(repository.createAfterSalesCase({
    caseType:"return",reason:"Empaque dañado",items:[{productId:"p1",quantity:1}],
  }),/exactamente un pedido/u);
  await assert.rejects(repository.createAfterSalesCase({
    publicOrderId:"order-1",caseType:"return",reason:"Empaque dañado",items:[],
  }),/entre 1 y 20/u);
});

test("after-sales status and settlement types are validated at the repository boundary", async () => {
  const db = new FakeDatabase();
  const repository = new PostgresCommerceOperationsRepository(db);
  await assert.rejects(repository.listAfterSalesCases({status:"paid"}),/Estado de posventa/u);
  await assert.rejects(repository.addSettlement("case-1",{
    settlementType:"card",amountMinor:100,currencyCode:"NIO",
  }),/Tipo de liquidación/u);
  assert.equal(db.calls.length,0);
});

test("worker exposes authenticated API paths for combo and after-sales operations", async () => {
  const source = await readFile(new URL("../src/worker/index.mjs",import.meta.url),"utf8");
  for (const route of [
    'pathname === "/api/admin/commerce/products"',
    'pathname === "/api/admin/commerce/bundles"',
    'pathname === "/api/admin/after-sales"',
    "afterSalesCaseStatusMatch && request.method === \"PATCH\"",
    "afterSalesSettlementMatch && request.method === \"POST\"",
  ]) assert.ok(source.includes(route), "Missing Worker route: " + route);
  assert.match(source,/assertSameOrigin\(request, url, env\)/u);
});
