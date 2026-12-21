import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isPdfDesignChooserVisible } from "./lib/pdf-design-chooser-state.mjs";

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
const axeScriptPath = process.env.AXE_SCRIPT;
if (!playwrightModule || !axeScriptPath) {
  throw new Error("PLAYWRIGHT_MODULE and AXE_SCRIPT are required");
}
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const baselineUrl = readArg("baseline", "http://127.0.0.1:8789").replace(/\/+$/u, "");
const candidateUrl = readArg("candidate", "http://127.0.0.1:8788").replace(/\/+$/u, "");
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/performance-comparison.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/performance-evidence"));
const repetitions = Number(readArg("repetitions", "3"));
if (!Number.isInteger(repetitions) || repetitions < 2 || repetitions > 5) {
  throw new Error("repetitions must be between 2 and 5");
}

const variants = [
  { name: "baseline", baseUrl: baselineUrl },
  { name: "candidate", baseUrl: candidateUrl }
];
const surfaces = [
  { name: "storefront", path: "/", ready: async (page) => {
    await page.waitForFunction(() => {
      const count = document.querySelector("#catalog-count")?.textContent || "";
      return count.includes("productos") || count.includes("no disponible");
    }, null, { timeout: 12000 });
  } },
  { name: "admin", path: "/admin/", ready: async (page) => {
    await page.waitForFunction(() => {
      const dashboard = document.querySelector("#dashboard");
      return dashboard && !dashboard.hidden;
    }, null, { timeout: 12000 });

  } }
];
const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1365, height: 900 }
];

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const percentChange = (before, after) => before > 0 && Number.isFinite(after)
  ? Number((((after - before) / before) * 100).toFixed(1))
  : null;

