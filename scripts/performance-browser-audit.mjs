import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createRequire } from "node:module";

const enginePackage = join(process.env.RUNNER_TEMP || "", "jb-expert-qa", "package.json");
const require = createRequire(enginePackage);
const { chromium } = require("playwright");

const baseUrl = process.env.PERFORMANCE_BASE_URL || "http://127.0.0.1:4173";
const useLiveCatalogApi = process.env.PERFORMANCE_USE_LIVE_CATALOG_API === "true";
const outputDir = process.env.PERFORMANCE_REPORT_DIR || ".jb-expert-qa/reports/performance";
const viewports = [
  { name: "mobile-360", width: 360, height: 800, isMobile: true },
  { name: "mobile-390", width: 390, height: 844, isMobile: true },
  { name: "tablet-768", width: 768, height: 1024, isMobile: false },
  { name: "desktop-1365", width: 1365, height: 900, isMobile: false },
];

const products = Array.from({ length: 8 }, (_, index) => ({
  id: "qa-product-" + index,
  slug: "fragancia-qa-" + index,
  name: ["Aroma de muestra", "Fragancia de prueba", "Colección JB", "Esencia QA"][index % 4] + " " + (index + 1),
  categoryName: index % 2 ? "Amaderadas" : "Frescas",
  productType: "perfume",
  description: "Producto de prueba para la auditoría de rendimiento visual.",
  status: "published",
  isFeatured: index === 0,
  attributes: { brand: "Perfumería JB", classification: "Inspiración", volumeMl: 100 },
  prices: { NIO: 650 + index * 25 },
  images: [],
}));

const categories = [
  { id: "qa-category-fresh", slug: "frescas", name: "Frescas", isActive: true, sortOrder: 1 },
  { id: "qa-category-woody", slug: "amaderadas", name: "Amaderadas", isActive: true, sortOrder: 2 },
];
const contacts = [{
  id: "qa-contact", label: "Consultas", phone: "50588888888",
  isPrimary: true, showPublic: true, url: "https://wa.me/50588888888",
}];
const bootstrapData = {
  products,
  categories,
  currencies: [{ code: "NIO", name: "Córdoba nicaragüense" }],
  settings: {},
  contacts,
};

function mockApiPayload(url) {
  const path = new URL(url).pathname;
  if (path.endsWith("/api/auth/me")) return { user: { id: "qa-owner", username: "visual-qa", displayName: "Auditoría visual" } };
  if (path.endsWith("/api/admin/bootstrap-data")) return bootstrapData;
  if (path.endsWith("/api/admin/sales/summary")) return { summary: [] };
  if (path.endsWith("/api/admin/sales")) return { sales: [] };
  if (path.endsWith("/api/catalog")) {
    return { products, categories, segments: [{ id: "perfumes", label: "Perfumes", count: products.length }], contacts, pages: 1, page: 1, total: products.length };
  }
  if (path.endsWith("/api/auth/setup-status")) return { setupRequired: false };
  return {};
}

const browser = await chromium.launch({ headless: true });
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  fixture: "Deterministic API responses intercepted in Chromium; no login credentials or backend writes",
  viewports: [],
};

