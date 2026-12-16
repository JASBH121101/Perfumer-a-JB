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
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/product-image-lightbox.json"));
if (target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Product image viewer QA is restricted to the isolated localhost preview.");
}

const products = [{
  id: "qa-lightbox-product",
  slug: "qa-lightbox-product",
  sku: "QA-LIGHTBOX",
  name: "Perfume sintético QA",
  description: "Producto de prueba para certificar apertura, cierre, historial y scroll del visor de imágenes.",
  status: "published",
  isFeatured: true,
  sortOrder: 0,
  productType: "perfume",
  categoryName: "Perfumes",
  catalogCategoryId: "qa-lightbox-category",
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
}];

const report = {
  schemaVersion: 1,
  target: target.origin + target.pathname,
  generatedAt: new Date().toISOString(),
  environment: "Playwright Chromium + isolated local preview + GET-only synthetic catalog fixture",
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
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Accept, Content-Type",
  "access-control-allow-credentials": "true",
  vary: "Origin",
};

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__jbQaLightboxPopstateCount = 0;
    window.addEventListener("popstate", () => {
      window.__jbQaLightboxPopstateCount += 1;
    }, true);
  });
  page.on("pageerror", error => report.pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") report.consoleErrors.push(message.text());
  });
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && request.method() !== "GET" &&
        !(request.method() === "POST" && url.pathname === "/api/analytics/events")) {
      report.apiMutations.push({ method: request.method(), path: url.pathname });
    }
    if (url.origin !== target.origin) report.externalRequests.push(url.origin);
  });
  page.on("response", response => {
    if (response.status() >= 400) {
      report.httpErrors.push({
        status: response.status(),
        method: response.request().method(),
        url: response.url(),
      });
    }
  });
  page.on("requestfailed", request => {
    report.failedRequests.push({
      method: request.method(),
      url: request.url(),
      error: request.failure()?.errorText || "unknown",
    });
  });
  await page.route("**/assets/qa-modal-photo.svg", route => route.fulfill({
    status: 200,
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#121212"/><circle cx="400" cy="300" r="150" fill="#6f233d"/><path d="M250 390L400 150L550 390Z" fill="#d4af37"/></svg>',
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
        body: JSON.stringify({ success: false, error: "read_only_lightbox_audit" }),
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
          total: products.length,
          products,
          categories: [{ id: "qa-lightbox-category", name: "Perfumes", slug: "perfumes", isActive: true, sortOrder: 0 }],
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
      await route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify({ success: true, reviews: [] }) });
      return;
    }
    if (url.pathname.startsWith("/api/catalog/")) {
      await route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify({ success: true, product: products[0] }),
      });
      return;
    }
    await route.fulfill({ status: 404, headers: jsonHeaders, body: JSON.stringify({ success: false }) });
  });

  await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll("#product-grid [data-product]").length === 1, null, { timeout: 15000 });
  verify(
    await page.locator("#product-grid [data-product]").count() === 1,
    "The isolated storefront renders its single synthetic catalog product",
  );

  await page.evaluate(() => {
    document.querySelector("#storefront-main").style.minHeight = "2400px";
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ left: 0, top: 620, behavior: "instant" });
    root.style.scrollBehavior = previous;
  });
  await page.waitForFunction(() => Math.abs(window.scrollY - 620) < 8, null, { timeout: 5000 });
  const trigger = page.locator('[data-lightbox-qa-trigger="true"]');
  await page.evaluate(() => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.imagePreview = "/assets/qa-modal-photo.svg";
    button.dataset.imageAlt = "Imagen sintética para certificar el visor";
    button.dataset.lightboxQaTrigger = "true";
    document.querySelector("#product-grid").append(button);
  });
  const viewer = page.locator('.product-image-lightbox[role="region"]').nth(0);
  const viewerId = await viewer.getAttribute("id");
  const expectedScrollY = await page.evaluate(() => Math.round(window.scrollY));
  const originalScrollRestoration = await page.evaluate(() => history.scrollRestoration);
  const currentUrl = page.url();

  const openViewer = async () => {
    await trigger.evaluate(button => button.click());
    await viewer.waitFor({ state: "visible", timeout: 5000 });
    const state = await viewer.evaluate(node => {
      const bounds = node.getBoundingClientRect();
      const button = document.querySelector('[data-lightbox-qa-trigger="true"]');
      return {
        hidden: node.hidden,
        role: node.getAttribute("role"),
        ariaHidden: node.getAttribute("aria-hidden"),
        position: getComputedStyle(node).position,
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        historyMarker: history.state?.jbImageViewer ?? null,
        scrollRestoration: history.scrollRestoration,
        triggerExpanded: button?.getAttribute("aria-expanded"),
        closeButtonFocused: document.activeElement?.classList?.contains("product-image-lightbox__close"),
      };
    });
    verify(
      state.hidden === false &&
      state.role === "region" &&
      state.ariaHidden === "false" &&
      state.position === "fixed" &&
      state.width >= state.viewportWidth - 2 &&
      state.height >= state.viewportHeight - 2 &&
      state.historyMarker === viewerId &&
      state.scrollRestoration === "manual" &&
      state.triggerExpanded === "true" &&
      state.closeButtonFocused,
      "The product image viewer opens as a full-screen accessible region and owns one temporary history entry",
      state,
    );
  };

  const waitForRestoration = async name => {
    await page.waitForFunction(({ id, expectedY, restoration }) => {
      const node = document.getElementById(id);
      const button = document.querySelector('[data-lightbox-qa-trigger="true"]');
      return Boolean(
        node &&
        node.hidden &&
        node.getAttribute("aria-hidden") === "true" &&
        !Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer") &&
        history.scrollRestoration === restoration &&
        Math.abs(window.scrollY - expectedY) < 8 &&
        button?.getAttribute("aria-expanded") === "false" &&
        document.activeElement === button &&
        !button?.disabled
      );
    }, { id: viewerId, expectedY: expectedScrollY, restoration: originalScrollRestoration }, { timeout: 10000 });
    const state = await page.evaluate(({ id }) => {
      const node = document.getElementById(id);
      const button = document.querySelector('[data-lightbox-qa-trigger="true"]');
      return {
        hidden: node?.hidden,
        ariaHidden: node?.getAttribute("aria-hidden"),
        historyMarkerPresent: Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer"),
        scrollY: Math.round(window.scrollY),
        scrollRestoration: history.scrollRestoration,
        triggerExpanded: button?.getAttribute("aria-expanded"),
        triggerFocused: document.activeElement === button,
        imageSourceCleared: !node?.querySelector("img")?.getAttribute("src"),
      };
    }, { id: viewerId });
    verify(
      state.hidden === true &&
      state.ariaHidden === "true" &&
      state.historyMarkerPresent === false &&
      Math.abs(state.scrollY - expectedScrollY) < 8 &&
      state.scrollRestoration === originalScrollRestoration &&
      state.triggerExpanded === "false" &&
      state.triggerFocused &&
      state.imageSourceCleared,
      name + " completes history traversal, scroll, image cleanup and focus restoration",
      state,
    );
  };

  await openViewer();

  const gestureResults = await viewer.locator(".product-image-lightbox__image").evaluate(image => {
    image.setPointerCapture = () => {};
    const emit = (type, pointerId, x, y) => image.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId,
      pointerType: "touch",
      isPrimary: pointerId === 1,
      clientX: x,
      clientY: y,
    }));
    const scale = () => {
      const match = image.style.transform.match(/scale\\(([-+0-9.]+)\\)/u);
      return match ? Number(match[1]) : 1;
    };
    const tap = (id, x, y) => {
      emit("pointerdown", id, x, y);
      emit("pointerup", id, x, y);
    };
    const bounds = image.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;

    tap(1, centerX, centerY);
    tap(1, centerX, centerY);
    const doubleTapZoomIn = scale();

    tap(1, centerX, centerY);
    tap(1, centerX, centerY);
    const doubleTapZoomOut = scale();

    emit("pointerdown", 11, centerX - 30, centerY);
    emit("pointerdown", 12, centerX + 30, centerY);
    emit("pointermove", 12, centerX + 75, centerY);
    const pinchZoom = scale();
    emit("pointerup", 12, centerX + 75, centerY);
    emit("pointerup", 11, centerX - 30, centerY);

    const panStart = scale();
    emit("pointerdown", 21, centerX, centerY);
    emit("pointermove", 21, centerX + 42, centerY + 8);
    emit("pointerup", 21, centerX + 42, centerY + 8);
    const panEnd = scale();

    image.dispatchEvent(new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaY: -100,
      clientX: centerX,
      clientY: centerY,
    }));
    const wheelZoom = scale();

    return { doubleTapZoomIn, doubleTapZoomOut, pinchZoom, panStart, panEnd, wheelZoom };
  });
  verify(
    Math.abs(gestureResults.doubleTapZoomIn - 2.5) < 0.01,
    "Double tap on the product image zooms in to 2.5×",
    gestureResults,
  );
  verify(
    Math.abs(gestureResults.doubleTapZoomOut - 1) < 0.01,
    "A second double tap while zoomed restores the image to 1×",
    gestureResults,
  );
  verify(
    gestureResults.pinchZoom > 1,
    "Two-pointer pinch gesture increases the image zoom",
    gestureResults,
  );
  verify(
    gestureResults.panStart > 1 && Math.abs(gestureResults.panEnd - gestureResults.panStart) < 0.01,
    "Dragging while zoomed pans the image without changing zoom level",
    gestureResults,
  );
  verify(
    gestureResults.wheelZoom > gestureResults.panEnd,
    "Mouse wheel zoom increases the image scale on desktop",
    gestureResults,
  );
  report.measurements.gestures = gestureResults;

  await page.keyboard.press("Escape");
  await waitForRestoration("Escape closes the viewer");

  // Forward re-enters the temporary pushState item. It must consume the stale
  // marker instead of leaving a phantom image-view state in the catalog history.
  const popstatesBeforeForward = await page.evaluate(() => window.__jbQaLightboxPopstateCount);
  await page.evaluate(() => history.forward());
  await page.waitForFunction(before => (
    window.__jbQaLightboxPopstateCount > before &&
    !Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer")
  ), popstatesBeforeForward, { timeout: 5000 });
  verify(
    await viewer.isHidden(),
    "Browser Forward does not reopen a viewer after its image session was closed",
    { url: page.url(), expectedUrl: currentUrl },
  );
  verify(page.url() === currentUrl, "Image viewer Forward cleanup does not change the catalog URL");

  await openViewer();
  await viewer.locator(".product-image-lightbox__close").click();
  await waitForRestoration("Close button closes the viewer");

  await openViewer();
  await page.evaluate(() => history.back());
  await waitForRestoration("Browser/Android Back closes the viewer");

  verify(report.apiMutations.length === 0, "Image viewer audit performs no API data mutations", { apiMutations: report.apiMutations });
  verify(report.externalRequests.length === 0, "Image viewer audit makes no external network requests", { externalRequests: report.externalRequests });
  verify(report.httpErrors.length === 0, "Image viewer audit has no HTTP error responses", { httpErrors: report.httpErrors });
  verify(report.failedRequests.length === 0, "Image viewer audit has no failed network requests", { failedRequests: report.failedRequests });
  verify(report.pageErrors.length === 0, "Image viewer audit has no uncaught page errors", { pageErrors: report.pageErrors });
  verify(report.consoleErrors.length === 0, "Image viewer audit has no browser console errors", { consoleErrors: report.consoleErrors });
  verify(page.url() === currentUrl, "Opening and closing the image viewer preserves the public catalog route");
  report.measurements = {
    expectedScrollY,
    originalScrollRestoration,
    viewerId,
    closeModes: ["Escape", "close button", "browser/Android Back"],
    forwardMarkerCleanup: true,
  };
  report.passed = report.failures.length === 0;
} catch (error) {
  report.failures.push({
    name: "Unexpected product image viewer audit runtime failure",
    message: error instanceof Error ? error.message : String(error),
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
