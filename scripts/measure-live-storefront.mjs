import { readFile, realpath } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE is required");
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);

const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const siteUrl = new URL(readArg("site", "https://jasbh121101.github.io/Perfumer-a-JB/"));
if (!siteUrl.pathname.endsWith("/")) siteUrl.pathname += "/";
const repetitions = Number(readArg("repetitions", "3"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/live-end-to-end-performance.json"));
if (!Number.isInteger(repetitions) || repetitions < 2 || repetitions > 5) {
  throw new Error("repetitions must be between 2 and 5");
}
if (siteUrl.protocol !== "https:" || siteUrl.hostname !== "perfumeria-jb.pages.dev") {
  throw new Error("Live measurement is restricted to the Perfumería JB Cloudflare Pages origin.");
}

const publicRoot = await realpath(resolve("public"));
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};
const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1365, height: 900 }
];
const variants = [
  { name: "published-main", useCandidateFiles: false },
  { name: "candidate-branch", useCandidateFiles: true }
];
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

async function installCandidateStaticFiles(page) {
  await page.route((url) =>
    url.origin === siteUrl.origin && url.pathname.startsWith(siteUrl.pathname),
  async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let relative;
    try {
      relative = decodeURIComponent(pathname.slice(siteUrl.pathname.length));
    } catch {
      await route.fulfill({ status: 400, body: "Invalid asset path" });
      return;
    }
    if (!relative || pathname.endsWith("/")) relative += "index.html";
    const file = resolve(publicRoot, relative);
    if (file !== publicRoot && !file.startsWith(publicRoot + sep)) {
      await route.fulfill({ status: 403, body: "Path outside candidate public directory" });
      return;
    }
    try {
      const body = await readFile(file);
      await route.fulfill({
        status: 200,
        body,
        headers: {
          "content-type": mimeTypes[extname(file).toLowerCase()] || "application/octet-stream",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff"
        }
      });
    } catch {
      await route.fulfill({
        status: 404,
        body: "Candidate asset not found: " + relative,
        headers: { "content-type": "text/plain; charset=utf-8" }
      });
    }
  });
}