async function runSample(browser, variant, surface, viewport, iteration) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    serviceWorkers: "block"
  });
  await context.addInitScript(() => {
    try { sessionStorage.setItem("jb_session_token", "synthetic-qa-session"); } catch {}
    window.__qaLcp = null;
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) window.__qaLcp = entries[entries.length - 1].startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
  });
  const page = await context.newPage();
  const apiCalls = {};
  const apiRequestUrls = [];
  const pageErrors = [];
  const consoleErrors = [];
  const requestFailures = [];
  const httpErrors = [];

  page.on("request", (request) => {
    try {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/")) {
        apiCalls[url.pathname] = (apiCalls[url.pathname] || 0) + 1;
        apiRequestUrls.push(url.href);
      }
    } catch {}
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("requestfailed", (request) => requestFailures.push({
    url: request.url(),
    error: request.failure()?.errorText || "request failed"
  }));
  page.on("response", (response) => {
    if (response.status() >= 400) httpErrors.push({
      url: response.url(),
      status: response.status(),
      resourceType: response.request().resourceType()
    });
  });

  const targetUrl = variant.baseUrl + surface.path;
  const started = Date.now();
  await page.goto(targetUrl, { waitUntil: "load", timeout: 30000 });
  try {
    await surface.ready(page);
  } catch (error) {
    const state = await page.evaluate(() => ({
      dashboardHidden: document.querySelector("#dashboard")?.hidden,
      dashboardText: document.querySelector("#dashboard")?.innerText?.slice(0,800),
      setupHidden: document.querySelector("#setup-panel")?.hidden,
      loginHidden: document.querySelector("#login-panel")?.hidden,
      loginMessage: document.querySelector("#login-message")?.textContent,
      setupMessage: document.querySelector("#setup-message")?.textContent,
      apiConfig: globalThis.PERFUMERIA_CONFIG,
      token: sessionStorage.getItem("jb_session_token"),
    }));
    throw new Error("Surface readiness failed: " + JSON.stringify({
      variant: variant.name, surface: surface.name, state, pageErrors, consoleErrors,
      httpErrors, requestFailures, apiCalls, error: error.message,
    }));
  }
  if (surface.name === "admin") {
    try {
      await page.waitForFunction((requiresOperationNavigation) => {
        const dashboard = document.querySelector("#dashboard");
        const navigation = document.querySelector(".admin-nav");
        return navigation?.dataset.initialized === "true" &&
          (!requiresOperationNavigation || dashboard?.dataset.operationNavigationInitialized === "true") &&
          ["home", "catalog", "sales", "orders", "expenses", "credits", "pdf", "settings"]
            .includes(dashboard?.dataset.activeModule || "");
      }, variant.name === "candidate", { timeout: 15000 });
    } catch (error) {
      const readiness = await page.evaluate(() => ({
        dashboardExists: Boolean(document.querySelector("#dashboard")),
        dashboardHidden: document.querySelector("#dashboard")?.hidden,
        activeModule: document.querySelector("#dashboard")?.dataset.activeModule || null,
        operationNavigationInitialized: document.querySelector("#dashboard")?.dataset.operationNavigationInitialized || null,
        navigationInitialized: document.querySelector(".admin-nav")?.dataset.initialized || null,
        moduleResources: performance.getEntriesByType("resource").map(entry => entry.name)
          .filter(name => /admin-(?:operations-)?navigation\.js/u.test(name)),
        moduleScripts: [...document.querySelectorAll('script[type="module"]')].map(script => script.src),
      }));
      throw new Error("Admin controller readiness failed: " + JSON.stringify({
        variant: variant.name, readiness, pageErrors, consoleErrors, error: error.message,
      }));
    }
    if (surface.name === "admin") {
      await page.evaluate(() => {
        if (document.querySelector("#dashboard")?.dataset.activeModule !== "home") {
          window.location.hash = "home";
        }
      });
      await page.waitForFunction(() =>
        document.querySelector("#dashboard")?.dataset.activeModule === "home",
      null, { timeout: 5000 });
    }
  }
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await Promise.race([
    page.evaluate(() => document.fonts?.ready),
    delay(1600)
  ]);
  await page.waitForTimeout(120);

  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const paints = performance.getEntriesByType("paint");
    const localOrigin = location.origin;
    const sums = { total: 0, js: 0, css: 0, images: 0, fonts: 0, local: 0 };
    let jsCount = 0;
    let cssCount = 0;
    let imageCount = 0;
    let fontCount = 0;
    for (const resource of resources) {
      const bytes = Number(resource.transferSize || resource.encodedBodySize || 0);
      sums.total += bytes;
      let url;
      try { url = new URL(resource.name); } catch { continue; }
      if (url.origin === localOrigin) sums.local += bytes;
      if (/\.m?js(?:$|\?)/iu.test(url.pathname)) { sums.js += bytes; jsCount += 1; }
      else if (/\.css$/iu.test(url.pathname)) { sums.css += bytes; cssCount += 1; }
      else if (/\.(?:svg|avif|webp|png|jpe?g|gif)$/iu.test(url.pathname)) {
        sums.images += bytes; imageCount += 1;
      } else if (/\.(?:woff2?|ttf|otf)$/iu.test(url.pathname)) { sums.fonts += bytes; fontCount += 1; }
    }
    const paint = (name) => paints.find((entry) => entry.name === name)?.startTime ?? null;
    return {
      responseStartMs: navigation?.responseStart ?? null,
      domContentLoadedMs: navigation?.domContentLoadedEventEnd ?? null,
      loadEventMs: navigation?.loadEventEnd ?? null,
      firstContentfulPaintMs: paint("first-contentful-paint"),
      largestContentfulPaintMs: window.__qaLcp,
      totalTransferBytes: sums.total,
      localTransferBytes: sums.local,
      javascriptTransferBytes: sums.js,
      cssTransferBytes: sums.css,
      imageTransferBytes: sums.images,
      fontTransferBytes: sums.fonts,
      resourceCount: resources.length,
      javascriptResourceCount: jsCount,
      cssResourceCount: cssCount,
      imageResourceCount: imageCount,
      fontResourceCount: fontCount,
      domNodeCount: document.getElementsByTagName("*").length,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      catalogPdfLoadedAtStart: resources.some((entry) => entry.name.includes("catalog-pdf.js")),
      advisorModuleLoadedAtStart: resources.some((entry) => entry.name.includes("advisor-ui.js"))
    };
  });

  let axe = { violations: [], violationCount: 0 };
  try {
    await page.addScriptTag({ url: variant.baseUrl + "/__qa/axe-core.js" });
    const results = await page.evaluate(async () => window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]
      }
    }));
    axe = {
      violationCount: results.violations.length,
      violations: results.violations.map((item) => ({
        id: item.id,
        impact: item.impact,
        nodeCount: item.nodes.length,
        help: item.help,
        nodes: item.nodes.map((node) => ({
          target: node.target,
          html: node.html,
          failureSummary: node.failureSummary,
          checks: [...node.any, ...node.all, ...node.none].map((check) => ({
            id: check.id,
            message: check.message,
            data: check.data
          }))
        }))
      }))
    };
  } catch (error) {
    axe = { error: error.message, violations: [], violationCount: null };
  }

  let interaction = {};
  if (surface.name === "storefront" && iteration === 0) {
    const before = apiCalls["/api/catalog"] || 0;
    let releaseSlowCatalogRequests;
    const slowCatalogGate = new Promise((resolveGate) => {
      releaseSlowCatalogRequests = resolveGate;
    });
    await page.route("**/api/catalog*", async (route) => {
      await slowCatalogGate;
      try {
        await route.continue();
      } catch {
        // The candidate may abort this obsolete request before it is released.
      }
    });

    const searchInputDiagnostics = await page.evaluate(() => {
      const input = document.querySelector("#search");
      if (!input) return { exists: false, url: location.href };
      const rect = input.getBoundingClientRect();
      return {
        exists: true,
        value: input.value,
        disabled: input.disabled,
        readOnly: input.readOnly,
        type: input.type,
        visible: rect.width > 0 && rect.height > 0 && getComputedStyle(input).display !== "none",
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        url: location.href,
        catalogStatus: document.querySelector("#catalog-status")?.textContent || "",
        catalogCount: document.querySelector("#catalog-count")?.textContent || "",
        storeModules: performance.getEntriesByType("resource")
          .map(entry => entry.name)
          .filter(name => /store\.js|product-history-navigation|catalog-experience/i.test(name))
      };
    });
    await page.evaluate(() => {
      window.__qaSearchInputEvents = [];
      document.querySelector("#search")?.addEventListener("input", event => {
        window.__qaSearchInputEvents.push({ value: event.target.value, time: performance.now() });
      });
    });
    const firstSearchRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/catalog" && url.searchParams.get("q") === "aroma";
    }, { timeout: 8000 });
    await page.locator("#search").fill("aroma");
    try {
      await firstSearchRequest;
    } catch (error) {
      const afterFillDiagnostics = await page.evaluate(() => ({
        value: document.querySelector("#search")?.value ?? null,
        url: location.href,
        status: document.querySelector("#catalog-status")?.textContent || "",
        count: document.querySelector("#catalog-count")?.textContent || "",
        inputEvents: window.__qaSearchInputEvents || [],
        activeElement: document.activeElement?.id || document.activeElement?.tagName || null
      }));
      await page.screenshot({ path: resolve(screenshotRoot, variant.name + "-" + viewport.name + "-search-timeout.png"), fullPage: true });
      releaseSlowCatalogRequests();
      throw new Error("Storefront search did not issue /api/catalog?q=aroma: " + JSON.stringify({
        variant: variant.name,
        viewport: viewport.name,
        searchInputDiagnostics,
        afterFillDiagnostics,
        apiCalls,
        apiRequestUrls,
        pageErrors,
        consoleErrors,
        requestFailures,
        httpErrors,
        waitError: error.message
      }));
    }
    const afterFirstQuery = apiCalls["/api/catalog"] || 0;

    // Change the query while the first request is deliberately held in flight.
    const secondSearchRequest = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/catalog" && url.searchParams.get("q") === "aromas";
    }, { timeout: 8000 });
    await page.locator("#search").fill("aromas");
    await secondSearchRequest;
    const afterSecondQuery = apiCalls["/api/catalog"] || 0;
    releaseSlowCatalogRequests();
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(100);

    const catalogFailures = requestFailures.filter((item) =>
      item.url.includes("/api/catalog") && /ERR_ABORTED|aborted/iu.test(item.error)
    );
    const searchRequests = apiRequestUrls.filter((value) => {
      try { return new URL(value).pathname === "/api/catalog" && new URL(value).searchParams.has("q"); }
      catch { return false; }
    });
    const advisorModuleLoadedAtStart = metrics.advisorModuleLoadedAtStart;
    const advisorFab = page.locator("#advisor-fab");
    const advisorFabVisible = await advisorFab.isVisible();
    let advisorModuleLoadedAfterOpen = advisorModuleLoadedAtStart;
    let advisorDialogOpened = false;
    if (advisorFabVisible) {
      await advisorFab.click();
      await page.waitForFunction(() =>
        performance.getEntriesByType("resource").some((entry) => entry.name.includes("advisor-ui.js")),
        null,
        { timeout: 8000 }
      );
      advisorModuleLoadedAfterOpen = await page.evaluate(() =>
        performance.getEntriesByType("resource").some((entry) => entry.name.includes("advisor-ui.js"))
      );
      advisorDialogOpened = await page.locator("#advisor-dialog").evaluate(element =>
        !element.hidden && element.getAttribute("aria-hidden") === "false"
      );
      await page.locator("#close-advisor-dialog").click();
    }
    interaction = {
      catalogRequestsBeforeTyping: before,
      catalogRequestsAfterFirstQuery: afterFirstQuery,
      catalogRequestsAfterSecondQuery: afterSecondQuery,
      catalogRequestsTriggeredByTyping: afterSecondQuery - before,
      obsoleteCatalogRequestsAborted: catalogFailures.length,
      latestSearchRequest: searchRequests.at(-1) || null,
      advisorModuleLoadedAtStart,
      advisorFabVisible,
      advisorFabHiddenToAvoidFilterObstruction: !advisorFabVisible,
      advisorModuleLoadedAfterOpen,
      advisorDialogOpened
    };
  } else if (surface.name === "admin" && iteration === 0) {
    // Respect the synthetic session's effective RBAC permissions. Restricted
    // modules must stay hidden and must not trigger protected ledger requests.
    const initialSales = apiCalls["/api/admin/sales"] || 0;
    const initialSalesSummary = apiCalls["/api/admin/sales/summary"] || 0;
    const pdfLoadedAtStart = metrics.catalogPdfLoadedAtStart;
    const openAdminNavigation = async () => {
      if (viewport.width > 900) return;
      const toggle = page.locator("#admin-menu-toggle");
      // The main baseline predates the mobile drawer and intentionally has no toggle.
      if (!(await toggle.count()) || !(await toggle.isVisible())) return;
      if (await toggle.getAttribute("aria-expanded") !== "true") {
        await toggle.click();
      }
      await page.waitForFunction(() => {
        const navigation = document.querySelector("#admin-nav");
        return document.body.classList.contains("admin-nav-open") &&
          document.querySelector("#admin-menu-toggle")?.getAttribute("aria-expanded") === "true" &&
          navigation?.getAttribute("aria-hidden") === "false" &&
          getComputedStyle(navigation).display !== "none" &&
          getComputedStyle(navigation).visibility === "visible" &&
          navigation.getBoundingClientRect().width > 0;
      }, null, { timeout: 5000 });
      await page.locator("#admin-nav").waitFor({ state: "visible", timeout: 5000 });
      await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      ));
    };    // On mobile, inspect role visibility with the drawer open; a closed drawer
    // intentionally makes every navigation item visually unavailable.
    await openAdminNavigation();
    const salesNavigationVisible = await page.locator("#admin-nav-sales").isVisible();
    if (salesNavigationVisible) {
      await page.locator("#admin-nav-sales").click();
      await page.waitForFunction(() => document.querySelector("#dashboard")?.dataset.activeModule === "sales" &&
        document.querySelector("#admin-nav-sales")?.getAttribute("aria-current") === "page", null, { timeout: 5000 });
      const salesEndpointPath = new URL("/api/admin/sales", variant.baseUrl).pathname;
      await page.waitForFunction((expectedPath) =>
        performance.getEntriesByType("resource").some((entry) => {
          try { return new URL(entry.name).pathname === expectedPath; }
          catch { return false; }
        }),
        salesEndpointPath,
        { timeout: 8000 }
      );
    } else {
      const restrictedState = await page.evaluate(() => {
        const button = document.querySelector("#admin-nav-sales");
        const navigation = document.querySelector("#admin-nav");
        const toggle = document.querySelector("#admin-menu-toggle");
        return {
          buttonHidden: button?.hidden === true,
          buttonDisplay: button ? getComputedStyle(button).display : null,
          buttonVisibility: button ? getComputedStyle(button).visibility : null,
          panelHidden: document.querySelector("#admin-panel-sales")?.hidden === true,
          drawerOpen: document.body.classList.contains("admin-nav-open"),
          toggleHidden: toggle?.hidden === true,
          toggleExpanded: toggle?.getAttribute("aria-expanded") || null,
          navigationAriaHidden: navigation?.getAttribute("aria-hidden") || null,
          navigationDisplay: navigation ? getComputedStyle(navigation).display : null,
          navigationVisibility: navigation ? getComputedStyle(navigation).visibility : null,
        };
      });
      const salesButtonVisuallyHidden = restrictedState.buttonHidden ||
        restrictedState.buttonDisplay === "none" ||
        restrictedState.buttonVisibility === "hidden";
      if (!salesButtonVisuallyHidden || !restrictedState.panelHidden) {
        throw new Error("Sales navigation is not visible but the RBAC-hidden state is inconsistent: " +
          JSON.stringify({ restrictedState, pageErrors, consoleErrors }));
      }
    }
    await page.waitForTimeout(120);
    const salesAfterClick = apiCalls["/api/admin/sales"] || 0;
    const salesSummaryAfterClick = apiCalls["/api/admin/sales/summary"] || 0;
    if (!salesNavigationVisible && salesAfterClick > initialSales) {
      throw new Error("The restricted Sales ledger was fetched without sales.read permission.");
    }

    await openAdminNavigation();
    // Resolve the PDF navigation owner from each preview's actual DOM.
    // A PR baseline may already contain the new Catalog route; variant names
    // describe the benchmark role, not the application's navigation structure.
    const legacyPdfNavigationExists = await page.locator("#admin-nav-pdf").count() > 0;
    const catalogNavigationExists = await page.locator("#admin-nav-catalog").count() > 0;
    const pdfNavigationOwner = legacyPdfNavigationExists
      ? "pdf"
      : catalogNavigationExists ? "catalog" : null;
    if (!pdfNavigationOwner) {
      throw new Error("The Admin preview has neither a top-level PDF route nor a Catalog navigation route.");
    }
    const pdfNavigationSelector = pdfNavigationOwner === "catalog" ? "#admin-nav-catalog" : "#admin-nav-pdf";
    const pdfNavigationVisible = await page.locator(pdfNavigationSelector).isVisible();
    let pdfModuleLoadedAfterOpeningPreview = false;
    if (pdfNavigationVisible) {
      await page.evaluate(() => { window.location.hash = "pdf"; });
      if (pdfNavigationOwner === "catalog") {
        await page.waitForFunction(() => document.querySelector("#dashboard")?.dataset.activeRoute === "catalog" &&
          document.querySelector("#admin-nav-catalog")?.getAttribute("aria-current") === "page" &&
          document.querySelector("#admin-panel-pdf")?.hidden === false, null, { timeout: 5000 });
        await page.evaluate(() => {
          const filters = document.querySelector('#admin-panel-pdf [data-operation-view="menu"] [data-operation-open="filters"]');
          if (!filters) throw new Error("PDF filter operation is missing from the Catalog view");
          filters.click();
        });
        await page.waitForFunction(() =>
          document.querySelector('#admin-panel-pdf [data-operation-view="filters"]')?.hidden === false,
          null,
          { timeout: 5000 }
        );
      } else {
        await page.waitForFunction(() => document.querySelector("#dashboard")?.dataset.activeModule === "pdf" &&
          document.querySelector("#admin-nav-pdf")?.getAttribute("aria-current") === "page" &&
          document.querySelector("#admin-panel-pdf")?.hidden === false, null, { timeout: 5000 });
      }
      await page.evaluate(() => {
        const preview = document.querySelector("#preview-pdf");
        if (!preview) throw new Error("PDF preview control is missing");
        preview.click();
      });
      // The PDF export opens a design chooser before loading the PDF module.
      if (await page.locator("#pdf-design-dialog").count()) {
        const chooser = page.locator("#pdf-design-dialog");
        await chooser.waitFor({ state: "visible", timeout: 8000 });
        const chooserState = await chooser.evaluate(element => ({
          tagName: element.tagName,
          open: element.open === true,
          hidden: element.hidden === true,
        }));
        if (!isPdfDesignChooserVisible(chooserState)) {
          throw new Error("The PDF design chooser is not visible in its native or inline presentation.");
        }
        await page.evaluate(() => document.querySelector("#pdf-design-preview")?.click());
      }
      await page.waitForFunction(() =>
        performance.getEntriesByType("resource").some((entry) => entry.name.includes("catalog-pdf.js")),
        null,
        { timeout: 8000 }
      );
      pdfModuleLoadedAfterOpeningPreview = true;
    } else {
      const restrictedState = await page.evaluate(selector => ({
        buttonHidden: document.querySelector(selector)?.hidden === true,
        panelHidden: document.querySelector("#admin-panel-pdf")?.hidden === true,
      }), pdfNavigationSelector);
      if (!restrictedState.buttonHidden || !restrictedState.panelHidden) {
        throw new Error("PDF navigation is not visible but the RBAC-hidden state is inconsistent: " +
          JSON.stringify({ restrictedState, pageErrors, consoleErrors }));
      }
    }
    interaction = {
      salesModuleAvailable: salesNavigationVisible,
      salesRequestsBeforeOpeningSales: initialSales,
      salesRequestsAfterOpeningSales: salesAfterClick,
      dashboardFinanceSummaryRequestsAtStart: initialSalesSummary,
      salesSummaryRequestsAfterOpeningSales: salesSummaryAfterClick,
      pdfModuleAvailable: pdfNavigationVisible,
      pdfModuleLoadedAtStart: pdfLoadedAtStart,
      pdfModuleLoadedAfterOpeningPreview
    };
  }

  if (variant.name === "candidate" && iteration === 0) {
    await mkdir(screenshotRoot, { recursive: true });
    await page.screenshot({
      path: resolve(screenshotRoot, surface.name + "-" + viewport.name + ".png"),
      fullPage: true,
      animations: "disabled"
    });
  }

  const result = {
    variant: variant.name,
    surface: surface.name,
    viewport: viewport.name,
    iteration: iteration + 1,
    elapsedToAppReadyMs: Date.now() - started,
    metrics,
    axe,
    interaction,
    apiCalls,
    pageErrors,
    consoleErrors,
    requestFailures: requestFailures.map((item) => ({
      url: item.url.replace(variant.baseUrl, "<preview>"),
      error: item.error
    })),
    httpErrors: httpErrors.map((item) => ({
      url: item.url.replace(variant.baseUrl, "<preview>"),
      status: item.status,
      resourceType: item.resourceType
    }))
  };

  await context.close();
  return result;
}

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const variant of variants) {
    for (const surface of surfaces) {
      for (const viewport of viewports) {
        for (let iteration = 0; iteration < repetitions; iteration += 1) {
          process.stdout.write("Testing " + variant.name + " / " + surface.name + " / " +
            viewport.name + " / run " + (iteration + 1) + "\n");
          results.push(await runSample(browser, variant, surface, viewport, iteration));
        }
      }
    }
  }
} finally {
  await browser.close();
}

