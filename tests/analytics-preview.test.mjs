import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer as createNetServer } from "node:net";
import { fileURLToPath } from "node:url";

const previewScript = fileURLToPath(new URL("../scripts/performance-preview-server.mjs", import.meta.url));
const publicRoot = fileURLToPath(new URL("../public/", import.meta.url));
const sessionId = "123e4567-e89b-42d3-a456-426614174000";

let previewProcess;
let previewUrl;
let previewStderr = "";

before(async () => {
  const probe = createNetServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const port = probe.address().port;
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));

  previewUrl = "http://127.0.0.1:" + port;
  previewProcess = spawn(process.execPath, [previewScript], {
    env: {
      ...process.env,
      PREVIEW_PORT: String(port),
      PREVIEW_ROOT: publicRoot,
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  previewProcess.stderr.setEncoding("utf8");
  previewProcess.stderr.on("data", chunk => { previewStderr += chunk; });

  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (previewProcess.exitCode !== null) {
      throw new Error("Synthetic preview exited before becoming ready: " + previewStderr);
    }
    try {
      const response = await fetch(previewUrl + "/assets/runtime-config.js");
      if (response.ok) return;
    } catch {
      // The server may need a short moment to bind its ephemeral test port.
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Synthetic preview did not become ready: " + previewStderr);
});

after(async () => {
  if (!previewProcess || previewProcess.exitCode !== null) return;
  previewProcess.kill("SIGTERM");
  await Promise.race([
    new Promise(resolve => previewProcess.once("exit", resolve)),
    new Promise(resolve => setTimeout(resolve, 1_000)),
  ]);
});

test("isolated preview acknowledges valid public analytics events without persistence", async () => {
  const response = await fetch(previewUrl + "/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "page_view",
      sessionId,
      pagePath: "/",
      utmSource: "facebook",
    }),
  });

  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), {
    success: true,
    recorded: false,
    synthetic: true,
  });
});

test("isolated preview rejects unsupported analytics events", async () => {
  const response = await fetch(previewUrl + "/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "purchase", sessionId }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "validation_failed");
});

test("isolated preview requires a product reference for product events", async () => {
  const response = await fetch(previewUrl + "/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "product_view", sessionId }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "validation_failed");
});


test("isolated preview serves the after-sales policy and a persisted public-order payment ledger", async () => {
  const headers = { Authorization: "Bearer synthetic-qa-session", "Content-Type": "application/json" };
  const policyResponse = await fetch(previewUrl + "/api/admin/after-sales-policy", { headers });
  assert.equal(policyResponse.status, 200, "after-sales Admin GET must be available in the synthetic preview");

  const catalogResponse = await fetch(previewUrl + "/api/catalog");
  assert.equal(catalogResponse.status, 200);
  const catalog = await catalogResponse.json();
  const product = catalog.products?.[0];
  assert.ok(product, "the synthetic storefront must expose a product for the public-order fixture");
  const currencyCode = Object.keys(product.prices || {})[0] || product.price?.currency || "NIO";
  const orderResponse = await fetch(previewUrl + "/api/public/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idempotencyKey: "preview-payment-ledger-0001",
      currencyCode,
      customer: { name: "Cliente de prueba", phone: "50588887777" },
      items: [{ productId: product.id, quantity: 1 }],
    }),
  });
  assert.equal(orderResponse.status, 201);
  const created = await orderResponse.json();
  const orderId = created.order?.id;
  assert.ok(orderId, "synthetic public-order response must return its ID");

  const paymentsResponse = await fetch(previewUrl + "/api/admin/public-orders/" + encodeURIComponent(orderId) + "/payments", { headers });
  assert.equal(paymentsResponse.status, 200, "payment ledger GET must resolve for a persisted synthetic public order");
  const payments = await paymentsResponse.json();
  assert.deepEqual(payments.payments, []);
  assert.equal(payments.summary.balanceMinor, payments.summary.totalDueMinor);
});

test("synthetic customer payment validation follows the three approved checkpoint methods", async () => {
  const source = await readFile(new URL("../scripts/performance-preview-server.mjs", import.meta.url), "utf8");
  assert.match(source, /new Set\(\["transfer", "cash", "cash_on_delivery"\]\)/u);
  assert.match(source, /\["transfer", "cash", "cash_on_delivery"\]\.includes\(paymentMethod\)/u);
  assert.doesNotMatch(source, /new Set\(\["cash", "transfer", "card", "other"\]\)/u);
});
