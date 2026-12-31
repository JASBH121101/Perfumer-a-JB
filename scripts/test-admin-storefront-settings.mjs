import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const { chromium } = await import("playwright");

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const baseUrl = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/admin-storefront-functional.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/admin-functional-evidence"));
if (!["127.0.0.1", "localhost"].includes(baseUrl.hostname)) {
  throw new Error("Functional Admin checks are restricted to the local synthetic preview");
}
const adminUrl = new URL("admin/", baseUrl).href;
const result = {
  schemaVersion: 1,
  target: baseUrl.origin,
  checks: [],
  apiWrites: [],
  screenshots: [],
  blockedWriteChecks: [],
  runtimeErrors: [],
  expectedAbortedRequests: [],
  passed: false
};
const check = (name, details = {}) => result.checks.push({ name, passed: true, ...details });
const openStorefrontSettings = async (page) => {
  const settingsPanel = page.locator("#admin-panel-settings");
  await settingsPanel.locator('[data-operation-open="storefront"]').click();
  await settingsPanel.locator('[data-operation-view="storefront"]').waitFor({ state: "visible", timeout: 5000 });
  await settingsPanel.locator("#storefront-form").waitFor({ state: "visible", timeout: 5000 });
};
const selectAdminModule = async (page, module) => {
  await page.waitForFunction(() => document.querySelector(".admin-nav")?.dataset.initialized === "true", null, { timeout: 10000 });
  const toggle = page.locator("#admin-menu-toggle");
  if (await toggle.count() && await toggle.isVisible()) {
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
    await page.waitForFunction(() => {
      const navigation = document.querySelector(".admin-nav");
      return document.body.classList.contains("admin-nav-open") &&
        document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded") === "true" &&
        navigation?.getAttribute("aria-hidden") === "false" &&
        getComputedStyle(navigation).visibility === "visible";
    }, null, { timeout: 5000 });
  }
  await page.locator('[data-admin-nav="' + module + '"]').click();
};
const recordFailure = (name, error) => {
  result.checks.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
};

const now = new Date();
const toLocalInput = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};
const startDate = new Date(now.getTime() - 60 * 60 * 1000);
const endDate = new Date(now.getTime() + 2 * 60 * 60 * 1000);

async function navigateCatalogAndWait(page, navigate) {
  const catalogResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return response.request().method() === "GET" &&
      url.pathname === "/api/catalog" &&
      !url.searchParams.has("q");
  }, { timeout: 30000 });

  await navigate();
  const response = await catalogResponsePromise;
  assert.equal(response.status(), 200, "Public catalog API must respond successfully");
  const payload = await response.json();
  assert.equal(payload?.success, true, "Public catalog API must return success");

  await page.waitForFunction(() => {
    const count = document.querySelector("#catalog-count")?.textContent?.trim() || "";
    return Boolean(count) && !/cargando/iu.test(count);
  }, null, { timeout: 25000 });

  return payload;
}

