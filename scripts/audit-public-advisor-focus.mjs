import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE is required");
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find(arg => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const target = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/public-advisor-focus.json"));
if (target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Public advisor focus QA is restricted to the isolated localhost preview.");
}

const product = {
  id: "qa-advisor-focus-product",
  slug: "qa-advisor-focus-product",
  sku: "QA-ADVISOR-FOCUS",
  name: "Fragancia sintética QA",
  description: "Producto sintético para certificar la devolución de foco del asesor público.",
  status: "published",
  isFeatured: true,
  sortOrder: 0,
  productType: "perfume",
  categoryName: "Perfumes",
  catalogCategoryId: "qa-advisor-focus-category",
  availability: "available",
  maxOrderQuantity: 2,
  prices: [{ amount: 800, currency: "NIO" }],
  images: [],
  attributes: {
    classification: "Inspiración",
    concentration: "EDP",
    volumeMl: 100,
    audience: "Unisex",
    olfactoryFamily: "Amaderada",
    topNotes: "Cítricos",
    heartNotes: "Maderas",
    baseNotes: "Ámbar",
  },
  tags: ["QA"],
};

const report = {
  schemaVersion: 1,
  target: target.origin + target.pathname,
  generatedAt: new Date().toISOString(),
  environment: "Playwright Chromium + isolated localhost preview + synthetic GET-only catalog",
  passed: false,
  checks: [],
  failures: [],
  measurements: {},
  apiMutations: [],
  externalRequests: [],
  httpErrors: [],
  failedRequests: [],
  pageErrors: [],
  consoleErrors: [],
};
const verify = (condition, name, details = {}) => {
  if (!condition) {
    report.failures.push({ name, details });
    throw new Error(name);
  }
  report.checks.push({ name, passed: true, ...details });
};
const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": target.origin,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Accept, Content-Type",
  "access-control-allow-credentials": "true",
  vary: "Origin",
};

