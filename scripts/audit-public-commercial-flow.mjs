import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE is required");
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const target = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/public-commercial-flow.json"));
if (target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Public commercial QA is restricted to the isolated localhost preview.");
}

const category = {
  id: "qa-commercial-perfumes",
  name: "Perfumes",
  slug: "perfumes",
  isActive: true,
  sortOrder: 0,
};
const publicContacts = [
  { id: "qa-primary", label: "WhatsApp", phone: "+505 8888 7777", isPrimary: true, showPublic: true },
  { id: "qa-secondary", label: "Atención", phone: "+505 8666 5555", isPrimary: false, showPublic: true },
  { id: "qa-hidden", label: "Privado", phone: "+505 8999 0000", isPrimary: false, showPublic: false },
];
const products = [
  {
    id: "qa-commercial-amber",
    slug: "amber-night",
    sku: "QA-AMBER",
    name: "Amber Night",
    description: Array.from({ length: 24 }, () => "Fragancia sintética de prueba con información descriptiva extensa para comprobar que la posición de desplazamiento de la ficha se conserva al usar Atrás y Adelante.").join(" "),
    status: "published",
    isFeatured: true,
    sortOrder: 0,
    productType: "perfume",
    categoryName: "Perfumes",
    catalogCategoryId: category.id,
    availability: "available",
    maxOrderQuantity: 3,
    prices: [{ amount: 800, currency: "NIO" }],
    images: [],
    attributes: {
      classification: "Inspiración",
      inspiredBy: "Amber Oud Gold Edition",
      inspiredBrand: "Orientica",
      concentration: "EDP",
      volumeMl: 100,
      audience: "Unisex",
      olfactoryFamily: "Ambarada",
      topNotes: "Bergamota y cítricos",
      heartNotes: "Rosa y jazmín",
      baseNotes: "Ámbar y vainilla",
    },
    tags: ["QA", "Unisex"],
  },
  {
    id: "qa-commercial-yara",
    slug: "yara-candy",
    sku: "QA-YARA",
    name: "Yara Candy",
    description: "Fragancia sintética bajo pedido para certificación comercial.",
    status: "published",
    isFeatured: false,
    sortOrder: 1,
    productType: "perfume",
    categoryName: "Perfumes",
    catalogCategoryId: category.id,
    availability: "on_order",
    maxOrderQuantity: 20,
    prices: [{ amount: 750, currency: "NIO" }],
    images: [],
    attributes: {
      classification: "Inspiración",
      inspiredBy: "Yara Candy",
      inspiredBrand: "Lattafa",
      concentration: "EDP",
      volumeMl: 100,
      audience: "Femenino",
      olfactoryFamily: "Dulce",
      topNotes: "Frutas",
      heartNotes: "Flores",
      baseNotes: "Vainilla",
    },
    tags: ["QA"],
  },
  {
    id: "qa-commercial-sold-out",
    slug: "sold-out-fragrance",
    sku: "QA-OUT",
    name: "Fragancia Agotada",
    description: "Fixture agotado para validar el bloqueo del pedido.",
    status: "published",
    isFeatured: false,
    sortOrder: 2,
    productType: "perfume",
    categoryName: "Perfumes",
    catalogCategoryId: category.id,
    availability: "out_of_stock",
    maxOrderQuantity: 0,
    prices: [{ amount: 700, currency: "NIO" }],
    images: [],
    attributes: {
      classification: "Inspiración",
      inspiredBy: "Referencia de prueba",
      inspiredBrand: "JB QA",
      concentration: "EDT",
      volumeMl: 100,
      audience: "Unisex",
      olfactoryFamily: "Amaderada",
    },
    tags: ["QA"],
  },
];

const orderSubmissionRequests = [];

const reports = {
  schemaVersion: 1,
  target: target.origin + target.pathname,
  generatedAt: new Date().toISOString(),
  environment: "Playwright Chromium + isolated local preview + synthetic API fixtures",
  passed: false,
  checks: [],
  measurements: {},
  apiRequests: [],
  apiMutations: [],
  syntheticReviewRequests: [],
  syntheticReviewResponses: [],
  pageErrors: [],
  consoleErrors: [],
  failures: [],
};

const check = (name, details = {}) => reports.checks.push({ name, passed: true, ...details });
const verify = (condition, name, details = {}) => {
  if (!condition) {
    const error = new Error(name);
    reports.failures.push({ name, details });
    throw error;
  }
  check(name, details);
};
const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": target.origin,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Accept, Content-Type",
  "access-control-allow-credentials": "true",
  "vary": "Origin",
};
const listResponse = (page) => ({
  success: true,
  page,
  pages: 2,
  total: products.length,
  products: page === 1 ? products.slice(0, 2) : products.slice(2),
  categories: [category],
  segments: [{ id: "perfumes", label: "Perfumes", count: products.length }],
  collections: [],
  contacts: publicContacts,
  storefront: {},
  photosEnabled: true,
});
const detailResponse = (slug) => {
  const product = products.find((item) => item.slug === slug);
  if (!product) return null;
  return {
    success: true,
    product: {
      ...product,
      contacts: publicContacts,
    },
  };
};