await mkdir(screenshotRoot, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    serviceWorkers: "block",
    colorScheme: "light",
    reducedMotion: "reduce"
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => result.runtimeErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() === 404) {
      result.runtimeErrors.push("HTTP " + response.status() + " " + response.url());
    }
  });
  page.on("requestfailed", (request) => {
    const errorText = request.failure()?.errorText || "unknown";
    const url = new URL(request.url());
    const isCancelledNotificationPoll = errorText === "net::ERR_ABORTED" &&
      request.method() === "GET" &&
      url.origin === baseUrl.origin &&
      url.pathname === "/api/admin/notifications" &&
      !request.isNavigationRequest();
    if (isCancelledNotificationPoll) {
      result.expectedAbortedRequests.push({
        method: request.method(),
        pathname: url.pathname,
        errorText
      });
      return;
    }
    result.runtimeErrors.push("Request failed " + request.url() + ": " + errorText);
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/admin/storefront-settings") {
      result.apiWrites.push({ method: request.method(), pathname: url.pathname });
    }
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
      result.runtimeErrors.push("External request attempted: " + url.origin);
    }
  });

  await page.goto(adminUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#login-panel").waitFor({ state: "visible", timeout: 10000 });
  await page.locator('#login-form [name="username"]').fill("qa-owner");
  await page.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden;
  }, null, { timeout: 15000 });
  assert.equal(
    await page.evaluate(() => sessionStorage.getItem("jb_session_token")),
    "synthetic-qa-session",
    "Storefront settings audit must authenticate through the visible synthetic login form."
  );
  check("Storefront settings audit authenticates through the visible password form");

  const pushPreview = await page.evaluate(async () => {
    const publicKeyResponse = await fetch("/api/push/public-key");
    const notificationsResponse = await fetch("/api/admin/notifications?limit=40", {
      headers: { Authorization: "Bearer " + sessionStorage.getItem("jb_session_token") }
    });
    const unauthorizedResponse = await fetch("/api/admin/notifications?limit=40");
    return {
      publicKey: { status: publicKeyResponse.status, payload: await publicKeyResponse.json() },
      notifications: { status: notificationsResponse.status, payload: await notificationsResponse.json() },
      unauthorizedStatus: unauthorizedResponse.status
    };
  });
  assert.equal(pushPreview.publicKey.status, 200);
  assert.deepEqual(pushPreview.publicKey.payload, { success: true, enabled: false, publicKey: null });
  assert.equal(pushPreview.notifications.status, 200);
  assert.deepEqual(pushPreview.notifications.payload, { success: true, notifications: [], unreadCount: 0 });
  assert.equal(pushPreview.unauthorizedStatus, 401, "Synthetic notification inbox must still require the Admin session");
  check("Push preview exposes only disabled synthetic configuration and an empty authenticated inbox; no real delivery is enabled");

  const safeBankOptions = await page.evaluate(async () => {
    const response = await fetch("/api/admin/bank-accounts/options", {
      headers: { Authorization: "Bearer synthetic-qa-session" }
    });
    return { status: response.status, payload: await response.json() };
  });
  assert.equal(safeBankOptions.status, 200);
  assert.equal(safeBankOptions.payload?.success, true);
  assert.ok(Array.isArray(safeBankOptions.payload.accounts));
  for (const account of safeBankOptions.payload.accounts) {
    assert.deepEqual(Object.keys(account).sort(), ["accountAlias", "bankName", "currency", "id", "isActive"]);
  }
  check("Bank account selectors receive only safe account options without balances or transaction data");

  await selectAdminModule(page, "settings");
  await openStorefrontSettings(page);
  assert.equal(await page.locator("#storefront-template").inputValue(), "luxury");
  assert.equal(await page.locator("#storefront-campaign").inputValue(), "none");
  assert.equal(await page.locator("#storefront-campaign-enabled").isDisabled(), true);
  assert.equal(await page.locator("#storefront-campaign-start").isDisabled(), true);
  assert.equal(await page.locator("#storefront-campaign-end").isDisabled(), true);
  check("Default settings load correctly and campaign date/toggle fields disable when no campaign is selected");
  await page.screenshot({ path: resolve(screenshotRoot, "admin-default-settings-mobile.png"), fullPage: true });

  await page.locator("#storefront-template").selectOption("editorial");
  await page.locator("#storefront-campaign").selectOption("mothers-day");
  assert.equal(await page.locator("#storefront-campaign-enabled").isDisabled(), false);
  assert.equal(await page.locator("#storefront-campaign-start").isDisabled(), false);
  assert.equal(await page.locator("#storefront-campaign-end").isDisabled(), false);
  await page.locator("#storefront-campaign-enabled").check();
  await page.locator("#storefront-campaign-start").fill(toLocalInput(startDate));
  await page.locator("#storefront-campaign-end").fill(toLocalInput(endDate));
  await page.locator("#save-storefront-settings").click();
  await page.locator("#storefront-settings-message").getByText("Diseño guardado. La tienda pública aplicará la plantilla y la campaña según el calendario.").waitFor({ timeout: 10000 });
  assert.equal(result.apiWrites.at(-1)?.method, "PUT");
  check("Saving an active seasonal campaign sends exactly the expected settings PUT");
  await page.screenshot({ path: resolve(screenshotRoot, "admin-mothers-day-saved-mobile.png"), fullPage: true });

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const dashboard = document.querySelector("#dashboard");
    return dashboard && !dashboard.hidden;
  }, null, { timeout: 15000 });
  await selectAdminModule(page, "settings");
  await openStorefrontSettings(page);
  assert.equal(await page.locator("#storefront-template").inputValue(), "editorial");
  assert.equal(await page.locator("#storefront-campaign").inputValue(), "mothers-day");
  assert.equal(await page.locator("#storefront-campaign-enabled").isChecked(), true);
  check("Settings persist across a full Admin page reload in the isolated server process");

  const storefrontPage = await context.newPage();
  await navigateCatalogAndWait(storefrontPage, () =>
    storefrontPage.goto(baseUrl.href, { waitUntil: "domcontentloaded" })
  );
  assert.equal(await storefrontPage.locator("body").getAttribute("data-storefront-template"), "editorial");
  assert.equal(await storefrontPage.locator("body").getAttribute("data-storefront-campaign"), "mothers-day");
  assert.equal(await storefrontPage.locator("#storefront-campaign-title").textContent(), "Día de la Madre");
  check("Public catalog consumes the saved template and scheduled campaign from the simulated API");
  await storefrontPage.screenshot({ path: resolve(screenshotRoot, "public-editorial-mothers-day-mobile.png"), fullPage: true });

  await page.locator("#storefront-campaign-enabled").uncheck();
  await page.locator("#save-storefront-settings").click();
  await page.locator("#storefront-settings-message").getByText("Diseño guardado. La tienda pública aplicará la plantilla y la campaña según el calendario.").waitFor({ timeout: 10000 });
  const disabledSettingsResponse = await page.evaluate(async () => {
    const response = await fetch("/api/admin/bootstrap-data", {
      headers: { Authorization: "Bearer synthetic-qa-session" }
    });
    return response.json();
  });
  assert.equal(disabledSettingsResponse.settings.storefront.template, "editorial");
  assert.equal(disabledSettingsResponse.settings.storefront.campaignId, "mothers-day");
  assert.equal(disabledSettingsResponse.settings.storefront.campaignEnabled, false);
  await navigateCatalogAndWait(storefrontPage, () =>
    storefrontPage.reload({ waitUntil: "domcontentloaded" })
  );
  assert.equal(await storefrontPage.locator("body").getAttribute("data-storefront-template"), "editorial");
  assert.equal(await storefrontPage.locator("body").getAttribute("data-storefront-campaign"), "none");
  assert.equal(await storefrontPage.locator("#storefront-campaign-banner").isHidden(), true);
  check("Disabling a campaign hides it publicly while retaining the selected template and campaign configuration");

  await page.locator("#storefront-campaign").selectOption("custom");
  assert.equal(await page.locator("#storefront-custom-campaign-field").isHidden(), false);
  assert.equal(await page.locator("#storefront-custom-campaign-name").getAttribute("required"), "");
  await page.locator("#storefront-campaign-enabled").check();
  const writesBeforeInvalidCustom = result.apiWrites.length;
  await page.locator("#storefront-form").evaluate((form) => form.requestSubmit());
  await page.waitForTimeout(200);
  assert.equal(result.apiWrites.length, writesBeforeInvalidCustom);
  assert.equal(await page.locator("#storefront-custom-campaign-name").evaluate((node) => node.validity.valueMissing), true);
  check("Custom campaign requires a non-empty name and prevents an invalid save");

  await page.locator("#storefront-custom-campaign-name").fill("Aniversario JB QA");
  await page.locator("#save-storefront-settings").click();
  await page.locator("#storefront-settings-message").getByText("Diseño guardado. La tienda pública aplicará la plantilla y la campaña según el calendario.").waitFor({ timeout: 10000 });
  await navigateCatalogAndWait(storefrontPage, () =>
    storefrontPage.reload({ waitUntil: "domcontentloaded" })
  );
  assert.equal(await storefrontPage.locator("body").getAttribute("data-storefront-campaign"), "custom");
  assert.equal(await storefrontPage.locator("#storefront-campaign-title").textContent(), "Aniversario JB QA");
  check("Custom campaign name is persisted and rendered as text in the public campaign banner");
  await storefrontPage.screenshot({ path: resolve(screenshotRoot, "public-custom-campaign-mobile.png"), fullPage: true });

  await page.locator("#storefront-campaign-start").fill(toLocalInput(endDate));
  await page.locator("#storefront-campaign-end").fill(toLocalInput(startDate));
  const beforeInvalidDateSave = result.apiWrites.length;
  await page.locator("#save-storefront-settings").click();
  await page.locator("#storefront-settings-message").getByText("La finalización debe ser posterior al inicio de la campaña.").waitFor({ timeout: 5000 });
  assert.equal(result.apiWrites.length, beforeInvalidDateSave);
  check("Invalid campaign date order is rejected by the Admin before sending a write");

  const forbiddenResponse = await context.request.post(new URL("/api/admin/categories", baseUrl).href, {
    headers: { Authorization: "Bearer synthetic-qa-session" },
    data: { name: "No debe guardarse" }
  });
  const forbiddenWrite = forbiddenResponse.status();
  assert.equal(forbiddenWrite, 405);
  result.blockedWriteChecks.push({ method: "POST", path: "/api/admin/categories", status: forbiddenWrite });
  check("All other write methods remain blocked by the local QA preview");

  // Restore the in-memory fixture to a neutral default before the preview is stopped.
  // Clear intentionally inverted dates while date controls are still enabled.
  await page.locator("#storefront-campaign-start").fill("");
  await page.locator("#storefront-campaign-end").fill("");
  await page.locator("#storefront-campaign").selectOption("none");
  await page.locator("#storefront-template").selectOption("classic");
  await page.locator("#save-storefront-settings").click();
  await page.locator("#storefront-settings-message").getByText("Diseño guardado. La tienda pública aplicará la plantilla y la campaña según el calendario.").waitFor({ timeout: 10000 });
  check("QA preview fixture reset to classic/no campaign");

  assert.equal(result.runtimeErrors.length, 0, "Browser runtime errors: " + result.runtimeErrors.join(" | "));
  assert.equal(result.checks.some((item) => !item.passed), false);
  result.passed = true;
  await context.close();
} catch (error) {
  recordFailure("Admin storefront functional workflow", error);
  throw error;
} finally {
  await browser.close();
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({
    passed: result.passed,
    checksPassed: result.checks.filter((item) => item.passed).length,
    checksFailed: result.checks.filter((item) => !item.passed).length,
    apiWrites: result.apiWrites.length,
    blockedWriteChecks: result.blockedWriteChecks,
    expectedAbortedRequests: result.expectedAbortedRequests
  }));
  console.log("Admin functional report saved to " + outputPath);
}
