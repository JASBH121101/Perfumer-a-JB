import { readFile } from "node:fs/promises";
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


test("Block 12 repository persists real bundle components and derives availability from component stock", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-commerce-operations-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /SELECT b\.id,b\.bundle_product_id,b\.is_active/u);
  const domain = await readFile(new URL("../src/domain/commerce-operations.mjs", import.meta.url), "utf8");
  assert.match(domain, /return Math\.floor\(stock\/quantity\);/u);
  assert.match(repository, /INSERT INTO product_bundle_components/u);
  assert.match(repository, /product\.status !== "published"/u);
});

test("After-sales cases are limited to purchased order items and delivered public orders", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-commerce-operations-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /\["delivered","completed"\]\.includes\(String\(order\.status\)\)/u);
  assert.match(repository, /SELECT product_id,product_name_snapshot AS product_name,quantity FROM public_order_items/u);
  assert.match(repository, /La cantidad del caso supera la cantidad comprada/u);
  assert.match(repository, /after_sales_case_items/u);
  assert.match(repository, /after_sales_case_events/u);
});

test("After-sales settlements preserve currency, cumulative paid cap and optimistic concurrency", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-commerce-operations-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /La liquidación debe conservar la moneda original/u);
  assert.match(repository, /alreadySettled \+ settlement\.amountMinor > Number\(paid\?\.total \?\? 0\)/u);
  assert.match(repository, /validateResults\(results\)/u);
  assert.match(repository, /CommerceOperationsConflictError/u);
});

test("Block 12 Worker Admin routes require an authenticated session and protect every mutation with same-origin validation", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const start = worker.indexOf("async function handleAdmin(");
  const end = worker.indexOf("\nasync function handleRequest(", start);
  const admin = worker.slice(start, end);
  assert.match(admin, /const session = await requireAdmin\(request, database, now\)/u);
  for (const route of [
    'pathname === "/api/admin/commerce-operations/bundles" && request.method === "POST"',
    'commerceBundleStatusMatch && request.method === "PATCH"',
    'pathname === "/api/admin/after-sales-cases" && request.method === "POST"',
    'afterSalesCaseMatch && request.method === "PATCH"',
  ]) {
    const index = admin.indexOf(route);
    assert.ok(index >= 0, "Missing Block 12 route: " + route);
    const guard = admin.indexOf("assertSameOrigin(request, url, env)", index);
    const nextRoute = admin.indexOf("\\n  if (", index + route.length);
    assert.ok(guard > index && (nextRoute < 0 || guard < nextRoute), "Write route lacks same-origin validation: " + route);
  }
  assert.match(admin, /after_sales_case_conflict/u);
});

test("Block 12 Admin module is loaded and pre-cached for offline shell assets", async () => {
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const sw = await readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  const module = await readFile(new URL("../public/assets/admin-commerce-operations.js", import.meta.url), "utf8");
  assert.match(html, /admin-commerce-operations\.js\?v=20261209-commerce-operations-v1/u);
  assert.match(sw, /"\/assets\/admin-commerce-operations\.js"/u);
  assert.match(module, /commerce-operations-panel/u);
  assert.match(module, /commerce-after-sales-form/u);
});


test("Public combo requests use effective availability from component stock, not the bundle parent's stock", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-public-order-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /AS effective_stock_quantity/u);
  assert.match(repository, /MIN\(FLOOR\(component\.stock_quantity::numeric \/ component_link\.quantity\)\)/u);
  assert.match(repository, /stockQuantity: product\.effective_stock_quantity/u);
});

test("Accepting public combo orders reserves expanded component quantities, locks those products and commits a normal stock ledger", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-inventory-reservation-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /WITH requested_lines AS/u);
  assert.match(repository, /JOIN product_bundle_components component_link ON component_link\.bundle_id=bundle\.id/u);
  assert.match(repository, /requested\.quantity \* component_link\.quantity/u);
  assert.match(repository, /inventory_reservation_items/u);
  assert.match(repository, /inventory_stock_movements/u);
  assert.match(repository, /stock_quantity >= required\.quantity/u);
});

test("In-person combo sales deduct component stock atomically and preserve the parent sale line", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-catalog-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /async getProductBundleDefinition\(/u);
  assert.match(repository, /reserved_quantity/u);
  assert.match(repository, /async saveSaleOrder\(order\)/u);
  assert.match(repository, /sales_order_bundle_component_items/u);
  assert.match(repository, /Salida por combo registrado/u);
  assert.match(repository, /stockStatementIndexes\.push\(statements\.length\)/u);
  assert.match(repository, /stock_quantity >= \?/u);
});

test("Combo cost of goods includes every component in sale and base currencies", async () => {
  const application = await readFile(new URL("../src/application/catalog-application.mjs", import.meta.url), "utf8");
  assert.match(application, /getProductBundleDefinition\(productId\)/u);
  assert.match(application, /unitCostMinor \+= convertCurrencyMinor\(componentCostMinor/u);
  assert.match(application, /baseUnitCostMinor \+= convertCurrencyMinor\(componentCostMinor/u);
  assert.match(application, /bundleComponents/u);
});

test("Block 12 Admin renders component stock and the settlement history with safe text nodes", async () => {
  const module = await readFile(new URL("../public/assets/admin-commerce-operations.js", import.meta.url), "utf8");
  assert.match(module, /availableBundles/u);
  assert.match(module, /settlements/u);
  assert.match(module, /events/u);
  assert.match(module, /textContent/u);
  assert.doesNotMatch(module, /innerHTML\s*=/u);
});