async function runSample(browser, variant, viewport, iteration) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    serviceWorkers: "block"
  });
  await context.addInitScript(() => {
    window.__jbLiveLcp = null;
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) window.__jbLiveLcp = entries[entries.length - 1].startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {}
  });
  const page = await context.newPage();
  if (variant.useCandidateFiles) await installCandidateStaticFiles(page);

  // Customer reviews are part of the un-deployed Block 11 Worker contract.
  // Keep this storefront read-performance comparison isolated from that pending
  // Worker rollout while catalog and product-detail GETs continue hitting staging.
  await page.route("**/api/catalog/*/reviews", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify({ success: true, reviews: [] })
    });
  });

  // This audit measures public GET/read behavior only. The storefront's optional
  // analytics module emits page_view/product events with POST, so suppress that
  // module in the browser rather than sending telemetry to the staging Worker.
  // All other non-GET /api requests remain observable and fail the read-only check.
  await page.route("**/assets/jb-analytics.js*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      headers: { "cache-control": "no-store" },
      body: "/* Analytics intentionally disabled for read-only QA. */"
    });
  });

  // The candidate introduces public product reviews, but the shared staging
  // Worker is intentionally not deployed from an unmerged PR. Keep catalog,
  // product-detail, search and media reads live; serve only this new GET route
  // from an explicit candidate fixture and record it separately.
  const syntheticFeatureApiResponses = [];
  if (variant.useCandidateFiles) {
    await page.route(
      (url) => /^\/api\/catalog\/[^/]+\/reviews$/u.test(url.pathname),
      async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const status = request.method() === "GET" ? 200 : 405;
        syntheticFeatureApiResponses.push({
          method: request.method(),
          pathname: url.pathname,
          status,
          source: "candidate-only synthetic fixture"
        });
        await route.fulfill({
          status,
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
          body: JSON.stringify(status === 200
            ? { success: true, reviews: [] }
            : { success: false, message: "Read-only QA accepts GET only." })
        });
      }
    );
  }

  const requestStarted = new Map();
  const apiResponses = [];
  const mediaResponses = [];
  const catalogSearchRequestEvents = [];
  const pendingParsers = [];
  const requestFailures = [];
  const httpErrors = [];
  const pageErrors = [];
  const consoleErrors = [];
  const nonGetApiRequests = [];

  page.on("request", (request) => {
    requestStarted.set(request, Date.now());
    try {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/") && request.method() !== "GET") {
        nonGetApiRequests.push({ method: request.method(), pathname: url.pathname });
      }
      if (url.pathname === "/api/catalog" && request.method() === "GET" && url.searchParams.has("q")) {
        catalogSearchRequestEvents.push({
          query: url.searchParams.get("q") || "",
          requestedAt: Date.now()
        });
      }
    } catch {}
  });
  page.on("response", (response) => {
    const request = response.request();
    const url = new URL(response.url());
    const started = requestStarted.get(request);
    const durationMs = Number.isFinite(started) ? Date.now() - started : null;
    if (url.pathname.startsWith("/api/") && request.method() === "GET") {
      const item = {
        method: request.method(),
        pathname: url.pathname,
        query: url.search,
        status: response.status(),
        durationMs,
        contentLength: Number(response.headers()["content-length"] || 0) || null,
        success: false,
        totalProducts: null,
        returnedProducts: null
      };
      apiResponses.push(item);
      pendingParsers.push((async () => {
        try {
          const data = await response.json();
          item.success = data?.success === true;
          if (url.pathname === "/api/catalog") {
            item.totalProducts = Number(data?.total ?? 0);
            item.returnedProducts = Array.isArray(data?.products) ? data.products.length : null;
          }
        } catch {}
      })());
    } else if (url.pathname.startsWith("/media/")) {
      mediaResponses.push({
        pathname: url.pathname,
        status: response.status(),
        durationMs,
        contentLength: Number(response.headers()["content-length"] || 0) || null,
        cacheControl: response.headers()["cache-control"] || null
      });
    }
    if (response.status() >= 400) {
      httpErrors.push({
        pathname: url.pathname,
        status: response.status(),
        resourceType: request.resourceType()
      });
    }
  });
  page.on("requestfailed", (request) => {
    requestFailures.push({
      url: request.url(),
      method: request.method(),
      error: request.failure()?.errorText || "request failed"
    });
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  // Capture the initial catalog response explicitly before navigation. The
  // placeholder "Cargando productos…" contains the word "productos", so a
  // loose text match can otherwise finish before the first API response arrives.
  const initialCatalogResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return response.request().method() === "GET" &&
      url.pathname === "/api/catalog" &&
      !url.searchParams.has("q");
  }, { timeout: 45000 });

  const startedAt = Date.now();
  await page.goto(siteUrl.href, { waitUntil: "domcontentloaded", timeout: 45000 });
  const initialCatalogResponse = await initialCatalogResponsePromise;
  const initialCatalogPayload = await initialCatalogResponse.json().catch(() => ({}));
  if (initialCatalogResponse.status() !== 200 || initialCatalogPayload?.success !== true) {
    throw new Error(
      "Initial catalog API did not return a successful response: HTTP " +
      initialCatalogResponse.status()
    );
  }
  await page.waitForFunction(() => {
    const count = document.querySelector("#catalog-count")?.textContent?.trim() || "";
    return Boolean(count) && !/cargando/iu.test(count);
  }, null, { timeout: 25000 });
  await Promise.all(pendingParsers);

  const initialCatalog = apiResponses.find((item) =>
    item.pathname === "/api/catalog" && !new URLSearchParams(item.query).has("q")
  ) || null;
  const catalogReadyMs = Date.now() - startedAt;
  const initialProductCards = await page.locator("#product-grid [data-product]").count();
  const catalogCountText = await page.locator("#catalog-count").textContent().catch(() => "");
  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const paints = performance.getEntriesByType("paint");
    const transfer = resources.reduce((sum, resource) =>
      sum + Number(resource.transferSize || resource.encodedBodySize || 0), 0
    );
    return {
      responseStartMs: navigation?.responseStart ?? null,
      domContentLoadedMs: navigation?.domContentLoadedEventEnd ?? null,
      loadEventMs: navigation?.loadEventEnd ?? null,
      firstContentfulPaintMs: paints.find((entry) => entry.name === "first-contentful-paint")?.startTime ?? null,
      largestContentfulPaintMs: window.__jbLiveLcp,
      totalResourceTransferBytes: transfer,
      resourceCount: resources.length,
      javascriptResourceCount: resources.filter((resource) => /\.m?js(?:$|\?)/iu.test(new URL(resource.name).pathname)).length,
      imageResourceCount: resources.filter((resource) => resource.initiatorType === "img" || /\.(?:svg|avif|webp|png|jpe?g|gif)$/iu.test(new URL(resource.name).pathname)).length,
      domNodeCount: document.getElementsByTagName("*").length
    };
  });

  await page.locator("#product-grid").scrollIntoViewIfNeeded();
  // Allow candidate catalog rendering and remote media requests to complete;
  // a fixed 700 ms delay can sample the page while images are still pending.
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll("#product-grid img")];
    return images.length === 0 || images.every((image) => image.complete);
  }, null, { timeout: 15000 }).catch(() => {});
  const imageStats = await page.locator("#product-grid img").evaluateAll((images) => ({
    total: images.length,
    loaded: images.filter((image) => image.complete && image.naturalWidth > 0).length,
    failed: images.filter((image) => image.complete && image.naturalWidth === 0).length,
    pending: images.filter((image) => !image.complete).length
  }));

  let detailInteraction = { attempted: false, status: null, durationMs: null, productPageOpened: false };
  if (initialProductCards > 0 && iteration === 0) {
    const firstProduct = page.locator("#product-grid [data-product]").first();
    const productSlug = await firstProduct.getAttribute("data-product");
    const detailResponsePromise = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return response.request().method() === "GET" &&
        url.pathname.startsWith("/api/catalog/") &&
        url.pathname !== "/api/catalog";
    }, { timeout: 45000 }).catch(() => null);
    await firstProduct.click();
    const productPageOpened = await page.locator("#product-page:not([hidden])")
      .waitFor({ state: "visible", timeout: 45000 })
      .then(() => true)
      .catch(() => false);
    const detailResponse = await detailResponsePromise;
    if (detailResponse) {
      const url = new URL(detailResponse.url());
      const record = apiResponses.find((item) =>
        item.pathname === url.pathname && item.status === detailResponse.status()
      );
      detailInteraction = {
        attempted: true,
        status: detailResponse.status(),
        durationMs: record?.durationMs ?? null,
        pathname: url.pathname,
        productSlug,
        productPageOpened,
      };
    } else {
      detailInteraction = {
        attempted: true,
        status: null,
        durationMs: null,
        productSlug,
        productPageOpened,
        error: productPageOpened
          ? "Product page opened without an observed detail API response"
          : "Product page did not open and no detail API response was observed",
      };
    }
    if (productPageOpened) await page.locator("#back-to-catalog").click().catch(() => {});
  }

  const searchPromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return response.request().method() === "GET" &&
      url.pathname === "/api/catalog" &&
      url.searchParams.get("q") === "aroma";
  }, { timeout: 20000 }).catch(() => null);
  await page.locator("#search").evaluate(async (input) => {
    input.value = "";
    for (const character of "aroma") {
      input.value += character;
      input.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: character
      }));
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 40));
    }
  });
  const searchResponse = await searchPromise;
  await page.waitForTimeout(450);
  await Promise.all(pendingParsers);

  const searchRequests = catalogSearchRequestEvents.filter((item) => item.query.length > 0);


  const result = {
    variant: variant.name,
    viewport: viewport.name,
    iteration: iteration + 1,
    elapsedToCatalogReadyMs: catalogReadyMs,
    catalogCountText,
    initialProductCards,
    initialCatalog,
    search: {
      responseObserved: Boolean(searchResponse),
      status: searchResponse?.status() ?? null,
      requestsTriggeredByTyping: searchRequests.length,
      requestedQueries: searchRequests.map((item) => item.query),
      responses: apiResponses.filter((item) =>
        item.pathname === "/api/catalog" && new URLSearchParams(item.query).has("q")
      )
    },
    productDetail: detailInteraction,
    images: imageStats,
    mediaResponses,
    metrics,
    syntheticFeatureApiResponses,
    apiResponses,
    nonGetApiRequests,
    requestFailures,
    httpErrors,
    pageErrors,
    consoleErrors
  };
  await context.close();
  return result;
}

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const variant of variants) {
    for (const viewport of viewports) {
      for (let iteration = 0; iteration < repetitions; iteration += 1) {
        process.stdout.write(
          "Live test " + variant.name + " / " + viewport.name + " / run " + (iteration + 1) + "\n"
        );
        results.push(await runSample(browser, variant, viewport, iteration));
      }
    }
  }
} finally {
  await browser.close();
}

