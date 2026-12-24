import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const host = "127.0.0.1";
const port = Number(process.env.PREVIEW_PORT || 8787);
const baseUrl = `http://${host}:${port}`;
const server = spawn(process.execPath, ["scripts/performance-preview-server.mjs"], {
  cwd: process.cwd(),
  env: { ...process.env, PREVIEW_ROOT: resolve("public"), PREVIEW_PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"],
});

let browser;
let serverOutput = "";
server.stdout.setEncoding("utf8").on("data", chunk => { serverOutput += chunk; });
server.stderr.setEncoding("utf8").on("data", chunk => { serverOutput += chunk; });

async function waitForPreview() {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error("Preview server exited early: " + serverOutput);
    try {
      const response = await fetch(baseUrl + "/");
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error("Preview server did not become ready: " + serverOutput);
}

try {
  await waitForPreview();
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const runtimeErrors = [];
  page.on("pageerror", error => runtimeErrors.push(error.message));

  await page.goto(baseUrl + "/admin/", { waitUntil: "domcontentloaded" });
  await page.locator("#login-form [name='username']").waitFor({ state: "visible", timeout: 10_000 });
  await page.locator("#login-form [name='username']").fill("qa-owner");
  await page.locator("#login-secret").fill("Synthetic-Password-123!");
  await page.locator("#login-form button[type='submit']").click();
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });

  const seed = await page.evaluate(async () => {
    const token = sessionStorage.getItem("jb_session_token");
    const response = await fetch("/__qa/seed-procurement", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    });
    return { status: response.status, body: await response.json() };
  });
  assert.equal(seed.status, 200, "Synthetic procurement seed must be accepted");
  assert.equal(seed.body.success, true, "Synthetic procurement seed must confirm success");

  // Reload so the real Admin bootstrap receives only the isolated fixture seeded above.
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#dashboard").waitFor({ state: "visible", timeout: 15_000 });

  const menuToggle = page.locator("#admin-menu-toggle");
  if (await menuToggle.isVisible()) await menuToggle.click();
  await page.locator('#admin-nav [data-admin-nav="purchases"]').click();
  await page.locator("#supplier-module-menu").waitFor({ state: "visible", timeout: 8_000 });
  await page.locator('#supplier-module-menu [data-supplier-open="purchase"]').click();
  await page.locator("#supplier-purchase-view").waitFor({ state: "visible", timeout: 8_000 });

  await page.waitForFunction(() =>
    [...(document.querySelector("#purchase-supplier")?.options || [])]
      .some(option => option.value === "qa-supplier-usd"),
  null, { timeout: 8_000 });
  await page.locator("#purchase-supplier").selectOption("qa-supplier-usd");
  await page.waitForFunction(() => {
    const currency = document.querySelector("#purchase-currency");
    return currency?.disabled === true && currency.value === "USD";
  }, null, { timeout: 8_000 });

  const productId = "qa-product-multicurrency";
  await page.waitForFunction(id =>
    [...(document.querySelector("#purchase-product")?.options || [])]
      .some(option => option.value === id),
  productId, { timeout: 8_000 });

  const productOption = page.locator('#purchase-product option[value="qa-product-multicurrency"]');
  const productName = (await productOption.textContent())?.trim() || "";
  assert.equal(productName, "Fragancia multimoneda QA",
    "The supplier purchase selector must expose the seeded catalog product");

  await page.locator("#purchase-product").selectOption(productId);
  await page.locator("#purchase-quantity").fill("2");
  await page.locator("#purchase-unit-cost").fill("250");
  await page.locator("#purchase-add-item").click();
  await page.waitForFunction(name =>
    document.querySelector("#purchase-cart-items")?.textContent.includes(name),
  productName, { timeout: 5_000 });

  const cartState = await page.evaluate(() => ({
    currency: document.querySelector("#purchase-currency")?.value || "",
    currencyLocked: document.querySelector("#purchase-currency")?.disabled === true,
    selectedProduct: document.querySelector("#purchase-product")?.value || "",
    cartText: document.querySelector("#purchase-cart-items")?.textContent?.trim() || "",
    cartCount: document.querySelector("#purchase-cart-count")?.textContent?.trim() || "",
  }));
  assert.equal(cartState.currency, "USD");
  assert.equal(cartState.currencyLocked, true);
  assert.equal(cartState.selectedProduct, productId);
  assert.ok(cartState.cartText.includes(productName), "Selected product must appear in the purchase cart");
  assert.deepEqual(runtimeErrors, [], "The focused purchase flow must not emit uncaught browser errors");

  process.stdout.write(JSON.stringify({
    status: "PASS",
    certification: "Admin móvil · proveedor → moneda bloqueada → selector de producto → carrito de compra",
    checksPassed: 5,
    productId,
    productName,
    cartState,
    runtimeErrors,
    dataScope: "Solo fixtures sintéticos en memoria; no se ejecutan escrituras en Neon, R2 ni producción.",
  }, null, 2) + "\n");
} catch (error) {
  process.stderr.write("PURCHASE SELECTOR CERTIFICATION FAILED: " + (error?.stack || String(error)) + "\n");
  process.stderr.write(serverOutput + "\n");
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await Promise.race([
      new Promise(resolveExit => server.once("exit", resolveExit)),
      delay(3_000),
    ]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
}
