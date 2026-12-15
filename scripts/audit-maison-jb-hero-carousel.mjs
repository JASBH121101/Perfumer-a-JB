import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE is required");
const { chromium: installedChromium } = await import(pathToFileURL(resolve(playwrightModule)).href);
const args = process.argv.slice(2);
const arg = (name, fallback) => args.find((item) => item.startsWith("--" + name + "="))?.slice(name.length + 3) ?? fallback;
const target = new URL(arg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const output = resolve(arg("output", ".jb-expert-qa/reports/maison-jb-hero-carousel.json"));
const screenshots = resolve(arg("screenshots", ".jb-expert-qa/reports/maison-jb-hero-carousel"));
if (!["http:", "https:"].includes(target.protocol) || !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Hero carousel certification is restricted to the isolated localhost preview");
}
const viewports = [
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1365", width: 1365, height: 900 },
  { name: "wide-1920", width: 1920, height: 1080 }
];
const browser = await installedChromium.launch({ headless: true });
const results = [];
try {
  await mkdir(dirname(output), { recursive: true });
  await mkdir(screenshots, { recursive: true });
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, serviceWorkers: "block", reducedMotion: "reduce" });
    const page = await context.newPage();
    const pageErrors = [];
    const httpErrors = [];
    const failedRequests = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => { if (response.status() >= 400 && !/\\/api\\/analytics(?:\\/|\\?|$)/u.test(response.url())) httpErrors.push({ status: response.status(), url: response.url() }); });
    page.on("requestfailed", (request) => {
      if (!/\/api\/analytics(?:\/|\?|$)/u.test(request.url())) failedRequests.push({ url: request.url(), reason: request.failure()?.errorText || "failed" });
    });
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (!["GET", "HEAD"].includes(request.method()) && !/\/api\/analytics(?:\/|\?|$)/u.test(request.url())) {
        failedRequests.push({ url: request.url(), reason: "non-read-only request blocked" });
        await route.abort("blockedbyclient");
        return;
      }
      await route.continue();
    });
    try {
      await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => {
        const carousel = document.querySelector("#inicio [data-hero-carousel]");
        return Boolean(carousel && !carousel.hidden && carousel.querySelector(".maison-hero-slide"));
      }, null, { timeout: 15000 });
      await page.waitForFunction(() => {
        const image = document.querySelector("#inicio .maison-hero-slide__image");
        return Boolean(image && image.complete && image.naturalWidth > 0);
      }, null, { timeout: 15000 });
      const initial = await page.evaluate(() => {
        const header = document.querySelector("#site-header");
        const hero = document.querySelector("#inicio");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const catalog = document.querySelector("#catalogo");
        const slide = carousel?.querySelector(".maison-hero-slide:not([hidden])");
        const image = slide?.querySelector(".maison-hero-slide__image");
        const cta = slide?.querySelector(".maison-hero-slide__cta");
        const controls = carousel?.querySelector(".maison-hero-carousel__controls");
        const heroRect = hero?.getBoundingClientRect();
        const carouselRect = carousel?.getBoundingClientRect();
        const headerRect = header?.getBoundingClientRect();
        return {
          carouselVisible: Boolean(carousel && !carousel.hidden && getComputedStyle(carousel).display !== "none"),
          activeSlideVisible: Boolean(slide && !slide.hidden && slide.getAttribute("aria-hidden") !== "true"),
          imageLoaded: Boolean(image && image.complete && image.naturalWidth > 0),
          ctaVisible: Boolean(cta && cta.getBoundingClientRect().width > 0 && cta.getBoundingClientRect().height > 0),
          controlsVisible: Boolean(controls && controls.getBoundingClientRect().width > 0),
          slideCount: carousel?.querySelectorAll(".maison-hero-slide").length || 0,
          heroTop: Math.round(heroRect?.top ?? -1),
          carouselTop: Math.round(carouselRect?.top ?? -1),
          headerBottom: Math.round(headerRect?.bottom ?? 0),
          carouselBeforeCatalog: Boolean(carousel && catalog && (carousel.compareDocumentPosition(catalog) & Node.DOCUMENT_POSITION_FOLLOWING)),
          documentOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
        };
      });
      const checks = [];
      const check = (name, passed, details = null) => checks.push({ name, passed: Boolean(passed), details });
      check("carousel-visible-in-hero", initial.carouselVisible);
      check("active-slide-visible", initial.activeSlideVisible);
      check("hero-image-loaded", initial.imageLoaded);
      check("slide-cta-visible", initial.ctaVisible);
      check("carousel-controls-visible", initial.controlsVisible);
      check("at-least-two-slides-for-navigation", initial.slideCount >= 2, { slideCount: initial.slideCount });
      check("carousel-before-catalog", initial.carouselBeforeCatalog);
      check("hero-begins-after-header", initial.heroTop >= initial.headerBottom - 2 && initial.heroTop <= initial.headerBottom + 40, { heroTop: initial.heroTop, headerBottom: initial.headerBottom });
      check("no-horizontal-document-overflow", !initial.documentOverflowX);
      const beforeName = await page.locator("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title").textContent();
      await page.locator("#inicio [data-hero-next]").click();
      await page.waitForFunction((previous) => document.querySelector("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title")?.textContent !== previous, beforeName);
      const afterNext = await page.locator("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title").textContent();
      check("next-control-changes-slide", Boolean(afterNext && afterNext !== beforeName), { beforeName, afterNext });
      await page.locator("#inicio [data-hero-previous]").click();
      const afterPrevious = await page.locator("#inicio .maison-hero-slide:not([hidden]) .maison-hero-slide__title").textContent();
      check("previous-control-restores-slide", afterPrevious === beforeName, { afterPrevious, expected: beforeName });
      const dotCount = await page.locator("#inicio [data-hero-dot]").count();
      if (dotCount > 1) {
        await page.locator("#inicio [data-hero-dot]").nth(1).click();
        const selectedDot = await page.locator("#inicio [data-hero-dot]").nth(1).getAttribute("aria-current");
        check("pagination-dot-selects-slide", selectedDot === "true");
      } else check("pagination-dot-selects-slide", false, { dotCount });
      await page.screenshot({ path: resolve(screenshots, viewport.name + ".png"), fullPage: true, animations: "disabled" });
      check("no-browser-errors", pageErrors.length === 0, pageErrors);
      check("no-http-errors", httpErrors.length === 0, httpErrors);
      check("no-failed-requests", failedRequests.length === 0, failedRequests);
      results.push({ viewport, initial, checks, passed: checks.every((item) => item.passed), pageErrors, httpErrors, failedRequests });
    } catch (error) {
      results.push({ viewport, passed: false, error: error instanceof Error ? error.message : String(error), pageErrors, httpErrors, failedRequests });
    } finally {
      await context.close();
    }
  }
  const report = {
    engine: "JB Expert QA",
    audit: "MAISON JB hero carousel functional visual contract",
    target: target.origin,
    generatedAt: new Date().toISOString(),
    mode: "isolated-synthetic-read-only",
    viewportsChecked: results.length,
    passedViewports: results.filter((item) => item.passed).length,
    failedViewports: results.filter((item) => !item.passed).length,
    passed: results.length === viewports.length && results.every((item) => item.passed),
    results
  };
  await writeFile(output, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({ output, passed: report.passed, passedViewports: report.passedViewports, failedViewports: report.failedViewports }));
  if (!report.passed) process.exitCode = 1;
} finally {
  await browser.close();
}
