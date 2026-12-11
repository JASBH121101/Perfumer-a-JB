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


test("customer order states are presented in Spanish and unknown states are safely handled", async () => {
  const { CUSTOMER_ORDER_STATUS_LABELS, getCustomerOrderPaymentState } = await import("../public/assets/customer-account-ui.mjs");
  assert.equal(CUSTOMER_ORDER_STATUS_LABELS.in_transit, "En camino");
  assert.equal(CUSTOMER_ORDER_STATUS_LABELS.awaiting_customer_acceptance, "Esperando tu confirmación");
  assert.equal(CUSTOMER_ORDER_STATUS_LABELS.rejected, "No aceptado");
  assert.equal(getCustomerOrderPaymentState({ totalMinor: 10000, paidMinor: 0, balanceMinor: 10000 }), "Pago pendiente");
  assert.equal(getCustomerOrderPaymentState({ totalMinor: 10000, paidMinor: 3000, balanceMinor: 7000 }), "Abonos registrados · saldo pendiente");
  assert.equal(getCustomerOrderPaymentState({ totalMinor: 10000, paidMinor: 10000, balanceMinor: 0 }), "Pagado");
  assert.equal(getCustomerOrderPaymentState({}), "Pago pendiente");
});
