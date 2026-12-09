import test from "node:test";
import assert from "node:assert/strict";
import {
  PUBLIC_ORDER_PAYMENT_METHODS,
  normalizePublicOrderPayment,
  createPublicOrderPayment,
} from "../src/domain/public-order-payments.mjs";

test("payment methods are explicit and stable", () => {
  assert.deepEqual(PUBLIC_ORDER_PAYMENT_METHODS, ["cash", "transfer", "card", "other"]);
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
      amountMinor, currencyCode: "NIO", paymentMethod: "cash",
    }), /Payment amount/u);
  }
});

test("payment rejects invalid currency and unknown payment methods", () => {
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIOX", paymentMethod: "cash",
  }), /Currency code/u);
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "crypto",
  }), /Unsupported payment method/u);
});

test("payment limits optional reference and note lengths", () => {
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "cash", reference: "x".repeat(121),
  }), /Payment reference/u);
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "cash", note: "x".repeat(501),
  }), /Payment note/u);
});

test("payment timestamp rejects invalid dates", () => {
  assert.throws(() => normalizePublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "cash", receivedAt: "not-a-date",
  }), /Payment received date/u);
});

test("payment requires an order identifier and creates a deterministic receipt reference", () => {
  const ids = ["pay-12345678", "receipt-ABC123456789"];
  const payment = createPublicOrderPayment({
    orderId: "order-1", amountMinor: 5000, currencyCode: "NIO", paymentMethod: "cash",
  }, {
    idFactory: () => ids.shift(),
    clock: () => new Date("2026-12-09T12:34:56.000Z"),
  });
  assert.equal(payment.id, "pay-12345678");
  assert.equal(payment.orderId, "order-1");
  assert.equal(payment.receiptReference, "JB-PAY-20261209-RECEIPTABC123");
  assert.equal(payment.amountMinor, 5000);
  assert.equal(payment.receivedAt, "2026-12-09T12:34:56.000Z");
  assert.equal(payment.status, "received");
  assert.throws(() => createPublicOrderPayment({
    amountMinor: 100, currencyCode: "NIO", paymentMethod: "cash",
  }), /Order id/u);
});

test("payment can retain an explicit receipt timestamp", () => {
  const ids = ["pay-12345678", "receipt-ABC123456789"];
  const payment = createPublicOrderPayment({
    orderId: "order-1", amountMinor: 100, currencyCode: "NIO", paymentMethod: "cash",
    receivedAt: "2026-12-01T00:00:00.000Z",
  }, {
    idFactory: () => ids.shift(),
    clock: () => new Date("2026-12-09T12:34:56.000Z"),
  });
  assert.equal(payment.receivedAt, "2026-12-01T00:00:00.000Z");
  assert.match(payment.receiptReference, /^JB-PAY-20261201-/u);
});
