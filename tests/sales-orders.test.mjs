import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";

function createMemoryRepository() {
  const state = {
    products: [
      { id: "p1", name: "Fragancia A", categoryId: "perfumes", price: { currency: "NIO", amount: 750 }, prices: { NIO: 750 }, purchaseCost: 550, purchaseCostCurrencyCode: "NIO", stockQuantity: 8, attributes: { availability: "available" } },
      { id: "p2", name: "Fragancia B", categoryId: "perfumes", price: { currency: "NIO", amount: 800 }, prices: { NIO: 800 }, purchaseCost: 550, purchaseCostCurrencyCode: "NIO", stockQuantity: 4, attributes: { availability: "available" } },
      { id: "p3", name: "Body mist", categoryId: "body-mist", price: { currency: "NIO", amount: 500 }, prices: { NIO: 500 }, purchaseCost: 250, purchaseCostCurrencyCode: "NIO", stockQuantity: 3, attributes: { availability: "available" } },
    ],
    customers: [{ id: "c1", fullName: "María López", isActive: true }, { id: "c2", fullName: "Cliente inactivo", isActive: false }],
    orders: [],
    payments: [],
  };
  return {
    state,
    async listProducts() { return structuredClone(state.products); },
    async listCategories() { return []; },
    async listEnabledCurrencies() { return [{ code: "NIO", minorUnit: 2, enabled: true }, { code: "USD", minorUnit: 2, enabled: true }]; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "NIO", photosEnabled: true }; },
    async listBusinessContacts() { return []; },
    async listCustomers() { return structuredClone(state.customers); },
    async saveSaleOrder(order) { state.orders.push(structuredClone(order)); return structuredClone(order); },
    async getSaleOrder(id) {
      const order = state.orders.find(item => String(item.id) === String(id));
      return order ? { ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor } : null;
    },
    async listSaleOrders({ orderId, customerId, paymentType, limit = 100 } = {}) {
      let orders = state.orders;
      if (orderId) orders = orders.filter(item => String(item.id) === String(orderId));
      if (customerId) orders = orders.filter(item => String(item.customerId) === String(customerId));
      if (paymentType) orders = orders.filter(item => String(item.paymentType) === String(paymentType));
      return orders.slice(0, limit).map(order => ({ ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor }));
    },
    async saveCreditPayment(payment) {
      const order = state.orders.find(item => String(item.id) === String(payment.orderId));
      if (!order || order.paymentType !== "credit" || order.balanceMinor < payment.amountMinor || order.balanceMinor <= 0) return null;
      order.paidMinor += payment.amountMinor;
      order.balanceMinor -= payment.amountMinor;
      state.payments.push(structuredClone(payment));
      return this.getSaleOrder(payment.orderId);
    },
    async listSaleOrderPayments(orderId) {
      const order = state.orders.find(item => String(item.id) === String(orderId));
      const initial = order?.initialPayment ? [{
        id: order.initialPayment.id,
        amount: order.initialPayment.amountMinor / 100,
        currency: order.currency,
        paymentMethod: order.initialPayment.method,
        paymentKind: "initial",
        paidAt: order.initialPayment.paidAt,
      }] : [];
      const later = state.payments.filter(item => String(item.orderId) === String(orderId)).map(item => ({
        id: item.id, amount: item.amountMinor / 100, currency: order.currency,
        paymentMethod: item.method, paymentKind: item.paymentKind, paidAt: item.paidAt,
      }));
      return [...later, ...initial];
    },
    async getCreditSummary() { return []; },
  };
}

test("Sale order calculates perfume duo/trio discounts once and preserves order totals", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "order-1", clock: () => new Date("2026-11-28T12:00:00.000Z") });
  const order = await app.createSaleOrder({
    currency: "NIO", paymentType: "cash", soldAt: "2026-11-28",
    items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }],
  });
  assert.equal(order.subtotalMinor, 155000);
  assert.equal(order.discountMinor, 10000);
  assert.equal(order.totalMinor, 145000);
  assert.equal(order.paidMinor, 145000);
  assert.equal(order.balanceMinor, 0);
  assert.equal(order.items.length, 2);
  assert.equal(order.items[0].unitCostMinor, 55000);
});

