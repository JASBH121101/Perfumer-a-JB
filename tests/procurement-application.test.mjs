import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogApplication, PurchasePaymentConflictError, PurchaseStateConflictError } from "../src/application/catalog-application.mjs";

function makeRepository({ activeSupplier = true, supplierCurrency = "NIO", productCurrency = "NIO", stockQuantity = 4, baseCurrency = "NIO", usdToNioRate = null } = {}) {
  const calls = { purchase: null, payment: null, receipt: null, purchaseQueries: [] };
  const suppliers = [{
    id: "supplier-1", name: "Proveedor de prueba", currencyCode: supplierCurrency,
    isActive: activeSupplier, supplierType: "arabic",
  }];
  const products = [{
    id: "product-1", name: "Fragancia QA", purchaseCostCurrencyCode: productCurrency,
    purchaseCost: 550, price: { currency: "NIO", amount: 800 },
    stockQuantity,
  }];
  const order = {
    id: "purchase-1", supplierId: "supplier-1", supplierName: "Proveedor de prueba",
    currency: "NIO", status: "reserved", purchasedAt: "2026-11-20",
    total: 1000, paid: 300, balance: 700,
    items: [{
      id: "item-1", productId: "product-1", productName: "Fragancia QA",
      quantity: 2, unitCost: 550, unitCostBase: 550,
    }],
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
    getCurrencySettings: async () => ({ baseCurrency, usdToNioRate }),
    listBusinessContacts: async () => [],
    listSuppliers: async () => structuredClone(suppliers),
    saveSupplier: async supplier => structuredClone(supplier),
    setSupplierActive: async (id, active) => ({ ...suppliers[0], id, isActive: active }),
    getSupplierProfile: async () => ({ supplier: suppliers[0], summary: [], purchases: [] }),
    listPurchases: async options => {
      calls.purchaseQueries.push(structuredClone(options ?? {}));
      return [structuredClone(order)];
    },
    listPurchasePayments: async () => [],
    createPurchaseOrder: async purchase => {
      calls.purchase = structuredClone(purchase);
      return structuredClone(purchase);
    },
    receivePurchaseOrder: async (id, receipt) => {
      calls.receipt = { id, ...structuredClone(receipt) };
      if (order.status !== "reserved") return null;
      order.status = "received";
      order.receivedAt = receipt.receivedAt;
      return structuredClone(order);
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
  bankAccountId: "bank-account-test",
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
  assert.equal(repository.calls.purchase.initialPaymentBaseCurrency, "NIO");
  assert.equal(repository.calls.purchase.initialPaymentBaseAmountMinor, 30000);
  assert.equal(repository.calls.purchase.initialPaymentExchangeRateToBase, 1);
  assert.equal(order.currency, "NIO");
  assert.equal(repository.calls.purchase.status, "received");
  assert.equal(repository.calls.purchase.initialPaymentKind, "installment");
  assert.equal(order.items[0].lineTotalMinor, 110000);
  assert.equal(repository.calls.purchase.movementReason, "Entrada por compra · Factura FAC-001");
});

test("Purchase transfers require an active bank account reference", async () => {
  const missingAccount = { ...validPurchase, bankAccountId: undefined };
  await assert.rejects(
    () => createApp(makeRepository()).createPurchaseOrder(missingAccount),
    /cuenta bancaria/u,
  );
  const repository = makeRepository();
  const order = await createApp(repository).createPurchaseOrder(validPurchase);
  assert.equal(repository.calls.purchase.bankAccountId, "bank-account-test");
  assert.equal(order.paidMinor, 30000);
});

test("Purchase application accepts provisional lines in a reserved mixed order without stock intake", async () => {
  const repository = makeRepository();
  await createApp(repository).createPurchaseOrder({
    ...validPurchase, status: "reserved", initialPayment: 0,
    items: [
      { productId: "product-1", quantity: 2, unitCost: 550 },
      { productName: "Nueva fragancia sin ficha", quantity: 3, unitCost: 400 },
    ],
  });
  assert.equal(repository.calls.purchase.items[0].productId, "product-1");
  assert.equal(repository.calls.purchase.items[1].productId, null);
  assert.equal(repository.calls.purchase.items[1].productName, "Nueva fragancia sin ficha");
  assert.equal(repository.calls.purchase.status, "reserved");
});

test("Purchase application rejects provisional lines in a received order and invalid provisional names", async () => {
  await assert.rejects(() => createApp(makeRepository()).createPurchaseOrder({
    ...validPurchase, status: "received",
    items: [{ productName: "Nueva fragancia", quantity: 1, unitCost: 400 }],
  }), /pendientes de recepción/u);
  await assert.rejects(() => createApp(makeRepository()).createPurchaseOrder({
    ...validPurchase, status: "reserved",
    items: [{ productName: "x", quantity: 1, unitCost: 400 }],
  }), /nombre provisional/u);
});

test("Receiving requires a catalog match for each provisional line", async () => {
  const missingLinks = makeRepository();
  missingLinks.listPurchases = async () => [{
    id: "purchase-1", status: "reserved", purchasedAt: "2026-11-20", invoiceNumber: "",
    items: [{ id: "item-new", productId: null, productName: "Fragancia nueva", quantity: 2 }],
  }];
  await assert.rejects(() => createApp(missingLinks).receivePurchaseOrder("purchase-1", {
    receivedAt: "2026-11-30",
  }), /vinculá cada producto nuevo/u);

  const linked = makeRepository();
  linked.listPurchases = async () => [{
    id: "purchase-1", status: "reserved", purchasedAt: "2026-11-20", invoiceNumber: "",
    items: [{ id: "item-new", productId: null, productName: "Fragancia nueva", quantity: 2 }],
  }];
  await createApp(linked, ["movement-linked"]).receivePurchaseOrder("purchase-1", {
    receivedAt: "2026-11-30",
    productLinks: [{ purchaseItemId: "item-new", productId: "product-1" }],
  });
  assert.deepEqual(linked.calls.receipt.movements, [{
    purchaseItemId: "item-new",
    productId: "product-1",
    movementId: "stock-purchase-receipt-movement-linked",
  }]);
});

test("Receiving allows separate provisional lines to link to the same catalog product", async () => {
  const linked = makeRepository();
  linked.listPurchases = async () => [{
    id: "purchase-duplicate-links", status: "reserved", purchasedAt: "2026-11-20", invoiceNumber: "",
    items: [
      { id: "item-new-a", productId: null, productName: "Fragancia nueva A", quantity: 2 },
      { id: "item-new-b", productId: null, productName: "Fragancia nueva B", quantity: 3 },
    ],
  }];

  await createApp(linked, ["movement-a", "movement-b"]).receivePurchaseOrder("purchase-duplicate-links", {
    receivedAt: "2026-11-30",
    productLinks: [
      { purchaseItemId: "item-new-a", productId: "product-1" },
      { purchaseItemId: "item-new-b", productId: "product-1" },
    ],
  });

  assert.deepEqual(linked.calls.receipt.movements, [
    { purchaseItemId: "item-new-a", productId: "product-1", movementId: "stock-purchase-receipt-movement-a" },
    { purchaseItemId: "item-new-b", productId: "product-1", movementId: "stock-purchase-receipt-movement-b" },
  ]);
});

test("Purchase reservations retain their deposit without treating the merchandise as received", async () => {
  const repository = makeRepository();
  await createApp(repository).createPurchaseOrder({
    ...validPurchase, status: "reserved", initialPaymentKind: "reservation",
  });
  assert.equal(repository.calls.purchase.status, "reserved");
  assert.equal(repository.calls.purchase.initialPaymentKind, "reservation");
  assert.equal(repository.calls.purchase.paidMinor, 30000);
  assert.equal(repository.calls.purchase.balanceMinor, 70000);
  await assert.rejects(() => createApp(makeRepository()).createPurchaseOrder({
    ...validPurchase, status: "in_transit",
  }), /estado de la compra/u);
  await assert.rejects(() => createApp(makeRepository()).createPurchaseOrder({
    ...validPurchase, status: "reserved", initialPaymentKind: "unknown",
  }), /concepto del pago inicial/u);
});

test("Purchase application requires an active supplier and the supplier invoice currency", async () => {
  const inactiveRepository = makeRepository({ activeSupplier: false });
  await assert.rejects(() => createApp(inactiveRepository).createPurchaseOrder(validPurchase), /proveedor activo/u);
  const mismatchRepository = makeRepository({ supplierCurrency: "USD" });
  await assert.rejects(() => createApp(mismatchRepository).createPurchaseOrder(validPurchase), /moneda habitual del proveedor/u);
});

test("Purchase application converts USD invoices into NIO inventory cost and snapshots the rate", async () => {
  const repository = makeRepository({ supplierCurrency: "USD", productCurrency: "NIO", baseCurrency: "NIO", usdToNioRate: 36.5 });
  const purchase = {
    ...validPurchase, currency: "USD", discount: 0, initialPayment: 0,
    items: [{ productId: "product-1", quantity: 2, unitCost: 10 }],
  };
  const paidPurchase = { ...purchase, initialPayment: 10 };
  await createApp(repository).createPurchaseOrder(paidPurchase);
  const saved = repository.calls.purchase;
  assert.equal(saved.initialPaymentBaseCurrency, "NIO");
  assert.equal(saved.initialPaymentBaseAmountMinor, 36500);
  assert.equal(saved.initialPaymentExchangeRateToBase, 36.5);
  assert.equal(saved.currency, "USD");
  assert.equal(saved.baseCurrency, "NIO");
  assert.equal(saved.exchangeRate, 36.5);
  assert.equal(saved.items[0].unitCostMinor, 1000);
  assert.equal(saved.items[0].unitCostBaseMinor, 36500);
  assert.equal(saved.items[0].lineTotalBaseMinor, 73000);
  assert.equal(saved.baseSubtotalMinor, 73000);
  assert.equal(saved.baseTotalMinor, 73000);
});

test("Purchase application converts NIO invoices into USD inventory cost using the inverse rate", async () => {
  const repository = makeRepository({ supplierCurrency: "NIO", productCurrency: "USD", baseCurrency: "USD", usdToNioRate: 36.5 });
  const purchase = { ...validPurchase, currency: "NIO", discount: 0, initialPayment: 0, items: [{ productId: "product-1", quantity: 1, unitCost: 365 }] };
  await createApp(repository).createPurchaseOrder(purchase);
  const saved = repository.calls.purchase;
  assert.equal(saved.baseCurrency, "USD");
  assert.equal(saved.exchangeRate, 0.0273972603);
  assert.equal(saved.items[0].unitCostBaseMinor, 1000);
  assert.equal(saved.baseTotalMinor, 1000);
});

test("Purchase application refuses cross-currency stock intake when the exchange rate is missing", async () => {
  const repository = makeRepository({ supplierCurrency: "USD", baseCurrency: "NIO", usdToNioRate: null });
  const purchase = { ...validPurchase, currency: "USD", items: [{ productId: "product-1", quantity: 1, unitCost: 10 }] };
  await assert.rejects(
    () => createApp(repository).createPurchaseOrder(purchase),
    /Configurá la tasa vigente 1 USD/u,
  );
});

test("Purchase application uses a 1:1 exchange snapshot when invoice and accounting currency match", async () => {
  const repository = makeRepository({ supplierCurrency: "NIO", baseCurrency: "NIO", usdToNioRate: null });
  await createApp(repository).createPurchaseOrder(validPurchase);
  assert.equal(repository.calls.purchase.exchangeRate, 1);
  assert.equal(repository.calls.purchase.baseCurrency, "NIO");
});

test("Purchase application rejects duplicate products, excessive discounts and overpayment", async () => {
  const app = createApp(makeRepository());
  await assert.rejects(() => app.createPurchaseOrder({
    ...validPurchase,
    items: [validPurchase.items[0], validPurchase.items[0]],
  }), /una sola vez/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, discount: 1101 }), /no puede superar el subtotal/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, initialPayment: 1200 }), /no puede superar el total/u);
});

