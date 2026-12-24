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
    adjustments: [],
  };
  return {
    state,
    async listProducts() { return structuredClone(state.products); },
    async listCategories() { return []; },
    async listEnabledCurrencies() { return [{ code: "NIO", minorUnit: 2, enabled: true }, { code: "USD", minorUnit: 2, enabled: true }]; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return { primaryCurrency: "NIO", photosEnabled: true }; },
    async getCurrencySettings() { return { baseCurrency: "NIO", usdToNioRate: 36.5 }; },
    async listBusinessContacts() { return []; },
    async listCustomers() { return structuredClone(state.customers); },
    async saveSaleOrder(order) { state.orders.push(structuredClone(order)); return structuredClone(order); },
    async getSaleOrder(id) {
      const order = state.orders.find(item => String(item.id) === String(id));
      return order ? { ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor, waived: Number(order.waivedMinor || 0) / 100, waivedMinor: Number(order.waivedMinor || 0) } : null;
    },
    async listSaleOrders({ orderId, customerId, paymentType, limit = 100 } = {}) {
      let orders = state.orders;
      if (orderId) orders = orders.filter(item => String(item.id) === String(orderId));
      if (customerId) orders = orders.filter(item => String(item.customerId) === String(customerId));
      if (paymentType) orders = orders.filter(item => String(item.paymentType) === String(paymentType));
      return orders.slice(0, limit).map(order => ({ ...structuredClone(order), balance: order.balanceMinor / 100, paid: order.paidMinor / 100, balanceMinor: order.balanceMinor, waived: Number(order.waivedMinor || 0) / 100, waivedMinor: Number(order.waivedMinor || 0) }));
    },
    async saveCreditAdjustment(adjustment) {
      const order = state.orders.find(item => String(item.id) === String(adjustment.orderId));
      if (!order || order.paymentType !== "credit" || order.balanceMinor < adjustment.amountMinor || order.balanceMinor <= 0) return null;
      order.balanceMinor -= adjustment.amountMinor;
      order.waivedMinor = Number(order.waivedMinor || 0) + adjustment.amountMinor;
      state.adjustments.push(structuredClone(adjustment));
      return this.getSaleOrder(adjustment.orderId);
    },
    async listSaleOrderAdjustments(orderId) {
      return structuredClone(state.adjustments.filter(item => String(item.orderId) === String(orderId))).map(item => ({
        id: item.id, adjustmentType: "waiver", amount: item.amountMinor / 100,
        currency: "NIO", reason: item.reason, adjustedAt: item.adjustedAt, createdAt: item.createdAt,
      }));
    },
    async saveCreditPayment(payment) {
      const order = state.orders.find(item => String(item.id) === String(payment.orderId));
      if (!order || order.paymentType !== "credit" || order.balanceMinor < payment.amountMinor || order.balanceMinor <= 0) return null;
      order.paidMinor += payment.amountMinor;
      order.balanceMinor -= payment.amountMinor;
      if (payment.baseAmountMinor != null) {
        order.baseCurrency ??= payment.baseCurrency;
        order.baseReceivedMinor = Number(order.baseReceivedMinor || 0) + payment.baseAmountMinor;
      }
      state.payments.push(structuredClone(payment));
      return this.getSaleOrder(payment.orderId);
    },
    async saveCreditPayments(payments) {
      const order = state.orders.find(item => String(item.id) === String(payments[0]?.orderId));
      const total = payments.reduce((sum, payment) => sum + payment.amountMinor, 0);
      if (!order || order.paymentType !== "credit" || order.balanceMinor < total || order.balanceMinor <= 0) return null;
      order.paidMinor += total;
      order.balanceMinor -= total;
      const baseCurrency = payments[0]?.baseCurrency ?? null;
      const baseAmounts = payments.map(payment => payment.baseAmountMinor);
      if (baseCurrency && baseAmounts.every(Number.isSafeInteger)) {
        if (payments.some(payment => payment.baseCurrency !== baseCurrency)) return null;
        order.baseCurrency ??= baseCurrency;
        order.baseReceivedMinor = Number(order.baseReceivedMinor || 0) + baseAmounts.reduce((sum, amount) => sum + amount, 0);
      }
      state.payments.push(...structuredClone(payments));
      return this.getSaleOrder(payments[0].orderId);
    },
    async listSaleOrderPayments(orderId) {
      const order = state.orders.find(item => String(item.id) === String(orderId));
      const initialRows = Array.isArray(order?.initialPayments)
        ? order.initialPayments
        : (order?.initialPayment ? [order.initialPayment] : []);
      const initial = initialRows.map(payment => ({
        id: payment.id,
        amount: (payment.tenderAmountMinor ?? payment.amountMinor) / 100,
        currency: payment.tenderCurrency ?? order.currency,
        appliedAmount: payment.amountMinor / 100,
        appliedCurrency: order.currency,
        exchangeRateToOrder: payment.exchangeRateToOrder ?? 1,
        baseAmount: payment.baseAmountMinor == null ? null : payment.baseAmountMinor / 100,
        baseCurrency: payment.baseCurrency ?? null,
        exchangeRateToBase: payment.exchangeRateToBase ?? null,
        paymentMethod: payment.method,
        paymentKind: "initial",
        paidAt: payment.paidAt,
      }));
      const later = state.payments.filter(item => String(item.orderId) === String(orderId)).map(item => ({
        id: item.id, amount: (item.tenderAmountMinor ?? item.amountMinor) / 100,
        currency: item.tenderCurrency ?? order.currency,
        appliedAmount: item.amountMinor / 100, appliedCurrency: order.currency,
        exchangeRateToOrder: item.exchangeRateToOrder ?? 1,
        baseAmount: item.baseAmountMinor == null ? null : item.baseAmountMinor / 100,
        baseCurrency: item.baseCurrency ?? null,
        exchangeRateToBase: item.exchangeRateToBase ?? null,
        paymentMethod: item.method, paymentKind: item.paymentKind, paidAt: item.paidAt,
      }));
      return [...later, ...initial];
    },
    async getCreditSummary() { return []; },
  };
}

