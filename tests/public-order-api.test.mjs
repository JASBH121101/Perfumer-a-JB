import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.mjs";

const origin = "https://perfumeria.example";
const emptyDatabase = {
  prepare() {
    throw new Error("Invalid customer request must be rejected before database access");
  },
  batch() {
    throw new Error("Invalid customer request must be rejected before database access");
  },
};

function request(body, requestOrigin = origin) {
  return new Request(origin + "/api/public-orders", {
    method: "POST",
    headers: {
      Origin: requestOrigin,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

test("public order API rejects foreign origins before reading or writing customer details", async () => {
  const response = await worker.fetch(request({ invalid: true }, "https://attacker.example"), {
    DB: emptyDatabase,
    ALLOWED_ORIGINS: origin,
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "origin_rejected");
});

test("public order API rejects missing consent and invalid customer fields without database writes", async () => {
  const response = await worker.fetch(request({
    idempotencyKey: "jb-order-request-20261208-0001",
    currencyCode: "NIO",
    items: [{ productId: "p-1", quantity: 1 }],
    customer: { name: "Cliente QA", phone: "50587776666", consent: false },
  }), {
    DB: emptyDatabase,
    ALLOWED_ORIGINS: origin,
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "validation_failed");
});

test("public order API requires JSON and the same-origin guard", async () => {
  const response = await worker.fetch(new Request(origin + "/api/public-orders", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "text/plain" },
    body: "{}",
  }), {
    DB: emptyDatabase,
    ALLOWED_ORIGINS: origin,
  });
  assert.equal(response.status, 415);
  assert.equal((await response.json()).error, "json_required");
});