try {
  await mkdir(outputDir, { recursive: true });
  for (const target of [
    { name: "storefront", path: "/" },
    { name: "admin-dashboard", path: "/admin/" },
  ]) {
    for (const viewport of viewports) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: viewport.isMobile,
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const consoleErrors = [];
      const pageErrors = [];
      const failedRequests = [];
      const apiRequests = [];
      const resourceRequests = [];

      page.on("request", request => resourceRequests.push(request.url()));
      page.on("console", message => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      page.on("pageerror", error => pageErrors.push(error.message));
      page.on("requestfailed", request => failedRequests.push({
        url: request.url(),
        error: request.failure()?.errorText || "request-failed",
      }));

      await page.addInitScript(() => {
        window.__jbPerformance = { lcp: 0, cls: 0, longTasks: 0 };
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) window.__jbPerformance.lcp = entry.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
        } catch {}
        try {
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) window.__jbPerformance.cls += entry.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {}
        try {
          new PerformanceObserver(list => {
            window.__jbPerformance.longTasks += list.getEntries().length;
          }).observe({ type: "longtask", buffered: true });
        } catch {}
        if (location.pathname.includes("/admin/") || location.pathname.endsWith("/admin")) {
          sessionStorage.setItem("jb_session_token", "local-visual-audit-only");
        }
      });

      await page.route("**/api/**", async route => {
        const url = route.request().url();
        apiRequests.push(url);
        const pathname = new URL(url).pathname;
        // Optional read-only live catalog check. Admin endpoints remain mocked.
        if (useLiveCatalogApi && target.name === "storefront" &&
            (pathname.endsWith("/api/catalog") || pathname.includes("/api/catalog/"))) {
          await route.continue();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json; charset=utf-8",
          headers: { "cache-control": "no-store" },
          body: JSON.stringify(mockApiPayload(url)),
        });
      });

      const startedAt = Date.now();
      const url = new URL(target.path.replace(/^\//u, ""), baseUrl.endsWith("/") ? baseUrl : baseUrl + "/").href;
      await page.goto(url, { waitUntil: "load", timeout: 45000 });

      if (target.name === "storefront") {
        await page.waitForFunction(() => {
          const count = document.querySelector("#catalog-count")?.textContent || "";
          return !count.includes("Cargando") && count.length > 0;
        }, { timeout: 10000 }).catch(() => {});
      } else {
        await page.waitForSelector("#dashboard:not([hidden])", { timeout: 10000 }).catch(() => {});
      }
      await page.waitForTimeout(350);

      const metrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource");
        const paints = performance.getEntriesByType("paint");
        const images = [...document.images];
        return {
          domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd || 0),
          loadEventMs: Math.round(navigation?.loadEventEnd || 0),
          responseStartMs: Math.round(navigation?.responseStart || 0),
          firstContentfulPaintMs: Math.round(paints.find(entry => entry.name === "first-contentful-paint")?.startTime || 0),
          largestContentfulPaintMs: Math.round(window.__jbPerformance?.lcp || 0),
          cumulativeLayoutShift: Number((window.__jbPerformance?.cls || 0).toFixed(4)),
          longTaskCount: window.__jbPerformance?.longTasks || 0,
          resourceCount: resources.length,
          resourceTransferBytes: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0),
          resourceEncodedBytes: resources.reduce((sum, item) => sum + (item.encodedBodySize || 0), 0),
          images: images.length,
          imagesLoaded: images.filter(image => image.complete && image.naturalWidth > 0).length,
          imageTransferBytes: resources.filter(item => /\.(?:avif|webp|jpe?g|png)(?:[?#]|$)/iu.test(item.name))
            .reduce((sum, item) => sum + (item.transferSize || 0), 0),
          catalogApiDurationsMs: resources.filter(item => /\/api\/catalog(?:\?|$)/u.test(item.name))
            .map(item => Math.round(item.duration)),
          horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          documentHeight: document.documentElement.scrollHeight,
          adminDashboardVisible: Boolean(document.querySelector("#dashboard") && !document.querySelector("#dashboard").hidden),
          adminLoginVisible: Boolean(document.querySelector("#login-panel") && !document.querySelector("#login-panel").hidden),
          catalogProductCards: document.querySelectorAll("#product-grid .product-card").length,
        };
      });

      const screenshot = join(outputDir, target.name + "-" + viewport.name + ".png");
      await page.screenshot({ path: screenshot, fullPage: true, animations: "disabled" });

      let interactionMetrics = {};
      if (target.name === "storefront") {
        const beforeSearch = apiRequests.length;
        await page.locator("#search").pressSequentially("aroma", { delay: 25 });
        await page.waitForTimeout(450);
        interactionMetrics.rapidTypingCatalogRequests = apiRequests.length - beforeSearch;
      } else {
        interactionMetrics.pdfModuleRequestedAtStartup = resourceRequests.some(url => url.includes("/catalog-pdf.js"));
        interactionMetrics.imageOptimizerRequestedAtStartup = resourceRequests.some(url => url.includes("/product-image-optimizer.js"));
        const beforeSales = apiRequests.length;
        await page.locator("#admin-nav-sales").click();
        await page.waitForTimeout(180);
        interactionMetrics.salesApiRequestsOnFirstOpen = apiRequests.length - beforeSales;
        const beforePdfModule = resourceRequests.filter(url => url.includes("/catalog-pdf.js")).length;
        await page.locator("#admin-nav-pdf").click();
        await page.locator("#preview-pdf").click();
        await page.waitForTimeout(350);
        interactionMetrics.pdfModuleRequestsAfterOpen = resourceRequests.filter(url => url.includes("/catalog-pdf.js")).length - beforePdfModule;
      }

      report.viewports.push({
        page: target.name,
        viewport: viewport.name,
        width: viewport.width,
        height: viewport.height,
        elapsedWallMs: Date.now() - startedAt,
        apiRequestCount: apiRequests.length,
        ...metrics,
        ...interactionMetrics,
        consoleErrors,
        pageErrors,
        failedRequests,
        screenshot,
      });
      await context.close();
    }
  }
  const reportPath = join(outputDir, "performance-browser-audit.json");
  await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n");
  const summary = report.viewports.map(item => ({
    page: item.page,
    viewport: item.viewport,
    domContentLoadedMs: item.domContentLoadedMs,
    loadEventMs: item.loadEventMs,
    fcpMs: item.firstContentfulPaintMs,
    lcpMs: item.largestContentfulPaintMs,
    resourceCount: item.resourceCount,
    transferBytes: item.resourceTransferBytes,
    apiRequestCount: item.apiRequestCount,
    rapidTypingCatalogRequests: item.rapidTypingCatalogRequests ?? null,
    salesApiRequestsOnFirstOpen: item.salesApiRequestsOnFirstOpen ?? null,
    pdfModuleRequestedAtStartup: item.pdfModuleRequestedAtStartup ?? null,
    imageOptimizerRequestedAtStartup: item.imageOptimizerRequestedAtStartup ?? null,
    pdfModuleRequestsAfterOpen: item.pdfModuleRequestsAfterOpen ?? null,
    horizontalOverflow: item.horizontalOverflow,
    consoleErrors: item.consoleErrors.length,
    pageErrors: item.pageErrors.length,
  }));
  console.log("PERFUMERIA_JB_CHROMIUM_SUMMARY=" + JSON.stringify(summary));
  console.log("PERFUMERIA_JB_CHROMIUM_REPORT=" + reportPath);
} finally {
  await browser.close();
}