test("automatic zero-stock products remain made-to-order without deducting unavailable inventory", async () => {
  const repository = createMemoryRepository();
  const product = repository.state.products.find(item => item.id === "p1");
  product.stockQuantity = 0;
  product.attributes = { availabilityMode: "automatic", availability: "on_order" };
  const app = createCatalogApplication({ repository, idFactory: () => "order-on-order-stock", clock: () => new Date("2026-11-28T12:00:00.000Z") });
  const order = await app.createSaleOrder({
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    items: [{ productId: "p1", quantity: 2 }],
  });
  assert.equal(order.items[0].stockDeducted, false);
  assert.equal(order.items[0].quantity, 2);
  assert.equal(repository.state.products.find(item => item.id === "p1").stockQuantity, 0);
});

test("manual out-of-stock products are rejected even when physical stock exists", async () => {
  const repository = createMemoryRepository();
  const product = repository.state.products.find(item => item.id === "p1");
  product.stockQuantity = 8;
  product.attributes = { availabilityMode: "manual", availability: "out_of_stock" };
  const app = createCatalogApplication({ repository, idFactory: () => "order-manual-out" });
  await assert.rejects(() => app.createSaleOrder({
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    items: [{ productId: "p1", quantity: 1 }],
  }), /agotado/u);
  assert.equal(repository.state.orders.length, 0);
});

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

test("Anonymous customers can pay cash but cannot open a credit account", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "anonymous-policy" });
  const anonymousCash = await app.createSaleOrder({
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-12-18",
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(anonymousCash.customerId, null);
  assert.equal(anonymousCash.balanceMinor, 0);
  await assert.rejects(() => app.createSaleOrder({
    currency: "NIO",
    paymentType: "credit",
    soldAt: "2026-12-18",
    dueDate: "2026-12-30",
    items: [{ productId: "p1", quantity: 1 }],
  }), /requieren un cliente registrado y activo/u);
});

test("Admin credit portfolio separates outstanding balances from fully settled accounts", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /data-credit-orders-filter="pending"/u);
  assert.match(html, /data-credit-orders-filter="settled"/u);
  assert.match(html, /id="credit-pending-count"/u);
  assert.match(html, /id="credit-settled-count"/u);
  assert.match(html, /Cartera por cliente/u);
  assert.match(script, /groupCreditOrdersByCustomer\(creditOrders\)/u);
  assert.match(script, /filterCreditAccounts\(accounts,"pending"\)/u);
  assert.match(script, /filterCreditAccounts\(accounts,"settled"\)/u);
  assert.match(script, /credit-account-sale__heading/u);
  assert.match(script, /data-credit-order-payment=/u);
  assert.doesNotMatch(script, /visibleOrders\.map\(order=>/u);
});

test("Credit order requires an active customer and valid due date; initial payment creates one balance", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "credit-1" });
  const base = {
    currency: "NIO", paymentType: "credit", soldAt: "2026-11-28",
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
    customerId: "c1",
    extraExpense: 25,
    items: [{ productName: "Perfume vendido sin foto", quantity: 1, unitSalePrice: 800, unitCost: 550 }],
  });
  assert.equal(order.isHistorical, true);
  assert.equal(order.customerName, "María López");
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

test("Historical combo sales save multiple perfume lines at the actual per-unit price without inventory or automatic discount", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: () => "historical-combo-1",
    clock: () => new Date("2026-11-29T12:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    isHistorical: true,
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    customerId: "c1",
    items: [
      { productName: "Yara Candy", quantity: 1, unitSalePrice: 700, unitCost: 550 },
      { productName: "Born in Roma", quantity: 1, unitSalePrice: 700, unitCost: 550 },
    ],
  });
  assert.equal(order.items.length, 2);
  assert.deepEqual(order.items.map(item => item.unitSaleMinor), [70000, 70000]);
  assert.deepEqual(order.items.map(item => item.stockDeducted), [false, false]);
  assert.equal(order.subtotalMinor, 140000);
  assert.equal(order.discountMinor, 0, "historical combo prices are final; no second automatic discount");
  assert.equal(order.totalMinor, 140000);
  assert.equal(order.totalMinor - order.items.reduce((sum, item) => sum + item.unitCostMinor * item.quantity, 0), 30000);
  assert.equal(repository.state.products[0].stockQuantity, 8);
  assert.equal(repository.state.products[1].stockQuantity, 4);
});

