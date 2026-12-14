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
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/maison-jb-hero-centering.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/maison-jb-hero-evidence"));
const expectedStylesheet = "styles.css?v=20261210-maison-jb-cache-fix-v3";
const expectedMobileHeroStylesheet = "maison-jb-phase4-mobile-storefront.css?v=20261214-mobile-brand-actions-cards-reflection-v4";

if (!["http:", "https:"].includes(targetUrl.protocol)) {
  throw new Error("Target URL must use HTTP or HTTPS");
}
if (!["127.0.0.1", "localhost"].includes(targetUrl.hostname)) {
  throw new Error("MAISON JB hero audit is restricted to the isolated local preview");
}

const viewports = [
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1024", width: 1024, height: 900 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1920", width: 1920, height: 1080 },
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

    try {
      await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => {
        const image = document.querySelector(".hero.hero-image.hero-brand .hero-image-art");
        return Boolean(image && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0);
      }, null, { timeout: 20000 });

      const metrics = await page.evaluate(() => {
        const hero = document.querySelector(".hero.hero-image.hero-brand");
        const image = hero?.querySelector(".hero-image-art");
        if (!hero || !image) throw new Error("MAISON JB brand hero or master logo is missing");

        const heroRect = hero.getBoundingClientRect();
        const imageRect = image.getBoundingClientRect();
        const heroStyle = getComputedStyle(hero);
        const imageStyle = getComputedStyle(image);
        const stylesheetLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
          .map((link) => link.href);
        const stylesheet = stylesheetLinks
          .find((href) => new URL(href).pathname.endsWith("/assets/styles.css")) || null;
        const mobileHeroStylesheet = stylesheetLinks
          .find((href) => new URL(href).pathname.endsWith("/assets/maison-jb-phase4-mobile-storefront.css")) || null;
        const round = (value) => Number(value.toFixed(2));

        return {
          viewport: { width: window.innerWidth, height: window.innerHeight },
          hero: {
            left: round(heroRect.left),
            right: round(heroRect.right),
            width: round(heroRect.width),
            height: round(heroRect.height),
            centerX: round(heroRect.left + heroRect.width / 2),
            display: heroStyle.display,
            gridTemplateColumns: heroStyle.gridTemplateColumns.trim().split(/\s+/u).filter(Boolean),
            placeItems: heroStyle.placeItems
          },
          image: {
            left: round(imageRect.left),
            right: round(imageRect.right),
            width: round(imageRect.width),
            height: round(imageRect.height),
            centerX: round(imageRect.left + imageRect.width / 2),
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            objectFit: imageStyle.objectFit,
            src: image.currentSrc
          },
          centerDeltaPx: round(Math.abs((heroRect.left + heroRect.width / 2) - (imageRect.left + imageRect.width / 2))),
          viewportCenterDeltaPx: round(Math.abs((heroRect.left + heroRect.width / 2) - window.innerWidth / 2)),
          viewportWidthDeltaPx: round(Math.abs(heroRect.width - window.innerWidth)),
          leftOverflowPx: round(Math.max(0, heroRect.left - imageRect.left)),
          rightOverflowPx: round(Math.max(0, imageRect.right - heroRect.right)),
          verticalOverflowPx: round(Math.max(0, imageRect.bottom - heroRect.bottom)),
          imageAspectRatioDelta: round(Math.abs((imageRect.width / imageRect.height) - (image.naturalWidth / image.naturalHeight))),
          stylesheet,
          mobileHeroStylesheet
        };
      });

      const checks = {
        imageLoaded: metrics.image.naturalWidth > 0 && metrics.image.naturalHeight > 0,
        centeredWithinTolerance: metrics.centerDeltaPx <= 1.5,
        heroCenteredInViewport: metrics.viewportCenterDeltaPx <= 1.5 && metrics.viewportWidthDeltaPx <= 1.5,
        noHorizontalOverflow: metrics.leftOverflowPx <= 1 && metrics.rightOverflowPx <= 1,
        containSizing: metrics.image.objectFit === "contain",
        compactDesktopHero: viewport.width <= 650 || (metrics.hero.height <= 620.5 && metrics.image.width <= 820.5),
        refreshedStylesheet: Boolean(metrics.stylesheet && metrics.stylesheet.includes(expectedStylesheet)),
        refreshedMobileHeroStylesheet: viewport.width > 650 || Boolean(
          metrics.mobileHeroStylesheet && metrics.mobileHeroStylesheet.includes(expectedMobileHeroStylesheet)
        ),
        mobileLogoNotVerticallyClipped: viewport.width > 650 || metrics.verticalOverflowPx <= 1,
        mobileLogoNaturalAspectRatio: viewport.width > 650 || metrics.imageAspectRatioDelta <= 0.02,
        singleDesktopGridColumn: viewport.width <= 650 || (
          metrics.hero.display === "grid" && metrics.hero.gridTemplateColumns.length === 1
        )
      };
      const result = { viewport: viewport.name, metrics, checks, passed: Object.values(checks).every(Boolean) };
      results.push(result);

      const screenshot = resolve(screenshotRoot, `hero-${viewport.name}.png`);
      await page.screenshot({ path: screenshot, fullPage: false });
      result.screenshot = screenshot;

      for (const [check, passed] of Object.entries(checks)) {
        if (!passed) failures.push({ viewport: viewport.name, check, metrics });
      }
    } catch (error) {
      failures.push({ viewport: viewport.name, error: error.message });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const report = {
  audit: "MAISON JB hero geometric centering",
  target: targetUrl.href,
  expectedStylesheet,
  viewportCount: viewports.length,
  passed: failures.length === 0,
  results,
  failures
};
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ output: outputPath, passed: report.passed, viewportCount: report.viewportCount, failures }, null, 2));
if (failures.length) process.exitCode = 1;