const summaries = [];
for (const surface of surfaces) {
  for (const viewport of viewports) {
    const baseline = results.filter((item) => item.variant === "baseline" &&
      item.surface === surface.name && item.viewport === viewport.name);
    const candidate = results.filter((item) => item.variant === "candidate" &&
      item.surface === surface.name && item.viewport === viewport.name);
    const fields = [
      "responseStartMs", "domContentLoadedMs", "loadEventMs",
      "firstContentfulPaintMs", "largestContentfulPaintMs", "totalTransferBytes",
      "localTransferBytes", "javascriptTransferBytes", "cssTransferBytes",
      "imageTransferBytes", "fontTransferBytes", "resourceCount", "domNodeCount"
    ];
    const baselineMetrics = {};
    const candidateMetrics = {};
    const changes = {};
    for (const field of fields) {
      baselineMetrics[field] = median(baseline.map((item) => item.metrics[field]));
      candidateMetrics[field] = median(candidate.map((item) => item.metrics[field]));
      changes[field + "Percent"] = percentChange(
        baselineMetrics[field], candidateMetrics[field]
      );
    }
    summaries.push({
      surface: surface.name,
      viewport: viewport.name,
      baseline: baselineMetrics,
      candidate: candidateMetrics,
      changes
    });
  }
}

