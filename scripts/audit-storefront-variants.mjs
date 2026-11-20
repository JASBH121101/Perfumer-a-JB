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
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/storefront-variants.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/storefront-variant-evidence"));
const allowedOrigin = targetUrl.origin;
if (!["http:", "https:"].includes(targetUrl.protocol)) throw new Error("Target URL must use HTTP or HTTPS");
if (targetUrl.hostname !== "127.0.0.1" && targetUrl.hostname !== "localhost") {
  throw new Error("Storefront variant audit is restricted to the isolated local preview");
}

const templates = ["classic", "editorial", "luxury", "modern"];
const campaigns = [
  { id: "none", name: "", active: false },
  { id: "valentines", name: "San Valentín", active: true },
  { id: "mothers-day", name: "Día de la Madre", active: true },
  { id: "fathers-day", name: "Día del Padre", active: true },
  { id: "agostinas", name: "Fiestas Agostinas", active: true },
  { id: "independence", name: "Independencia", active: true },
  { id: "halloween", name: "Halloween", active: true },
  { id: "black-november", name: "Black November", active: true },
  { id: "christmas", name: "Navidad", active: true },
  { id: "custom", name: "Lanzamiento especial JB", active: true }
];
const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1365, height: 900 }
];

const browser = await chromium.launch({ headless: true });
const results = [];
const runtimeErrors = [];
const externalRequestsBlocked = [];
await mkdir(screenshotRoot, { recursive: true });

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      colorScheme: "light",
      reducedMotion: "reduce"
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => runtimeErrors.push({
      viewport: viewport.name, message: error.message
    }));
    page.on("console", (message) => {
      if (message.type() === "error") runtimeErrors.push({
        viewport: viewport.name, message: message.text()
      });
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== allowedOrigin) {
        externalRequestsBlocked.push({ url: url.href, viewport: viewport.name });
        await route.abort("blockedbyclient");
        return;
      }
      await route.continue();
    });

    await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => {
      const text = document.querySelector("#catalog-count")?.textContent || "";
      return /productos|no disponible/iu.test(text);
    }, null, { timeout: 15000 });
    await page.evaluate(() => document.fonts?.ready);
    for (const template of templates) {
      for (const campaign of campaigns) {
        await page.evaluate(({ templateId, campaignData }) => {
          document.body.dataset.storefrontTemplate = templateId;
          document.body.dataset.storefrontCampaign = campaignData.active ? campaignData.id : "none";
          const banner = document.querySelector("#storefront-campaign-banner");
          const title = document.querySelector("#storefront-campaign-title");
          if (title) title.textContent = campaignData.active ? campaignData.name : "";
          if (banner) banner.hidden = !campaignData.active;
        }, { templateId: template, campaignData: campaign });
        await page.waitForTimeout(45);

        const metrics = await page.evaluate(() => {
          const rect = (selector) => {
            const node = document.querySelector(selector);
            if (!node || node.hidden || getComputedStyle(node).display === "none") return null;
            const value = node.getBoundingClientRect();
            return {
              left: Number(value.left.toFixed(1)),
              top: Number(value.top.toFixed(1)),
              right: Number(value.right.toFixed(1)),
              bottom: Number(value.bottom.toFixed(1)),
              width: Number(value.width.toFixed(1)),
              height: Number(value.height.toFixed(1))
            };
          };
          const intersects = (a, b) => Boolean(a && b &&
            a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
          const banner = document.querySelector("#storefront-campaign-banner");
          const title = document.querySelector("#storefront-campaign-title");
          const bannerTitleClipped = Boolean(title &&
            (title.scrollWidth > title.clientWidth + 1 || title.scrollHeight > title.clientHeight + 1));
          const body = getComputedStyle(document.body);
          const bannerStyle = banner ? getComputedStyle(banner) : null;
          const fabRect = rect("#advisor-fab");
          const filterRects = [
            ["#search", rect("#search")],
            ["#segment-filter-wrap", rect("#segment-filter-wrap")],
            ["#category-filter-wrap", rect("#category-filter-wrap")]
          ];
          const fabOverlaps = filterRects
            .filter(([, box]) => intersects(fabRect, box))
            .map(([selector]) => selector);
          const scrollWidth = document.documentElement.scrollWidth;
          return {
            viewportWidth: window.innerWidth,
            documentScrollWidth: scrollWidth,
            horizontalOverflow: scrollWidth > window.innerWidth,
            campaignBannerVisible: Boolean(banner && !banner.hidden),
            campaignTitleClipped: bannerTitleClipped,
            campaignBannerHeight: rect("#storefront-campaign-banner")?.height ?? 0,
            campaignTitle: rect("#storefront-campaign-title"),
            advisorFab: fabRect,
            filterRects: Object.fromEntries(filterRects),
            advisorOverlaps: fabOverlaps,
            tokens: {
              paper: body.getPropertyValue("--paper").trim(),
              white: body.getPropertyValue("--white").trim(),
              gold: body.getPropertyValue("--gold").trim(),
              dark: body.getPropertyValue("--dark").trim(),
              ink: body.getPropertyValue("--ink").trim()
            },
            campaignBannerBackground: bannerStyle?.backgroundColor ?? null,
            campaignBannerColor: bannerStyle?.color ?? null,
            hero: rect(".hero"),
            catalog: rect("#catalogo"),
            productGrid: rect("#product-grid")
          };
        });

        const filename = template + "--" + campaign.id + "--" + viewport.name + ".png";
        const screenshotPath = resolve(screenshotRoot, filename);
        await page.screenshot({
          path: screenshotPath,
          fullPage: true,
          animations: "disabled",
          caret: "hide"
        });
        const issues = [];
        if (metrics.horizontalOverflow) issues.push("horizontal-overflow");
        if (metrics.campaignTitleClipped) issues.push("campaign-title-clipped");
        if (metrics.advisorOverlaps.length) issues.push("advisor-overlaps-filter");
        results.push({
          template,
          campaign: campaign.id,
          campaignName: campaign.name,
          viewport: viewport.name,
          screenshot: filename,
          metrics,
          issues
        });
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const report = {
  schemaVersion: 1,
  target: targetUrl.origin + targetUrl.pathname,
  generatedAt: new Date().toISOString(),
  templateCount: templates.length,
  campaignCount: campaigns.length,
  viewportCount: viewports.length,
  expectedCases: templates.length * campaigns.length * viewports.length,
  completedCases: results.length,
  templates,
  campaigns: campaigns.map(({ id, name }) => ({ id, name })),
  viewports,
  summary: {
    horizontalOverflowCases: results.filter((item) => item.issues.includes("horizontal-overflow")).length,
    clippedCampaignTitleCases: results.filter((item) => item.issues.includes("campaign-title-clipped")).length,
    advisorOverlapCases: results.filter((item) => item.issues.includes("advisor-overlaps-filter")).length,
    runtimeErrorCount: runtimeErrors.length,
    externalRequestsBlocked: externalRequestsBlocked.length,
    issueCounts: results.reduce((counts, item) => {
      for (const issue of item.issues) counts[issue] = (counts[issue] || 0) + 1;
      return counts;
    }, {})
  },
  runtimeErrors,
  externalRequestsBlocked,
  results
};
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report.summary));
console.log("Storefront variant report saved to " + outputPath);
console.log("Screenshots saved to " + screenshotRoot);
if (results.length !== report.expectedCases) {
  throw new Error("Incomplete visual variant matrix: " + results.length + "/" + report.expectedCases);
}
if (runtimeErrors.length) {
  throw new Error("Browser runtime errors detected: " + runtimeErrors.length);
}