let browser;
let page;
let auditPhase = "startup";
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await context.grantPermissions(["geolocation"], { origin: target.origin });
  await context.setGeolocation({ latitude: 12.1328, longitude: -86.2504, accuracy: 35 });
  await context.route("https://wa.me/**", route => route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    body: "<title>WhatsApp QA handoff</title>",
  }));
  await context.route("**/assets/qa-modal-photo.svg", route => route.fulfill({
    status: 200,
    contentType: "image/svg+xml; charset=utf-8",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="#30242A"/><circle cx="32" cy="32" r="18" fill="#D4AF37"/></svg>',
  }));
  page = await context.newPage();
  page.on("pageerror", (error) => reports.pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") reports.consoleErrors.push(message.text());
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname.startsWith("/api/catalog/") && url.pathname.endsWith("/reviews")) {
      reports.syntheticReviewRequests.push({ method: request.method(), pathname: url.pathname });
    }
    if (url.pathname.startsWith("/api/")) {
      reports.apiRequests.push({ method: request.method(), pathname: url.pathname, query: url.search });
      if (request.method() !== "GET") {
        reports.apiMutations.push({ method: request.method(), pathname: url.pathname });
      }
    }
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.request().method() === "GET" && url.pathname.startsWith("/api/catalog/") && url.pathname.endsWith("/reviews")) {
      reports.syntheticReviewResponses.push({ method: response.request().method(), pathname: url.pathname, status: response.status() });
    }
  });

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname === "/api/analytics/events") {
      await route.fulfill({ status: 202, headers: jsonHeaders, body: JSON.stringify({ success: true, recorded: false, synthetic: true }) });
      return;
    }
    if (request.method() === "POST" && url.pathname === "/api/public/orders") {
      const payload = request.postDataJSON();
      orderSubmissionRequests.push(payload);
      await route.fulfill({
        status: 201,
        headers: jsonHeaders,
        body: JSON.stringify({
          success: true,
          order: {
            id: "qa-order-id-0001",
            reference: "JB-QA-ORDER-0001",
            status: "received",
            currencyCode: payload.currencyCode,
            totalMinor: 155000,
            createdAt: "2026-12-08T21:00:00.000Z",
            items: [
              { productId: "qa-commercial-amber", productName: "Amber Night", quantity: 3, currencyCode: "NIO", minorUnit: 2, unitPriceMinor: 80000, lineTotalMinor: 240000 },
              { productId: "qa-commercial-yara", productName: "Yara Candy", quantity: 1, currencyCode: "NIO", minorUnit: 2, unitPriceMinor: 75000, lineTotalMinor: 75000 },
            ],
          },
        }),
      });
      return;
    }
    if (request.method() !== "GET") {
      await route.fulfill({
        status: 405,
        headers: jsonHeaders,
        body: JSON.stringify({ success: false, message: "Only synthetic analytics capture is permitted during this audit." }),
      });
      return;
    }
    const publicReviewsMatch = url.pathname.match(/^\/api\/catalog\/([^/]+)\/reviews$/u);
    if (publicReviewsMatch) {
      const slug = decodeURIComponent(publicReviewsMatch[1]);
      const product = products.find((item) => item.slug === slug);
      await route.fulfill({
        status: product ? 200 : 404,
        headers: jsonHeaders,
        body: JSON.stringify(product
          ? { success: true, reviews: [] }
          : { success: false, error: "product_not_found" }),
      });
      return;
    }
    if (url.pathname === "/api/catalog") {
      const pageNumber = Math.max(1, Number(url.searchParams.get("page") || 1));
      await route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify(listResponse(pageNumber)),
      });
      return;
    }
    const reviewsPrefix = "/api/catalog/";
    const reviewsSuffix = "/reviews";
    const reviewSlugPath = url.pathname.startsWith(reviewsPrefix) && url.pathname.endsWith(reviewsSuffix)
      ? url.pathname.slice(reviewsPrefix.length, -reviewsSuffix.length)
      : "";
    if (reviewSlugPath && !reviewSlugPath.includes("/")) {
      let reviewSlug = "";
      try {
        reviewSlug = decodeURIComponent(reviewSlugPath);
      } catch {
        reviewSlug = "";
      }
      const reviewProduct = detailResponse(reviewSlug)?.product || null;
      await route.fulfill({
        status: reviewProduct ? 200 : 404,
        headers: jsonHeaders,
        body: JSON.stringify(reviewProduct
          ? { success: true, reviews: [] }
          : { success: false, error: "product_not_found" }),
      });
      return;
    }
    if (url.pathname.startsWith("/api/catalog/")) {
      const slug = decodeURIComponent(url.pathname.slice("/api/catalog/".length));
      const payload = detailResponse(slug);
      await route.fulfill({
        status: payload ? 200 : 404,
        headers: jsonHeaders,
        body: JSON.stringify(payload || { success: false, error: "product_not_found" }),
      });
      return;
    }
    await route.fulfill({
      status: 404,
      headers: jsonHeaders,
      body: JSON.stringify({ success: false, error: "route_not_in_commercial_fixture" }),
    });
  });

  await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => /3 productos/u.test(document.querySelector("#catalog-count")?.textContent || ""), null, { timeout: 20000 });
  const initialCards = await page.locator("#product-grid [data-product]").count();
  verify(initialCards === 2, "Public catalog renders the first synthetic page", { cards: initialCards });
  verify((await page.locator("#catalog-count").innerText()).includes("3 productos"), "Public catalog shows the complete synthetic result count");

  const waitForCatalogRoute = (expected) => page.waitForResponse((response) => {
    const url = new URL(response.url());
    if (url.pathname !== "/api/catalog" || response.request().method() !== "GET") return false;
    for (const [key, value] of Object.entries(expected)) {
      if (value === null ? url.searchParams.has(key) : url.searchParams.get(key) !== String(value)) return false;
    }
    return true;
  }, { timeout: 10000 });

  const searchInput = page.locator("#search");
  const firstSearchResponse = waitForCatalogRoute({ q: "ambar" });
  await searchInput.fill("ambar");
  await firstSearchResponse;
  verify(new URL(page.url()).searchParams.get("q") === "ambar", "Confirmed search query is written to the shareable URL");

  const secondSearchResponse = waitForCatalogRoute({ q: "santal" });
  await searchInput.fill("santal");
  await secondSearchResponse;
  verify(new URL(page.url()).searchParams.get("q") === "santal", "A new confirmed search creates a separate history entry");

  await page.goBack();
  await page.waitForFunction(() =>
    new URL(location.href).searchParams.get("q") === "ambar" &&
    document.querySelector("#search")?.value === "ambar",
    null,
    { timeout: 10000 },
  );
  verify(await searchInput.inputValue() === "ambar", "Browser Back restores the previous search input and result route");

  await page.goBack();
  await page.waitForFunction(() =>
    !new URL(location.href).searchParams.has("q") &&
    document.querySelector("#search")?.value === "",
    null,
    { timeout: 10000 },
  );
  verify(await searchInput.inputValue() === "", "Browser Back restores the original unfiltered catalog");

  await page.goForward();
  await page.waitForFunction(() =>
    new URL(location.href).searchParams.get("q") === "ambar" &&
    document.querySelector("#search")?.value === "ambar",
    null,
    { timeout: 10000 },
  );
  verify(await searchInput.inputValue() === "ambar", "Browser Forward restores the confirmed search");

  await page.evaluate(() => {
    document.querySelector("#storefront-main").style.minHeight = "2400px";
    window.scrollTo({ top: 620, behavior: "auto" });
  });
  await page.waitForFunction(() => Number(window.history.state?.jbCatalogScrollY) >= 600, null, { timeout: 5000 });
  const preservedCatalogScrollY = await page.evaluate(() => Math.round(window.scrollY));
  verify(preservedCatalogScrollY >= 600, "Modal audit begins from a meaningful catalog scroll position", { preservedCatalogScrollY });

  const verifyModalBackgroundLock = async (dialogSelector, name, dialogIndex = null) => {
    const dialogLocator = page.locator(dialogSelector);
    const targetDialog = Number.isInteger(dialogIndex) ? dialogLocator.nth(dialogIndex) : dialogLocator;
    const locked = await targetDialog.evaluate(dialog => ({
      bodyPosition: document.body.style.position,
      bodyTop: document.body.style.top,
      bodyOverflow: document.body.style.overflow,
      rootOverflow: document.documentElement.style.overflow,
      dialogOpen: dialog.open,
    }));
    verify(
      locked.dialogOpen &&
      locked.bodyPosition === "fixed" &&
      locked.bodyTop === "-" + preservedCatalogScrollY + "px" &&
      locked.bodyOverflow === "hidden" &&
      locked.rootOverflow === "hidden",
      name + " locks the catalog at its original scroll position",
      locked,
    );
    await page.mouse.move(1, 1);
    await page.mouse.wheel(0, 800);
    const afterBackgroundWheel = await page.evaluate(() => ({
      bodyPosition: document.body.style.position,
      bodyTop: document.body.style.top,
      rootOverflow: document.documentElement.style.overflow,
    }));
    verify(
      afterBackgroundWheel.bodyPosition === "fixed" &&
      afterBackgroundWheel.bodyTop === "-" + preservedCatalogScrollY + "px" &&
      afterBackgroundWheel.rootOverflow === "hidden",
      name + " prevents background wheel/touch scroll chaining",
      afterBackgroundWheel,
    );
  };

  const verifyModalInternalScroll = async (dialogSelector, scrollSelector, name) => {
    const result = await page.locator(dialogSelector).evaluate((dialog, selector) => {
      const scroller = selector === ":dialog" ? dialog : dialog.querySelector(selector);
      if (!scroller) return null;
      const spacer = document.createElement("div");
      spacer.dataset.modalQaSpacer = "true";
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.height = "1000px";
      spacer.style.pointerEvents = "none";
      scroller.append(spacer);
      scroller.scrollTop = 360;
      return {
        scrollTop: scroller.scrollTop,
        overflowY: getComputedStyle(scroller).overflowY,
        overscrollBehaviorY: getComputedStyle(scroller).overscrollBehaviorY,
        touchAction: getComputedStyle(scroller).touchAction,
      };
    }, scrollSelector);
    verify(
      Boolean(result && result.scrollTop >= 300 && ["auto", "scroll"].includes(result.overflowY) &&
        result.overscrollBehaviorY === "contain" && result.touchAction === "pan-y"),
      name + " keeps content scrollable inside the modal with touch containment",
      result || {},
    );
    await page.locator(dialogSelector).evaluate((dialog, selector) => {
      const scroller = selector === ":dialog" ? dialog : dialog.querySelector(selector);
      scroller?.querySelector("[data-modal-qa-spacer]")?.remove();
      if (scroller) scroller.scrollTop = 0;
    }, scrollSelector);
  };

  const verifyModalScrollRestored = async (dialogSelector, name, dialogIndex = null) => {
    try {
      await page.waitForFunction(({ selector, index, expectedY }) => {
        const dialogs = document.querySelectorAll(selector);
        const dialog = Number.isInteger(index) ? dialogs[index] : document.querySelector(selector);
        return Boolean(dialog && !dialog.open &&
          document.body.style.position !== "fixed" &&
          Math.abs(window.scrollY - expectedY) < 8);
      }, { selector: dialogSelector, index: dialogIndex, expectedY: preservedCatalogScrollY }, { timeout: 5000 });
    } catch (error) {
      // Pass expectedY explicitly: page.evaluate runs in Chromium and cannot read Node closures.
      const state = await page.evaluate(({ selector, index, expectedY }) => {
        const dialogs = document.querySelectorAll(selector);
        const dialog = Number.isInteger(index) ? dialogs[index] : document.querySelector(selector);
        return {
          dialogExists: Boolean(dialog),
          dialogOpen: Boolean(dialog?.open),
          bodyPosition: document.body.style.position,
          bodyTop: document.body.style.top,
          bodyOverflow: document.body.style.overflow,
          rootOverflow: document.documentElement.style.overflow,
          windowScrollY: Math.round(window.scrollY),
          expectedScrollY: expectedY,
        };
      }, { selector: dialogSelector, index: dialogIndex, expectedY: preservedCatalogScrollY });
      throw new Error(name + " did not restore the catalog background: " +
        (error instanceof Error ? error.message : String(error)) + "; state=" + JSON.stringify(state));
    }
    const restoredScrollY = await page.evaluate(() => Math.round(window.scrollY));
    verify(
      Math.abs(restoredScrollY - preservedCatalogScrollY) < 8,
      name + " restores the exact catalog scroll position after closing",
      { expectedScrollY: preservedCatalogScrollY, restoredScrollY },
    );
  };

  const verifyProductImageViewerScrollRestored = async (
    viewerSelector,
    name,
    viewerIndex = null,
    expectedScrollY = preservedCatalogScrollY,
    expectedScrollRestoration = null,
  ) => {
    try {
      await page.waitForFunction(({ selector, index, expectedY, expectedScrollRestoration }) => {
        const viewers = document.querySelectorAll(selector);
        const viewer = Number.isInteger(index) ? viewers[index] : document.querySelector(selector);
        return Boolean(
          viewer &&
          viewer.hidden &&
          viewer.getAttribute("aria-hidden") === "true" &&
          !Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer") &&
          (expectedScrollRestoration === null || history.scrollRestoration === expectedScrollRestoration) &&
          document.body.style.position !== "fixed" &&
          Math.abs(window.scrollY - expectedY) < 8
        );
      }, {
        selector: viewerSelector,
        index: viewerIndex,
        expectedY: expectedScrollY,
        expectedScrollRestoration,
      }, { timeout: 5000 });
    } catch (error) {
      const state = await page.evaluate(({ selector, index, expectedY, expectedScrollRestoration }) => {
        const viewers = document.querySelectorAll(selector);
        const viewer = Number.isInteger(index) ? viewers[index] : document.querySelector(selector);
        return {
          viewerExists: Boolean(viewer),
          viewerHidden: Boolean(viewer?.hidden),
          ariaHidden: viewer?.getAttribute("aria-hidden") ?? null,
          imageViewerHistoryEntryPresent: Object.prototype.hasOwnProperty.call(history.state || {}, "jbImageViewer"),
          scrollRestoration: history.scrollRestoration,
          expectedScrollRestoration,
          bodyPosition: document.body.style.position,
          windowScrollY: Math.round(window.scrollY),
          expectedScrollY: expectedY,
        };
      }, {
        selector: viewerSelector,
        index: viewerIndex,
        expectedY: expectedScrollY,
        expectedScrollRestoration,
      });
      throw new Error(name + " did not complete history and catalog scroll restoration: " +
        (error instanceof Error ? error.message : String(error)) + "; state=" + JSON.stringify(state));
    }
    const restoredScrollY = await page.evaluate(() => Math.round(window.scrollY));
    verify(
      Math.abs(restoredScrollY - expectedScrollY) < 8,
      name + " restores the catalog scroll position after closing",
      { expectedScrollY, restoredScrollY },
    );
  };

  auditPhase = "customer-account-modal-escape";
  const accountOpen = page.locator(".customer-account-open");
  auditPhase = "customer-account-modal-backdrop";
  await accountOpen.evaluate(button => button.click());
  await page.locator("#customer-account-dialog[open]").waitFor({ state: "visible", timeout: 5000 });
  await verifyModalBackgroundLock("#customer-account-dialog", "Customer account modal");
  await verifyModalInternalScroll("#customer-account-dialog", ".customer-account-shell", "Customer account modal");
  await page.locator('[data-account-tab="register"]').click();
  verify(
    await page.locator('[data-account-form="register"]').isVisible(),
    "Create-account tab remains usable inside the locked customer modal",
  );
  await page.keyboard.press("Escape");
  await verifyModalScrollRestored("#customer-account-dialog", "Customer account Escape close");

  // A Playwright pointer click scrolls an off-screen header trigger into view before
  // opening the modal. Use the same non-scrolling activation as the Escape case so
  // this assertion isolates backdrop-close restoration, not locator auto-scrolling.
  await accountOpen.evaluate(button => button.click());
  await page.locator("#customer-account-dialog[open]").waitFor({ state: "visible", timeout: 5000 });
  await page.mouse.click(1, 1);
  await page.locator("#customer-account-dialog").waitFor({ state: "hidden", timeout: 5000 });
  await verifyModalScrollRestored("#customer-account-dialog", "Customer account backdrop close");

  auditPhase = "order-inline-view-open-close";
  await page.locator("#open-order-dialog").evaluate(button => button.click());
  const inlineOrderView = page.locator("#order-dialog");
  await inlineOrderView.waitFor({ state: "visible", timeout: 5000 });
  const openedOrderViewState = await inlineOrderView.evaluate(view => ({
    tagName: view.tagName.toLowerCase(),
    role: view.getAttribute("role"),
    ariaHidden: view.getAttribute("aria-hidden"),
    hidden: view.hidden,
    openerExpanded: document.querySelector("#open-order-dialog")?.getAttribute("aria-expanded"),
    hasNativeDialogOpenState: view instanceof HTMLDialogElement ? view.open : null,
  }));
  verify(
    openedOrderViewState.tagName === "section" &&
    openedOrderViewState.role === "region" &&
    openedOrderViewState.ariaHidden === "false" &&
    openedOrderViewState.hidden === false &&
    openedOrderViewState.openerExpanded === "true" &&
    openedOrderViewState.hasNativeDialogOpenState === null,
    "Order/cart opens as the accessible integrated inline view, not as a blocking modal",
    openedOrderViewState,
  );
  await page.locator("#close-order-dialog").click();
  await inlineOrderView.waitFor({ state: "hidden", timeout: 5000 });
  const closedOrderViewState = await inlineOrderView.evaluate(view => ({
    ariaHidden: view.getAttribute("aria-hidden"),
    hidden: view.hidden,
    openerExpanded: document.querySelector("#open-order-dialog")?.getAttribute("aria-expanded"),
  }));
  verify(
    closedOrderViewState.ariaHidden === "true" &&
    closedOrderViewState.hidden === true &&
    closedOrderViewState.openerExpanded === "false",
    "Closing the integrated order view restores its hidden and expanded accessibility states",
    closedOrderViewState,
  );

  // The advisor is an integrated <section>, not a native <dialog>.
  // Verify the fixed trigger is genuinely visible, then activate its real click
  // handler without Playwright auto-scrolling an off-screen pointer target.
  auditPhase = "advisor-open";
  const advisorFab = page.locator("#advisor-fab");
  const advisorFabState = await advisorFab.evaluate(button => {
    const rect = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    return {
      position: style.position,
      display: style.display,
      visibility: style.visibility,
      opacity: Number(style.opacity),
      ariaHidden: button.getAttribute("aria-hidden"),
      tabIndex: button.tabIndex,
      obstructed: button.dataset.obstructed === "true",
      disabled: button.disabled,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      insideViewport: rect.width > 0 && rect.height > 0 &&
        rect.left >= 0 && rect.top >= 0 &&
        rect.right <= innerWidth && rect.bottom <= innerHeight,
    };
  });
  const advisorFabSafeState = advisorFabState.obstructed
    ? advisorFabState.visibility === "hidden" &&
      advisorFabState.opacity === 0 &&
      advisorFabState.ariaHidden === "true" &&
      advisorFabState.tabIndex === -1
    : advisorFabState.visibility === "visible" &&
      advisorFabState.opacity > 0 &&
      advisorFabState.ariaHidden !== "true" &&
      advisorFabState.tabIndex === 0;
  verify(
    advisorFabState.position === "fixed" &&
    advisorFabState.display !== "none" &&
    advisorFabSafeState &&
    advisorFabState.disabled === false &&
    advisorFabState.width >= 44 &&
    advisorFabState.height >= 44 &&
    advisorFabState.insideViewport,
    "Fragrance advisor trigger stays fixed and touch-sized, and is hidden accessibly only when it would obstruct a catalogue control",
    advisorFabState,
  );
  // Other inline views earlier in this audit can legitimately change the scroll.
  // Record the actual position at the moment the advisor is opened.
  const advisorOpenScrollY = await page.evaluate(() => Math.round(window.scrollY));
  await advisorFab.evaluate(button => button.click());
  const inlineAdvisorView = page.locator("#advisor-dialog");
  await inlineAdvisorView.waitFor({ state: "visible", timeout: 5000 });
  const openedAdvisorViewState = await inlineAdvisorView.evaluate(view => ({
    tagName: view.tagName.toLowerCase(),
    role: view.getAttribute("role"),
    ariaHidden: view.getAttribute("aria-hidden"),
    hidden: view.hidden,
    openerExpanded: document.querySelector("#advisor-fab")?.getAttribute("aria-expanded"),
    hasNativeDialogOpenState: view instanceof HTMLDialogElement ? view.open : null,
    messageHasFocus: document.activeElement?.id === "advisor-message",
  }));
  verify(
    openedAdvisorViewState.tagName === "section" &&
    openedAdvisorViewState.role === "region" &&
    openedAdvisorViewState.ariaHidden === "false" &&
    openedAdvisorViewState.hidden === false &&
    openedAdvisorViewState.openerExpanded === "true" &&
    openedAdvisorViewState.hasNativeDialogOpenState === null &&
    openedAdvisorViewState.messageHasFocus,
    "Fragrance advisor opens as an accessible integrated inline view and moves focus to its message field",
    openedAdvisorViewState,
  );
  auditPhase = "advisor-close-scroll-restore";
  await page.locator("#close-advisor-dialog").click();
  await inlineAdvisorView.waitFor({ state: "hidden", timeout: 5000 });
  await page.waitForFunction(expectedScrollY =>
    Math.abs(window.scrollY - expectedScrollY) < 8,
  advisorOpenScrollY, { timeout: 5000 });
  // The advisor trigger can be deliberately hidden when it would cover another
  // control. Wait for either the trigger or the accessible catalog-heading fallback.
  auditPhase = "advisor-focus-restore";
  const focusSettled = await page.waitForFunction(() => {
    const trigger = document.querySelector("#advisor-fab");
    const fallback = document.querySelector("[data-brand-catalog-title]");
    return Boolean(document.activeElement === trigger || document.activeElement === fallback);
  }, null, { timeout: 5000 }).then(() => true).catch(() => false);
  const closedAdvisorViewState = await inlineAdvisorView.evaluate(view => {
    const trigger = document.querySelector("#advisor-fab");
    const fallback = document.querySelector("[data-brand-catalog-title]");
    const style = trigger ? getComputedStyle(trigger) : null;
    const triggerAvailable = Boolean(trigger &&
      !trigger.disabled &&
      trigger.getAttribute("aria-hidden") !== "true" &&
      trigger.dataset.obstructed !== "true" &&
      trigger.tabIndex >= 0 &&
      style?.display !== "none" &&
      style?.visibility === "visible");
    return {
      ariaHidden: view.getAttribute("aria-hidden"),
      hidden: view.hidden,
      openerExpanded: trigger?.getAttribute("aria-expanded"),
      focusRestored: document.activeElement === trigger,
      fallbackFocused: document.activeElement === fallback,
      triggerAvailable,
      triggerObstructed: trigger?.dataset.obstructed === "true",
      triggerAriaHidden: trigger?.getAttribute("aria-hidden"),
      triggerTabIndex: trigger?.tabIndex,
      triggerVisibility: style?.visibility ?? null,
      restoredScrollY: Math.round(window.scrollY),
    };
  });
  const focusReturnedSafely = closedAdvisorViewState.focusRestored ||
    (closedAdvisorViewState.fallbackFocused && !closedAdvisorViewState.triggerAvailable);
  verify(
    closedAdvisorViewState.ariaHidden === "true" &&
    closedAdvisorViewState.hidden === true &&
    closedAdvisorViewState.openerExpanded === "false" &&
    focusSettled &&
    focusReturnedSafely &&
    Math.abs(closedAdvisorViewState.restoredScrollY - advisorOpenScrollY) < 8,
    "Closing the integrated fragrance advisor restores its actual opening scroll and returns focus to the usable trigger or accessible catalog fallback",
    { ...closedAdvisorViewState, expectedScrollY: advisorOpenScrollY, focusSettled, focusReturnedSafely },
  );

  auditPhase = "product-image-viewer-open";
  const productImageViewerOpenState = await page.evaluate(() => ({
    scrollY: Math.round(window.scrollY),
    scrollRestoration: history.scrollRestoration,
  }));
  const productImageViewerOpenScrollY = productImageViewerOpenState.scrollY;
  await page.evaluate(() => {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.dataset.imagePreview = "/assets/qa-modal-photo.svg";
    trigger.dataset.imageAlt = "Imagen sintética para auditar el visor";
    trigger.dataset.modalQaTrigger = "true";
    document.querySelector("#product-grid")?.append(trigger);
    trigger.click();
  });
  // The catalog viewer is an accessible full-screen region, not a native <dialog>.
  // It is initialized before the product-detail viewer, so it is the first instance.
  const productGridImageViewer = page.locator('.product-image-lightbox[role="region"]').nth(0);
  await productGridImageViewer.waitFor({ state: "visible", timeout: 5000 });
  const productImageViewerState = await productGridImageViewer.evaluate(viewer => {
    const bounds = viewer.getBoundingClientRect();
    return {
      hidden: viewer.hidden,
      role: viewer.getAttribute("role"),
      ariaHidden: viewer.getAttribute("aria-hidden"),
      position: getComputedStyle(viewer).position,
      bounds: {
        left: Math.round(bounds.left),
        top: Math.round(bounds.top),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
      },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  });
  verify(
    !productImageViewerState.hidden &&
      productImageViewerState.role === "region" &&
      productImageViewerState.ariaHidden === "false" &&
      productImageViewerState.position === "fixed" &&
      productImageViewerState.bounds.left <= 2 &&
      productImageViewerState.bounds.top <= 2 &&
      productImageViewerState.bounds.width >= productImageViewerState.viewport.width - 2 &&
      productImageViewerState.bounds.height >= productImageViewerState.viewport.height - 2,
    "Catalog image viewer opens as an accessible full-screen region",
    productImageViewerState,
  );
  auditPhase = "product-image-viewer-escape-close";
  await page.keyboard.press("Escape");
  await productGridImageViewer.waitFor({ state: "hidden", timeout: 5000 });
  auditPhase = "product-image-viewer-scroll-restore";
  await verifyProductImageViewerScrollRestored(
    '.product-image-lightbox[role="region"]',
    "Product image viewer Escape close",
    0,
    productImageViewerOpenScrollY,
    productImageViewerOpenState.scrollRestoration,
  );
  const productImageViewerReturnFocus = await page.evaluate(() => {
    const trigger = document.querySelector('[data-modal-qa-trigger="true"]');
    return Boolean(trigger && document.activeElement === trigger && trigger.getAttribute("aria-expanded") === "false");
  });
  verify(
    productImageViewerReturnFocus,
    "Product image viewer restores focus to its original catalogue trigger after history and scroll settle",
    { productImageViewerReturnFocus },
  );
  await page.locator('[data-modal-qa-trigger="true"]').evaluate(button => button.remove());
  reports.measurements.productImageViewerScrollRestored = true;

  await page.evaluate(() => document.querySelector('#product-grid [data-product="amber-night"]')?.click());
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible", timeout: 15000 });
  const productScrollCapacity = await page.locator("#product-page").evaluate(element =>
    element.scrollHeight - element.clientHeight,
  );
  verify(
    productScrollCapacity >= 520,
    "Synthetic product detail has enough natural content to exercise scroll restoration",
    { productScrollCapacity },
  );
  await page.locator("#product-page").evaluate(element => { element.scrollTop = 520; });
  await page.waitForFunction(() => Number(window.history.state?.jbProductScrollY) >= 500, null, { timeout: 5000 });
  const catalogScrollBeforeDetail = await page.evaluate(() => window.scrollY);
  const detailBounds = await page.locator("#product-page").boundingBox();
  await page.evaluate(() => { document.querySelector("#product-page").scrollTop = 0; });
  await page.mouse.move(detailBounds.x + 120, detailBounds.y + 180);
  await page.mouse.wheel(0, -900);
  const catalogScrollAtDetailTop = await page.evaluate(() => window.scrollY);
  verify(
    Math.abs(catalogScrollAtDetailTop - catalogScrollBeforeDetail) < 2,
    "Overscroll at the top of product detail does not move the catalog behind it",
    { catalogScrollBeforeDetail, catalogScrollAtDetailTop },
  );
  await page.evaluate(() => {
    const detailPage = document.querySelector("#product-page");
    detailPage.scrollTop = detailPage.scrollHeight;
  });
  await page.mouse.wheel(0, 900);
  const catalogScrollAtDetailBottom = await page.evaluate(() => window.scrollY);
  verify(
    Math.abs(catalogScrollAtDetailBottom - catalogScrollBeforeDetail) < 2,
    "Overscroll at the bottom of product detail does not move the catalog behind it",
    { catalogScrollBeforeDetail, catalogScrollAtDetailBottom },
  );

  await page.evaluate(() => { document.querySelector("#product-page").scrollTop = 520; });
  await page.waitForFunction(() =>
    Math.abs(Number(window.history.state?.jbProductScrollY) - 520) < 15,
    null,
    { timeout: 5000 },
  );
  const savedProductScrollBeforeBack = await page.evaluate(() => window.history.state?.jbProductScrollY ?? null);
  verify(
    Math.abs(Number(savedProductScrollBeforeBack) - 520) < 15,
    "Product-detail scroll persistence stores the latest settled position before Back",
    { savedProductScrollBeforeBack },
  );
  await page.goBack();
  await page.locator("#product-page").waitFor({ state: "hidden", timeout: 10000 });
  await page.waitForFunction(() => Math.abs(window.scrollY - 620) < 12, null, { timeout: 5000 });
  verify(
    Math.abs(await page.evaluate(() => window.scrollY) - 620) < 12,
    "Browser Back restores the catalog scroll position",
  );
  await page.goForward();
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible", timeout: 15000 });
  await page.waitForFunction(() => {
    const detail = document.querySelector("#product-page");
    return Boolean(detail && Math.abs(detail.scrollTop - 520) < 15);
  }, null, { timeout: 10000 });
  const restoredProductScrollState = await page.locator("#product-page").evaluate(element => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    historyScrollY: window.history.state?.jbProductScrollY ?? null,
    restoration: element.dataset.historyScrollRestoration,
  }));
  verify(
    Math.abs(restoredProductScrollState.scrollTop - 520) < 15,
    "Browser Forward restores the product-detail scroll position",
    restoredProductScrollState,
  );
  await page.locator("#back-to-catalog").click();
  await page.locator("#product-page").waitFor({ state: "hidden", timeout: 10000 });
  verify(
    Math.abs(await page.evaluate(() => window.scrollY) - 620) < 12,
    "Closing product detail returns to the preserved catalog position",
  );

  await page.locator('#product-grid [data-product="amber-night"]').click();
  await page.locator("#product-page:not([hidden]) #add-product-to-order").waitFor({ state: "visible" });
  verify((await page.locator("#add-product-to-order").innerText()).includes("Añadir al pedido"), "Available product detail exposes the order action");
  await page.locator("#add-product-to-order").click();
  await page.locator("#order-dialog:not([hidden])").waitFor({ state: "visible" });
  verify((await page.locator("#open-order-dialog").innerText()).includes("(1)"), "Adding the first product opens the cart with one item");

  await page.locator("#close-order-dialog").click();
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible" });
  verify(
    (await page.locator("#product-page-title").innerText()).trim() === "Amber Night",
    "Closing the order dialog returns the customer to the same product detail",
  );
  await page.locator("#back-to-catalog").click();
  await page.locator("#product-page").waitFor({ state: "hidden" });
  await page.locator('#product-grid [data-product="yara-candy"]').click();
  await page.waitForFunction(() =>
    document.querySelector("#product-page-title")?.textContent?.trim() === "Yara Candy" &&
    document.querySelector("#product-detail .product-detail-availability")?.getAttribute("data-availability") === "on-order",
    null,
    { timeout: 15000 },
  );
  await page.locator("#product-page:not([hidden]) #add-product-to-order").waitFor({ state: "visible" });
  const onOrderDetailText = await page.locator("#product-detail").innerText();
  const onOrderAvailabilityBadge = page.locator("#product-detail .product-detail-availability");
  const onOrderAvailability = await onOrderAvailabilityBadge.getAttribute("data-availability").catch(() => null);
  const onOrderAvailabilityLabel = await onOrderAvailabilityBadge.innerText().catch(() => "");
  verify(
    onOrderAvailability === "on-order" && onOrderAvailabilityLabel.includes("Bajo pedido") && onOrderDetailText.includes("Bajo pedido"),
    "On-order availability is shown in product detail",
    {
      detailText: onOrderDetailText,
      availabilityAttribute: onOrderAvailability,
      availabilityLabel: onOrderAvailabilityLabel,
    },
  );
  await page.locator("#add-product-to-order").click();
  await page.locator("#order-dialog:not([hidden])").waitFor({ state: "visible" });
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible" });
  verify(
    (await page.locator("#product-page-title").innerText()).trim() === "Yara Candy",
    "Adding an on-order product keeps the same product detail mounted behind the cart",
  );
  const itemCountAfterAdd = await page.locator(".order-cart-row").count();
  verify(itemCountAfterAdd === 2, "Available and on-order products coexist in one cart", { itemCount: itemCountAfterAdd });

  const amberQuantity = page.locator('input[data-order-quantity="amber-night"]');
  verify(await amberQuantity.getAttribute("max") === "3", "Cart quantity control uses the latest public inventory cap");
  await amberQuantity.fill("4");
  await amberQuantity.press("Tab");
  await page.waitForFunction(() =>
    document.querySelector('input[data-order-quantity="amber-night"]')?.value === "1",
    null,
    { timeout: 5000 },
  );
  verify(
    (await amberQuantity.inputValue()) === "1" &&
    (await page.locator("#catalog-commercial-status").innerText()).includes("hasta 3"),
    "Cart rejects a quantity above real stock and restores the previous valid amount",
  );
  await amberQuantity.fill("3");
  await amberQuantity.press("Tab");
  await page.locator('#order-customer-form [name="name"]').fill("Jared QA");
  await page.locator('#order-customer-form [name="phone"]').fill("+505 8888 7777");
  await page.locator('#order-customer-form [name="address"]').fill("Granada centro, frente al parque");
  await page.locator('#order-customer-form [name="paymentMethod"]').selectOption("transfer");
  verify(await page.locator('#order-customer-form [name="paymentMethod"]').inputValue() === "transfer", "Online checkout requires an explicit transfer or cash-on-delivery preference");
  await page.locator("#use-order-gps").click();
  await page.waitForFunction(() => document.querySelector("#order-gps-status")?.textContent.includes("Ubicación GPS lista"), null, { timeout: 10000 });
  verify((await page.locator('#order-customer-form [name="address"]').inputValue()).includes("Granada centro"), "Manual address remains available when GPS is shared");
  const whatsappPopupPromise = page.waitForEvent("popup");
  await page.locator("#send-order-whatsapp").click();
  const whatsappPage = await whatsappPopupPromise;
  await whatsappPage.waitForURL(url => url.hostname === "wa.me", { timeout: 15000 });
  const whatsappUrl = new URL(whatsappPage.url());
  const whatsappMessage = whatsappUrl.searchParams.get("text") || "";
  verify(whatsappUrl.hostname === "wa.me" && whatsappUrl.pathname === "/50588887777", "Persisted order opens only the primary public WhatsApp contact", {
    hostname: whatsappUrl.hostname,
    recipient: whatsappUrl.pathname.slice(1),
  });
  verify(whatsappMessage.includes("Amber Night × 3") && whatsappMessage.includes("Yara Candy × 1"), "WhatsApp request includes the selected products and adjusted quantities", {
    message: whatsappMessage,
    amberQuantity: "3",
  });
  verify(whatsappMessage.includes("Referencia: JB-QA-ORDER-0001") && whatsappMessage.includes("Cliente: Jared QA"), "WhatsApp message carries the persisted request reference and customer name");
  verify(whatsappMessage.includes("Forma de pago preferida: Transferencia"), "WhatsApp request includes the selected transfer preference without marking it as paid");
  verify(whatsappMessage.includes("Bajo pedido") && whatsappMessage.includes("no confirma una compra ni un pago"), "WhatsApp request preserves availability and the non-binding order disclaimer");
  verify(!whatsappMessage.includes("50586665555") && !whatsappMessage.includes("50589990000"), "WhatsApp request does not leak secondary or private contact numbers");
  verify(!whatsappMessage.includes("12.132800") && !whatsappMessage.includes("GPS:"), "WhatsApp handoff does not expose customer GPS coordinates");
  verify(!whatsappMessage.includes("purchaseCost") && !whatsappMessage.includes("stockQuantity"), "WhatsApp request excludes internal purchase and stock fields");
  verify(orderSubmissionRequests.length === 1, "Cart submission persists exactly one public order request", { count: orderSubmissionRequests.length });
  const submittedOrder = orderSubmissionRequests[0] || {};
  verify(
    submittedOrder.customer?.name === "Jared QA" &&
    submittedOrder.customer?.phone === "+505 8888 7777" &&
    submittedOrder.customer?.address?.includes("Granada centro") &&
    submittedOrder.customer?.address?.includes("GPS: 12.132800, -86.250400") &&
    submittedOrder.currencyCode === "NIO" &&
    submittedOrder.paymentMethod === "transfer" &&
    submittedOrder.items?.some(item => item.productId === "qa-commercial-amber" && item.quantity === 3) &&
    submittedOrder.items?.some(item => item.productId === "qa-commercial-yara" && item.quantity === 1) &&
    typeof submittedOrder.idempotencyKey === "string" && submittedOrder.idempotencyKey.length >= 16,
    "Persisted public request contains validated contact data, product IDs, quantities, currency and an idempotency key",
  );
  verify(await page.locator(".order-cart-row").count() === 0, "A persisted order clears the submitted cart");
  reports.measurements.whatsappMessageLength = whatsappMessage.length;
  reports.measurements.cartCountAfterAdd = itemCountAfterAdd;
  reports.measurements.orderSubmissionCount = orderSubmissionRequests.length;

  await whatsappPage.close();
  await page.locator("#close-order-dialog").click();
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible" });
  await page.locator("#back-to-catalog").click();
  await page.locator("#product-page").waitFor({ state: "hidden" });
  await page.locator('#product-grid [data-product="amber-night"]').click();
  await page.locator("#product-page:not([hidden]) #add-product-to-order").waitFor({ state: "visible" });
  await page.locator("#add-product-to-order").click();
  await page.locator("#close-order-dialog").click();
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible" });
  await page.locator("#back-to-catalog").click();
  await page.locator("#product-page").waitFor({ state: "hidden" });
  await page.locator('#product-grid [data-product="yara-candy"]').click();
  await page.locator("#product-page:not([hidden]) #add-product-to-order").waitFor({ state: "visible" });
  await page.locator("#add-product-to-order").click();
  await page.locator('[data-remove-order-item="yara-candy"]').click();
  verify(await page.locator(".order-cart-row").count() === 1, "Removing one product preserves the remaining cart item");
  await page.locator("#clear-order-cart").click();
  verify(await page.locator(".order-cart-row").count() === 0, "Clear cart resets the local customer order");
  verify(await page.locator("#send-order-whatsapp").isHidden(), "Empty cart hides the WhatsApp submit action");
  await page.locator("#close-order-dialog").click();
  await page.locator("#product-page:not([hidden]) #product-page-title").waitFor({ state: "visible" });
  await page.locator("#back-to-catalog").click();
  await page.locator("#product-page").waitFor({ state: "hidden" });
  await page.locator("#storefront-main").waitFor({ state: "visible" });

  const paginationStateBeforeNext = await page.evaluate(() => ({
    pageLabel: document.querySelector("#page-label")?.textContent?.trim() || "",
    nextDisabled: Boolean(document.querySelector("#next-page")?.disabled),
    catalogCount: document.querySelector("#catalog-count")?.textContent?.trim() || "",
    query: new URL(location.href).searchParams.get("q") || "",
    pageParam: new URL(location.href).searchParams.get("page") || "1",
    visibleProductSlugs: [...document.querySelectorAll("#product-grid [data-product]")].map(node => node.getAttribute("data-product")),
    historyPage: window.history.state?.jbCatalogPage ?? null,
  }));
  verify(
    !paginationStateBeforeNext.nextDisabled && paginationStateBeforeNext.pageLabel === "Página 1 de 2",
    "Second catalog page is available after closing the order dialog",
    paginationStateBeforeNext,
  );
  const orderViewVisibleBeforePagination = await page.locator("#order-dialog").evaluate(view => !view.hidden);
  verify(
    orderViewVisibleBeforePagination === false,
    "Integrated order view is fully closed before continuing the catalog flow",
    { orderViewVisible: orderViewVisibleBeforePagination },
  );
  const pageTwoResponsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === "GET" &&
      url.pathname === "/api/catalog" &&
      url.searchParams.get("page") === "2";
  }, { timeout: 10000 }).catch(() => null);
  // The dedicated catalog-navigation audit exercises the real pointer click.
  // Trigger this same button's click event to isolate the later commercial
  // scenario from native dialog/backdrop pointer hit-testing.
  await page.locator("#next-page").evaluate(button => button.click());
  const pageTwoResponse = await pageTwoResponsePromise;
  verify(
    Boolean(pageTwoResponse && pageTwoResponse.status() === 200),
    "Next-page control requests the second synthetic catalog page",
    { responseStatus: pageTwoResponse?.status() ?? null, paginationStateBeforeNext },
  );
  await page.waitForFunction(() => document.querySelectorAll('#product-grid [data-product="sold-out-fragrance"]').length === 1, null, { timeout: 15000 });
  await page.locator('#product-grid [data-product="sold-out-fragrance"]').click();
  await page.waitForFunction(() =>
    document.querySelector("#product-page-title")?.textContent?.trim() === "Fragancia Agotada" &&
    document.querySelector("#product-detail .product-detail-availability")?.getAttribute("data-availability") === "out-of-stock",
    null,
    { timeout: 15000 },
  );
  await page.locator("#product-page:not([hidden]) #add-product-to-order").waitFor({ state: "visible" });
  verify(await page.locator("#add-product-to-order").isDisabled(), "Out-of-stock product cannot be added to the customer order");
  verify((await page.locator("#product-detail").innerText()).includes("Agotado"), "Out-of-stock status remains visible in product detail");
  await page.locator("#back-to-catalog").click();

  const publicPdfButtonCount = await page.locator("#catalog-pdf-download").count();
  verify(publicPdfButtonCount === 0, "Public storefront does not expose PDF generation", { buttonCount: publicPdfButtonCount });

  const commercialModuleResponse = await page.request.get(new URL("/assets/catalog-commercial-ui.mjs", target).href);
  const commercialModuleSource = commercialModuleResponse.ok() ? await commercialModuleResponse.text() : "";
  verify(
    commercialModuleResponse.ok() && !/openPublicCatalogPdf|catalog-pdf\\.js/u.test(commercialModuleSource),
    "Public commercial module does not contain or load the PDF generator",
    { status: commercialModuleResponse.status() },
  );

  const adminResponse = await page.request.get(new URL("/admin/", target).href);
  const adminMarkup = adminResponse.ok() ? await adminResponse.text() : "";
  verify(
    adminResponse.ok() && adminMarkup.includes('id="preview-pdf"') && adminMarkup.includes('id="export-pdf"'),
    "PDF preview and generation controls remain available in Admin",
    { status: adminResponse.status() },
  );
  reports.measurements.publicPdfButtonCount = publicPdfButtonCount;
  reports.measurements.adminPdfControlsAvailable = adminResponse.ok() &&
    adminMarkup.includes('id="preview-pdf"') && adminMarkup.includes('id="export-pdf"');

  const analyticsCaptureRequests = reports.apiRequests.filter((item) => item.method === "POST" && item.pathname === "/api/analytics/events");
  const publicOrderRequests = reports.apiRequests.filter((item) => item.method === "POST" && item.pathname === "/api/public/orders");
  const unexpectedApiMutations = reports.apiMutations.filter((item) =>
    !((item.method === "POST" && item.pathname === "/api/analytics/events") ||
      (item.method === "POST" && item.pathname === "/api/public/orders"))
  );
  verify(reports.apiRequests.every((item) => item.method === "GET" ||
    (item.method === "POST" && ["/api/analytics/events", "/api/public/orders"].includes(item.pathname))),
    "Public commercial flow uses GET for catalogue data and only analytics and persisted-order POST endpoints",
    { analyticsCaptureRequests: analyticsCaptureRequests.length, publicOrderRequests: publicOrderRequests.length, apiRequests: reports.apiRequests.length });
  verify(publicOrderRequests.length === 1 && orderSubmissionRequests.length === 1, "Persisted public request is recorded exactly once before WhatsApp handoff");
  verify(unexpectedApiMutations.length === 0, "No unexpected public API writes occur during the commercial flow", { unexpectedApiMutations });
  verify(analyticsCaptureRequests.length > 0, "Public navigation emits first-party analytics events", { analyticsCaptureRequests: analyticsCaptureRequests.length });
  verify(
    reports.syntheticReviewRequests.length > 0 &&
      reports.syntheticReviewResponses.length === reports.syntheticReviewRequests.length &&
      reports.syntheticReviewResponses.every((item) => item.method === "GET" && item.status === 200),
    "Public product reviews use the explicit empty synthetic GET fixture",
    { requests: reports.syntheticReviewRequests, responses: reports.syntheticReviewResponses },
  );
  verify(reports.apiRequests.some((item) => item.pathname === "/api/catalog/amber-night"), "Product detail uses the public catalog detail endpoint");
  verify(reports.apiRequests.some((item) => item.pathname === "/api/catalog" && item.query.includes("page=2")), "Catalog pagination requests the second synthetic catalog page");
  verify(reports.pageErrors.length === 0, "Public commercial flow has no uncaught browser page errors", { pageErrors: reports.pageErrors });
  verify(reports.consoleErrors.length === 0, "Public commercial flow has no browser console errors", { consoleErrors: reports.consoleErrors });
  reports.measurements.apiRequestCount = reports.apiRequests.length;
  reports.passed = reports.failures.length === 0;
  await context.close();
} catch (error) {
  if (!reports.failures.length) {
    let diagnostics = null;
    try {
      diagnostics = await page?.evaluate(() => ({
        scrollY: Math.round(window.scrollY),
        activeElement: document.activeElement?.id || document.activeElement?.tagName || null,
        advisor: (() => {
          const view = document.querySelector("#advisor-dialog");
          const trigger = document.querySelector("#advisor-fab");
          return {
            hidden: view?.hidden ?? null,
            ariaHidden: view?.getAttribute("aria-hidden") ?? null,
            expanded: trigger?.getAttribute("aria-expanded") ?? null,
          };
        })(),
        productViewers: [...document.querySelectorAll(".product-image-lightbox[role='region']")].map(view => ({
          id: view.id,
          hidden: view.hidden,
          ariaHidden: view.getAttribute("aria-hidden"),
        })),
        historyScrollRestoration: history.scrollRestoration,
        bodyPosition: document.body.style.position,
      }));
    } catch {}
    reports.failures.push({
      name: "Unexpected commercial audit runtime failure",
      phase: auditPhase,
      message: error instanceof Error ? error.message : String(error),
      diagnostics,
    });
  }
} finally {
  await browser?.close().catch(() => {});
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(reports, null, 2) + "\n");
  process.stdout.write(JSON.stringify({
    passed: reports.passed,
    checks: reports.checks.length,
    failures: reports.failures,
    output: outputPath,
  }, null, 2) + "\n");
}
if (!reports.passed) process.exitCode = 1;
