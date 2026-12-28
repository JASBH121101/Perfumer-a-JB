import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const { chromium } = await import("playwright");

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
const themes = ["light", "dark"];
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
    for (const theme of themes) {
      const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      colorScheme: theme,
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
          window.dispatchEvent(new Event("resize"));
        }, { templateId: template, campaignData: campaign });
        await page.waitForTimeout(45);
        // Wait for the storefront's two-frame + responsive-settle collision
        // check before measuring the FAB. Without this synchronization, the
        // matrix can sample the 45ms window before its 120/360ms rechecks run.
        await page.waitForFunction(() => {
          const fab = document.querySelector("#advisor-fab");
          const availability = document.querySelector("#availability-filter-wrap");
          if (!fab || !availability || availability.hidden) return true;
          const fabRect = fab.getBoundingClientRect();
          const filterRect = availability.getBoundingClientRect();
          const clearance = 12;
          const collisionExpected = fabRect.left < filterRect.right + clearance &&
            fabRect.right > filterRect.left - clearance &&
            fabRect.top < filterRect.bottom + clearance &&
            fabRect.bottom > filterRect.top - clearance;
          return !collisionExpected || fab.dataset.obstructed === "true";
        }, null, { timeout: 800 }).catch(() => {});

        const metrics = await page.evaluate((expectedTheme) => {
          const rect = (selector) => {
            const node = document.querySelector(selector);
            if (!node || node.hidden || getComputedStyle(node).display === "none" || getComputedStyle(node).visibility === "hidden") return null;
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
          const fabNode = document.querySelector("#advisor-fab");
          const fabStyle = fabNode ? getComputedStyle(fabNode) : null;
          const fabRawRect = fabNode ? (() => {
            const value = fabNode.getBoundingClientRect();
            return { left:value.left, top:value.top, right:value.right, bottom:value.bottom,
              width:value.width, height:value.height };
          })() : null;
          const fabHidden = !fabStyle || fabStyle.display === "none" || fabStyle.visibility === "hidden";
          const fabRect = rect("#advisor-fab");
          const filterWrapperSelectors = [
            "#inspiration-filter-wrap",
            "#category-filter-wrap",
            "#family-navigation",
            "#availability-filter-wrap"
          ];
          const filterRects = [
            ["#search", rect("#search")],
            ...filterWrapperSelectors.map(selector => [selector, rect(selector)])
          ];
          const searchWrap = document.querySelector(".search-wrap");
          const catalogTools = document.querySelector(".catalog-section .catalog-tools");
          const searchWrapWidth = searchWrap?.getBoundingClientRect().width ?? 0;
          const catalogToolsWidth = catalogTools?.getBoundingClientRect().width ?? 0;
          const tabletSearchWidthFailure = window.innerWidth > 650 && window.innerWidth <= 900
            && searchWrapWidth < catalogToolsWidth * .7;
          const filterTextCanvas = document.createElement("canvas");
          const filterTextContext = filterTextCanvas.getContext("2d");
          const filterControlMetrics = Object.fromEntries(
            filterWrapperSelectors.map(selector => {
              const wrapper = document.querySelector(selector);
              const label = wrapper?.querySelector(".filter-control-label");
              const control = wrapper?.querySelector("select");
              if (!wrapper || wrapper.hidden || !control || !label) return [selector, null];
              const wrapperRect = wrapper.getBoundingClientRect();
              const labelRect = label.getBoundingClientRect();
              const controlRect = control.getBoundingClientRect();
              const controlStyle = getComputedStyle(control);
              if (filterTextContext) {
                filterTextContext.font = controlStyle.font || `${controlStyle.fontSize} ${controlStyle.fontFamily}`;
              }
              const selectedText = control.selectedOptions?.[0]?.textContent?.trim() || "";
              const selectedTextWidth = filterTextContext && selectedText
                ? filterTextContext.measureText(selectedText).width
                : 0;
              const availableTextWidth = Math.max(0,
                controlRect.width -
                (Number.parseFloat(controlStyle.paddingLeft) || 0) -
                (Number.parseFloat(controlStyle.paddingRight) || 0) - 2
              );
              const labelClipped = label.scrollWidth > label.clientWidth + 1 ||
                label.scrollHeight > label.clientHeight + 1;
              const labelAboveControl = labelRect.bottom <= controlRect.top + 1;
              const labelInsideWrapper = labelRect.left >= wrapperRect.left - 1 &&
                labelRect.right <= wrapperRect.right + 1;
              const controlInsideWrapper = controlRect.left >= wrapperRect.left - 1 &&
                controlRect.right <= wrapperRect.right + 1;
              const selectedTextFits = selectedTextWidth <= availableTextWidth + 1;
              return [selector, {
                wrapperWidth: Number(wrapperRect.width.toFixed(1)),
                labelWidth: Number(labelRect.width.toFixed(1)),
                controlWidth: Number(controlRect.width.toFixed(1)),
                labelAboveControl,
                labelInsideWrapper,
                controlInsideWrapper,
                labelClipped,
                selectedText,
                selectedTextWidth: Number(selectedTextWidth.toFixed(1)),
                availableTextWidth: Number(availableTextWidth.toFixed(1)),
                selectedTextFits
              }];
            })
          );
          const mobileFilterLayoutFailures = window.innerWidth <= 650
            ? Object.entries(filterControlMetrics)
              .filter(([, value]) => value && (!value.labelAboveControl ||
                !value.labelInsideWrapper || !value.controlInsideWrapper))
              .map(([selector, value]) => ({ selector, ...value }))
            : [];
          const mobileFilterTextClippingFailures = window.innerWidth <= 650
            ? Object.entries(filterControlMetrics)
              .filter(([, value]) => value && (value.labelClipped || !value.selectedTextFits))
              .map(([selector, value]) => ({ selector, ...value }))
            : [];
          const productCardHeights = [...document.querySelectorAll(".product-card")]
            .map(node => Number(node.getBoundingClientRect().height.toFixed(1)));
          const productCardHeightSpread = productCardHeights.length > 1
            ? Number((Math.max(...productCardHeights) - Math.min(...productCardHeights)).toFixed(1))
            : 0;
          const rawFabOverlaps = filterRects
            .filter(([, box]) => intersects(fabRawRect, box))
            .map(([selector]) => selector);
          const fabOverlaps = fabHidden ? [] : rawFabOverlaps;
          const contrastRgb = (value) => {
            const match = String(value || "").match(/rgba?\(([^)]+)\)/u);
            if (!match) return null;
            const parts = match[1].split(",").map(Number);
            if (parts.length < 3 || parts.slice(0,3).some(part => !Number.isFinite(part))) return null;
            return parts.slice(0,3).map(part => Math.max(0,Math.min(255,part))/255);
          };
          const luminance = (rgb) => {
            const linear = rgb.map(value => value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4);
            return .2126*linear[0] + .7152*linear[1] + .0722*linear[2];
          };
          const contrast = (foreground, background) => {
            const a=luminance(foreground), b=luminance(background);
            return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          };
          const opaqueBackground = (node) => {
            let current=node;
            while(current){
              const color=contrastRgb(getComputedStyle(current).backgroundColor);
              if(color && getComputedStyle(current).backgroundColor !== "rgba(0, 0, 0, 0)") return color;
              current=current.parentElement;
            }
            return contrastRgb(getComputedStyle(document.body).backgroundColor) || [1,1,1];
          };
          const collectionNavigationChecks = [...document.querySelectorAll(".collection-nav-link")].map(node => {
            const style = getComputedStyle(node);
            const border = contrastRgb(style.borderTopColor);
            const fill = contrastRgb(style.backgroundColor);
            const surroundings = opaqueBackground(node.parentElement);
            const borderContrastRatio = border && surroundings
              ? contrast(border, surroundings)
              : 0;
            return {
              selector: node.className,
              fontSizePx: Number.parseFloat(style.fontSize) || 0,
              borderContrastRatio: Number(borderContrastRatio.toFixed(2))
            };
          });
          const collectionNavigationFailures = collectionNavigationChecks.filter(item =>
            item.fontSizePx < 12 || item.borderContrastRatio < 3
          );
          const availabilityFontFailures = [...document.querySelectorAll(".product-availability")]
            .filter(node => Number.parseFloat(getComputedStyle(node).fontSize) < 12)
            .map(node => ({
              selector: node.className,
              fontSizePx: Number.parseFloat(getComputedStyle(node).fontSize)
            }));
          const searchInput = document.querySelector("#search");
          const placeholderStyle = searchInput ? getComputedStyle(searchInput, "::placeholder") : null;
          const placeholderForeground = placeholderStyle ? contrastRgb(placeholderStyle.color) : null;
          const placeholderBackground = searchInput ? opaqueBackground(searchInput) : null;
          const placeholderContrastRatio = placeholderForeground && placeholderBackground
            ? Number(contrast(placeholderForeground, placeholderBackground).toFixed(2))
            : null;
          const placeholderContrastFailure = placeholderContrastRatio !== null
            && placeholderContrastRatio < 4.5;
          const contrastChecks = [".text-link",".product-inspiration","#storefront-campaign-banner h2","#storefront-campaign-banner .eyebrow"];
          const contrastFailures = [];
          for(const selector of contrastChecks){
            for(const node of document.querySelectorAll(selector)){
              const style=getComputedStyle(node);
              if(!node.textContent.trim() || style.display==="none" || style.visibility==="hidden" || node.getClientRects().length===0 || node.closest("[hidden]")) continue;
              const fg=contrastRgb(style.color);
              const bg=opaqueBackground(node);
              if(!fg || !bg) continue;
              const ratio=contrast(fg,bg);
              const large=Number.parseFloat(style.fontSize)>=24;
              const minimum=large?3:4.5;
              if(ratio+0.01<minimum) contrastFailures.push({selector,ratio:Number(ratio.toFixed(2)),minimum});
            }
          }
          const bodyBackground = getComputedStyle(document.body).backgroundColor;
          const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
          const scrollWidth = document.documentElement.scrollWidth;
          const horizontalOverflowElements = [...document.querySelectorAll("body *")]
            .flatMap(node => {
              if (node.closest("[hidden]")) return [];
              const style = getComputedStyle(node);
              if (style.display === "none" || style.visibility === "hidden") return [];
              const bounds = node.getBoundingClientRect();
              const overflowRight = Math.max(0, bounds.right - window.innerWidth);
              const overflowLeft = Math.max(0, -bounds.left);
              if (bounds.width <= 0 || (overflowRight <= 1 && overflowLeft <= 1)) return [];
              const className = typeof node.className === "string" ? node.className.trim().replace(/\\s+/gu, " ").slice(0, 160) : "";
              return [{
                tag: node.tagName.toLowerCase(),
                id: node.id || "",
                className,
                left: Number(bounds.left.toFixed(2)),
                right: Number(bounds.right.toFixed(2)),
                width: Number(bounds.width.toFixed(2)),
                overflowLeft: Number(overflowLeft.toFixed(2)),
                overflowRight: Number(overflowRight.toFixed(2)),
                position: style.position,
                widthStyle: style.width,
                minWidth: style.minWidth,
                maxWidth: style.maxWidth,
                marginInlineStart: style.marginInlineStart,
                marginInlineEnd: style.marginInlineEnd,
                transform: style.transform,
                parentTag: node.parentElement?.tagName.toLowerCase() || "",
                parentId: node.parentElement?.id || "",
                parentClass: typeof node.parentElement?.className === "string" ? node.parentElement.className.slice(0, 160) : ""
              }];
            })
            .sort((a, b) => (b.overflowRight + b.overflowLeft) - (a.overflowRight + a.overflowLeft))
            .slice(0, 20);
          return {
            viewportWidth: window.innerWidth,
            documentClientWidth: document.documentElement.clientWidth,
            bodyScrollWidth: document.body.scrollWidth,
            documentScrollWidth: scrollWidth,
            horizontalOverflowElements,
            horizontalOverflow: scrollWidth > window.innerWidth,
            campaignBannerVisible: Boolean(banner && !banner.hidden),
            campaignTitleClipped: bannerTitleClipped,
            campaignBannerHeight: rect("#storefront-campaign-banner")?.height ?? 0,
            campaignTitle: rect("#storefront-campaign-title"),
            advisorFab: fabRect,
            advisorFabRaw: fabRawRect,
            advisorFabHidden: fabHidden,
            advisorFabObstructed: fabNode?.dataset.obstructed === "true",
            advisorFabSuppressedForOverlap: rawFabOverlaps.length > 0 && fabHidden && fabNode?.dataset.obstructed === "true",
            filterRects: Object.fromEntries(filterRects),
            searchWrapWidth,
            catalogToolsWidth,
            tabletSearchWidthFailure,
            placeholderContrastRatio,
            placeholderContrastFailure,
            filterControlMetrics,
            mobileFilterLayoutFailures,
            mobileFilterTextClippingFailures,
            productCardHeights,
            productCardHeightSpread,
            collectionNavigationChecks,
            collectionNavigationFailures,
            availabilityFontFailures,
            advisorOverlaps: fabOverlaps,
            contrastFailures,
            bodyBackground,
            systemDark,
            themePreferenceMatches: systemDark === (expectedTheme === "dark"),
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
        }, theme);

        const filename = template + "--" + campaign.id + "--" + theme + "--" + viewport.name + ".png";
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
        if (metrics.contrastFailures.length) issues.push("text-contrast-below-aa");
        if (metrics.mobileFilterLayoutFailures.length) issues.push("mobile-filter-layout-gap");
        if (metrics.mobileFilterTextClippingFailures.length) issues.push("mobile-filter-text-clipping");
        if (metrics.tabletSearchWidthFailure) issues.push("tablet-search-too-narrow");
        if (metrics.placeholderContrastFailure) issues.push("search-placeholder-contrast");
        if (metrics.productCardHeightSpread > 8) issues.push("product-card-height-inconsistent");
        if (metrics.collectionNavigationFailures.length) issues.push("collection-navigation-accessibility");
        if (metrics.availabilityFontFailures.length) issues.push("availability-text-too-small");
        if (!metrics.themePreferenceMatches) issues.push("theme-preference-mismatch");
        results.push({
          template,
          campaign: campaign.id,
          campaignName: campaign.name,
          viewport: viewport.name,
          theme,
          screenshot: filename,
          metrics,
          issues
        });
      }
    }
      await context.close();
    }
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
  themeCount: themes.length,
  expectedCases: templates.length * campaigns.length * viewports.length * themes.length,
  completedCases: results.length,
  templates,
  campaigns: campaigns.map(({ id, name }) => ({ id, name })),
  viewports,
  themes,
  // Every MAISON JB template uses the approved Dark Luxury palette.
  // OS light/dark preference must not reintroduce the retired ivory palette.
  themePreferenceComparisons: templates.flatMap(template => viewports.map(viewport => {
    const light = results.find(item => item.template === template && item.campaign === "none" && item.viewport === viewport.name && item.theme === "light");
    const dark = results.find(item => item.template === template && item.campaign === "none" && item.viewport === viewport.name && item.theme === "dark");
    const unchanged = Boolean(light && dark && light.metrics.bodyBackground === dark.metrics.bodyBackground);
    const expectedUnchanged = true;
    return { template, viewport: viewport.name, unchanged, expectedUnchanged,
      passed: Boolean(light && dark) && unchanged === expectedUnchanged,
      lightBackground: light?.metrics.bodyBackground ?? null, darkBackground: dark?.metrics.bodyBackground ?? null };
  })),
  summary: {
    horizontalOverflowCases: results.filter((item) => item.issues.includes("horizontal-overflow")).length,
    clippedCampaignTitleCases: results.filter((item) => item.issues.includes("campaign-title-clipped")).length,
    advisorOverlapCases: results.filter((item) => item.issues.includes("advisor-overlaps-filter")).length,
    advisorOverlapSuppressedCases: results.filter((item) => item.metrics.advisorFabSuppressedForOverlap).length,
    contrastFailureCases: results.filter((item) => item.issues.includes("text-contrast-below-aa")).length,
    mobileFilterLayoutGapCases: results.filter((item) => item.issues.includes("mobile-filter-layout-gap")).length,
    mobileFilterTextClippingCases: results.filter((item) => item.issues.includes("mobile-filter-text-clipping")).length,
    tabletSearchTooNarrowCases: results.filter((item) => item.issues.includes("tablet-search-too-narrow")).length,
    searchPlaceholderContrastCases: results.filter((item) => item.issues.includes("search-placeholder-contrast")).length,
    minimumSearchPlaceholderContrastRatio: Math.min(Infinity, ...results.map(item => item.metrics.placeholderContrastRatio ?? Infinity)),
    inconsistentProductCardHeightCases: results.filter((item) => item.issues.includes("product-card-height-inconsistent")).length,
    collectionNavigationAccessibilityCases: results.filter((item) => item.issues.includes("collection-navigation-accessibility")).length,
    availabilityTextTooSmallCases: results.filter((item) => item.issues.includes("availability-text-too-small")).length,
    maximumProductCardHeightSpreadPx: Math.max(0, ...results.map(item => item.metrics.productCardHeightSpread || 0)),
    themePreferenceMismatchCases: results.filter((item) => item.issues.includes("theme-preference-mismatch")).length,
    themePreferenceComparisonFailures: templates.length * viewports.length - templates.flatMap(template => viewports.map(viewport => {
      const light = results.find(item => item.template === template && item.campaign === "none" && item.viewport === viewport.name && item.theme === "light");
      const dark = results.find(item => item.template === template && item.campaign === "none" && item.viewport === viewport.name && item.theme === "dark");
      const unchanged = Boolean(light && dark && light.metrics.bodyBackground === dark.metrics.bodyBackground);
      return Boolean(light && dark) && unchanged === true;
    })).filter(Boolean).length,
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
const failedVisualCases = results.filter((item) => item.issues.length > 0);
if (failedVisualCases.length) {
  console.log("Visual failing cases:", JSON.stringify(failedVisualCases.map(item => ({
    template: item.template, campaign: item.campaign, viewport: item.viewport, theme: item.theme,
    issues: item.issues, advisorOverlaps: item.metrics.advisorOverlaps,
    advisorFabHidden: item.metrics.advisorFabHidden, advisorFabObstructed: item.metrics.advisorFabObstructed,
    filterRects: item.metrics.filterRects, contrastFailures: item.metrics.contrastFailures,
    bannerBackground: item.metrics.campaignBannerBackground, bannerColor: item.metrics.campaignBannerColor
  }))));
  throw new Error("Visual/accessibility defects remain in " + failedVisualCases.length +
    " cases: " + JSON.stringify(report.summary.issueCounts));
}
const themeComparisonFailures = report.themePreferenceComparisons.filter(item => !item.passed);
if (themeComparisonFailures.length) {
  throw new Error("System color-scheme behavior failed: " + JSON.stringify(themeComparisonFailures));
}