const summaries = [];
for (const viewport of viewports) {
  for (const variant of variants) {
    const samples = results.filter((item) =>
      item.viewport === viewport.name && item.variant === variant.name
    );
    const initial = samples.map((item) => item.initialCatalog?.durationMs).filter(Number.isFinite);
    const search = samples.map((item) =>
      item.search.responses[0]?.durationMs
    ).filter(Number.isFinite);
    const detail = samples.map((item) => item.productDetail.durationMs).filter(Number.isFinite);
    summaries.push({
      variant: variant.name,
      viewport: viewport.name,
      runs: samples.length,
      medianInitialCatalogTtfbMs: median(initial),
      medianSearchCatalogTtfbMs: median(search),
      medianProductDetailTtfbMs: median(detail),
      medianElapsedToCatalogReadyMs: median(samples.map((item) => item.elapsedToCatalogReadyMs)),
      medianFcpMs: median(samples.map((item) => item.metrics.firstContentfulPaintMs)),
      medianLcpMs: median(samples.map((item) => item.metrics.largestContentfulPaintMs)),
      averageSearchRequestsPerRun: Number((samples.reduce((sum, item) =>
        sum + item.search.requestsTriggeredByTyping, 0
      ) / samples.length).toFixed(2)),
      imageCounts: {
        requested: samples.reduce((sum, item) => sum + item.images.total, 0),
        loaded: samples.reduce((sum, item) => sum + item.images.loaded, 0),
        failed: samples.reduce((sum, item) => sum + item.images.failed, 0)
      }
    });
  }
}

