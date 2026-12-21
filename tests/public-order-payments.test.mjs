import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  PUBLIC_ORDER_PAYMENT_METHODS,
  normalizePublicOrderPayment,
  createPublicOrderPayment,
} from "../src/domain/public-order-payments.mjs";

test("payment methods are explicit and stable", () => {
  assert.deepEqual(PUBLIC_ORDER_PAYMENT_METHODS, ["transfer", "cash_on_delivery"]);
});

test("payment normalization trims references and uppercases ISO currency codes", () => {
  assert.deepEqual(normalizePublicOrderPayment({
    amountMinor: 12500,
    currencyCode: "nio",
    paymentMethod: "TRANSFER",
    reference: "  TX-123 ",
    note: "  Abono inicial ",
  }), {
    amountMinor: 12500,
    currencyCode: "NIO",
    paymentMethod: "transfer",
    reference: "TX-123",
    note: "Abono inicial",
    receivedAt: null,
  });
});

test("payment rejects unsafe, fractional, zero and negative amounts", () => {
  for (const amountMinor of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, "NaN"]) {
    assert.throws(() => normalizePublicOrderPayment({
      amountMinor, currencyCode: "NIO", paymentMethod: "transfer",
    }), /Payment amount/u);
  }
});

test("public order payment accepts transfer and cash on delivery, not in-person cash", () => {
  for (const paymentMethod of ["transfer", "cash_on_delivery"]) {
    assert.equal(normalizePublicOrderPayment({
      amountMinor: 100, currencyCode: "NIO", paymentMethod,
    }).paymentMethod, paymentMethod);
  }
  for (const paymentMethod of ["cash", "card", "other", "crypto"]) {
    assert.throws(() => normalizePublicOrderPayment({
      amountMinor: 100, currencyCode: "NIO", paymentMethod,
    }), /Unsupported payment method/u);
  }
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIOX", paymentMethod: "transfer",
  }), /Currency code/u);
});

test("payment limits optional reference and note lengths", () => {
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "transfer", reference: "x".repeat(121),
  }), /Payment reference/u);
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "transfer", note: "x".repeat(501),
  }), /Payment note/u);
});

test("payment timestamp rejects invalid dates", () => {
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "transfer", receivedAt: "not-a-date",
  }), /Payment received date/u);
});

test("payment requires an order identifier and creates a deterministic receipt reference", () => {
  const ids = ["pay-12345678", "receipt-ABC123456789"];
  const payment = createPublicOrderPayment({
    orderId: "order-1", amountMinor: 5000, currencyCode: "NIO", paymentMethod: "transfer",
  }, {
    idFactory: () => ids.shift(),
    clock: () => new Date("2026-12-09T12:34:56.000Z"),
  });
  assert.equal(payment.id, "pay-12345678");
  assert.equal(payment.orderId, "order-1");
  assert.equal(payment.receiptReference, "JB-PAY-20261209-RECEIPTABC12");
  assert.equal(payment.amountMinor, 5000);
  assert.equal(payment.receivedAt, "2026-12-09T12:34:56.000Z");
  assert.equal(payment.status, "received");
  assert.throws(() => createPublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "transfer",
  }), /Order id/u);
});

test("payment can retain an explicit receipt timestamp", () => {
  const ids = ["pay-12345678", "receipt-ABC123456789"];
  const payment = createPublicOrderPayment({
    orderId: "order-1", amountMinor: 100, currencyCode: "NIO", paymentMethod: "transfer",
    receivedAt: "2026-12-01T00:00:00.000Z",
  }, {
    idFactory: () => ids.shift(),
    clock: () => new Date("2026-12-09T12:34:56.000Z"),
  });
  assert.equal(payment.receivedAt, "2026-12-01T00:00:00.000Z");
  assert.match(payment.receiptReference, /^JB-PAY-20261201-/u);
});

