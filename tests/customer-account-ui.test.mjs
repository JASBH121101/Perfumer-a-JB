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
