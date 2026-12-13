import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

function readFlag(name, fallback = "") {
  const prefix = "--" + name + "=";
  const value = process.argv.find(item => item.startsWith(prefix));
  return value ? value.slice(prefix.length) : fallback;
}

const targetUrl = readFlag("url", process.env.TARGET_URL || "http://127.0.0.1:8787/");
const outputPath = readFlag("output", ".jb-expert-qa/reports/studio-compositions/visual-audit.json");
const screenshotsDir = readFlag("screenshots", ".jb-expert-qa/reports/studio-compositions");
const playwrightModule = process.env.PLAYWRIGHT_MODULE;
if (!playwrightModule) throw new Error("PLAYWRIGHT_MODULE debe apuntar al módulo de Playwright instalado por JB Expert QA.");

const { chromium } = await import(playwrightModule);
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 }, deviceScaleFactor: 1 });
  const response = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (!response?.ok()) throw new Error("No se pudo abrir la preview local para la auditoría de escenarios.");

  const rendered = await page.evaluate(async () => {
    const studio = await import("/assets/product-image-studio.js?visual-audit=20261213-flat-studio-v2");
    const presets = studio.PRODUCT_IMAGE_STUDIO_PRESETS;
    const tones = [
      { id: "frasco-claro", body: ["#F2E5DD", "#D5B9AE"], cap: "#C7C7C7", accent: "#382E31" },
      { id: "frasco-oscuro-neutro", body: ["#101014", "#25232A"], cap: "#D4AF37", accent: "#D4AF37" },
      { id: "frasco-azul", body: ["#4F92D7", "#123B72"], cap: "#D4AF37", accent: "#D4AF37" },
      { id: "frasco-borgoña", body: ["#5A122A", "#9D244A"], cap: "#D4AF37", accent: "#D4AF37" },
    ];

    async function inspectTemplate(preset) {
      if (!preset.scene.template) return { preset: preset.id, type: "original-charcoal", valid: true };
      const url = new URL(preset.scene.template, location.origin + "/assets/product-image-studio.js");
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return { preset: preset.id, type: "flat-gradient", valid: false, status: response.status };
      const source = await response.text();
      const hasLinearGradient = /<linearGradient\\b/u.test(source);
      const hasRadialHalo = /<radialGradient\\b/u.test(source);
      const hasSharedSurfaceProfile = source.includes(
        "M0 972 C180 958 310 966 450 960 C620 954 760 965 900 959 L900 1200 L0 1200Z"
      );
      const hasSubtleSurfaceVeins = /stroke-linecap="round"/u.test(source) &&
        /opacity="\\.1[3-9]|\\.2[0-9]"/u.test(source);
      const hasNoRaisedFurniture = !/<(?:polygon|polyline)\\b/iu.test(source);
      return {
        preset: preset.id,
        type: "flat-gradient-with-surface",
        valid: hasLinearGradient && hasRadialHalo && hasSharedSurfaceProfile &&
          hasSubtleSurfaceVeins && hasNoRaisedFurniture,
        hasLinearGradient,
        hasRadialHalo,
        hasSharedSurfaceProfile,
        hasSubtleSurfaceVeins,
        hasNoRaisedFurniture,
      };    }

    async function fixtureFile(tone) {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 760;
      const context = canvas.getContext("2d");
      const body = context.createLinearGradient(75, 0, 225, 0);
      body.addColorStop(0, tone.body[0]);
      body.addColorStop(0.52, tone.body[1]);
      body.addColorStop(1, tone.body[0]);
      context.fillStyle = body;
      context.beginPath();
      context.roundRect(65, 190, 170, 515, 34);
      context.fill();
      context.strokeStyle = "rgba(255,255,255,0.52)";
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(88, 225);
      context.lineTo(88, 660);
      context.stroke();
      context.fillStyle = tone.accent;
      context.fillRect(115, 420, 70, 28);
      context.beginPath();
      context.arc(150, 505, 34, 0, Math.PI * 2);
      context.strokeStyle = tone.accent;
      context.lineWidth = 7;
      context.stroke();
      context.fillStyle = tone.cap;
      context.fillRect(112, 150, 76, 42);
      context.fillRect(126, 118, 48, 34);
      context.beginPath();
      context.roundRect(106, 34, 88, 86, 10);
      context.fill();
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      return new File([blob], tone.id + ".png", { type: "image/png" });
    }

    const templateChecks = await Promise.all(presets.map(inspectTemplate));
    const results = [];
    for (const tone of tones) {
      const file = await fixtureFile(tone);
      for (const preset of presets) {
        const output = await studio.renderProductImageStudio(file, {
          preset: preset.id,
          width: 900,
          height: 1200,
          variation: 0,
        });
        const bitmap = await createImageBitmap(output.file);
        const canvas = document.createElement("canvas");
        canvas.width = 900;
        canvas.height = 1200;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(bitmap, 0, 0);
        bitmap.close();

        const layout = studio.getProductImageStudioLayout(900, 1200, 170, { presetId: preset.id });
        const pixels = context.getImageData(0, 0, 900, 1200).data;
        const pixel = (x, y) => {
          const offset = (Math.max(0, Math.min(1199, Math.round(y))) * 900 + Math.max(0, Math.min(899, Math.round(x)))) * 4;
          return [pixels[offset], pixels[offset + 1], pixels[offset + 2]];
        };
        const difference = (a, b) => Math.sqrt(
          (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
        );
        const expectedBody = tone.body[1].match(/[a-f0-9]{2}/giu).map(value => Number.parseInt(value, 16));
        let bottleContactGapPx = null;
        if (preset.scene.template) {
          for (let offset = 1; offset <= 24; offset += 1) {
            if (difference(pixel(450, layout.surfaceY - offset), expectedBody) < 96) {
              bottleContactGapPx = offset - 1;
              break;
            }
          }
        }
        const topBackground = pixel(450, 34);
        const sideBackground = pixel(35, 590);
        const bottomBackground = pixel(450, 1160);
        const dataUrl = canvas.toDataURL("image/png");
        results.push({
          id: tone.id + "-" + preset.id,
          tone: tone.id,
          preset: preset.id,
          label: preset.label,
          backgroundType: preset.scene.template ? "flat-gradient" : "original-charcoal",
          surfaceY: layout.surfaceY,
          maxBottleHeightRatio: layout.maxBottleHeightRatio,
          maxBottleWidthRatio: layout.maxBottleWidthRatio,
          bottleContactGapPx,
          backgroundSamples: { topBackground, sideBackground, bottomBackground },
          dataUrl,
        });
      }
    }

    const sheet = document.createElement("canvas");
    sheet.width = 1200;
    sheet.height = Math.ceil(results.length / 4) * 420;
    const sheetContext = sheet.getContext("2d");
    sheetContext.fillStyle = "#111114";
    sheetContext.fillRect(0, 0, sheet.width, sheet.height);
    for (let index = 0; index < results.length; index += 1) {
      const item = results[index];
      const image = new Image();
      image.src = item.dataUrl;
      await image.decode();
      const column = index % 4;
      const row = Math.floor(index / 4);
      const x = column * 300;
      const y = row * 420;
      sheetContext.drawImage(image, x, y, 300, 400);
      sheetContext.fillStyle = "#D4AF37";
      sheetContext.font = "bold 14px sans-serif";
      sheetContext.fillText(item.label + " · " + item.tone, x + 8, y + 416);
    }
    return {
      results,
      templateChecks,
      contactSheet: sheet.toDataURL("image/png"),
      bottleToneCount: tones.length,
      charcoalBaselineY: 1200 * studio.PRODUCT_IMAGE_STUDIO_LAYOUT.surfaceYRatio,
    };
  });

  const flatTemplateChecks = rendered.templateChecks.filter(item => item.type === "flat-gradient");
  const flatTemplatesValid = flatTemplateChecks.length === 3 && flatTemplateChecks.every(item => item.valid);
  const charcoalResults = rendered.results.filter(item => item.preset === "charcoal-gold");
  const charcoalBaselinePreserved = charcoalResults.length === rendered.bottleToneCount &&
    charcoalResults.every(item => item.surfaceY === rendered.charcoalBaselineY);
  const failed = rendered.results.filter(item => item.preset !== "charcoal-gold"
    ? item.backgroundType !== "flat-gradient" || item.bottleContactGapPx === null || item.bottleContactGapPx > 2
    : item.surfaceY !== rendered.charcoalBaselineY
  );
  if (!flatTemplatesValid) failed.push({ id: "flat-template-assets-invalid" });
  if (!charcoalBaselinePreserved) failed.push({ id: "charcoal-premium-baseline-changed" });

  await mkdir(screenshotsDir, { recursive: true });
  for (const item of rendered.results) {
    const base64 = item.dataUrl.split(",")[1];
    await writeFile(path.resolve(screenshotsDir, item.id + ".png"), Buffer.from(base64, "base64"));
  }
  const contactSheetBase64 = rendered.contactSheet.split(",")[1];
  await writeFile(path.resolve(screenshotsDir, "studio-all-presets-contact-sheet.png"), Buffer.from(contactSheetBase64, "base64"));

  const report = {
    targetUrl,
    browser: "Chromium",
    presetCount: 4,
    flatTemplateCount: flatTemplateChecks.length,
    bottleToneCount: rendered.bottleToneCount,
    renderCount: rendered.results.length,
    allFlatTemplatesUseSharedSubtleSurface: flatTemplatesValid,
    allFlatTemplateBottlesHaveDirectSoftContact: rendered.results
      .filter(item => item.preset !== "charcoal-gold")
      .every(item => item.bottleContactGapPx !== null && item.bottleContactGapPx <= 2),
    charcoalPremiumOriginalBaselinePreserved: charcoalBaselinePreserved,
    failedScenarios: failed.map(item => item.id),
    templateChecks: rendered.templateChecks,
    results: rendered.results.map(({ dataUrl, ...item }) => item),
    contactSheet: path.resolve(screenshotsDir, "studio-all-presets-contact-sheet.png"),
  };
  await mkdir(path.dirname(path.resolve(outputPath)), { recursive: true });
  await writeFile(path.resolve(outputPath), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    renderCount: report.renderCount,
    flatTemplateCount: report.flatTemplateCount,
    contactSheet: report.contactSheet,
    failedScenarios: report.failedScenarios,
    checks: report.results.map(item => ({
      id: item.id,
      backgroundType: item.backgroundType,
      bottleContactGapPx: item.bottleContactGapPx,
      surfaceY: item.surfaceY,
      maxBottleHeightRatio: item.maxBottleHeightRatio,
    })),
  }, null, 2));
  if (failed.length) {
    throw new Error("La auditoría visual encontró escenarios de Luxury Studio que necesitan corrección: " +
      failed.map(item => item.id).join("; "));
  }
} finally {
  await browser.close();
}
