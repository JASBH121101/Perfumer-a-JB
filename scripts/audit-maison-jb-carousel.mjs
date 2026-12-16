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
const targetUrl = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/maison-jb-static-hero.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/maison-jb-static-hero-evidence"));
if (!["http:", "https:"].includes(targetUrl.protocol) || !["127.0.0.1", "localhost"].includes(targetUrl.hostname)) {
  throw new Error("MAISON JB static hero audit is restricted to the isolated localhost preview");
}

const viewports = [
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "wide-1920", width: 1920, height: 1080 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-short-667", width: 390, height: 667 },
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
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(String(error.message || error).slice(0, 240)));

    await page.route("**/assets/runtime-config.js*", route => route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: "window.PERFUMERIA_CONFIG = Object.freeze({ apiBaseUrl: window.location.origin + '/api/' });",
    }));
    await page.route("**/api/catalog**", async route => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname === "/api/catalog" && route.request().method() === "GET") {
        const data = {
          success: true,
          products: [],
          total: 0,
          page: 1,
          pageSize: 12,
          pages: 1,
          categories: [],
          departments: [],
          segments: [],
          productTypes: [],
          selectedProductType: "",
          classifications: [],
          selectedClassification: "",
          families: [],
          selectedFamily: "",
          collections: [],
          contacts: [],
          photosEnabled: true,
          catalogFacetVisibility: "auto",
          heroProducts: [],
          storefront: {
            template: "luxury",
            curatedCollections: [],
            heroCarousel: { enabled: false, productIds: [], mode: "manual", intervalSeconds: 8 },
            campaign: { id: "none", name: "", active: false },
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json; charset=utf-8",
          body: JSON.stringify(data),
        });
        return;
      }
      await route.continue();
    });

    try {
      await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => {
        const hero = document.querySelector("#inicio");
        const staticContent = hero?.querySelector("[data-hero-static]");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const image = staticContent?.querySelector(".hero-image-art");
        return Boolean(hero && staticContent && !staticContent.hidden &&
          carousel?.hidden && image?.complete && image.naturalWidth > 0);
      }, null, { timeout: 20000 });

      const initial = await page.evaluate(() => {
        const hero = document.querySelector("#inicio");
        const staticContent = hero?.querySelector("[data-hero-static]");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const image = staticContent?.querySelector(".hero-image-art");
        const catalog = document.querySelector("#catalogo");
        const heroRect = hero?.getBoundingClientRect();
        const imageRect = image?.getBoundingClientRect();
        const catalogRect = catalog?.getBoundingClientRect();
        const slides = [...(carousel?.querySelectorAll(".maison-hero-slide") || [])];
        return {
          heroMode: hero?.dataset.heroMode || "",
          heroVisible: Boolean(hero && hero.getClientRects().length && getComputedStyle(hero).display !== "none"),
          staticCoverVisible: Boolean(staticContent && !staticContent.hidden && staticContent.getClientRects().length),
          carouselHidden: Boolean(carousel?.hidden),
          renderedProductSlides: slides.length,
          brandImageLoaded: Boolean(image?.complete && image.naturalWidth > 0),
          brandImageSource: image?.currentSrc || image?.src || "",
          heroHeight: heroRect?.height || 0,
          imageHeight: imageRect?.height || 0,
          viewportHeight: window.innerHeight,
          viewportWidth: window.innerWidth,
          imageCentered: Boolean(heroRect && imageRect && Math.abs((heroRect.left + heroRect.width / 2) - (imageRect.left + imageRect.width / 2)) <= 18),
          imageWithinHero: Boolean(heroRect && imageRect && imageRect.left >= heroRect.left - 2 && imageRect.right <= heroRect.right + 2 && imageRect.top >= heroRect.top - 2 && imageRect.bottom <= heroRect.bottom + 2),
          heroBeforeCatalog: Boolean(hero && catalog && (hero.compareDocumentPosition(catalog) & Node.DOCUMENT_POSITION_FOLLOWING)),
          catalogStartsAfterHero: Boolean(heroRect && catalogRect && catalogRect.top >= heroRect.bottom - 2),
          pageHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          heading: hero?.querySelector("[data-brand-tagline]")?.textContent?.trim() || "",
        };
      });

      const checks = {
        heroVisible: initial.heroVisible,
        staticBrandCoverVisible: initial.staticCoverVisible,
        productCarouselRemainsHidden: initial.carouselHidden,
        noProductSlidesRendered: initial.renderedProductSlides === 0,
        brandImageLoaded: initial.brandImageLoaded,
        brandImageCentered: initial.imageCentered,
        brandImageStaysWithinHero: initial.imageWithinHero,
        mobileBrandHeroUsesCompactHeight: initial.viewportWidth > 650 || (initial.heroHeight <= initial.viewportHeight * 0.42 && initial.imageHeight <= initial.viewportHeight * 0.36),
        heroPrecedesCatalog: initial.heroBeforeCatalog && initial.catalogStartsAfterHero,
        noPageHorizontalOverflow: !initial.pageHorizontalOverflow,
        accessibleBrandHeading: initial.heading === "Tu estilo, tu esencia.",
      };
      const failedChecks = Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name);
      if (failedChecks.length) throw new Error("Static brand hero state failed: " + failedChecks.join(", "));
      if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));

      await page.screenshot({ path: resolve(screenshotRoot, viewport.name + "-static-cover.png"), fullPage: false });
      results.push({ viewport, checks, initial });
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
  audit: "MAISON JB static brand hero responsive and visual QA",
  mode: "isolated synthetic GET-only preview with product hero disabled",
  target: targetUrl.origin,
  viewportCount: viewports.length,
  passed: failures.length === 0 && results.length === viewports.length,
  results,
  failures,
};
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ output: outputPath, passed: report.passed, viewportCount: report.viewportCount, results: results.length, failures }, null, 2));
if (!report.passed) process.exitCode = 1;