test("Historical sales require an active customer, valid unit costs and a non-future date", async () => {
  const app = createCatalogApplication({
    repository: createMemoryRepository(),
    idFactory: () => "historical-validation",
    clock: () => new Date("2026-11-29T12:00:00.000Z"),
  });
  const base = {
    isHistorical: true,
    currency: "NIO",
    soldAt: "2026-11-28",
    paymentType: "cash",
    customerId: "c1",
    items: [{ productName: "Born in Roma", quantity: 1, unitSalePrice: 800, unitCost: 550 }],
  };
  await assert.rejects(() => app.createSaleOrder({ ...base, customerId: "" }), /requieren asociar un cliente/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, customerId: "c2" }), /cliente activo/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, soldAt: "2026-11-30" }), /fecha futura/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ ...base.items[0], unitCost: undefined }] }), /Costo de compra no es válido/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ ...base.items[0], productName: "A" }] }), /entre 2 y 120 caracteres/u);
});

test("Sale order validates product, currency, stock and duplicate cart rows", async () => {
  const app = createCatalogApplication({ repository: createMemoryRepository(), idFactory: () => "invalid-order" });
  const base = { currency: "NIO", soldAt: "2026-11-28", items: [{ productId: "p1", quantity: 1 }] };
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "missing", quantity: 1 }] }), /no existe/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "p1", quantity: 9 }] }), /Existencias insuficientes/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 1 }] }), /una sola vez/u);
  await assert.rejects(() => app.createSaleOrder({ ...base, currency: "EUR" }), /moneda habilitada/u);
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
  assert.match(html, /id="sale-type"/u);
  assert.match(html, /Consumidor general \(sin datos\)/u);
  assert.match(html, /Cliente registrado/u);
  assert.match(html, /Venta a crédito/u);
  assert.match(script, /function syncSaleTypeFields\(\)/u);
  assert.match(script, /customerId:paymentType==="credit"\|\|\$\("#sale-type"\)\.value!=="general"\?/u);
  assert.match(html, /id="sale-record-mode"/u);
  assert.match(html, /value="historical"/u);
  assert.match(html, /id="sale-historical-items"/u);
  assert.match(html, /id="add-sale-historical-item"/u);
  assert.match(html, /data-historical-sale-price/u);
  assert.match(html, /id="sale-historical-total"/u);
  assert.match(script, /function getHistoricalSaleItems\(\)/u);
  assert.match(script, /items:getHistoricalSaleItems\(\)/u);
  assert.match(script, /getHistoricalSaleItems\(\)\.reduce/u);
  assert.match(script, /data-remove-historical-item/u);
  assert.match(html, /data-historical-sale-price/u);
  assert.match(html, /data-historical-unit-cost/u);
  assert.match(html, /id="sale-customer-fields"/u);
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
  for (const statement of batches[0]) {
    assert.equal((statement.sql.match(/\?/gu) ?? []).length, statement.values.length,
      "each sale statement must bind exactly one value per SQL placeholder");
  }
  assert.match(batches[0][1].sql, /UPDATE products/u);
  assert.match(batches[0][1].sql, /INSERT INTO inventory_stock_movements/u);
  assert.match(batches[0][2].sql, /INSERT INTO sales_order_items/u);
  assert.match(batches[0][3].sql, /INSERT INTO sales_order_payments/u);
});

test("Sales summary uses the final order total, not initial payments, as revenue", () => {
  const source = [
    "postgres-catalog-repository.mjs",
    "postgres-sales-operations.mjs",
  ].map(name => readFileSync(new URL("../src/platform/" + name, import.meta.url), "utf8")).join("\n");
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
    amount: 100, paidAt: "2026-11-28", paymentMethod: "transfer", bankAccountId: "bank-account-test",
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

test("Credit transfer payments require a bank account before changing the receivable", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "credit-transfer-guard" });
  await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", soldAt: "2026-11-28",
    customerId: "c1", dueDate: "2026-12-15",
    items: [{ productId: "p1", quantity: 1 }],
  });
  await assert.rejects(() => app.registerCreditPayment("credit-transfer-guard", {
    amount: 100, paidAt: "2026-11-28", paymentMethod: "transfer",
  }), /cuenta bancaria/u);
  assert.equal((await repository.getSaleOrder("credit-transfer-guard")).paidMinor, 0);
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
  assert.match(batches[0][0].sql, /base_currency_code = \?::text AND \?::bigint IS NOT NULL/u);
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


