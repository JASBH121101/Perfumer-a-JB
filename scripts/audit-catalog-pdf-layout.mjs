import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCatalogPdfHtml } from "../public/assets/catalog-pdf.js";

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
  watermarkUrl: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="65" text-anchor="middle" font-size="52" fill="#b28b56">JB</text></svg>'),
  design: { watermarkMode: "brand", watermarkOpacity: 10, watermarkSize: 60, watermarkPosition: "center" },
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
  const watermark = await page.locator(".watermark").evaluate(node => ({
    logoCount: node.querySelectorAll('img[data-watermark]').length,
    opacity: getComputedStyle(node).opacity,
  }));
  assert.equal(watermark.logoCount, 1, "The JB logo must be the only default watermark element");
  assert.equal(watermark.opacity, "0.1", "The default logo watermark must be visible but discreet");
  result.measurements.watermark = watermark;
  check("The automatic watermark is the JB logo at the visible default opacity", watermark);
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
      copyWidth: copy?.getBoundingClientRect().width ?? 0,
      cardWidths: cards.map(card => Math.round(card.getBoundingClientRect().width)),
    };
  });
  result.measurements.mobile = screen;
  assert.equal(screen.cardCount, 4, "All synthetic inspiration products must render");
  assert.equal(screen.gridTrackCount, 1, "Inspiration products must use one full-width column");
  assert.ok(screen.documentWidth <= screen.viewportWidth + 1, "The mobile PDF preview must not overflow horizontally");
  assert.ok(screen.cardWidth >= screen.gridWidth * 0.95, "Each card must use almost the full catalog width");
  assert.ok(screen.photoWidth >= 88, "The product photograph must have a useful minimum width");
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
  check("Print media retains the A4 full-width layout and readable details", print);
  await page.screenshot({ path: resolve(screenshotDir, "pdf-catalog-print-layout.png"), fullPage: true });
  const pdf = await page.pdf({ path: pdfPath, format: "A4", printBackground: true, preferCSSPageSize: true });
  assert.ok(pdf.byteLength > 8000, "The generated A4 PDF must contain rendered content");
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF", "The generated artifact must be a valid PDF");
  const pdfPages = (pdf.toString("latin1").match(/\/Type\s*\/Page\b/gu) || []).length;
  assert.equal(pdfPages, 1, "The compact four-product synthetic catalogue should fit on one A4 page");
  result.measurements.pdfPages = pdfPages;
  result.measurements.pdfBytes = pdf.byteLength;
  check("Chromium generated a valid non-empty A4 PDF", { bytes: pdf.byteLength });
  result.passed = true;
} catch (error) {
  result.failures.push(error.message);
  throw error;
} finally {
  await writeFile(outputPath, JSON.stringify(result, null, 2) + "\n").catch(() => {});
  await browser?.close();
}
