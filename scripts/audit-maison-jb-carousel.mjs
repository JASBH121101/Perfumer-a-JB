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
const targetUrl = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/maison-jb-carousel.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/maison-jb-carousel-evidence"));
if (!["http:", "https:"].includes(targetUrl.protocol) ||
    !["127.0.0.1", "localhost"].includes(targetUrl.hostname)) {
  throw new Error("MAISON JB carousel audit is restricted to the isolated localhost preview");
}

const viewports = [
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "wide-1920", width: 1920, height: 1080 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 }
];
const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];
await mkdir(dirname(outputPath), { recursive: true });
await mkdir(screenshotRoot, { recursive: true });

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      reducedMotion: "reduce"
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(String(error.message || error).slice(0, 240)));

    await page.route("**/assets/runtime-config.js*", route => route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: "window.PERFUMERIA_CONFIG = Object.freeze({ apiBaseUrl: window.location.origin + '/api/' });"
    }));

    let selectedProducts = [];
    await page.route("**/api/catalog**", async route => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname === "/api/catalog" && route.request().method() === "GET") {
        const response = await route.fetch();
        const data = await response.json();
        const available = Array.isArray(data.products) ? data.products : [];
        selectedProducts = available.slice(0, 2).map((product, index) => ({
          ...product,
          slug: String(product.slug || "qa-carousel-" + (index + 1)),
          name: String(product.name || "Fragancia QA " + (index + 1)),
          images: [{ path: "/assets/logo-jb-mark.svg", role: "primary" }],
          status: "published"
        }));
        if (selectedProducts.length !== 2) {
          throw new Error("The isolated preview must provide two synthetic published products");
        }
        data.heroProducts = selectedProducts;
        data.storefront = {
          ...(data.storefront || {}),
          heroCarousel: {
            enabled: true,
            productIds: selectedProducts.map(product => String(product.id)),
            mode: "manual",
            intervalSeconds: 8
          }
        };
        await route.fulfill({ response, json: data });
        return;
      }

      if (requestUrl.pathname.startsWith("/api/catalog/") &&
          requestUrl.pathname.endsWith("/reviews") &&
          route.request().method() === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, reviews: [] }) });
        return;
      }

      if (requestUrl.pathname.startsWith("/api/catalog/") && route.request().method() === "GET") {
        const slug = decodeURIComponent(requestUrl.pathname.slice("/api/catalog/".length));
        const product = selectedProducts.find(item => String(item.slug) === slug);
        if (product) {
          await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, product }) });
          return;
        }
      }
      await route.continue();
    });

    try {
      await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => {
        const carousel = document.querySelector("#inicio [data-hero-carousel]");
        const slide = carousel?.querySelector(".maison-hero-slide:not([hidden])");
        const image = slide?.querySelector("img");
        return Boolean(carousel && !carousel.hidden && slide && image && image.complete && image.naturalWidth > 0);
      }, null, { timeout: 20000 });

      const initial = await page.evaluate(() => {
        const hero = document.querySelector("#inicio");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const catalog = document.querySelector("#catalogo");
        const slides = [...(carousel?.querySelectorAll(".maison-hero-slide") || [])];
        const active = slides.filter(slide => !slide.hidden);
        const image = active[0]?.querySelector("img");
        const heroRect = hero?.getBoundingClientRect();
        const carouselRect = carousel?.getBoundingClientRect();
        const catalogRect = catalog?.getBoundingClientRect();
        return {
          heroVisible: Boolean(hero && hero.getClientRects().length && getComputedStyle(hero).display !== "none"),
          carouselVisible: Boolean(carousel && !carousel.hidden && carousel.getClientRects().length),
          slideCount: slides.length,
          activeSlides: active.length,
          title: active[0]?.querySelector(".maison-hero-slide__title")?.textContent?.trim() || "",
          imageLoaded: Boolean(image?.complete && image.naturalWidth > 0),
          heroHeight: heroRect?.height || 0,
          carouselHeight: carouselRect?.height || 0,
          heroBeforeCatalog: Boolean(hero && catalog && (hero.compareDocumentPosition(catalog) & Node.DOCUMENT_POSITION_FOLLOWING)),
          catalogStartsAfterHero: Boolean(heroRect && catalogRect && catalogRect.top >= heroRect.bottom - 2),
          carouselHorizontalOverflow: Boolean(carousel && carousel.scrollWidth > carousel.clientWidth + 1),
          pageHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          controlsVisible: Boolean(carousel?.querySelector("[data-hero-previous]")?.getClientRects().length &&
            carousel?.querySelector("[data-hero-next]")?.getClientRects().length),
          nextLabel: carousel?.querySelector("[data-hero-next]")?.getAttribute("aria-label") || "",
          previousLabel: carousel?.querySelector("[data-hero-previous]")?.getAttribute("aria-label") || ""
        };
      });

      const checks = {
        heroVisible: initial.heroVisible,
        carouselVisible: initial.carouselVisible,
        twoSlidesRendered: initial.slideCount === 2,
        exactlyOneSlideActive: initial.activeSlides === 1,
        firstSlideHasLoadedImage: initial.imageLoaded,
        heroPrecedesCatalog: initial.heroBeforeCatalog && initial.catalogStartsAfterHero,
        desktopOrMobileHeightFits: initial.heroHeight + 2 >= initial.carouselHeight,
        noCarouselHorizontalOverflow: !initial.carouselHorizontalOverflow,
        noPageHorizontalOverflow: !initial.pageHorizontalOverflow,
        previousAndNextControlsVisible: initial.controlsVisible,
        controlsHaveAccessibleNames: Boolean(initial.nextLabel && initial.previousLabel)
      };
      const failedChecks = Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name);
      if (failedChecks.length) throw new Error("Initial carousel state failed: " + failedChecks.join(", "));

      const beforeNext = await page.locator("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title").innerText();
      await page.locator("#inicio [data-hero-next]").click();
      await page.waitForFunction((previousTitle) => {
        const active = document.querySelector("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title");
        return Boolean(active && active.textContent.trim() !== previousTitle);
      }, beforeNext, { timeout: 5000 });
      const afterNext = await page.locator("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title").innerText();
      if (afterNext.trim() === beforeNext.trim()) throw new Error("Next control did not change the active slide");
      await page.screenshot({ path: resolve(screenshotRoot, viewport.name + "-after-next.png"), fullPage: false });

      await page.locator("#inicio [data-hero-previous]").click();
      await page.waitForFunction((expectedTitle) =>
        document.querySelector("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title")?.textContent?.trim() === expectedTitle,
        beforeNext.trim(), { timeout: 5000 });
      const dots = page.locator("#inicio [data-hero-dot]");
      if (await dots.count() !== 2) throw new Error("Expected one navigation indicator per slide");
      await dots.nth(1).click();
      await page.waitForFunction(() =>
        document.querySelector("#inicio [data-hero-dot='1']")?.getAttribute("aria-current") === "true");
      const activeCta = page.locator("#inicio .maison-hero-slide:not([hidden]) [data-hero-product]");
      const heroSlug = await activeCta.getAttribute("data-hero-product");
      const expectedDetailProduct = selectedProducts.find(product =>
        String(product.slug) === String(heroSlug) || String(product.id) === String(heroSlug));
      if (!expectedDetailProduct) throw new Error("Hero CTA did not identify a selected synthetic product");
      await activeCta.click();
      await page.waitForFunction(() => {
        const catalogue = document.querySelector("#storefront-main");
        const productPage = document.querySelector("#product-page");
        return Boolean(catalogue?.hidden && productPage && !productPage.hidden);
      }, null, { timeout: 10000 });
      // showDetail reveals the product page before its GET request and DOM render
      // finish. Wait for the exact title so the audit never races that async work.
      await page.waitForFunction(expectedName =>
        document.querySelector("#product-page-title")?.textContent?.trim() === expectedName,
        expectedDetailProduct.name,
        { timeout: 10000 }
      );
      const detailTitle = await page.locator("#product-page-title").innerText();
      if (detailTitle.trim() !== expectedDetailProduct.name) {
        throw new Error("Hero CTA opened a different product detail: " + detailTitle.trim());
      }
      if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));

      await page.screenshot({ path: resolve(screenshotRoot, viewport.name + "-product-detail.png"), fullPage: false });
      results.push({
        viewport,
        checks,
        interaction: {
          nextChangedSlide: true,
          previousRestoredSlide: true,
          indicatorsChangedSlide: true,
          productCtaOpenedDetail: true
        },
        initial
      });
    } catch (error) {
      failures.push({ viewport: viewport.name, error: String(error?.message || error).slice(0, 500), pageErrors });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const report = {
  audit: "MAISON JB hero carousel functional and responsive QA",
  mode: "isolated synthetic GET-only preview",
  target: targetUrl.origin,
  viewportCount: viewports.length,
  passed: failures.length === 0 && results.length === viewports.length,
  results,
  failures
};
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ output: outputPath, passed: report.passed, viewportCount: report.viewportCount, results: results.length, failures }, null, 2));
if (!report.passed) process.exitCode = 1;
