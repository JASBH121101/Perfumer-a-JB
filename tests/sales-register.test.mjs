import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";

function memoryRepository() {
  const state = {
    sales: [],
    products: [{
      id:"p1", name:"Aroma JB", status:"published",
      price:{currency:"USD",amount:20}, prices:{USD:20},
      purchaseCost:8, purchaseCostCurrencyCode:"USD", stockQuantity:5,
      attributes:{availability:"available"},
    }],
    currencies: [{ code:"USD", minorUnit:2, enabled:true }, { code:"NIO", minorUnit:2, enabled:true }],
  };
  return {
    state,
    async listProducts(){return structuredClone(state.products);},
    async listCategories(){return [];},
    async listEnabledCurrencies(){return structuredClone(state.currencies);},
    async listFieldDefinitions(){return [];},
    async getCatalogSettings(){return {primaryCurrency:"USD",photosEnabled:true};},
    async listBusinessContacts(){return [];},
    async saveSale(sale){state.sales.push(structuredClone(sale));return structuredClone(sale);},
    async listSales(){return structuredClone(state.sales);},
    async getSalesSummary(){return [];},
    async deleteSale(id){const n=state.sales.length;state.sales=state.sales.filter(x=>x.id!==id);return n!==state.sales.length;},
  };
}

test("standard sale picker only renders products with positive stock", async () => {
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(admin, /function renderAvailableSaleProducts\\(\\)/u);
  assert.match(admin, /data\\.products\\.filter\\(product=>Number\\(product\\.stockQuantity\\)>0\\)/u);
  assert.match(admin, /renderAvailableSaleProducts\\(\\);/u);
  assert.match(admin, /No hay productos con existencias disponibles/u);
});

test("temporary sales application validates inputs and snapshots product name", async()=>{
  const repository=memoryRepository();
  const app=createCatalogApplication({repository,idFactory:()=>"sale-1"});
  const sale=await app.createSale({
    productId:"p1",quantity:2,currency:"USD",unitSalePrice:20,
    unitCost:9999,extraExpense:3,soldAt:"2026-11-17",notes:"Entrega local",
  });
  assert.equal(sale.id,"sale-1");
  assert.equal(sale.productName,"Aroma JB");
  assert.equal(sale.quantity,2);
  assert.equal(sale.unitSaleMinor,2000);
  assert.equal(sale.unitCostMinor,800);
  assert.equal(sale.extraExpenseMinor,300);
  assert.equal(sale.stockDeducted,true);
  assert.equal(repository.state.sales.length,1);
});

test("temporary sales application rejects unknown products, disabled currencies and invalid amounts", async()=>{
  const app=createCatalogApplication({repository:memoryRepository(),idFactory:()=>"sale"});
  const valid={productId:"p1",quantity:1,currency:"USD",unitSalePrice:10,unitCost:4,soldAt:"2026-11-17"};
  await assert.rejects(()=>app.createSale({...valid,productId:"missing"}),/producto válido/u);
  await assert.rejects(()=>app.createSale({...valid,currency:"EUR"}),/moneda habilitada/u);
  await assert.rejects(()=>app.createSale({...valid,unitSalePrice:1.999}),/no es válido/u);
  await assert.rejects(()=>app.createSale({...valid,quantity:0}),/cantidad/u);
  await assert.rejects(()=>app.createSale({...valid,soldAt:"17-11-2026"}),/fecha/u);
  await assert.rejects(()=>app.createSale({...valid,quantity:6}),/Existencias insuficientes/u);
});

test("sales default to the catalog price and always snapshot the registered purchase cost", async () => {
  const repository=memoryRepository();
  const app=createCatalogApplication({repository,idFactory:()=> "catalog-price-sale"});
  const sale=await app.createSale({
    productId:"p1",quantity:1,currency:"USD",soldAt:"2026-11-20",notes:"",
  });
  assert.equal(sale.unitSaleMinor,2000);
  assert.equal(sale.unitCostMinor,800);
  assert.equal(sale.stockDeducted,true);
});

test("sales cannot mix the product purchase-cost currency with another sale currency", async () => {
  const repository=memoryRepository();
  const app=createCatalogApplication({repository,idFactory:()=> "mixed-currency-sale"});
  await assert.rejects(() => app.createSale({
    productId:"p1",quantity:1,currency:"NIO",unitSalePrice:700,
    soldAt:"2026-11-20",notes:"",
  }),/misma moneda registrada en el producto/u);
  assert.equal(repository.state.sales.length,0);
});

test("products may sell against registered stock or be marked as made-to-order",async()=>{
  const repository=memoryRepository();
  repository.state.products[0].stockQuantity=0;
  repository.state.products[0].attributes.availability="on_order";
  const app=createCatalogApplication({repository,idFactory:()=>"on-order-sale"});
  const sale=await app.createSale({
    productId:"p1",quantity:2,currency:"USD",unitSalePrice:20,
    soldAt:"2026-11-17",notes:"",
  });
  assert.equal(sale.stockDeducted,false);
});

test("sales migration stores currency-specific minor units and keeps product deletion safe",()=>{
  const sql=readFileSync(new URL("../migrations/0002_temporary_sales_register.sql",import.meta.url),"utf8");
  assert.match(sql,/CREATE TABLE IF NOT EXISTS sales/u);
  assert.match(sql,/REFERENCES products\(id\) ON DELETE SET NULL/u);
  assert.match(sql,/REFERENCES currencies\(code\)/u);
  assert.match(sql,/unit_sale_minor BIGINT/u);
  assert.match(sql,/unit_cost_minor BIGINT/u);
  assert.match(sql,/extra_expense_minor BIGINT/u);
  assert.match(sql,/idx_sales_product_id ON sales\(product_id\)/u);
  assert.match(sql,/idx_sales_sold_at/u);
  const inventorySql=readFileSync(new URL("../migrations/0003_inventory_cost_and_stock.sql",import.meta.url),"utf8");
  assert.match(inventorySql,/purchase_cost_minor BIGINT/u);
  assert.match(inventorySql,/purchase_cost_currency_code TEXT/u);
  assert.match(inventorySql,/stock_quantity INTEGER/u);
  assert.match(inventorySql,/stock_deducted SMALLINT/u);
});

test("repository sales queries use bound values for writes and period filtering", async()=>{
  const calls=[];
  const db={
    prepare(sql){
      let values=[];
      return {
        bind(...args){values=args;return this;},
        async run(){calls.push({kind:"run",sql,values});return {success:true,meta:{changes:1}};},
        async all(){calls.push({kind:"all",sql,values});return {success:true,results:[]};},
      };
    },
    async batch(){return [];},
  };
  const repository=new PostgresCatalogRepository(db);
  await repository.saveSale({
    id:"sale",productId:"p1",productName:"Aroma",quantity:2,currency:"USD",
    unitSaleMinor:2000,unitCostMinor:800,extraExpenseMinor:100,soldAt:"2026-11-17",notes:"",
  });
  await repository.getSalesSummary({from:"2026-10-18"});
  const insert=calls.find(x=>x.kind==="run");
  const summary=calls.find(x=>x.kind==="all"&&x.sql.includes("GROUP BY currency_code"));
  assert.ok(insert);
  assert.deepEqual(insert.values.slice(0,4),["sale","p1","Aroma",2]);
  assert.ok(summary.sql.includes("sold_at >= ?"));
  assert.deepEqual(summary.values,["2026-10-18"]);
});