test("Purchase application validates purchase and due dates", async () => {
  const app = createApp(makeRepository());
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, purchasedAt: "2026-02-31" }), /fecha de compra/u);
  await assert.rejects(() => app.createPurchaseOrder({ ...validPurchase, dueDate: "2026-11-28" }), /vencimiento/u);
});

test("Receiving a reserved purchase updates once with one movement ID per purchase line", async () => {
  const repository = makeRepository();
  const result = await createApp(repository, ["receipt-movement-1"]).receivePurchaseOrder("purchase-1", {
    receivedAt: "2026-11-30",
  });
  assert.equal(result.status, "received");
  assert.equal(result.receivedAt, "2026-11-30");
  assert.equal(repository.calls.receipt.id, "purchase-1");
  assert.equal(repository.calls.receipt.receivedAt, "2026-11-30");
  assert.deepEqual(repository.calls.receipt.movements, [{
    purchaseItemId: "item-1",
    productId: "product-1",
    movementId: "stock-purchase-receipt-receipt-movement-1",
  }]);
  assert.equal(repository.calls.receipt.movementReason, "Recepción de apartado");
  assert.deepEqual(repository.calls.purchaseQueries.at(-1), { purchaseId: "purchase-1", limit: 1 });
});

test("Receiving rejects missing, already received, invalid-date and pre-purchase requests", async () => {
  const missing = makeRepository();
  missing.listPurchases = async () => [];
  assert.equal(await createApp(missing).receivePurchaseOrder("missing", { receivedAt: "2026-11-30" }), null);

  const received = makeRepository();
  received.listPurchases = async () => [{ id: "purchase-1", status: "received" }];
  await assert.rejects(
    () => createApp(received).receivePurchaseOrder("purchase-1", { receivedAt: "2026-11-30" }),
    PurchaseStateConflictError,
  );

  const invalidDate = makeRepository();
  await assert.rejects(
    () => createApp(invalidDate).receivePurchaseOrder("purchase-1", { receivedAt: "2026-02-31" }),
    /fecha de recepción no es válida/u,
  );
  const beforePurchase = makeRepository();
  await assert.rejects(
    () => createApp(beforePurchase).receivePurchaseOrder("purchase-1", { receivedAt: "2026-11-19" }),
    /no puede ser anterior/u,
  );

  const raced = makeRepository();
  raced.receivePurchaseOrder = async () => null;
  await assert.rejects(
    () => createApp(raced).receivePurchaseOrder("purchase-1", { receivedAt: "2026-11-30" }),
    PurchaseStateConflictError,
  );
});