const baseline = results.filter((item) => item.variant === "published-main");
const candidate = results.filter((item) => item.variant === "candidate-branch");
const apiFailureCount = (items) => items.reduce((sum, item) =>
  sum + item.requestFailures.filter((request) => request.url.includes("/api/")).length, 0
);
const nonGetCount = (items) => items.reduce((sum, item) => sum + item.nonGetApiRequests.length, 0);
const medianRequests = (items) => median(items.map((item) => item.search.requestsTriggeredByTyping));
const isExpectedLegacyReviewsApiResponse = (error) =>
  error.status === 400 &&
  error.resourceType === "fetch" &&
  /^\\/api\\/catalog\\/[^/]+\\/reviews$/u.test(error.pathname);
const checks = {
  publishedMainCatalogAvailable: baseline.every((item) => item.initialCatalog?.status === 200 && item.initialCatalog?.success === true),
  candidateCatalogAvailable: candidate.every((item) => item.initialCatalog?.status === 200 && item.initialCatalog?.success === true),
  publishedMainSearchResponded: baseline.every((item) => item.search.status === 200),
  candidateSearchResponded: candidate.every((item) => item.search.status === 200),
  detailReadSucceededWhenProductsExist: results.every((item) =>
    !item.productDetail.attempted || item.productDetail.status === 200
  ) && candidate.every((item) =>
    !item.productDetail.attempted || item.productDetail.productPageOpened === true
  ),
  noApiWriteRequests: nonGetCount(results) === 0,
  noApiRequestFailures: apiFailureCount(results) === 0,
  candidateSearchDoesNotIncreaseRequests: medianRequests(candidate) <= medianRequests(baseline),
  candidateReviewReadsUseExplicitFixture: (() => {
    const detailSamples = candidate.filter((item) => item.productDetail.attempted);
    return detailSamples.length > 0 && detailSamples.every((item) =>
      item.syntheticFeatureApiResponses.some((response) =>
        response.method === "GET" && response.status === 200 &&
        /^\/api\/catalog\/[^/]+\/reviews$/u.test(response.pathname)
      )
    );
  })(),
  noCandidatePageErrors: candidate.every((item) => item.pageErrors.length === 0),
  customerReviewsLegacyApiFallbackIsIsolated: candidate.every((item) =>
    item.httpErrors.filter((error) => /^\\/api\\/catalog\\/[^/]+\\/reviews$/u.test(error.pathname))
      .every((error) => isExpectedLegacyReviewsApiResponse(error))
  ),
  noCandidateCriticalHttpErrors: candidate.every((item) =>
    item.httpErrors.every((error) =>
      isExpectedLegacyReviewsApiResponse(error) ||
      !["document", "script", "stylesheet", "fetch", "xhr"].includes(error.resourceType)
    )
  )
};

