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
async function assertPdfWatermarkRemoved(page, context) {
  const watermarkElementCount = await page.locator(".watermark, [data-watermark='true']").count();
  assert.equal(watermarkElementCount, 0, "PDF " + context + " must not contain a watermark layer or image");
  return { watermarkElementCount };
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
  await page.locator('.logo[data-logo="true"]').first().evaluate(image => image.decode());
  const screenWatermarkRemoval = await assertPdfWatermarkRemoved(page, "screen preview");
  result.measurements.screenWatermarkRemoval = screenWatermarkRemoval;
  check("PDF screen preview does not render a watermark", screenWatermarkRemoval);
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
  const printWatermarkRemoval = await assertPdfWatermarkRemoved(page, "print preview");
  result.measurements.printWatermarkRemoval = printWatermarkRemoval;
  check("PDF print preview does not render a watermark", printWatermarkRemoval);
  await page.screenshot({ path: resolve(screenshotDir, "pdf-catalog-print-layout.png"), fullPage: true });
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
          watermarkCount: document.querySelectorAll(".watermark, [data-watermark='true']").length,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.equal(metrics.templateClass, "pdf-template-" + template.id, template.id + " class is applied");
      assert.equal(metrics.campaignClass, "pdf-campaign-" + campaign.id, campaign.id + " class is applied");
      assert.equal(metrics.horizontalOverflow, false, template.id + "/" + campaign.id + " must not overflow");
      assert.equal(metrics.watermarkCount, 0, template.id + "/" + campaign.id + " screen preview must omit the watermark");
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
        watermarkCount: document.querySelectorAll(".watermark, [data-watermark='true']").length,
      }));
      assert.equal(printMetrics.cardVisible, true, template.id + "/" + campaign.id + " product card must survive print media");
      assert.equal(printMetrics.campaignVisible, campaign.id !== "none", template.id + "/" + campaign.id + " campaign artwork must survive print media");
      assert.equal(printMetrics.watermarkCount, 0, template.id + "/" + campaign.id + " print output must omit the watermark");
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