test("cash sales and credit down-payments accept multiple initial payment methods", async () => {
  const cashRepository = createMemoryRepository();
  const cashApp = createCatalogApplication({ repository: cashRepository, idFactory: () => "cash-split" });
  const cashOrder = await cashApp.createSaleOrder({
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    initialPayments: [
      { amount: 300, paymentMethod: "cash" },
      { amount: 450, paymentMethod: "transfer", bankAccountId: "bank-account-test" },
    ],
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(cashOrder.totalMinor, 75000);
  assert.equal(cashOrder.paidMinor, 75000);
  assert.equal(cashOrder.balanceMinor, 0);
  assert.equal(cashOrder.initialPayment, null);
  assert.deepEqual(cashOrder.initialPayments.map(item => [item.amountMinor, item.method]), [
    [30000, "cash"], [45000, "transfer"],
  ]);
  const cashHistory = await cashApp.listSaleOrderPayments("cash-split");
  assert.deepEqual(cashHistory.map(item => item.paymentMethod), ["cash", "transfer"]);

  const creditRepository = createMemoryRepository();
  const creditApp = createCatalogApplication({ repository: creditRepository, idFactory: () => "credit-split" });
  const creditOrder = await creditApp.createSaleOrder({
    currency: "NIO",
    paymentType: "credit",
    customerId: "c1",
    soldAt: "2026-11-28",
    dueDate: "2026-12-15",
    initialPayments: [
      { amount: 200, paymentMethod: "cash" },
      { amount: 100, paymentMethod: "transfer", bankAccountId: "bank-account-test" },
    ],
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(creditOrder.paidMinor, 30000);
  assert.equal(creditOrder.balanceMinor, 45000);
  assert.deepEqual(creditOrder.initialPayments.map(item => item.method), ["cash", "transfer"]);
  await assert.rejects(() => creditApp.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1", soldAt: "2026-11-28",
    dueDate: "2026-12-15",
    initialPayments: [{ amount: 800, paymentMethod: "cash" }],
    items: [{ productId: "p1", quantity: 1 }],
  }), /no puede superar/u);
  await assert.rejects(() => cashApp.createSaleOrder({
    currency: "NIO", paymentType: "cash", soldAt: "2026-11-28",
    initialPayments: [{ amount: 300, paymentMethod: "cash" }],
    items: [{ productId: "p2", quantity: 1 }],
  }), /deben cubrir el total/u);
});

test("credit installments accept a split between cash and transfer and preserve the balance", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: (() => { let id = 0; return () => "split-payment-" + (++id); })(),
  });
  const order = await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1", soldAt: "2026-11-28",
    initialPayment: 100, dueDate: "2026-12-15",
    items: [{ productId: "p1", quantity: 1 }],
  });
  const updated = await app.registerCreditPayment(order.id, {
    paidAt: "2026-11-29",
    payments: [
      { amount: 200, paymentMethod: "cash" },
      { amount: 150, paymentMethod: "transfer", bankAccountId: "bank-account-test" },
    ],
  });
  assert.equal(updated.paidMinor, 45000);
  assert.equal(updated.balanceMinor, 30000);
  const history = await app.listSaleOrderPayments(order.id);
  assert.equal(history.length, 3);
  assert.deepEqual(history.filter(item => item.paymentKind === "installment").map(item => item.paymentMethod), ["cash", "transfer"]);
  await assert.rejects(() => app.registerCreditPayment(order.id, {
    paidAt: "2026-11-29",
    payments: [
      { amount: 200, paymentMethod: "cash" },
      { amount: 150, paymentMethod: "transfer", bankAccountId: "bank-account-test" },
    ],
  }), /no puede superar el saldo pendiente/u);
});

test("split credit payments are persisted in one guarded SQL statement", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) {
      batches.push(statements);
      return [{ success: true, meta: { changes: 2 } }];
    },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, balance: 15, paid: 85 });
  const payments = [
    { id: "split-cash", orderId: "order-split", amountMinor: 1000, tenderAmountMinor: 1000, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseCurrency: "NIO", baseAmountMinor: 1000, exchangeRateToBase: 1, method: "cash", paidAt: "2026-11-29", createdAt: "2026-11-29T12:00:00.000Z" },
    { id: "split-transfer", orderId: "order-split", amountMinor: 1500, tenderAmountMinor: 1500, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseCurrency: "NIO", baseAmountMinor: 1500, exchangeRateToBase: 1, method: "transfer", bankAccountId: "bank-account-test", paidAt: "2026-11-29", createdAt: "2026-11-29T12:00:00.000Z" },
  ];
  const updated = await repository.saveCreditPayments(payments);
  assert.equal(updated.id, "order-split");
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.match(batches[0][0].sql, /UPDATE sales_orders[\s\S]*?balance_minor >= \?[\s\S]*?INSERT INTO sales_order_payments/u);
  assert.match(batches[0][0].sql, /base_currency_code = \?::text AND \?::bigint IS NOT NULL/u);
  assert.deepEqual(batches[0][0].values.slice(0, 7), [2500, 2500, "NIO", 2500, 2500, "order-split", 2500]);
  assert.deepEqual(batches[0][0].values.slice(7, 19), [
    "split-cash", 1000, "cash", "2026-11-29", "2026-11-29T12:00:00.000Z",
    "NIO", 1000, "1", "NIO", 1000, "1", null,
  ]);
  assert.deepEqual(batches[0][0].values.slice(19), [
    "split-transfer", 1500, "transfer", "2026-11-29", "2026-11-29T12:00:00.000Z",
    "NIO", 1500, "1", "NIO", 1500, "1", "bank-account-test",
  ]);
});


test("PostgreSQL split credit payment persistence accepts cash on delivery", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) {
      batches.push(statements);
      return [{ success: true, meta: { changes: 2 } }];
    },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, balance: 15, paid: 85 });
  const payments = [
    { id: "cod-split-cash", orderId: "order-cod-split", amountMinor: 1000, tenderAmountMinor: 1000, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseCurrency: "NIO", baseAmountMinor: 1000, exchangeRateToBase: 1, method: "cash", paidAt: "2026-11-29", createdAt: "2026-11-29T12:00:00.000Z" },
    { id: "cod-split-delivery", orderId: "order-cod-split", amountMinor: 1500, tenderAmountMinor: 1500, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseCurrency: "NIO", baseAmountMinor: 1500, exchangeRateToBase: 1, method: "cash_on_delivery", paidAt: "2026-11-29", createdAt: "2026-11-29T12:00:00.000Z" },
  ];
  const updated = await repository.saveCreditPayments(payments);
  assert.equal(updated.id, "order-cod-split");
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.ok(batches[0][0].values.includes("cash_on_delivery"));
});