test("payment migration stores a separate immutable-reference ledger and audit events", async () => {
  const migration = await readFile(new URL("../migrations/0025_public_order_payments.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public_order_payments/u);
  assert.match(migration, /receipt_reference TEXT NOT NULL UNIQUE/u);
  assert.match(migration, /amount_minor BIGINT NOT NULL CHECK \(amount_minor > 0\)/u);
  assert.match(migration, /payment_method IN \('transfer', 'cash', 'cash_on_delivery'\)/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public_order_payment_events/u);
  assert.match(migration, /ON DELETE RESTRICT/u);
});

test("payment repository prevents overpayment, currency conversion and unconfirmed-order collections", async () => {
  const repository = await readFile(new URL("../src/platform/postgres-public-order-payment-repository.mjs", import.meta.url), "utf8");
  assert.match(repository, /o\.status IN \('accepted', 'preparing', 'in_transit', 'delivered', 'completed'\)/u);
  assert.match(repository, /Payment currency must match the accepted order currency/u);
  assert.match(repository, /payment\.amountMinor > dueMinor - paidMinor/u);
  assert.match(repository, /payment\.paymentMethod === "cash_on_delivery"/u);
  assert.match(repository, /delivery\?\.status !== "delivered"/u);
  assert.match(repository, /delivery\?\.delivery_method !== "delivery"/u);
  assert.match(repository, /SELECT status, delivery_method, quoted_fee_minor FROM order_deliveries WHERE order_id = \? FOR UPDATE/u);
  assert.match(repository, /this\.db\.batch\(statements/u);
});

test("payment APIs are behind Admin authentication and protect writes with same-origin validation", async () => {
  const worker = await readFile(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  const adminGuard = worker.indexOf("const session = await requireAdmin(request, database, now)");
  const paymentRoute = worker.indexOf('if (publicOrderPaymentsMatch && request.method === "POST")');
  assert.ok(adminGuard >= 0 && paymentRoute > adminGuard);
  assert.match(worker.slice(paymentRoute, paymentRoute + 1200), /assertSameOrigin\(request, url, env\)/u);
  assert.match(worker, /\/api\/admin\/payments\/reconciliation/u);
});

test("Admin payment UI provides date reconciliation, abono entry and receipt printing", async () => {
  const admin = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(html, /id="payment-reconciliation-form"/u);
  assert.equal((html.match(/id="payment-reconciliation-form"/gu) || []).length, 1);
  assert.doesNotMatch(html, /public-payment-reconciliation-form|type="date"/u);
  assert.match(admin, /public-order-payment-form/u);
  assert.match(admin, /printPaymentReceipt/u);
  assert.match(admin, /api\/admin\/payments\/reconciliation/u);
  assert.match(admin, /sin conversiones/u);
  assert.match(admin, /const PAYMENT_METHOD_OPTIONS = Object\.freeze\(\{\s*transfer: "Transferencia",\s*cash_on_delivery: "Contraentrega"/u);
  assert.match(admin, /Object\.entries\(PAYMENT_METHOD_OPTIONS\)/u);
  assert.match(admin, /delivery\?\.deliveryMethod !== "delivery"/u);
});

test("migration 0037 links orders only to authenticated customer accounts and leaves guest orders unlinked", async () => {
  const migration = await readFile(new URL("../migrations/0037_public_order_customer_account_link.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS customer_account_id TEXT/u);
  assert.match(migration, /REFERENCES customer_accounts\(id\)/u);
  assert.match(migration, /ON DELETE SET NULL/u);
  assert.match(migration, /idx_public_orders_customer_account_created/u);
  assert.doesNotMatch(migration, /UPDATE public_orders|customer_email|customer_phone/iu);
});

test("migration 0036 stores a requested checkout method without recording a payment", async () => {
  const migration = await readFile(new URL("../migrations/0036_public_order_payment_method.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS payment_method TEXT/u);
  assert.match(migration, /payment_method IS NULL OR payment_method IN \('transfer', 'cash_on_delivery'\)/u);
  assert.doesNotMatch(migration, /INSERT INTO public_order_payments|status\s*=\s*'received'/iu);
});

test("Public order detail does not call payment reads or expose writes without the matching scopes", async () => {
  const admin = await readFile(new URL("../public/assets/admin-public-orders.js", import.meta.url), "utf8");
  assert.match(admin, /dashboard\?\.dataset\.canReadSales !== "true"/u);
  assert.match(admin, /dashboard\?\.dataset\.canWriteSales === "true"/u);
  assert.match(admin, /dashboard\?\.dataset\.canWriteOrders === "true"/u);
  assert.match(admin, /dashboard\?\.dataset\.canWriteInventory === "true"/u);
  assert.match(admin, /if \(dashboard\?\.dataset\.canReadSales === "true"\) \{[\s\S]*?\/payments/u);
});
