import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";

function makeRepository({ activeSupplier = true, productCurrency = "NIO", stockQuantity = 4 } = {}) {
  const calls = { purchase: null, payment: null };
  const suppliers = [{
    id: "supplier-1", name: "Proveedor de prueba", currencyCode: "NIO",
    isActive: activeSupplier, supplierType: "arabic",
  }];
  const products = [{
    id: "product-1", name: "Fragancia QA", purchaseCostCurrencyCode: productCurrency,
    purchaseCost: 550, price: { currency: "NIO", amount: 800 },
    stockQuantity,
  }];
  const order = {
    id: "purchase-1", supplierId: "supplier-1", currency: "NIO",
    total: 1000, paid: 300, balance: 700,
  };
  return {
    calls,
    listProducts: async () => structuredClone(products),
    listCategories: async () => [],
    listEnabledCurrencies: async () => [
      { code: "NIO", minorUnit: 2, enabled: true },
      { code: "USD", minorUnit: 2, enabled: true },
    ],
    listFieldDefinitions: async () => [],
    getCatalogSettings: async () => ({ primaryCurrency: "NIO", stockLowThreshold: 3 }),
    listBusinessContacts: async () => [],
    listSuppliers: async () => structuredClone(suppliers),
    saveSupplier: async supplier => structuredClone(supplier),
    setSupplierActive: async (id, active) => ({ ...suppliers[0], id, isActive: active }),
    getSupplierProfile: async () => ({ supplier: suppliers[0], summary: [], purchases: [] }),
    listPurchases: async () => [structuredClone(order)],
    listPurchasePayments: async () => [],
    createPurchaseOrder: async purchase => {
      calls.purchase = structuredClone(purchase);
      return structuredClone(purchase);
    },
    registerPurchasePayment: async (id, payment) => {
      calls.payment = { id, ...structuredClone(payment) };
      return { order: structuredClone(order), payments: [structuredClone(payment)] };
    },
    getInventoryIntelligence: async options => ({ options, products: [] }),
  };
}

function createApp(repository, ids = ["purchase-1", "purchase-payment-1", "item-1", "movement-1"]) {
  let index = 0;
  return createCatalogApplication({
    repository,
    idFactory: () => ids[index++] ?? "generated-" + index,
    clock: () => new Date("2026-11-29T18:00:00.000Z"),
  });
}

const validPurchase = {
  supplierId: "supplier-1",
  currency: "NIO",
  purchasedAt: "2026-11-29",
  dueDate: "2026-12-15",
  invoiceNumber: "FAC-001",
  items: [{ productId: "product-1", quantity: 2, unitCost: 550 }],
  discount: 100,
  initialPayment: 300,
  paymentMethod: "transfer",
};

test("Purchase application calculates subtotal, discount, initial payment and payable balance in minor units", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  const order = await app.createPurchaseOrder(validPurchase);
  assert.equal(order.subtotalMinor, 110000);
  assert.equal(order.discountMinor, 10000);
  assert.equal(order.totalMinor, 100000);
  assert.equal(order.paidMinor, 30000);
  assert.equal(order.balanceMinor, 70000);
  assert.equal(order.currency, "NIO");
  assert.equal(order.items[0].lineTotalMinor, 110000);
  assert.equal(repository.calls.purchase.movementReason, "Entrada por compra · Factura FAC-001");
});

test("Purchase application requires an active supplier and a single matching currency", async () => {
  const inactiveRepository = makeRepository({ activeSupplier: false });
  await assert.rejects(() => createApp(inactiveRepository).createPurchaseOrder(validPurchase), /proveedor activo/u);
  const mismatchRepository = makeRepository({ productCurrency: "USD" });
  await assert.rejects(() => createApp(mismatchRepository).createPurchaseOrder(validPurchase), /No se puede mezclar ni convertir monedas/u);
});

test("Purchase application rejects duplicate products, excessive discounts and overpayment", async () => {
  const app = createApp(makeRepository());
  await assert.rejects(() => app.createPurchaseOrder({
    ...validPurchase,
    items: [validPurchase.items[0], validPurchase.items[0]],
  }), /una sola vez/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, discount: 1100 }), /no puede superar el subtotal/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, initialPayment: 1200 }), /no puede superar el total/u);
});

test("Purchase application validates purchase and due dates", async () => {
  const app = createApp(makeRepository());
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, purchasedAt: "2026-02-31" }), /fecha de compra/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, dueDate: "2026-11-28" }), /vencimiento/u);
});

test("Supplier payment application rejects amounts above outstanding and records valid installments", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  await assert.rejects(() => app.registerPurchasePayment("purchase-1", {
    amount: 701, paidAt: "2026-11-29", paymentMethod: "cash",
  }), /no superar el saldo/u);
  const result = await app.registerPurchasePayment("purchase-1", {
    amount: 250, paidAt: "2026-11-29", paymentMethod: "cash",
  });
  assert.equal(repository.calls.payment.id, "purchase-1");
  assert.equal(repository.calls.payment.amountMinor, 25000);
  assert.equal(repository.calls.payment.paymentMethod, "cash");
  assert.ok(result);
});

test("Inventory intelligence inherits the configured low-stock threshold", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  const result = await app.getInventoryIntelligence();
  assert.deepEqual(result, { options: { lowStockThreshold: 3 }, products: [] });
});