test("Credit order requires an active customer and valid due date; initial payment creates one balance", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "credit-1" });
  const base = {
    currency: "NIO", saleType: "credit", paymentType: "credit", soldAt: "2026-11-28",
    customerId: "c1", initialPayment: 500, dueDate: "2026-12-15",
    items: [{ productId: "p1", quantity: 1 }],
  };
  const order = await app.createSaleOrder(base);
  assert.equal(order.totalMinor, 75000);
  assert.equal(order.paidMinor, 50000);
  assert.equal(order.balanceMinor, 25000);
  assert.equal(order.initialPayment.amountMinor, 50000);
  await assert.rejects(() => app.createSaleOrder({ ...base, customerId: "" }), /requieren un cliente/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, customerId: "c2" }), /cliente activo/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, dueDate: "2026-11-27" }), /vencimiento/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, initialPayment: 800 }), /no puede superar/u);
});

test("Historical sales accept a custom perfume without a catalog photo or inventory deduction", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: () => "historical-1",
    clock: () => new Date("2026-11-29T12:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    isHistorical: true,
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    saleType: "general",
    extraExpense: 25,
    items: [{ productName: "Perfume vendido sin foto", quantity: 1, unitSalePrice: 800, unitCost: 550 }],
  });
  assert.equal(order.isHistorical, true);
  assert.equal(order.customerId, null);
  assert.equal(order.customerName, null);
  assert.equal(order.items[0].productId, null);
  assert.equal(order.items[0].productName, "Perfume vendido sin foto");
  assert.equal(order.items[0].unitSaleMinor, 80000);
  assert.equal(order.items[0].unitCostMinor, 55000);
  assert.equal(order.items[0].stockDeducted, false);
  assert.equal(order.discountMinor, 0, "historical prices are final and must not receive an automatic combo discount");
  assert.equal(order.totalMinor, 80000);
  assert.equal(order.paidMinor, 80000);
  assert.equal(order.balanceMinor, 0);
  assert.equal(order.extraExpenseMinor, 2500);
});

test("Historical sales allow anonymous consumers but require an active identity for registered customers", async () => {
  const app = createCatalogApplication({
    repository: createMemoryRepository(),
    idFactory: () => "historical-validation",
    clock: () => new Date("2026-11-29T12:00:00.000Z"),
  });
  const base = {
    isHistorical: true,
    currency: "NIO",
    soldAt: "2026-11-28",
    saleType: "general",
    paymentType: "cash",
    items: [{ productName: "Born in Roma", quantity: 1, unitSalePrice: 800, unitCost: 550 }],
  };
  const anonymous = await app.createSaleOrder({ ...base, saleType: "general" });
  assert.equal(anonymous.customerId, null);
  await assert.rejects(() => app.createSaleOrder({ ...base, saleType: "registered" }), /cliente registrado y activo/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, saleType: "registered", customerId: "c2" }), /cliente activo/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, soldAt: "2026-11-30" }), /fecha futura/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ ...base.items[0], unitCost: undefined }] }), /Costo de compra no es válido/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ ...base.items[0], productName: "A" }] }), /entre 2 y 120 caracteres/u);
});

test("Sale type policy separates anonymous consumers, registered customers and credit", async () => {
  const app=createCatalogApplication({repository:createMemoryRepository(),idFactory:(()=>{let n=0;return()=> "sale-type-"+(++n);})()});
  const base={currency:"NIO",soldAt:"2026-11-28",items:[{productId:"p1",quantity:1}]};
  const general=await app.createSaleOrder({...base,saleType:"general",paymentType:"cash"});
  assert.equal(general.customerId,null);
  assert.equal(general.customerName,null);
  assert.equal(general.paymentType,"cash");
  await assert.rejects(()=>app.createSaleOrder({...base,saleType:"registered",paymentType:"cash"}),/cliente registrado y activo/u);
  const registered=await app.createSaleOrder({...base,saleType:"registered",paymentType:"cash",customerId:"c1"});
  assert.equal(registered.customerId,"c1");
  assert.equal(registered.customerName,"María López");
  assert.equal(registered.paymentType,"cash");
  await assert.rejects(()=>app.createSaleOrder({...base,saleType:"general",paymentType:"cash",customerId:"c1"}),/consumidor general/u);
  await assert.rejects(()=>app.createSaleOrder({...base,saleType:"registered",paymentType:"credit",customerId:"c1"}),/no coincide/u);
  await assert.rejects(()=>app.createSaleOrder({...base,saleType:"other",paymentType:"cash"}),/modalidad de venta/u);
  await assert.rejects(()=>app.createSaleOrder({...base,saleType:"credit",paymentType:"credit"}),/requieren un cliente registrado/u);
});

test("Sale order validates product, currency, stock and duplicate cart rows", async () => {
  const app = createCatalogApplication({ repository: createMemoryRepository(), idFactory: () => "invalid-order" });
  const base = { currency: "NIO", soldAt: "2026-11-28", items: [{ productId: "p1", quantity: 1 }] };
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "missing", quantity: 1 }] }), /no existe/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "p1", quantity: 9 }] }), /Existencias insuficientes/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 1 }] }), /una sola vez/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, currency: "USD" }), /moneda USD/u);
});

