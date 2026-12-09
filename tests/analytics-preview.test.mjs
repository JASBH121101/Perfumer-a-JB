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


test("after-sales policy stays private until the owner publishes explicit terms", async () => {
  const headers = { Authorization: "Bearer synthetic-qa-session", "Content-Type": "application/json" };
  const adminBefore = await fetch(previewUrl + "/api/admin/after-sales-policy", { headers });
  assert.equal(adminBefore.status, 200);
  const draft = (await adminBefore.json()).policy;
  assert.equal(draft.isPublished, false);
  const publicBefore = await fetch(previewUrl + "/api/public/after-sales-policy");
  assert.equal(publicBefore.status, 200);
  assert.equal((await publicBefore.json()).policy, null);

  const payload = {
    returnWindowDays: 7,
    returnTerms: "Condiciones de devolución publicadas para QA.",
    exchangeWindowDays: 7,
    exchangeTerms: "Condiciones de cambios publicadas para QA.",
    warrantyWindowDays: 30,
    warrantyTerms: "Condiciones de garantía publicadas para QA.",
    contactInstructions: "Contactar por el canal oficial de atención.",
    isPublished: true,
  };
  const saved = await fetch(previewUrl + "/api/admin/after-sales-policy", {
    method: "PUT", headers, body: JSON.stringify(payload),
  });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).policy.isPublished, true);
  const publicAfter = await fetch(previewUrl + "/api/public/after-sales-policy");
  assert.equal(publicAfter.status, 200);
  const published = (await publicAfter.json()).policy;
  assert.equal(published.returnWindowDays, 7);
  assert.equal(published.exchangeWindowDays, 7);
  assert.equal(published.warrantyWindowDays, 30);
  assert.equal(published.returnTerms, payload.returnTerms);
});