const candidateAdmin = results.find((item) => item.variant === "candidate" &&
  item.surface === "admin" && item.viewport === "desktop" && item.iteration === 1);
const baselineAdmin = results.find((item) => item.variant === "baseline" &&
  item.surface === "admin" && item.viewport === "desktop" && item.iteration === 1);
const candidateStorefront = results.find((item) => item.variant === "candidate" &&
  item.surface === "storefront" && item.viewport === "mobile" && item.iteration === 1);
const baselineStorefront = results.find((item) => item.variant === "baseline" &&
  item.surface === "storefront" && item.viewport === "mobile" && item.iteration === 1);

const checks = {
  candidateAdminDashboardOpened: Boolean(candidateAdmin),
  candidateDashboardFinanceSummaryLoadedAtStart: (candidateAdmin?.interaction?.dashboardFinanceSummaryRequestsAtStart ?? 0) >= 1,
  baselinePdfAlreadyDeferredUntilPreview: baselineAdmin?.interaction?.pdfModuleLoadedAtStart === false &&
    baselineAdmin?.interaction?.pdfModuleLoadedAfterOpeningPreview === true,
  candidateDeferredPdfUntilPreview: candidateAdmin?.interaction?.pdfModuleLoadedAtStart === false &&
    candidateAdmin?.interaction?.pdfModuleLoadedAfterOpeningPreview === true,
  baselineSalesAlreadyDeferredUntilSalesSection: baselineAdmin?.interaction?.salesRequestsBeforeOpeningSales === 0 &&
    (baselineAdmin?.interaction?.salesRequestsAfterOpeningSales ?? 0) >= 1,
  candidateDeferredSalesUntilSalesSection: candidateAdmin?.interaction?.salesRequestsBeforeOpeningSales === 0 &&
    (candidateAdmin?.interaction?.salesRequestsAfterOpeningSales ?? 0) >= 1,
  candidateAbortsObsoleteCatalogRequest: (candidateStorefront?.interaction?.obsoleteCatalogRequestsAborted ?? 0) >= 1,
  candidateKeepsLatestSearchQuery: (() => {
    try {
      return new URL(candidateStorefront?.interaction?.latestSearchRequest || "https://invalid.local").searchParams.get("q") === "aromas";
    } catch { return false; }
  })(),
  baselineAdvisorStillOpens: baselineStorefront?.interaction?.advisorDialogOpened === true,
  candidateDefersAdvisorUntilOpened: candidateStorefront?.interaction?.advisorModuleLoadedAtStart === false &&
    (candidateStorefront?.interaction?.advisorFabVisible === false
      ? candidateStorefront?.interaction?.advisorModuleLoadedAfterOpen === false &&
        candidateStorefront?.interaction?.advisorFabHiddenToAvoidFilterObstruction === true
      : candidateStorefront?.interaction?.advisorModuleLoadedAfterOpen === true &&
        candidateStorefront?.interaction?.advisorDialogOpened === true)
};