test("sale repository persists each initial payment method as an individual ledger row", async () => {
  const statements = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(rows) { statements.push(...rows); return rows.map(() => ({ success: true, meta: { changes: 1 } })); },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id });
  const result = await repository.saveSaleOrder({
    id: "cash-transfer-sale",
    customerId: "c1",
    currency: "NIO",
    paymentType: "cash",
    subtotalMinor: 75000,
    discountMinor: 0,
    totalMinor: 75000,
    paidMinor: 75000,
    balanceMinor: 0,
    extraExpenseMinor: 0,
    dueDate: null,
    soldAt: "2026-11-28",
    notes: "",
    isHistorical: false,
    createdAt: "2026-11-28T12:00:00.000Z",
    items: [{
      id: "cash-transfer-sale-item-1", productId: "p1", productName: "Perfume A",
      quantity: 1, unitSaleMinor: 75000, unitCostMinor: 55000, stockDeducted: false,
    }],
    initialPayment: null,
    initialPayments: [
      { id: "cash-transfer-sale-initial-payment-1", amountMinor: 30000, method: "cash", paymentKind: "initial", paidAt: "2026-11-28" },
      { id: "cash-transfer-sale-initial-payment-2", amountMinor: 45000, method: "transfer", paymentKind: "initial", bankAccountId: "bank-account-test", paidAt: "2026-11-28" },
    ],
  });
  assert.equal(result.id, "cash-transfer-sale");
  const paymentStatements = statements.filter(item => item.sql.includes("INSERT INTO sales_order_payments"));
  assert.equal(paymentStatements.length, 2);
  assert.deepEqual(paymentStatements.map(item => item.values.slice(0, 5)), [
    ["cash-transfer-sale-initial-payment-1", "cash-transfer-sale", 30000, "cash", "initial"],
    ["cash-transfer-sale-initial-payment-2", "cash-transfer-sale", 45000, "transfer", "initial"],
  ]);
});


test("cash sale converts USD tender into NIO invoice value and stores accounting snapshots", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: (() => { let id = 0; return () => "mixed-cash-" + (++id); })(),
    clock: () => new Date("2026-12-03T12:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-12-03",
    initialPayments: [
      { amount: 202.5, currency: "NIO", paymentMethod: "cash" },
      { amount: 15, currency: "USD", paymentMethod: "transfer", bankAccountId: "bank-usd-test" },
    ],
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(order.totalMinor, 75000);
  assert.equal(order.paidMinor, 75000);
  assert.equal(order.balanceMinor, 0);
  assert.equal(order.baseCurrency, "NIO");
  assert.equal(order.baseExchangeRate, 1);
  assert.equal(order.baseTotalMinor, 75000);
  assert.equal(order.baseReceivedMinor, 75000);
  assert.deepEqual(order.initialPayments.map(payment => ({
    actual: payment.tenderAmountMinor, actualCurrency: payment.tenderCurrency,
    applied: payment.amountMinor, rate: payment.exchangeRateToOrder, base: payment.baseAmountMinor,
  })), [
    { actual: 20250, actualCurrency: "NIO", applied: 20250, rate: 1, base: 20250 },
    { actual: 1500, actualCurrency: "USD", applied: 54750, rate: 36.5, base: 54750 },
  ]);
  const history = await app.listSaleOrderPayments(order.id);
  assert.deepEqual(history.map(payment => [payment.amount, payment.currency, payment.appliedAmount, payment.appliedCurrency]), [
    [202.5, "NIO", 202.5, "NIO"],
    [15, "USD", 547.5, "NIO"],
  ]);
});

