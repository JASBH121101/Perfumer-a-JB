import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCatalogPdfHtml } from "../public/assets/catalog-pdf.js";
import { getPdfCampaignOptions, getPdfTemplateOptions, resolvePdfDesign } from "../public/assets/campaign-templates.js";
const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE is required");
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);
const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find(arg => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/pdf-catalog-layout.json"));
const screenshotDir = resolve(readArg("screenshots", ".jb-expert-qa/reports/pdf-catalog-layout-evidence"));
const pdfPath = resolve(readArg("pdf", ".jb-expert-qa/reports/pdf-catalog-layout-evidence/catalog-preview.pdf"));
const officialLogoSvg = await readFile(new URL("../public/assets/logo-perfumeria-jb.svg", import.meta.url), "utf8");
assert.ok(officialLogoSvg.includes('<title id="title">Perfumería JB</title>'), "Official JB logo SVG must identify the brand");
assert.ok(officialLogoSvg.includes(">PERFUMERÍA JB</text>"), "Official JB logo SVG must include its readable wordmark");
const officialLogoUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(officialLogoSvg);
const imageSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="420" viewBox="0 0 360 420"><rect width="360" height="420" fill="#f2eadf"/><rect x="126" y="116" width="108" height="210" rx="20" fill="#ad8a58"/><rect x="151" y="70" width="58" height="52" rx="6" fill="#493a2a"/><text x="180" y="230" text-anchor="middle" font-family="Georgia" font-size="25" fill="#fff">JB</text></svg>';
const imageUrl = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(imageSvg);
const longNotes = {
  topNotes: "Bergamota italiana, mandarina verde, pimienta rosa y acordes frutales luminosos",
  heartNotes: "Jazmín sambac, rosa aterciopelada, lavanda aromática y flores blancas",
  baseNotes: "Ámbar cálido, vainilla cremosa, almizcle suave, pachulí y maderas elegantes",
};
const products = Array.from({ length: 4 }, (_, index) => ({
  id: "qa-inspiration-" + (index + 1),
  name: ["Ámbar Intenso", "Noche Dorada", "Santal 33", "Aventura Azul"][index],
  status: "published",
  productType: "perfume",
  description: "Una fragancia equilibrada y envolvente, con carácter definido y una evolución aromática que acompaña durante el día. La composición combina matices frescos y cálidos para ofrecer una experiencia elegante y versátil.",
  prices: { NIO: 750 + index * 25 },
  images: [{ path: "/synthetic/inspiration-" + (index + 1) + ".svg" }],
  attributes: {
    classification: "Inspiración",
    inspiredBy: ["Amber Oud Gold Edition", "Oud Satin Mood", "Santal 33", "Aventus"][index],
    inspiredBrand: ["Orientica", "Maison Francis Kurkdjian", "Le Labo", "Creed"][index],
    brand: "Colección JB",
    concentration: "EDP",
    volumeMl: 100,
    audience: "Unisex",
    olfactoryFamily: "Amaderada, ambarada y especiada",
    ...longNotes,
    characterTraits: ["Elegante", "Cálida", "Persistente"],
    intensityLevel: "Moderada",
    projectionLevel: "Media",
    sillageLevel: "Moderada",
    timesOfDay: ["Día", "Noche"],
    climateTags: ["Templado", "Cálido"],
  },
}));
const html = buildCatalogPdfHtml({
  products,
  imageUrl: () => imageUrl,
  publicUrl: "https://perfumeria-jb.pages.dev/",
  contacts: [{ label: "WhatsApp", phone: "+505 57683840", showPublic: true, isPrimary: true }],
  dateLabel: "29 de noviembre de 2026",
  logoUrl: officialLogoUrl,
  watermarkUrl: officialLogoUrl,
  design: { watermarkMode: "brand", watermarkOpacity: 22, watermarkSize: 72, watermarkPosition: "center" },
});
const result = {
  schemaVersion: 1,
  target: "synthetic-catalog-pdf",
  passed: false,
  checks: [],
  measurements: {},
  failures: [],
};
const check = (name, details = {}) => result.checks.push({ name, passed: true, ...details });
async function inspectWatermark(page) {
  return page.evaluate(async (officialSource) => {
    const layer = document.querySelector(".watermark");
    const image = layer?.querySelector('img[data-watermark]');
    const paper = document.querySelector(".page");
    if (!layer || !image || !paper) throw new Error("The rendered PDF is missing its watermark or paper layer");
    await image.decode();
    const parseColor = value => {
      const parts = String(value || "").match(/[0-9.]+/gu)?.map(Number) || [];
      if (parts.length < 3 || parts.slice(0, 3).some(part => !Number.isFinite(part))) return null;
      return { rgb: parts.slice(0, 3).map(Math.round), alpha: parts.length > 3 ? parts[3] : 1 };
    };
    const opacity = Number(getComputedStyle(layer).opacity);
    const bodyColor = parseColor(getComputedStyle(document.body).backgroundColor);
    const paperColor = parseColor(getComputedStyle(paper).backgroundColor);
    const imageRect = image.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(innerWidth));
    canvas.height = Math.max(1, Math.ceil(innerHeight));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context || !bodyColor) throw new Error("Unable to sample the printed watermark and paper colors");
    context.fillStyle = "rgb(" + bodyColor.rgb.join(",") + ")";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalAlpha = opacity;
    context.drawImage(image, imageRect.left, imageRect.top, imageRect.width, imageRect.height);
    context.globalAlpha = 1;
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Map();
    let maxChannelDelta = 0;
    let visiblePixelSamples = 0;
    for (let i = 0; i < pixels.length; i += 8) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const delta = Math.max(
        Math.abs(r - bodyColor.rgb[0]),
        Math.abs(g - bodyColor.rgb[1]),
        Math.abs(b - bodyColor.rgb[2]),
      );
      maxChannelDelta = Math.max(maxChannelDelta, delta);
      if (delta >= 5) visiblePixelSamples += 1;
      if (delta >= 3) colors.set(r + "," + g + "," + b, [r, g, b]);
    }
    const sampleBackgroundColors = bounds => {
      const left = Math.max(0, Math.floor(bounds.left));
      const top = Math.max(0, Math.floor(bounds.top));
      const right = Math.min(canvas.width, Math.ceil(bounds.right));
      const bottom = Math.min(canvas.height, Math.ceil(bounds.bottom));
      if (right <= left || bottom <= top) return [bodyColor.rgb];
      const width = right - left, height = bottom - top;
      const stepX = Math.max(1, Math.floor(width / 24));
      const stepY = Math.max(1, Math.floor(height / 8));
      const region = context.getImageData(left, top, width, height).data;
      const sampled = new Map();
      for (let y = 0; y < height; y += stepY) {
        for (let x = 0; x < width; x += stepX) {
          const index = (y * width + x) * 4;
          const rgb = [region[index], region[index + 1], region[index + 2]];
          sampled.set(rgb.join(","), rgb);
        }
      }
      return sampled.size ? [...sampled.values()] : [bodyColor.rgb];
    };
    const layerStyle = getComputedStyle(layer);
    const paperStyle = getComputedStyle(paper);
    const paperTransparent = Boolean(paperColor && paperColor.alpha < 0.02);
    const luminance = rgb => {
      const linear = rgb.map(value => value / 255).map(value =>
        value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4,
      );
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
    };
    const contrast = (foreground, background) => {
      const a = luminance(foreground), b = luminance(background);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    };
    const textSelectors = [
      ".eyebrow", ".date", ".header h1", ".intro", ".section-title", ".collection-title", ".collection-intro",
      ".product-copy h2", ".product-copy .inspiration", ".product-copy .brand",
      ".product-spec", ".product-notes dt", ".product-notes dd", ".price",
      ".availability", ".footer", ".footer strong", ".footer a", ".footer-note",
    ];
    const textReadability = [];
    for (const selector of textSelectors) {
      for (const node of document.querySelectorAll(selector)) {
        if (!node.textContent.trim() || node.closest(".campaign-hero") || node.closest("[hidden]")) continue;
        const bounds = node.getBoundingClientRect();
        if (!bounds.width || !bounds.height) continue;
        const foreground = parseColor(getComputedStyle(node).color);
        if (!foreground) continue;
        let opaqueBackground = null;
        for (let current = node; current && current !== document.body; current = current.parentElement) {
          const color = parseColor(getComputedStyle(current).backgroundColor);
          if (color && color.alpha >= .98) {
            opaqueBackground = color.rgb;
            break;
          }
        }
        const backgrounds = opaqueBackground ? [opaqueBackground] : sampleBackgroundColors(bounds);
        const minimumContrast = Math.min(...backgrounds.map(background => contrast(foreground.rgb, background)));
        const font = getComputedStyle(node);
        const fontSize = Number.parseFloat(font.fontSize) || 0;
        const fontWeight = Number.parseInt(font.fontWeight, 10) || 400;
        const largeText = fontSize >= 24 || (fontSize >= 18.67 && fontWeight >= 700);
        const threshold = largeText ? 3 : 4.5;
        textReadability.push({
          selector,
          text: node.textContent.trim().slice(0, 50),
          contrast: Number(minimumContrast.toFixed(2)),
          threshold,
          background: opaqueBackground ? "opaque-content-surface" : "actual-watermark-under-text-region",
          sampledBackgroundCount: backgrounds.length,
        });
      }
    }
    return {
      logoCount: layer.querySelectorAll('img[data-watermark="true"]').length,
      logoLoaded: image.complete && image.naturalWidth > 0 && image.naturalHeight > 0,
      sourceMatchesOfficial: image.getAttribute("src") === officialSource,
      logoAlt: image.getAttribute("alt"),
      layerHiddenFromAssistiveTechnology: layer.getAttribute("aria-hidden") === "true",
      opacity: String(opacity),
      imageWidth: Number(imageRect.width.toFixed(1)),
      imageHeight: Number(imageRect.height.toFixed(1)),
      layerZIndex: layerStyle.zIndex,
      paperZIndex: getComputedStyle(paper).zIndex,
      paperBackground: paperStyle.backgroundColor,
      paperBackgroundTransparent: paperTransparent,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      visiblePixelSamples,
      maxChannelDelta,
      uniqueWatermarkColors: colors.size,
      textReadability,
      textContrastFailures: textReadability.filter(item => item.contrast + .01 < item.threshold),
    };
  }, officialLogoUrl);
}
await mkdir(dirname(outputPath), { recursive: true });
await mkdir(screenshotDir, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  page.on("pageerror", error => result.failures.push("Browser runtime: " + error.message));
  await page.setContent(html, { waitUntil: "load", timeout: 30000 });
  await page.locator(".product-image").first().evaluate(image => image.decode());
  await page.locator(".watermark img[data-watermark]").first().evaluate(image => image.decode());
  const watermark = await inspectWatermark(page);
  assert.equal(watermark.logoCount, 1, "The JB logo must be the only default watermark element");
  assert.equal(watermark.logoLoaded, true, "The official JB logo SVG must decode in Chromium");
  assert.equal(watermark.sourceMatchesOfficial, true, "The watermark must use the exact official JB SVG");
  assert.equal(watermark.logoAlt, "", "The decorative watermark must not create duplicate screen-reader text");
  assert.equal(watermark.layerHiddenFromAssistiveTechnology, true);
  assert.equal(watermark.opacity, "0.22", "The official mark uses the more visible 22% default opacity");
  assert.equal(watermark.paperBackgroundTransparent, true, "The paper surface must not cover the watermark");
  assert.ok(Number(watermark.layerZIndex) < Number(watermark.paperZIndex), "Watermark remains behind text/content");
  assert.ok(watermark.imageWidth >= 200, "The official mark must remain large enough to recognize in the mobile preview");
  assert.ok(watermark.visiblePixelSamples >= 500, "Rendered JB logo must produce a visible pixel footprint");
  assert.ok(watermark.maxChannelDelta >= 10, "The watermark must be perceptible against the paper color");
  assert.ok(watermark.textReadability.length >= 10, "The visual audit must measure the catalog text layers");
  assert.equal(watermark.textContrastFailures.length, 0, "Watermark must not reduce catalog text below WCAG AA contrast: " + JSON.stringify(watermark.textContrastFailures));
  result.measurements.watermark = watermark;
  check("Official JB watermark is decoded, visibly rendered, layered behind content and preserves readable text", watermark);
  const compactCard = await page.locator(".inspiration-collection .product-card").first().innerText();
  for (const required of ["Ámbar Intenso", "Amber Oud Gold Edition", "Orientica", "Unisex", "EDP", "100 ml", "Salida", "Bergamota"]) {
    assert.ok(compactCard.includes(required), "Compact card must show " + required);
  }
  assert.match(compactCard, /C\$\s*750/u, "Compact card must show the product price");
  assert.doesNotMatch(compactCard, /Una fragancia equilibrada y envolvente|Intensidad|Proyección|Clima recomendado/u);
  check("Compact product card shows photograph, name, inspiration reference, maker, specs, notes and price without long description");
  await page.screenshot({ path: resolve(screenshotDir, "pdf-catalog-mobile-preview.png"), fullPage: true });
  const screen = await page.evaluate(() => {
    const root = document.documentElement;
    const grid = document.querySelector(".inspiration-collection .grid");
    const cards = [...document.querySelectorAll(".inspiration-collection .product-card")];
    const first = cards[0];
    const visual = first?.querySelector(".product-visual");
    const copy = first?.querySelector(".product-copy");
    const tracks = grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/u).filter(Boolean) : [];
    return {
      viewportWidth: innerWidth,
      documentWidth: root.scrollWidth,
      pageWidth: document.querySelector(".page")?.getBoundingClientRect().width ?? 0,
      gridWidth: grid?.getBoundingClientRect().width ?? 0,
      gridTrackCount: tracks.length,
      cardCount: cards.length,
      cardWidth: first?.getBoundingClientRect().width ?? 0,
      photoWidth: visual?.getBoundingClientRect().width ?? 0,
      photoHeight: visual?.getBoundingClientRect().height ?? 0,
      copyWidth: copy?.getBoundingClientRect().width ?? 0,
      cardWidths: cards.map(card => Math.round(card.getBoundingClientRect().width)),
    };
  });
  result.measurements.mobile = screen;
  assert.equal(screen.cardCount, 4, "All synthetic inspiration products must render");
  assert.equal(screen.gridTrackCount, 1, "Inspiration products must use one full-width column");
  assert.ok(screen.documentWidth <= screen.viewportWidth + 1, "The mobile PDF preview must not overflow horizontally");
  assert.ok(screen.cardWidth >= screen.gridWidth * 0.95, "Each card must use almost the full catalog width");
  assert.ok(screen.photoWidth >= 108, "The enlarged product photo column must remain at least 108 px wide");
  assert.ok(screen.photoHeight >= 145, "The mobile preview must preserve the 40 mm photo frame");
  assert.ok(screen.copyWidth >= 155, "The product details must have a readable text column");
  check("Mobile preview renders inspiration cards in one full-width column without horizontal overflow", screen);
  await page.emulateMedia({ media: "print" });
  const print = await page.evaluate(() => {
    const grid = document.querySelector(".inspiration-collection .grid");
    const cards = [...document.querySelectorAll(".inspiration-collection .product-card")];
    const tracks = grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/u).filter(Boolean) : [];
    const first = cards[0];
    return {
      pageSize: getComputedStyle(document.querySelector(".page")).maxWidth,
      gridTrackCount: tracks.length,
      cardWidth: first?.getBoundingClientRect().width ?? 0,
      cardCount: cards.length,
      imageWidth: first?.querySelector(".product-image")?.getBoundingClientRect().width ?? 0,
      imageHeight: first?.querySelector(".product-image")?.getBoundingClientRect().height ?? 0,
      notesFontSize: first?.querySelector(".product-notes")
        ? getComputedStyle(first.querySelector(".product-notes")).fontSize
        : "",
    };
  });
  result.measurements.print = print;
  assert.equal(print.gridTrackCount, 1, "Printed PDF must retain a single full-width product column");
  assert.equal(print.cardCount, 4);
  assert.ok(print.cardWidth > 0);
  assert.ok(print.imageWidth >= 150, "The printed photo column must use the enlarged A4 width");
  assert.ok(print.imageHeight >= 145, "The printed photo frame must remain at least 40 mm high");
  check("Print media retains the A4 full-width layout and enlarged high-quality product photos", print);
  const printWatermark = await inspectWatermark(page);
  assert.equal(printWatermark.paperBackgroundTransparent, true, "Print media must expose the watermark through the paper layer");
  assert.ok(printWatermark.visiblePixelSamples >= 500, "Official JB logo remains visible in print media");
  assert.equal(printWatermark.textContrastFailures.length, 0, "Printed text remains readable with the logo underneath: " + JSON.stringify(printWatermark.textContrastFailures));
  result.measurements.printWatermark = printWatermark;
  await page.screenshot({ path: resolve(screenshotDir, "pdf-catalog-print-layout.png"), fullPage: true });
  await page.screenshot({ path: resolve(screenshotDir, "pdf-catalog-print-watermark.png"), fullPage: true });
  const pdf = await page.pdf({ path: pdfPath, format: "A4", printBackground: true, preferCSSPageSize: true });
  assert.ok(pdf.byteLength > 8000, "The generated A4 PDF must contain rendered content");
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF", "The generated artifact must be a valid PDF");
  const pdfPages = (pdf.toString("latin1").match(/\/Type\s*\/Page\b/gu) || []).length;
  assert.equal(pdfPages, 1, "The compact four-product synthetic catalogue should fit on one A4 page");
  result.measurements.pdfPages = pdfPages;
  result.measurements.pdfBytes = pdf.byteLength;
  check("Chromium generated a valid non-empty A4 PDF", { bytes: pdf.byteLength });
  const variantPage = await browser.newPage({
    viewport: { width: 1365, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const templates = getPdfTemplateOptions();
  const campaigns = getPdfCampaignOptions();
  const designMatrix = [];
  const templateSignatures = new Map();
  const campaignSignatures = new Map();
  for (const template of templates) {
    for (const campaign of campaigns) {
      const variantHtml = buildCatalogPdfHtml({
        products,
        imageUrl: () => imageUrl,
        publicUrl: "https://perfumeria-jb.pages.dev/",
        contacts: [{ label: "WhatsApp", phone: "+505 57683840", showPublic: true, isPrimary: true }],
        dateLabel: "29 de noviembre de 2026",
        logoUrl: officialLogoUrl,
        watermarkUrl: officialLogoUrl,
        design: {
          templateId: template.id,
          campaignId: campaign.id,
          customCampaignName: campaign.id === "custom" ? campaign.name : "",
          watermarkMode: "brand",
          watermarkOpacity: 22,
          watermarkSize: 72,
          watermarkPosition: "center",
        },
      });
      await variantPage.setContent(variantHtml, { waitUntil: "load", timeout: 30000 });
      await variantPage.locator(".product-card").first().waitFor({ timeout: 10000 });
      const metrics = await variantPage.evaluate(() => {
        const body = document.body;
        const header = document.querySelector(".header");
        const title = header?.querySelector("h1");
        const card = document.querySelector(".product-card");
        const hero = document.querySelector(".campaign-hero");
        const style = node => node ? getComputedStyle(node) : null;
        const headerStyle = style(header);
        const titleStyle = style(title);
        const cardStyle = style(card);
        const heroStyle = style(hero);
        const rect = node => {
          if (!node) return null;
          const value = node.getBoundingClientRect();
          return { width: Number(value.width.toFixed(1)), height: Number(value.height.toFixed(1)) };
        };
        return {
          templateClass: [...body.classList].find(value => value.startsWith("pdf-template-")) || "",
          campaignClass: [...body.classList].find(value => value.startsWith("pdf-campaign-")) || "",
          headerDisplay: headerStyle?.display || "",
          headerBackground: headerStyle?.backgroundColor || "",
          headerBorder: headerStyle?.borderBottom || "",
          titleFont: titleStyle?.fontFamily || "",
          titleSize: titleStyle?.fontSize || "",
          cardBackground: cardStyle?.backgroundColor || "",
          cardBorder: cardStyle?.border || "",
          cardBorderLeft: cardStyle?.borderLeft || "",
          cardRadius: cardStyle?.borderRadius || "",
          heroVisible: Boolean(hero && hero.getBoundingClientRect().height > 0),
          heroBackground: heroStyle?.backgroundImage || heroStyle?.backgroundColor || "",
          heroBorder: heroStyle?.border || "",
          heroTitle: hero?.querySelector("h2")?.textContent || "",
          heroRect: rect(hero),
          cardRect: rect(card),
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.equal(metrics.templateClass, "pdf-template-" + template.id, template.id + " class is applied");
      assert.equal(metrics.campaignClass, "pdf-campaign-" + campaign.id, campaign.id + " class is applied");
      assert.equal(metrics.horizontalOverflow, false, template.id + "/" + campaign.id + " must not overflow");
      if (campaign.id === "none") {
        assert.equal(metrics.heroVisible, false, "No campaign must not render seasonal artwork");
        templateSignatures.set(template.id, JSON.stringify([
          metrics.headerDisplay, metrics.headerBackground, metrics.headerBorder, metrics.titleFont,
          metrics.titleSize, metrics.cardBackground, metrics.cardBorder, metrics.cardBorderLeft, metrics.cardRadius,
        ]));
      } else {
        assert.equal(metrics.heroVisible, true, campaign.id + " must render a real campaign composition");
        assert.equal(metrics.heroTitle, campaign.name, campaign.id + " title must be visible in the campaign banner");
        const signature = resolvePdfDesign({ campaignId: campaign.id });
        campaignSignatures.set(campaign.id, JSON.stringify([
          signature.campaignTheme.accent, signature.campaignTheme.deep,
          signature.campaignTheme.paper, signature.campaignTheme.ink, signature.campaignMotif,
        ]));
      }
      await variantPage.screenshot({
        path: resolve(screenshotDir, "variant-" + template.id + "--" + campaign.id + ".png"),
        fullPage: true,
        animations: "disabled",
      });
      await variantPage.emulateMedia({ media: "print" });
      const printMetrics = await variantPage.evaluate(() => ({
        cardVisible: Boolean(document.querySelector(".product-card")?.getBoundingClientRect().height),
        campaignVisible: Boolean(document.querySelector(".campaign-hero")?.getBoundingClientRect().height),
        watermarkCount: document.querySelectorAll(".watermark img[data-watermark]").length,
      }));
      printMetrics.watermark = await inspectWatermark(variantPage);
      assert.equal(printMetrics.cardVisible, true, template.id + "/" + campaign.id + " product card must survive print media");
      assert.equal(printMetrics.campaignVisible, campaign.id !== "none", template.id + "/" + campaign.id + " campaign artwork must survive print media");
      assert.equal(printMetrics.watermarkCount, 1, template.id + "/" + campaign.id + " keeps one JB logo watermark");
      assert.equal(printMetrics.watermark.logoLoaded, true, template.id + "/" + campaign.id + " loads the official logo");
      assert.equal(printMetrics.watermark.sourceMatchesOfficial, true, template.id + "/" + campaign.id + " uses the official SVG");
      assert.equal(printMetrics.watermark.opacity, "0.22", template.id + "/" + campaign.id + " keeps the default watermark opacity");
      assert.equal(printMetrics.watermark.paperBackgroundTransparent, true, template.id + "/" + campaign.id + " keeps the watermark visible through paper");
      assert.ok(printMetrics.watermark.visiblePixelSamples >= 500, template.id + "/" + campaign.id + " visibly renders the watermark");
      assert.ok(printMetrics.watermark.maxChannelDelta >= 10, template.id + "/" + campaign.id + " watermark has perceptible contrast");
      assert.equal(printMetrics.watermark.textContrastFailures.length, 0, template.id + "/" + campaign.id + " preserves text contrast over the watermark: " + JSON.stringify(printMetrics.watermark.textContrastFailures));
      if (campaign.id === "none") {
        await variantPage.screenshot({
          path: resolve(screenshotDir, "watermark-" + template.id + "-print.png"),
          fullPage: true,
          animations: "disabled",
        });
      }
      designMatrix.push({
        template: template.id,
        campaign: campaign.id,
        screenshot: "variant-" + template.id + "--" + campaign.id + ".png",
        metrics,
        print: printMetrics,
      });
      await variantPage.emulateMedia({ media: "screen" });
    }
  }
  assert.equal(designMatrix.length, templates.length * campaigns.length, "The complete template/campaign design matrix must render");
  assert.equal(new Set(templateSignatures.values()).size, templates.length,
    "All PDF templates must have perceptibly different header/card compositions");
  assert.equal(new Set(campaignSignatures.values()).size, campaigns.length - 1,
    "Each seasonal campaign must have a distinct palette and decorative motif");
  result.measurements.designMatrix = {
    templateCount: templates.length,
    campaignCount: campaigns.length,
    cases: designMatrix.length,
    templateSignatures: Object.fromEntries(templateSignatures),
    seasonalCampaignCount: campaignSignatures.size,
    evidence: designMatrix.map(item => item.screenshot),
  };
  result.checks.push({
    name: "Chromium rendered every PDF template and campaign combination in screen and print media",
    passed: true,
    cases: designMatrix.length,
  });
  await variantPage.close();
  result.passed = true;
} catch (error) {
  result.failures.push(error.message);
  throw error;
} finally {
  await writeFile(outputPath, JSON.stringify(result, null, 2) + "\n").catch(() => {});
  await browser?.close();
}