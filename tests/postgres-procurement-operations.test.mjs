import test from "node:test";
import assert from "node:assert/strict";
import { listPurchases, receivePurchaseOrder, registerPurchasePayment } from "../src/platform/postgres-procurement-operations.mjs";

test("Pending supplier purchases are filtered in PostgreSQL and ordered by due date", async () => {
  const calls = [];
  const repository = {
    async queryAll(sql, values) {
      calls.push({ sql, values });
      return [];
    },
  };
  await listPurchases.call(repository, { supplierId: "supplier-1", pendingOnly: true, limit: 200 });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /WHERE po\.supplier_id = \? AND po\.balance_minor > 0/u);
  assert.match(calls[0].sql, /ORDER BY COALESCE\(po\.due_date, po\.purchased_at\) ASC/u);
  assert.deepEqual(calls[0].values, ["supplier-1", 200]);
});

test("A purchase can be looked up by ID without scanning the latest 200 records", async () => {
  const calls = [];
  const repository = {
    async queryAll(sql, values) {
      calls.push({ sql, values });
      return [];
    },
  };
  await listPurchases.call(repository, { purchaseId: "purchase-older-than-200", limit: 1 });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /WHERE po\.id = \?/u);
  assert.match(calls[0].sql, /LIMIT \?/u);
  assert.deepEqual(calls[0].values, ["purchase-older-than-200", 1]);
});

test("Receiving an older reserved purchase reloads the updated order directly by ID", async () => {
  const purchaseId = "purchase-older-than-200";
  const purchaseQueries = [];
  const repository = {
    clock: () => new Date("2026-12-12T12:00:00.000Z"),
    async queryFirst() {
      return { id: purchaseId };
    },
    async listPurchases(options) {
      purchaseQueries.push(options);
      return [{ id: purchaseId, status: "received" }];
    },
  };

  const result = await receivePurchaseOrder.call(repository, purchaseId, {
    receivedAt: "2026-12-12",
    movements: [{ purchaseItemId: "purchase-item-1", productId: "product-1", movementId: "movement-1" }],
    movementReason: "Recepción de apartado",
  });

  assert.deepEqual(purchaseQueries, [{ purchaseId, limit: 1 }]);
  assert.equal(result.id, purchaseId);
  assert.equal(result.status, "received");
});

test("Recording an installment for an older purchase reloads the updated order directly by ID", async () => {
  const purchaseId = "purchase-older-than-200";
  const purchaseQueries = [];
  const paymentSql = [];
  const repository = {
    clock: () => new Date("2026-12-12T12:00:00.000Z"),
    async queryFirst(sql, values) {
      paymentSql.push({ sql, values });
      return { id: purchaseId };
    },
    async listPurchasePayments() {
      return [{ id: "payment-1", amount: 50 }];
    },
    async listPurchases(options) {
      purchaseQueries.push(options);
      return [{ id: purchaseId, balance: 0, paid: 100 }];
    },
  };

  const result = await registerPurchasePayment.call(repository, purchaseId, {
    id: "payment-1",
    amountMinor: 5000,
    paymentMethod: "transfer",
    paymentKind: "installment",
    baseCurrency: "NIO",
    baseAmountMinor: 5000,
    exchangeRateToBase: 1,
    paidAt: "2026-12-12",
  });

  assert.deepEqual(purchaseQueries, [{ purchaseId, limit: 1 }]);
  assert.match(paymentSql[0].sql, /WHERE id = CAST\(\? AS text\) AND balance_minor >= \?/u);
  assert.equal(paymentSql[0].values[3], purchaseId);
  assert.equal(result.order.id, purchaseId);
  assert.equal(result.order.balance, 0);
  assert.equal(result.payments.length, 1);
});

test("Receiving aggregates duplicate catalog links once per product and records every source line", async () => {
  let captured = null;
  const repository = {
    clock: () => new Date("2026-12-12T12:00:00.000Z"),
    async queryFirst(sql, values) {
      captured = { sql, values };
      return { id: "purchase-duplicate-links" };
    },
    async listPurchases() {
      return [{ id: "purchase-duplicate-links", status: "received" }];
    },
  };

  await receivePurchaseOrder.call(repository, "purchase-duplicate-links", {
    receivedAt: "2026-12-12",
    movementReason: "Recepción de apartado",
    movements: [
      { purchaseItemId: "purchase-item-a", productId: "product-shared", movementId: "movement-a" },
      { purchaseItemId: "purchase-item-b", productId: "product-shared", movementId: "movement-b" },
    ],
  });

  assert.ok(captured);
  const movements = JSON.parse(captured.values[0]);
  assert.equal(movements.length, 2);
  assert.deepEqual(movements.map(item => item.product_id), ["product-shared", "product-shared"]);
  assert.deepEqual(movements.map(item => item.movement_id), ["movement-a", "movement-b"]);
  assert.match(captured.sql, /receipt_totals AS \([\s\S]*?GROUP BY i\.product_id/u);
  assert.match(captured.sql, /SUM\(i\.quantity\)::integer AS quantity/u);
  assert.match(captured.sql, /weighted_unit_cost_base_minor/u);
  assert.match(captured.sql, /WHERE p\.id = t\.product_id/u);
  assert.match(captured.sql, /PARTITION BY i\.product_id/u);
  assert.match(captured.sql, /INSERT INTO inventory_stock_movements/u);
  assert.match(captured.sql, /COUNT\(DISTINCT m\.purchase_item_id\)/u);
  assert.match(captured.sql, /COUNT\(DISTINCT m\.movement_id\)/u);
});