test("USD sale converts NIO inventory cost into invoice currency and preserves base margin", async () => {
  const repository = createMemoryRepository();
  repository.state.products[0].prices.USD = 20.55;
  const app = createCatalogApplication({
    repository,
    idFactory: (() => { let id = 0; return () => "usd-sale-" + (++id); })(),
    clock: () => new Date("2026-12-03T12:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    currency: "USD",
    paymentType: "cash",
    soldAt: "2026-12-03",
    initialPayments: [{ amount: 20.55, currency: "USD", paymentMethod: "cash" }],
    items: [{ productId: "p1", quantity: 1, unitSalePrice: 20.55 }],
  });
  assert.equal(order.currency, "USD");
  assert.equal(order.totalMinor, 2055);
  assert.equal(order.baseCurrency, "NIO");
  assert.equal(order.baseTotalMinor, 75008);
  assert.equal(order.baseExtraExpenseMinor, 0);
  assert.equal(order.baseCostMinor, 55000);
  assert.equal(order.items[0].unitCostMinor, 1507);
  assert.equal(order.items[0].baseCostCurrencyCode, "NIO");
  assert.equal(order.items[0].baseUnitCostMinor, 55000);
  assert.equal(order.paidMinor, 2055);
  assert.equal(order.baseReceivedMinor, 75008);
});

test("credit installment converts a USD payment into the NIO receivable and tracks base received", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: (() => { let id = 0; return () => "mixed-credit-" + (++id); })(),
    clock: () => new Date("2026-12-03T12:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    currency: "NIO",
    paymentType: "credit",
    customerId: "c1",
    soldAt: "2026-12-03",
    dueDate: "2026-12-15",
    initialPayments: [{ amount: 200, currency: "NIO", paymentMethod: "cash" }],
    items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(order.balanceMinor, 55000);
  const updated = await app.registerCreditPayment(order.id, {
    paidAt: "2026-12-03",
    payments: [{ amount: 10, currency: "USD", paymentMethod: "transfer", bankAccountId: "bank-usd-test" }],
  });
  assert.equal(updated.paidMinor, 56500);
  assert.equal(updated.balanceMinor, 18500);
  assert.equal(updated.baseReceivedMinor, 56500);
  const history = await app.listSaleOrderPayments(order.id);
  const foreignPayment = history.find(payment => payment.currency === "USD");
  assert.equal(foreignPayment.amount, 10);
  assert.equal(foreignPayment.appliedAmount, 365);
  assert.equal(foreignPayment.appliedCurrency, "NIO");
  assert.equal(foreignPayment.baseAmount, 365);
  assert.equal(foreignPayment.exchangeRateToOrder, 36.5);
});

test("credit waivers reduce the receivable without being recorded as money collected", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({
    repository,
    idFactory: (() => { let id = 0; return () => "credit-waiver-" + (++id); })(),
    clock: () => new Date("2026-12-22T18:00:00.000Z"),
  });
  const order = await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1",
    soldAt: "2026-12-18", dueDate: "2026-12-31",
    initialPayment: 700, items: [{ productId: "p1", quantity: 1 }],
  });
  assert.equal(order.balanceMinor, 5000);
  const updated = await app.registerCreditAdjustment(order.id, {
    amount: 50, reason: "Saldo condonado por decisión comercial", adjustedAt: "2026-12-22",
  });
  assert.equal(updated.paidMinor, 70000);
  assert.equal(updated.balanceMinor, 0);
  assert.equal(updated.waivedMinor, 5000);
  assert.equal(updated.waived, 50);
  assert.equal(repository.state.payments.length, 0, "A waiver must never create a cash payment");
  const adjustments = await app.listSaleOrderAdjustments(order.id);
  assert.equal(adjustments.length, 1);
  assert.equal(adjustments[0].amount, 50);
  assert.equal(adjustments[0].reason, "Saldo condonado por decisión comercial");
  await assert.rejects(() => app.registerCreditAdjustment(order.id, {
    amount: 1, reason: "No debe aceptar un saldo adicional", adjustedAt: "2026-12-22",
  }), /liquidada/u);
});

test("credit waiver validation rejects amounts above the outstanding balance and invalid reasons", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "credit-waiver-limit" });
  await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1",
    soldAt: "2026-12-18", dueDate: "2026-12-31",
    initialPayment: 700, items: [{ productId: "p1", quantity: 1 }],
  });
  await assert.rejects(() => app.registerCreditAdjustment("credit-waiver-limit", {
    amount: 51, reason: "Excede el saldo", adjustedAt: "2026-12-22",
  }), /no puede superar el saldo pendiente/u);
  await assert.rejects(() => app.registerCreditAdjustment("credit-waiver-limit", {
    amount: 10, reason: "x", adjustedAt: "2026-12-22",
  }), /motivo de condonación/u);
  assert.equal(repository.state.orders[0].balanceMinor, 5000);
});

test("credit adjustment repository uses one guarded statement for balance and waiver ledger", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) { batches.push(statements); return statements.map(() => ({ success: true, meta: { changes: 1 } })); },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, balance: 0, paid: 700, waived: 50 });
  const updated = await repository.saveCreditAdjustment({
    id: "waiver-1", orderId: "order-1", amountMinor: 5000,
    reason: "Saldo condonado por decisión comercial",
    adjustedAt: "2026-12-22", createdAt: "2026-12-22T18:00:00.000Z",
  });
  assert.deepEqual(updated, { id: "order-1", balance: 0, paid: 700, waived: 50 });
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.match(batches[0][0].sql, /UPDATE sales_orders/u);
  assert.match(batches[0][0].sql, /balance_minor = balance_minor - \?/u);
  assert.match(batches[0][0].sql, /waived_minor = waived_minor \+ \?/u);
  assert.match(batches[0][0].sql, /INSERT INTO sales_order_adjustments/u);
  assert.doesNotMatch(batches[0][0].sql, /paid_minor = paid_minor \+/u);
});

test("credit waiver migration adds a separately auditable balance component", () => {
  const migration = readFileSync(new URL("../migrations/0008_credit_balance_waivers.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS waived_minor BIGINT NOT NULL DEFAULT 0/u);
  assert.match(migration, /paid_minor \+ balance_minor \+ waived_minor = total_minor/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS sales_order_adjustments/u);
  assert.match(migration, /adjustment_type IN \('waiver'\)/u);
  assert.match(migration, /reason TEXT NOT NULL/u);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS sales_orders_check2/u);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS sales_orders_receivable_balance_check/u);
  assert.doesNotMatch(migration, /pg_constraint[\\s\\S]*?ILIKE '%payment_type%'/u);

});