const report = {
  generatedAt: new Date().toISOString(),
  testEnvironment: "GitHub Actions runner; local static previews; synthetic API fixtures; no production data",
  urls: { baseline: baselineUrl, candidate: candidateUrl },
  repetitions,
  scenarios: results,
  summaries,
  checks,
  notes: [
    "All API responses are synthetic fixtures served by the isolated preview server.",
    "Timing values are lab measurements, not a guarantee of real-user network performance.",
    "Google Fonts and browser networking remain dependent on the GitHub Actions runner network."
  ]
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
process.stdout.write("\nPerformance comparison summary\n");
for (const item of summaries) {
  process.stdout.write(
    item.surface + " / " + item.viewport +
    " | load " + item.baseline.loadEventMs + " ms → " + item.candidate.loadEventMs +
    " ms | JS " + item.baseline.javascriptTransferBytes + " B → " +
    item.candidate.javascriptTransferBytes + " B | resources " +
    item.baseline.resourceCount + " → " + item.candidate.resourceCount + "\n"
  );
}
process.stdout.write("\nBehavioral checks: " + JSON.stringify(checks) + "\n");
process.stdout.write("Report saved to " + outputPath + "\n");

// Baseline-only diagnostics describe pre-existing behavior and must not fail a
// candidate PR. All candidate behavior checks and baseline/candidate shared
// deferral contracts remain gating; baselineAdvisorStillOpens stays visible
// in the report so a pre-existing mobile issue is not hidden.
const requiredChecks = Object.fromEntries(
  Object.entries(checks).filter(([name]) => name !== "baselineAdvisorStillOpens")
);
if (Object.values(requiredChecks).some((value) => value !== true)) {
  process.exitCode = 1;
}