test("Sale order does not apply the NIO combo discount to other currencies or body mist items", async () => {
  const repository = createMemoryRepository();
  for (const product of repository.state.products.slice(0, 2)) {
    product.purchaseCostCurrencyCode = "USD";
    product.price = { currency: "USD", amount: 20 };
    product.prices = { USD: 20 };
  }
  const app = createCatalogApplication({ repository, idFactory: () => "usd-order" });
  const usd = await app.createSaleOrder({
    currency: "USD", soldAt: "2026-11-28", items: [{ productId: "p1", quantity: 2 }],
  });
  assert.equal(usd.discountMinor, 0);
  const nioApp = createCatalogApplication({ repository: createMemoryRepository(), idFactory: () => "mist-order" });
  const mist = await nioApp.createSaleOrder({
    currency: "NIO", soldAt: "2026-11-28", items: [{ productId: "p3", quantity: 2 }],
  });
  assert.equal(mist.discountMinor, 0);
});

test("Admin exposes a separate no-photo historical sale form and marks its submission", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /id="sale-record-mode"/u);
  assert.match(html, /value="historical"/u);
  assert.match(html, /id="sale-historical-product-name"/u);
  assert.match(html, /id="sale-historical-unit-sale-price"/u);
  assert.match(html, /id="sale-historical-unit-cost"/u);
  assert.match(html, /id="sale-customer-fields"/u);
  assert.ok(html.includes('<option value="general">Consumidor general</option>'));
  assert.ok(html.includes('<option value="registered">Cliente registrado</option>'));
  assert.ok(html.includes('<option value="credit">Venta a crédito</option>'));
  assert.match(html, /id="sale-open-customer-registration"/u);
  assert.ok(script.includes('const paymentType=saleType==="credit"?"credit":"cash"'));
  assert.match(script, /returnToSalesAfterCustomerSave&&createdCustomerId/u);
  assert.match(script, /isHistorical:true/u);
  assert.match(script, /Registrando venta histórica sin mover inventario/u);
  assert.match(script, /control\.disabled=historical/u);
});

test("Order migration keeps cart details, payments and receivable balances separate from legacy sales", () => {
  const sql = readFileSync(new URL("../migrations/0007_credit_sales_orders.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS sales_orders/u);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS sales_order_items/u);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS sales_order_payments/u);
  assert.match(sql, /CHECK \(paid_minor \+ balance_minor = total_minor\)/u);
  assert.match(sql, /CHECK \(payment_type <> 'credit' OR customer_id IS NOT NULL\)/u);
  assert.match(sql, /payment_kind IN \('initial', 'installment'\)/u);
});

test("Historical sales migration defaults all existing orders to standard origin", () => {
  const sql = readFileSync(new URL("../migrations/0008_historical_sales_origin.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE sales_orders/u);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS is_historical SMALLINT NOT NULL DEFAULT 0/u);
  assert.match(sql, /CHECK \(is_historical IN \(0, 1\)\)/u);
  assert.match(sql, /idx_sales_orders_historical_date/u);
  assert.match(sql, /do not run automatically against production/u);
});

test("Repository persists order, inventory changes, items and initial payment in one batch", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) { batches.push(statements); return statements.map(() => ({ success: true, meta: { changes: 1 } })); },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, saved: true });
  const saved = await repository.saveSaleOrder({
    id: "order-1", customerId: "c1", currency: "NIO", paymentType: "credit", isHistorical: true,
    subtotalMinor: 155000, discountMinor: 10000, totalMinor: 145000, paidMinor: 50000, balanceMinor: 95000,
    extraExpenseMinor: 0, dueDate: "2026-12-15", soldAt: "2026-11-28", notes: "", createdAt: "2026-11-28T12:00:00.000Z",
    items: [
      { id: "order-1-item-1", productId: "p1", productName: "Fragancia A", quantity: 1, currency: "NIO", unitSaleMinor: 75000, unitCostMinor: 55000, stockDeducted: true },
      { id: "order-1-item-2", productId: "p2", productName: "Fragancia B", quantity: 1, currency: "NIO", unitSaleMinor: 80000, unitCostMinor: 55000, stockDeducted: false },
    ],
    initialPayment: { id: "order-1-initial-payment", amountMinor: 50000, method: "cash", paymentKind: "initial", paidAt: "2026-11-28" },
  });
  assert.deepEqual(saved, { id: "order-1", saved: true });
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 4);
  assert.match(batches[0][0].sql, /INSERT INTO sales_orders/u);
  assert.match(batches[0][0].sql, /is_historical/u);
  assert.equal(batches[0][0].values[13], 1, "the historical origin must persist without changing the existing insert batch");
  assert.match(batches[0][1].sql, /UPDATE products/u);
  assert.match(batches[0][1].sql, /INSERT INTO inventory_stock_movements/u);
  assert.match(batches[0][2].sql, /INSERT INTO sales_order_items/u);
  assert.match(batches[0][3].sql, /INSERT INTO sales_order_payments/u);
});