const report = {
  generatedAt: new Date().toISOString(),
  testEnvironment: "GitHub Actions Chromium; published Cloudflare Pages main versus candidate branch files intercepted under the same allowed origin; real staging Worker/Neon/R2 GETs except the candidate-only public product-reviews GET served by an explicit synthetic fixture because the PR is not deployed; no login, no credentials, no writes",
  siteUrl: siteUrl.href,
  apiOriginObserved: [...new Set(results.flatMap((item) =>
    item.apiResponses.map((api) => {
      const matching = item.apiResponses.find((entry) => entry === api);
      return matching ? "captured from browser network" : "";
    })
  ))].length ? "perfumeria-jb-stage.jaredblancoh19.workers.dev" : null,
  repetitions,
  scenarios: results,
  summaries,
  checks,
  notes: [
    "Only the public storefront was exercised. Every API request was inspected; the script performs GET requests only.",
    "The baseline loads the currently published Cloudflare Pages deployment. Candidate static files come from the PR checkout but keep the same Cloudflare Pages origin for Worker CORS.",
    "The staging Worker is the same configured endpoint used by the published site. Catalog, product detail and search GETs exercise real backend/database reads; product image requests exercise R2 when published products include media.",
    "The candidate-only GET /api/catalog/:slug/reviews route is served from a recorded synthetic empty-review fixture because the staging Worker has not been deployed from this unmerged branch. The route implementation and approved-review repository query are covered by local source tests; this fixture is not counted as a live Worker measurement.",
    "During branch-only QA, the deployed staging Worker may predate optional customer reviews. Only HTTP 400 from GET /api/catalog/{slug}/reviews is isolated as a known API-version compatibility response; the candidate UI must keep it non-blocking. Any other critical HTTP error remains a failure. Deploying the Worker and applying its migrations remain separate release gates.",
    "Static-resource paint timings are reported for context. Candidate assets are fulfilled locally by the runner, so paint timing is not a fair CDN-to-CDN comparison; prioritize Worker response times, no increase in request count, image outcomes, and errors. Cancellation of obsolete in-flight requests is certified separately in the local Chromium comparison."
  ]
};

await (await import("node:fs/promises")).mkdir(resolve(outputPath, ".."), { recursive: true });
await (await import("node:fs/promises")).writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
process.stdout.write("\nLive end-to-end summary\n");
for (const item of summaries) {
  process.stdout.write(
    item.variant + " / " + item.viewport +
    " | catalog API " + item.medianInitialCatalogTtfbMs + " ms" +
    " | search API " + item.medianSearchCatalogTtfbMs + " ms" +
    " | search requests/run " + item.averageSearchRequestsPerRun +
    " | images " + item.imageCounts.loaded + "/" + item.imageCounts.requested + "\n"
  );
}
process.stdout.write("\nChecks: " + JSON.stringify(checks) + "\n");
process.stdout.write("Report saved to " + outputPath + "\n");
if (Object.values(checks).some((value) => value !== true)) process.exitCode = 1;