test("mixed-currency sale payments refuse missing or unsupported exchange rates", async () => {
  const noRateRepository = createMemoryRepository();
  noRateRepository.getCurrencySettings = async () => ({ baseCurrency: "NIO", usdToNioRate: null });
  const noRateApp = createCatalogApplication({ repository: noRateRepository, idFactory: () => "mixed-no-rate" });
  await assert.rejects(() => noRateApp.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1",
    soldAt: "2026-12-03", dueDate: "2026-12-15",
    initialPayments: [{ amount: 10, currency: "USD", paymentMethod: "cash" }],
    items: [{ productId: "p1", quantity: 1 }],
  }), /tasa configurada/u);

  const unsupportedRepository = createMemoryRepository();
  unsupportedRepository.listEnabledCurrencies = async () => [
    { code: "NIO", minorUnit: 2, enabled: true },
    { code: "USD", minorUnit: 2, enabled: true },
    { code: "EUR", minorUnit: 2, enabled: true },
  ];
  const unsupportedApp = createCatalogApplication({ repository: unsupportedRepository, idFactory: () => "mixed-eur" });
  await assert.rejects(() => unsupportedApp.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1",
    soldAt: "2026-12-03", dueDate: "2026-12-15",
    initialPayments: [{ amount: 10, currency: "EUR", paymentMethod: "cash" }],
    items: [{ productId: "p1", quantity: 1 }],
  }), /No hay tasa configurada/u);
});

test("mixed-currency credit installment refuses to exceed the converted outstanding balance", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "mixed-credit-limit" });
  const order = await app.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1",
    soldAt: "2026-12-03", dueDate: "2026-12-15",
    initialPayment: 700, items: [{ productId: "p1", quantity: 1 }],
  });
  await assert.rejects(() => app.registerCreditPayment(order.id, {
    paidAt: "2026-12-03",
    payments: [{ amount: 2, currency: "USD", paymentMethod: "transfer", bankAccountId: "bank-usd-test" }],
  }), /no puede superar el saldo pendiente/u);
});


test("migration 0013 preserves tender currency and does not invent historical accounting rates", () => {
  const migration = readFileSync(new URL("../migrations/0013_multicurrency_sales.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS base_currency_code TEXT REFERENCES currencies\(code\)/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS base_exchange_rate NUMERIC/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS tender_currency_code TEXT REFERENCES currencies\(code\)/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS tender_amount_minor BIGINT/u);
  assert.match(migration, /exchange_rate_to_order NUMERIC/u);
  assert.match(migration, /exchange_rate_to_base NUMERIC/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS base_extra_expense_minor BIGINT/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS base_cost_currency_code TEXT REFERENCES currencies\(code\)/u);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS base_unit_cost_minor BIGINT/u);
  assert.match(migration, /tender_currency_code = o\.currency_code/u);
  assert.match(migration, /exchange_rate_to_order = 1/u);
  assert.doesNotMatch(migration, /UPDATE sales_orders[\s\S]*base_exchange_rate\s*=/u);
});

test("Admin payment lines expose tender currency and preview the converted invoice amount", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(html, /id="sale-initial-payment-rows"/u);
  assert.match(html, /id="credit-payment-rows"/u);
  assert.match(script, /data-sale-payment-currency/u);
  assert.match(script, /data-credit-payment-currency/u);
  assert.match(script, /function paymentExchangeRate\(/u);
  assert.match(script, /function convertPaymentAmount\(/u);
  assert.match(script, /Aplicado a la factura/u);
});

test("split payment collections are bounded and reject unsupported methods", async () => {
  const repository = createMemoryRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "split-limits" });
  const base = {
    currency: "NIO",
    paymentType: "cash",
    soldAt: "2026-11-28",
    items: [{ productId: "p1", quantity: 1 }],
  };
  await assert.rejects(() => app.createSaleOrder({
    ...base,
    initialPayments: Array.from({ length: 6 }, () => ({ amount: 125, paymentMethod: "cash" })),
  }), /hasta 5/u);
  await assert.rejects(() => app.createSaleOrder({
    ...base,
    initialPayments: [{ amount: 750, paymentMethod: "cheque" }],
  }), /forma de pago válida/u);
  const creditRepository = createMemoryRepository();
  const creditApp = createCatalogApplication({ repository: creditRepository, idFactory: () => "split-credit-limits" });
  const creditOrder = await creditApp.createSaleOrder({
    currency: "NIO", paymentType: "credit", customerId: "c1", soldAt: "2026-11-28",
    initialPayment: 0, dueDate: "2026-12-15", items: [{ productId: "p1", quantity: 1 }],
  });
  await assert.rejects(() => creditApp.registerCreditPayment(creditOrder.id, {
    paidAt: "2026-11-29",
    payments: Array.from({ length: 6 }, () => ({ amount: 10, paymentMethod: "cash" })),
  }), /entre 1 y 5/u);
});