test("Supplier payment application rejects amounts above outstanding and records valid installments", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  await assert.rejects(() => app.registerPurchasePayment("purchase-1", {
    amount: 701, paidAt: "2026-11-29", paymentMethod: "cash",
  }), /no superar el saldo/u);
  const result = await app.registerPurchasePayment("purchase-1", {
    amount: 250, paidAt: "2026-11-29", paymentMethod: "cash", paymentKind: "pickup",
  });
  assert.equal(repository.calls.payment.id, "purchase-1");
  assert.equal(repository.calls.payment.amountMinor, 25000);
  assert.equal(repository.calls.payment.paymentMethod, "cash");
  assert.equal(repository.calls.payment.paymentKind, "pickup");
  assert.equal(repository.calls.payment.baseCurrency, "NIO");
  assert.equal(repository.calls.payment.baseAmountMinor, 25000);
  assert.equal(repository.calls.payment.exchangeRateToBase, 1);
  assert.ok(result);
  assert.deepEqual(repository.calls.purchaseQueries.at(-1), { purchaseId: "purchase-1", limit: 1 });
});

test("Supplier payment application reports a balance conflict when the atomic repository update no longer applies", async () => {
  const repository = makeRepository();
  repository.registerPurchasePayment = async () => null;
  await assert.rejects(
    () => createApp(repository).registerPurchasePayment("purchase-1", {
      amount: 250, paidAt: "2026-11-29", paymentMethod: "cash",
    }),
    PurchasePaymentConflictError,
  );
  assert.equal(repository.calls.payment, null);
});