test("Sales summary uses the final order total, not initial payments, as revenue", () => {
  const source = readFileSync(new URL("../src/platform/postgres-catalog-repository.mjs", import.meta.url), "utf8");
  assert.match(source, /o\.total_minor AS revenue_minor/u);
  assert.match(source, /INSERT INTO sales_order_payments/u);
  assert.match(source, /balance_minor/u);
});


test("Credit installments update the receivable, preserve payment history and reject over-collection", async () => {
  let sequence = 0;
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: () => ["installment-order", "installment-payment-1", "installment-payment-2"][sequence++],
    clock: () => new Date("2026-11-28T18:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", soldAt: "2026-11-28",
    customerId: "c1", initialPayment: 200, dueDate: "2026-12-15",
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(order.balanceMinor, 55000);

  const partial = await app.registerCreditPayment("installment-order", {
    amount: 100, paidAt: "2026-11-28", paymentMethod: "transfer",
  });
  assert.equal(partial.paidMinor, 30000);
  assert.equal(partial.balanceMinor, 45000);

  const history = await app.listSaleOrderPayments("installment-order");
  assert.equal(history.length, 2);
  assert.deepEqual(history.map(item => item.paymentKind).sort(), ["initial", "installment"]);
  assert.equal(history.find(item => item.paymentKind === "installment").amount, 100);

  await assert.rejects(() => app.registerCreditPayment("installment-order", {
    amount: 450.01, paidAt: "2026-11-28", paymentMethod: "cash",
  }), /no puede superar el saldo pendiente/u);
  await assert.rejects(() => app.registerCreditPayment("installment-order", {
    amount: 1, paidAt: "2026-11-27", paymentMethod: "cash",
  }), /no anterior a la venta/u);

  const settled = await app.registerCreditPayment("installment-order", {
    amount: 450, paidAt: "2026-11-29", paymentMethod: "cash",
  });
  assert.equal(settled.paidMinor, settled.totalMinor);
  assert.equal(settled.balanceMinor, 0);
  await assert.rejects(() => app.registerCreditPayment("installment-order", {
    amount: 1, paidAt: "2026-11-29", paymentMethod: "cash",
  }), /liquidada/u);
  assert.equal((await app.listSaleOrderPayments("installment-order")).length, 3);
});

test("Credit installment repository uses one guarded statement for balance and payment insert", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) { batches.push(statements); return statements.map(() => ({ success: true, meta: { changes: 1 } })); },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, balance: 25, paid: 75 });
  const updated = await repository.saveCreditPayment({
    id: "payment-1", orderId: "order-1", amountMinor: 2500,
    method: "cash", paidAt: "2026-11-28", createdAt: "2026-11-28T18:00:00.000Z",
  });
  assert.deepEqual(updated, { id: "order-1", balance: 25, paid: 75 });
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.match(batches[0][0].sql, /UPDATE sales_orders/u);
  assert.match(batches[0][0].sql, /balance_minor >= \?/u);
  assert.match(batches[0][0].sql, /INSERT INTO sales_order_payments/u);
  assert.match(batches[0][0].sql, /'installment'/u);
});

test("Customer history retrieves both cash and credit purchases", async () => {
  let sequence=0;
  const repository=createMemoryRepository();
  const app=createCatalogApplication({repository,idFactory:()=>["cash-order","credit-order"][sequence++],clock:()=>new Date("2026-11-29T12:00:00Z")});
  await app.createSaleOrder({currency:"NIO",paymentType:"cash",soldAt:"2026-11-28",customerId:"c1",items:[{productId:"p1",quantity:1}]});
  await app.createSaleOrder({currency:"NIO",paymentType:"credit",soldAt:"2026-11-29",customerId:"c1",initialPayment:100,dueDate:"2026-12-15",items:[{productId:"p2",quantity:1}]});
  const history=await app.listSaleOrders({customerId:"c1",limit:500});
  assert.equal(history.length,2);
  assert.deepEqual(history.map(order=>order.paymentType).sort(),["cash","credit"]);
  assert.equal(history.find(order=>order.paymentType==="credit").balance,700);
});
