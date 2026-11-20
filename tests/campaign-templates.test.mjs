import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCatalogPdfHtml } from "../public/assets/catalog-pdf.js";
import {
  getPdfCampaignOptions,
  getPdfTemplateOptions,
  resolvePdfDesign,
} from "../public/assets/campaign-templates.js";

test("PDF template registry keeps the JB classic design as the default", () => {
  const design = resolvePdfDesign();
  assert.equal(design.templateId, "classic");
  assert.equal(design.templateName, "JB Clásica");
  assert.equal(design.campaignId, "none");
  assert.equal(design.watermark.enabled, true);
  assert.equal(design.watermark.includeLogo, true);
  assert.equal(design.watermark.text, "");
  assert.equal(design.watermark.size, 68, "preserves the original default JB watermark scale");
  assert.deepEqual(getPdfTemplateOptions().map(item => item.id), ["classic", "editorial", "luxury", "modern"]);
});

test("campaign registry includes all requested seasonal campaigns and custom campaigns", () => {
  assert.deepEqual(getPdfCampaignOptions().map(item => item.id), [
    "none", "valentines", "mothers-day", "fathers-day", "agostinas",
    "independence", "halloween", "black-november", "christmas", "custom",
  ]);
});

test("automatic watermark uses JB in normal months and campaign lettering during a campaign", () => {
  const normal = resolvePdfDesign({ campaignId: "none", watermarkMode: "auto" });
  const seasonal = resolvePdfDesign({ campaignId: "christmas", watermarkMode: "auto" });
  assert.equal(normal.watermark.includeLogo, true);
  assert.equal(normal.watermark.text, "");
  assert.equal(seasonal.watermark.includeLogo, false);
  assert.equal(seasonal.watermark.text, "FELIZ NAVIDAD");
  assert.equal(seasonal.campaignName, "Navidad");
});

test("watermark options support brand, campaign, combined, no-watermark and bounded settings", () => {
  const combined = resolvePdfDesign({
    campaignId: "halloween",
    watermarkMode: "combined",
    watermarkPosition: "tile",
    watermarkOpacity: 99,
    watermarkSize: 5,
  });
  assert.equal(combined.watermark.includeLogo, true);
  assert.equal(combined.watermark.text, "HALLOWEEN");
  assert.equal(combined.watermark.position, "tile");
  assert.equal(combined.watermark.opacity, 0.15);
  assert.equal(combined.watermark.size, 20);
  const none = resolvePdfDesign({ watermarkMode: "none" });
  assert.equal(none.watermark.enabled, false);
  assert.equal(resolvePdfDesign({ watermarkMode: "campaign", watermarkText: "JB EXCLUSIVO" }).watermark.text, "JB EXCLUSIVO");
  const brandedCustom = resolvePdfDesign({ watermarkMode: "brand", watermarkText: "MARCA ESPECIAL" });
  assert.equal(brandedCustom.watermark.includeLogo, true);
  assert.equal(brandedCustom.watermark.text, "MARCA ESPECIAL");
});

test("custom campaign and watermark copy are bounded and HTML-escaped in PDF output", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "test", name: "Perfume de prueba", status: "published", productType: "perfume", attributes: {} }],
    logoUrl: "https://site.example.test/logo.svg",
    watermarkUrl: "https://site.example.test/logo.svg",
    design: {
      templateId: "luxury",
      campaignId: "custom",
      customCampaignName: "<script>Campaña</script>",
      watermarkMode: "combined",
      watermarkText: "<img src=x onerror=alert(1)>",
      watermarkPosition: "diagonal",
      watermarkOpacity: 10,
      watermarkSize: 60,
    },
  });
  assert.match(html, /pdf-template-luxury/u);
  assert.match(html, /pdf-template-luxury \.header/u);
  assert.match(html, /&lt;script&gt;Campaña&lt;\/script&gt;/u);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/u);
  assert.match(html, /watermark--diagonal/u);
  assert.match(html, /data-watermark="true"/u);
  assert.match(html, /--watermark-opacity:0\.1/u);
  assert.doesNotMatch(html, /<script>Campaña<\/script>/u);
});

test("no-watermark mode omits the watermark layer even when a logo URL is available", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "test", name: "Perfume de prueba", status: "published", productType: "perfume", attributes: {} }],
    watermarkUrl: "https://site.example.test/logo.svg",
    design: { watermarkMode: "none" },
  });
  assert.doesNotMatch(html, /class="watermark/u);
});

test("Admin exposes the PDF design selector and applies it to both preview and generation", () => {
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  for (const id of ["pdf-design-dialog", "pdf-template", "pdf-campaign", "pdf-watermark-mode", "pdf-watermark-opacity", "pdf-watermark-size", "pdf-watermark-position"]) {
    assert.ok(admin.includes(`id="${id}"`), `Admin contains ${id}`);
  }
  assert.ok(admin.includes('<option value="mothers-day">Día de la Madre</option>'));
  assert.ok(admin.includes('<option value="fathers-day">Día del Padre</option>'));
  assert.ok(script.includes('$("#preview-pdf").addEventListener("click", openPdfDesignDialog)'));
  assert.ok(script.includes('$("#export-pdf").addEventListener("click", openPdfDesignDialog)'));
  assert.ok(script.includes('void generateCatalogPdf({ printImmediately, design })'));
  assert.ok(styles.includes(".pdf-design-dialog::backdrop"));
  assert.ok(styles.includes("@media(max-width:560px)"));
});