test("customer sales and credit collections accept only transfer, cash and cash on delivery", async () => {
  const methods = ["transfer", "cash", "cash_on_delivery"];
  for (const [index, paymentMethod] of methods.entries()) {
    const repository = createMemoryRepository();
    const app = createCatalogApplication({
      repository,
      idFactory: (() => { let id = 0; return () => "allowed-method-" + index + "-" + (++id); })(),
    });
    const sale = await app.createSaleOrder({
      currency: "NIO",
      paymentType: "cash",
      soldAt: "2026-12-09",
      initialPayments: [{
        amount: 750,
        paymentMethod,
        bankAccountId: paymentMethod === "transfer" ? "bank-account-test" : undefined,
      }],
      items: [{ productId: "p1", quantity: 1 }],
    });
    assert.equal(sale.initialPayments[0].method, paymentMethod);
  }

  for (const paymentMethod of ["card", "other", "crypto"]) {
    const repository = createMemoryRepository();
    const app = createCatalogApplication({ repository, idFactory: () => "rejected-method-" + paymentMethod });
    await assert.rejects(() => app.createSaleOrder({
      currency: "NIO",
      paymentType: "cash",
      soldAt: "2026-12-09",
      initialPayments: [{ amount: 750, paymentMethod }],
      items: [{ productId: "p1", quantity: 1 }],
    }), /forma de pago válida/u);
  }

  const creditRepository = createMemoryRepository();
  const creditApp = createCatalogApplication({
    repository: creditRepository,
    idFactory: (() => { let id = 0; return () => "credit-method-" + (++id); })(),
  });
  const creditOrder = await creditApp.createSaleOrder({
    currency: "NIO",
    paymentType: "credit",
    customerId: "c1",
    soldAt: "2026-12-09",
    initialPayment: 0,
    dueDate: "2026-12-20",
    items: [{ productId: "p1", quantity: 1 }],
  });
  const updated = await creditApp.registerCreditPayment(creditOrder.id, {
    paidAt: "2026-12-09",
    payments: [{ amount: 100, paymentMethod: "cash_on_delivery" }],
  });
  assert.equal(updated.paidMinor, 10000);
  assert.equal((await creditApp.listSaleOrderPayments(creditOrder.id)).find(item => item.paymentKind === "installment").paymentMethod, "cash_on_delivery");

  for (const paymentMethod of ["card", "other"]) {
    await assert.rejects(() => creditApp.registerCreditPayment(creditOrder.id, {
      paidAt: "2026-12-09",
      payments: [{ amount: 50, paymentMethod }],
    }), /forma de pago válida/u);
  }
});

test("sales payment-method migration permits contraentrega without rewriting legacy payment history", () => {
  const migration = readFileSync(new URL("../migrations/0033_sales_payment_methods_checkpoint.sql", import.meta.url), "utf8");
  assert.match(migration, /DROP CONSTRAINT IF EXISTS sales_order_payments_payment_method_check/u);
  assert.match(migration, /cash_on_delivery/u);
  assert.match(migration, /'card', 'other'/u);
  assert.match(migration, /legacy historical ledger rows/u);
});

test("Sales registration opens expanded when the registration view is entered", () => {
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(html, /<details class="sales-entry-details" open>/u);
});

test("Split credit payment SQL types every value in its PostgreSQL VALUES CTE", async () => {
  const batches = [];
  const database = {
    prepare(sql) {
      let values = [];
      return { sql, get values() { return values; }, bind(...args) { values = args; return this; } };
    },
    async batch(statements) {
      batches.push(statements);
      return statements.map(() => ({ success: true, meta: { changes: 2 } }));
    },
  };
  const repository = new PostgresCatalogRepository(database);
  repository.getSaleOrder = async id => ({ id, balance: 25, paid: 75 });
  const payments = [
    { id: "payment-1", orderId: "order-1", amountMinor: 2500, tenderAmountMinor: 2500, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseAmountMinor: null, baseCurrency: null, exchangeRateToBase: null, method: "cash", paidAt: "2026-11-28", createdAt: "2026-11-28T18:00:00.000Z" },
    { id: "payment-2", orderId: "order-1", amountMinor: 3000, tenderAmountMinor: 3000, tenderCurrency: "NIO", exchangeRateToOrder: 1, baseAmountMinor: null, baseCurrency: null, exchangeRateToBase: null, method: "transfer", paidAt: "2026-11-28", createdAt: "2026-11-28T18:00:00.000Z" },
  ];
  const updated = await repository.saveCreditPayments(payments);
  assert.deepEqual(updated, { id: "order-1", balance: 25, paid: 75 });
  const sql = batches[0][0].sql;
  assert.ok(sql.includes("payment_rows (id, amount_minor, payment_method"));
  assert.ok(sql.includes("VALUES (?::text, ?::bigint, ?::text, 'installment'::text"));
  assert.ok(sql.includes("?::bigint, ?::numeric, ?::text, ?::bigint, ?::numeric, ?::text"));
});

test("JB Expert QA size baseline is pinned to main without relaxing the thresholds", () => {
  const config = JSON.parse(readFileSync(new URL("../jb-expert-qa.config.json", import.meta.url), "utf8"));
  const baselineNote = readFileSync(new URL("../docs/qa/FILE-SIZE-BASELINE.md", import.meta.url), "utf8");
  assert.equal(config.thresholds.maxFileLines, 700);
  assert.equal(config.thresholds.minimumScore, 80);
  assert.match(baselineNote, /d8e0a8f85334f956b6c2be48422effa784e9a527/u);
  assert.equal(config.fileSizeBaseline["public/admin/index.html"], 1667);
  assert.equal(config.fileSizeBaseline["public/assets/admin-v2.js"], 5931);
  assert.equal(config.fileSizeBaseline["scripts/audit-admin-mobile-functional.mjs"], 2128);
  assert.equal(config.fileSizeBaseline["src/application/catalog-application.mjs"], 1355);
});
