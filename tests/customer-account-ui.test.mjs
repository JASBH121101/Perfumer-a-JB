import test from "node:test";
import assert from "node:assert/strict";
import { eligibleReviewOrders } from "../public/assets/customer-account-ui.mjs";

test("customer review eligibility includes only orders confirmed as delivered or completed", () => {
  const result = eligibleReviewOrders([
    { id: "a", status: "pending" },
    { id: "b", status: "delivered" },
    { id: "c", status: "completed" },
    { id: "d", status: "cancelled" },
  ]);
  assert.deepEqual(result.map(order => order.id), ["b", "c"]);
});

test("customer review eligibility accepts non-array input without throwing", () => {
  assert.deepEqual(eligibleReviewOrders(null), []);
});

test("customer account translates order and payment states into separate customer-facing labels", async () => {
  const { customerOrderStatusLabel, customerPaymentStatusLabel, customerPaymentMethodLabel } = await import("../public/assets/customer-account-ui.mjs");
  assert.equal(customerOrderStatusLabel("awaiting_customer_acceptance"), "Pendiente de tu confirmación");
  assert.equal(customerOrderStatusLabel("in_transit"), "En camino");
  assert.equal(customerPaymentStatusLabel("partial"), "Abono recibido · saldo pendiente");
  assert.equal(customerPaymentStatusLabel("pending"), "Pendiente de pago o verificación");
  assert.equal(customerPaymentStatusLabel("awaiting_delivery"), "Pago pendiente contraentrega");
  assert.equal(customerPaymentMethodLabel("cash_on_delivery"), "Contraentrega");
});

test("customer account translates customer-visible delivery statuses", async () => {
  const { customerDeliveryStatusLabel } = await import("../public/assets/customer-account-ui.mjs");
  assert.equal(customerDeliveryStatusLabel("dispatched"), "En camino");
  assert.equal(customerDeliveryStatusLabel("attempt_failed"), "Intento de entrega no completado");
});