let browser;
let page;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page = await context.newPage();
  page.on("pageerror", error => report.pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") report.consoleErrors.push(message.text());
  });
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== target.origin) report.externalRequests.push(url.origin);
    if (url.pathname.startsWith("/api/") && request.method() !== "GET" &&
        !(request.method() === "POST" && url.pathname === "/api/analytics/events")) {
      report.apiMutations.push({ method: request.method(), path: url.pathname });
    }
  });
  page.on("response", response => {
    if (response.status() >= 400) report.httpErrors.push({
      status: response.status(),
      method: response.request().method(),
      url: response.url(),
    });
  });
  page.on("requestfailed", request => report.failedRequests.push({
    method: request.method(),
    url: request.url(),
    error: request.failure()?.errorText || "unknown",
  }));

  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname === "/api/analytics/events") {
      await route.fulfill({
        status: 202,
        headers: jsonHeaders,
        body: JSON.stringify({ success: true, recorded: false, synthetic: true }),
      });
      return;
    }
    if (request.method() !== "GET") {
      await route.fulfill({
        status: 405,
        headers: jsonHeaders,
        body: JSON.stringify({ success: false, error: "read_only_advisor_focus_audit" }),
      });
      return;
    }
    if (url.pathname === "/api/catalog") {
      await route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify({
          success: true,
          page: 1,
          pages: 1,
          total: 1,
          products: [product],
          categories: [{
            id: "qa-advisor-focus-category",
            name: "Perfumes",
            slug: "perfumes",
            isActive: true,
            sortOrder: 0,
          }],
          departments: [{ id: "beauty", label: "BEAUTY" }],
          segments: [{ id: "classification:inspiracion", label: "Inspiración", count: 1 }],
          productTypes: [{ id: "perfume", label: "Perfumes / Fragancias", count: 1 }],
          collections: [],
          contacts: [],
          storefront: {},
          photosEnabled: true,
        }),
      });
      return;
    }
    if (/^\/api\/catalog\/[^/]+\/reviews$/u.test(url.pathname)) {
      await route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify({ success: true, reviews: [] }),
      });
      return;
    }
    if (url.pathname.startsWith("/api/catalog/")) {
      await route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify({ success: true, product }),
      });
      return;
    }
    await route.fulfill({
      status: 404,
      headers: jsonHeaders,
      body: JSON.stringify({ success: false, error: "route_not_in_advisor_focus_fixture" }),
    });
  });

  await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(
    () => document.querySelectorAll("#product-grid [data-product]").length === 1,
    null,
    { timeout: 15000 },
  );
  verify(
    await page.locator("#product-grid [data-product]").count() === 1,
    "The isolated storefront renders the synthetic catalog product",
  );

  // Hide unrelated overlap candidates so the first pass can exercise the FAB.
  // The second pass introduces one controlled product hit target while the advisor
  // is already open, preserving a realistic and accessible opening interaction.
  await page.evaluate(() => {
    // The audit must be able to reach both saved scroll positions even after
    // hiding the product cards and controls used only as collision candidates.
    const main = document.querySelector("#storefront-main");
    if (main) main.style.minHeight = "2400px";
    const targets = [
      ...document.querySelectorAll(".product-open, #search, #segment-filter-wrap, #product-type-filter-wrap, #category-filter-wrap, #availability-filter-wrap, [data-brand-tagline], #inicio .maison-hero-carousel__controls, #inicio .maison-hero-slide__cta, .site-footer"),
    ];
    targets.forEach(node => node.style.setProperty("display", "none", "important"));
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ left: 0, top: 420, behavior: "instant" });
    window.dispatchEvent(new Event("resize"));
  });
  await page.waitForFunction(() => Math.abs(window.scrollY - 420) < 8, null, { timeout: 5000 });
  const trigger = page.locator("#advisor-fab");
  const view = page.locator("#advisor-dialog");
  const close = page.locator("#close-advisor-dialog");
  const initialTriggerState = await page.locator("#advisor-fab").evaluate(node => ({
    obstructed: node.dataset.obstructed,
    ariaHidden: node.getAttribute("aria-hidden"),
    tabIndex: node.tabIndex,
    visibility: getComputedStyle(node).visibility,
  }));
  verify(
    initialTriggerState.obstructed === "false" &&
      initialTriggerState.ariaHidden !== "true" &&
      initialTriggerState.tabIndex >= 0 &&
      initialTriggerState.visibility === "visible",
    "The advisor floating action is available when no catalogue control overlaps it",
    initialTriggerState,
  );

  const openAdvisor = async () => {
    await trigger.click();
    await view.waitFor({ state: "visible", timeout: 5000 });
    await page.waitForFunction(() => document.activeElement?.id === "advisor-message", null, { timeout: 5000 });
    const state = await page.evaluate(() => ({
      hidden: document.querySelector("#advisor-dialog")?.hidden,
      ariaHidden: document.querySelector("#advisor-dialog")?.getAttribute("aria-hidden"),
      expanded: document.querySelector("#advisor-fab")?.getAttribute("aria-expanded"),
      messageFocused: document.activeElement?.id === "advisor-message",
    }));
    verify(
      state.hidden === false &&
        state.ariaHidden === "false" &&
        state.expanded === "true" &&
        state.messageFocused,
      "Opening the integrated advisor moves focus to its message field",
      state,
    );
  };

  const closeAndVerifyFocus = async (expectedTarget, expectedScrollY, name) => {
    await close.click();
    await page.waitForFunction(() => {
      const viewNode = document.querySelector("#advisor-dialog");
      return Boolean(viewNode?.hidden && viewNode.getAttribute("aria-hidden") === "true" &&
        document.querySelector("#advisor-fab")?.getAttribute("aria-expanded") === "false");
    }, null, { timeout: 5000 });
    await page.waitForFunction(({ expectedTarget }) => {
      const targetNode = document.querySelector(expectedTarget);
      return Boolean(targetNode && document.activeElement === targetNode);
    }, { expectedTarget }, { timeout: 5000 });
    const state = await page.evaluate(({ expectedTarget, expectedScrollY }) => {
      const triggerNode = document.querySelector("#advisor-fab");
      const fallbackNode = document.querySelector("[data-brand-catalog-title]");
      const targetNode = document.querySelector(expectedTarget);
      return {
        viewHidden: document.querySelector("#advisor-dialog")?.hidden,
        viewAriaHidden: document.querySelector("#advisor-dialog")?.getAttribute("aria-hidden"),
        expanded: triggerNode?.getAttribute("aria-expanded"),
        triggerObstructed: triggerNode?.dataset.obstructed,
        triggerAriaHidden: triggerNode?.getAttribute("aria-hidden"),
        triggerTabIndex: triggerNode?.tabIndex,
        fallbackTabIndex: fallbackNode?.getAttribute("tabindex"),
        expectedTarget,
        targetFocused: document.activeElement === targetNode,
        activeElement: document.activeElement?.id || document.activeElement?.tagName || null,
        scrollY: Math.round(window.scrollY),
        expectedScrollY,
      };
    }, { expectedTarget, expectedScrollY });
    verify(
      state.viewHidden === true &&
        state.viewAriaHidden === "true" &&
        state.expanded === "false" &&
        state.targetFocused &&
        Math.abs(state.scrollY - expectedScrollY) < 8,
      name,
      state,
    );
  };

  await openAdvisor();
  await closeAndVerifyFocus(
    "#advisor-fab",
    420,
    "Closing the advisor returns focus to its unobstructed floating action and restores the opening scroll",
  );

  // Open the advisor through its real, keyboard-accessible floating action first.
  // Only then introduce the overlapping catalogue control. Calling .click() on a
  // trigger after aria-hidden/tabIndex=-1 would bypass the very accessibility
  // behavior this audit is intended to certify.
  await page.evaluate(() => {
    window.scrollTo({ left: 0, top: 620, behavior: "instant" });
  });
  await page.waitForFunction(() => Math.abs(window.scrollY - 620) < 8, null, { timeout: 5000 });
  await openAdvisor();

  await page.evaluate(() => {
    const trigger = document.querySelector("#advisor-fab");
    const triggerRect = trigger?.getBoundingClientRect();
    if (!triggerRect || triggerRect.width <= 0 || triggerRect.height <= 0) {
      throw new Error("The advisor trigger must have a measurable hit target before adding the synthetic obstruction.");
    }
    const obstruction = document.createElement("button");
    obstruction.type = "button";
    obstruction.className = "product-open";
    obstruction.dataset.qaAdvisorObstruction = "true";
    obstruction.setAttribute("aria-label", "Synthetic fixed catalogue action");
    // Cover only the actual floating action. A broad bottom-right rectangle can
    // accidentally cover the advisor's own close control and test the fixture
    // instead of the production focus fallback.
    obstruction.style.cssText = [
      "position:fixed!important",
      "left:" + triggerRect.left + "px!important",
      "top:" + triggerRect.top + "px!important",
      "width:" + triggerRect.width + "px!important",
      "height:" + triggerRect.height + "px!important",
      "display:block!important",
      "visibility:visible!important",
      "z-index:99999!important",
    ].join(";");
    document.querySelector("#catalogo")?.append(obstruction);
    window.dispatchEvent(new Event("resize"));
  });
  await page.waitForFunction(() => {
    const node = document.querySelector("#advisor-fab");
    return node?.dataset.obstructed === "true" &&
      node.getAttribute("aria-hidden") === "true" &&
      node.tabIndex === -1;
  }, null, { timeout: 5000 });
  const obstructedState = await trigger.evaluate(node => ({
    obstructed: node.dataset.obstructed,
    ariaHidden: node.getAttribute("aria-hidden"),
    tabIndex: node.tabIndex,
    visibility: getComputedStyle(node).visibility,
  }));
  verify(
    obstructedState.obstructed === "true" &&
      obstructedState.ariaHidden === "true" &&
      obstructedState.tabIndex === -1 &&
      obstructedState.visibility === "hidden",
    "The real storefront obstruction observer removes an overlapping floating action from visual and keyboard navigation",
    obstructedState,
  );

  await closeAndVerifyFocus(
    "[data-brand-catalog-title]",
    620,
    "Closing the advisor while its floating action is obstructed returns focus to the accessible catalogue heading and restores the opening scroll",
  );
  verify(
    await page.locator("[data-brand-catalog-title]").getAttribute("tabindex") === "-1",
    "The catalogue heading is programmatically focusable as the advisor's accessible fallback",
  );

  verify(report.apiMutations.length === 0, "Advisor focus audit performs no API data mutations", { apiMutations: report.apiMutations });
  verify(report.externalRequests.length === 0, "Advisor focus audit makes no external requests", { externalRequests: report.externalRequests });
  verify(report.httpErrors.length === 0, "Advisor focus audit has no HTTP error responses", { httpErrors: report.httpErrors });
  verify(report.failedRequests.length === 0, "Advisor focus audit has no failed network requests", { failedRequests: report.failedRequests });
  verify(report.pageErrors.length === 0, "Advisor focus audit has no uncaught browser errors", { pageErrors: report.pageErrors });
  verify(report.consoleErrors.length === 0, "Advisor focus audit has no browser console errors", { consoleErrors: report.consoleErrors });
  report.measurements = {
    unobstructedReturnFocus: true,
    obstructedFallbackFocus: true,
    restoredScrollPositions: [420, 620],
  };
  report.passed = report.failures.length === 0;
} catch (error) {
  const diagnostics = await page?.evaluate(() => {
    const triggerNode = document.querySelector("#advisor-fab");
    const fallbackNode = document.querySelector("[data-brand-catalog-title]");
    const viewNode = document.querySelector("#advisor-dialog");
    const style = triggerNode ? getComputedStyle(triggerNode) : null;
    return {
      activeElement: document.activeElement?.id || document.activeElement?.tagName || null,
      scrollY: Math.round(window.scrollY),
      viewHidden: viewNode?.hidden ?? null,
      viewAriaHidden: viewNode?.getAttribute("aria-hidden") ?? null,
      trigger: triggerNode ? {
        connected: triggerNode.isConnected,
        expanded: triggerNode.getAttribute("aria-expanded"),
        ariaHidden: triggerNode.getAttribute("aria-hidden"),
        tabIndex: triggerNode.tabIndex,
        obstructed: triggerNode.dataset.obstructed,
        display: style?.display,
        visibility: style?.visibility,
        opacity: style?.opacity,
      } : null,
      fallback: fallbackNode ? {
        connected: fallbackNode.isConnected,
        tagName: fallbackNode.tagName,
        tabIndex: fallbackNode.getAttribute("tabindex"),
        focused: document.activeElement === fallbackNode,
        hidden: fallbackNode.closest("[hidden]") !== null,
      } : null,
    };
  }).catch(() => null);
  report.failures.push({
    name: "Unexpected public advisor focus audit runtime failure",
    message: error instanceof Error ? error.message : String(error),
    diagnostics,
  });
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    passed: report.passed,
    checks: report.checks.length,
    failures: report.failures,
    output: outputPath,
  }, null, 2));
}