test("Supplier installments snapshot the exchange rate active on the payment date", async () => {
  const repository = makeRepository({ baseCurrency: "USD", usdToNioRate: 36.5 });
  const app = createApp(repository);
  await app.registerPurchasePayment("purchase-1", {
    amount: 365, paidAt: "2026-11-29", paymentMethod: "transfer", bankAccountId: "bank-account-test",
  });
  assert.equal(repository.calls.payment.baseCurrency, "USD");
  assert.equal(repository.calls.payment.baseAmountMinor, 1000);
  assert.equal(repository.calls.payment.exchangeRateToBase, 0.0273972603);
  assert.equal(repository.calls.payment.paymentMethod, "transfer");
});

test("Supplier installments block cross-currency settlement without the current exchange rate", async () => {
  const repository = makeRepository({ baseCurrency: "USD", usdToNioRate: null });
  await assert.rejects(() => createApp(repository).registerPurchasePayment("purchase-1", {
    amount: 10, paidAt: "2026-11-29", paymentMethod: "cash",
  }), /tasa vigente/u);
});

test("Purchase history forwards the pending-only filter to the repository", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  const result = await app.listPurchases({ supplierId: "supplier-1", limit: 200, pendingOnly: true });
  assert.equal(result.length, 1);
  assert.deepEqual(repository.calls.purchaseQueries.at(-1), {
    supplierId: "supplier-1", limit: 200, pendingOnly: true,
  });
});

test("Inventory intelligence inherits the configured low-stock threshold", async () => {
  const repository = makeRepository();
  const app = createApp(repository);
  const result = await app.getInventoryIntelligence();
  assert.deepEqual(result, { options: { lowStockThreshold: 3 }, products: [] });
});
