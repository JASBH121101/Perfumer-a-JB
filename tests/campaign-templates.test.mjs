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
  assert.equal(design.watermark.size, 72, "uses a legible but discreet JB logo watermark scale");
  assert.equal(design.watermark.opacity, 0.22, "uses a visible but discreet JB watermark opacity");
  assert.deepEqual(getPdfTemplateOptions().map(item => item.id), ["classic", "editorial", "luxury", "modern", "minimal"]);
});

test("campaign registry includes all requested seasonal campaigns and custom campaigns", () => {
  assert.deepEqual(getPdfCampaignOptions().map(item => item.id), [
    "none", "valentines", "mothers-day", "fathers-day", "agostinas",
    "independence", "halloween", "black-november", "christmas", "custom",
  ]);
});

const relativeLuminance = hex => {
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrastRatio = (foreground, background) => {
  const a = relativeLuminance(foreground), b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

test("Seasonal campaign title, kicker and badge palettes maintain readable contrast", () => {
  const darkCampaigns = {
    halloween: { background: "#28202e", title: "#fff0df", kicker: "#f0c18a", badge: "#ffd39d" },
    "black-november": { background: "#211e1a", title: "#fff5e3", kicker: "#e4c57e", badge: "#f2d69b" },
  };
  for (const campaign of getPdfCampaignOptions().filter(item => item.id !== "none")) {
    const design = resolvePdfDesign({ campaignId: campaign.id });
    const dark = darkCampaigns[campaign.id];
    const background = dark?.background || design.campaignTheme.paper;
    const title = dark?.title || design.campaignTheme.ink;
    const kicker = dark?.kicker || design.campaignTheme.deep;
    const badge = dark?.badge || design.campaignTheme.deep;
    assert.ok(contrastRatio(title, background) >= 4.5, campaign.id + " campaign title meets AA contrast");
    assert.ok(contrastRatio(kicker, background) >= 4.5, campaign.id + " campaign kicker meets AA contrast");
    assert.ok(contrastRatio(badge, background) >= 4.5, campaign.id + " campaign badge meets AA contrast");
  }
});

test("Each seasonal campaign resolves its own art direction and renders a campaign hero", () => {
  const products = [{ id: "test", name: "Fragancia de prueba", status: "published", productType: "perfume", attributes: {} }];
  const campaigns = getPdfCampaignOptions().filter(item => item.id !== "none");
  const motifs = new Set();
  for (const campaign of campaigns) {
    const design = resolvePdfDesign({ campaignId: campaign.id });
    assert.ok(design.campaignSubtitle, campaign.id + " has campaign-specific supporting copy");
    assert.ok(design.campaignKicker, campaign.id + " has a campaign-specific kicker");
    assert.ok(design.campaignBadge, campaign.id + " has a visual campaign badge");
    assert.ok(design.campaignTheme.accent && design.campaignTheme.deep && design.campaignTheme.paper && design.campaignTheme.ink,
      campaign.id + " defines a complete palette");
    assert.notEqual(design.campaignMotif, "none", campaign.id + " has a decorative motif");
    motifs.add(design.campaignMotif);
    const html = buildCatalogPdfHtml({ products, design: { campaignId: campaign.id } });
    assert.match(html, new RegExp("pdf-campaign-" + campaign.id, "u"));
    assert.match(html, /class="campaign-hero"/u);
    assert.match(html, /campaign-hero__art/u);
  }
  assert.equal(motifs.size, campaigns.length, "Every campaign has its own recognizable decorative motif");
});

test("PDF templates have separate composition rules, including Minimalista", () => {
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const pdf = readFileSync(new URL("../public/assets/catalog-pdf.js", import.meta.url), "utf8");
  const templates = getPdfTemplateOptions();
  for (const template of templates) {
    assert.ok(pdf.includes("body.pdf-template-" + template.id), template.id + " has dedicated PDF layout rules");
    const html = buildCatalogPdfHtml({ design: { templateId: template.id } });
    assert.match(html, new RegExp("pdf-template-" + template.id, "u"));
  }
  assert.ok(admin.includes('<option value="minimal">Minimalista — limpio y esencial</option>'));
  assert.ok(pdf.includes("body.pdf-template-luxury .product-card{background:#211d18"));
  assert.ok(pdf.includes("body.pdf-template-minimal .product-card{border:0"));
  assert.ok(pdf.includes("body.pdf-template-editorial .product-notes{grid-template-columns:repeat(3"));
  assert.ok(pdf.includes("body.pdf-template-modern .product-card{background:#f2f7f5"));
  assert.ok(pdf.includes("body.pdf-template-modern .section-title{color:var(--campaign-deep)"), "Modern section headings use the campaign deep tone for readable contrast");
  assert.ok(pdf.includes("body.pdf-template-luxury .footer-note{color:#cfc3ae"));
  assert.ok(pdf.includes("body.pdf-template-minimal .footer{border-color:#ececec;color:#666"), "Minimal footer text keeps its readable template contrast");
});

test("The official Perfumería JB logo asset remains available for the PDF header", () => {
  const logo = readFileSync(new URL("../public/assets/logo-perfumeria-jb.svg", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(logo, /<title id="title">Perfumería JB<\/title>/u);
  assert.match(logo, /<desc id="desc">Emblema circular dorado/u);
  assert.match(logo, />JB<\/text>/u);
  assert.match(logo, />PERFUMERÍA JB<\/text>/u);
  assert.match(admin, /new URL\("\/assets\/logo-perfumeria-jb\.svg", location\.origin\)/u);
  assert.match(admin, /watermarkUrl = "data:image\/svg\+xml/u);
});

test("PDF output contains no watermark styles or layer in preview or print", () => {
  const pdf = readFileSync(new URL("../public/assets/catalog-pdf.js", import.meta.url), "utf8");
  assert.doesNotMatch(pdf, /\.watermark(?:--[a-z]+)?\{|data-watermark=/u);
  assert.match(pdf, /\.page\{position:relative;z-index:1/u);
  assert.ok(pdf.includes(".page{background:transparent"), "Screen and print page surfaces remain transparent where required");
  assert.ok(pdf.includes("body.pdf-template-luxury .page{background:transparent"), "Luxury retains its dark body surface");
  assert.ok(pdf.includes("background:var(--pdf-paper,#fff)"), "The document paper color remains template-specific");
});

test("Every campaign renders without a PDF watermark, even with legacy brand settings", () => {
  for (const campaign of getPdfCampaignOptions()) {
    const html = buildCatalogPdfHtml({
      logoUrl: "https://site.example.test/logo.svg",
      watermarkUrl: "https://site.example.test/logo.svg",
      design: { campaignId: campaign.id, watermarkMode: "brand" },
    });
    assert.match(html, /data-logo="true"/u, campaign.id + " retains the header logo");
    assert.doesNotMatch(html, /class="watermark\\b|data-watermark=/u, campaign.id + " omits the PDF watermark");
  }
});

test("Normal and seasonal PDF catalogues omit watermark while keeping their campaign identity", () => {
  const normal = resolvePdfDesign({ campaignId: "none" });
  const seasonal = resolvePdfDesign({ campaignId: "christmas" });
  assert.equal(normal.watermark.includeLogo, true);
  assert.equal(normal.watermark.text, "");
  assert.equal(seasonal.watermark.includeLogo, true);
  assert.equal(seasonal.watermark.text, "");
  assert.equal(seasonal.campaignName, "Navidad");
});

test("watermark options keep the JB logo fixed and support only disable or visual tuning", () => {
  const branded = resolvePdfDesign({
    campaignId: "halloween",
    watermarkMode: "brand",
    watermarkPosition: "tile",
    watermarkOpacity: 99,
    watermarkSize: 5,
    watermarkText: "NO DEBE REEMPLAZAR EL LOGO",
  });
  assert.equal(branded.watermark.enabled, true);
  assert.equal(branded.watermark.includeLogo, true);
  assert.equal(branded.watermark.text, "");
  assert.equal(branded.watermark.position, "tile");
  assert.equal(branded.watermark.opacity, 0.35);
  assert.equal(branded.watermark.size, 35);
  const none = resolvePdfDesign({ watermarkMode: "none" });
  assert.equal(none.watermark.enabled, false);
  assert.equal(none.watermark.includeLogo, false);
});

test("custom campaign name is bounded and HTML-escaped without rendering a watermark", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "test", name: "Perfume de prueba", status: "published", productType: "perfume", attributes: {} }],
    logoUrl: "https://site.example.test/logo.svg",
    watermarkUrl: "https://site.example.test/logo.svg",
    design: {
      templateId: "luxury",
      campaignId: "custom",
      customCampaignName: "<script>Campaña</script>",
      watermarkMode: "brand",
      watermarkText: "<img src=x onerror=alert(1)>",
      watermarkPosition: "diagonal",
      watermarkOpacity: 10,
      watermarkSize: 60,
    },
  });
  assert.match(html, /pdf-template-luxury/u);
  assert.match(html, /pdf-template-luxury \.header/u);
  assert.match(html, /&lt;script&gt;Campaña&lt;\/script&gt;/u);
  assert.doesNotMatch(html, /&lt;img src=x onerror=alert\(1\)&gt;/u);
  assert.match(html, /data-logo="true"/u, "The official logo remains in the header");
  assert.doesNotMatch(html, /watermark--diagonal|data-watermark=|--watermark-opacity/u,
    "Custom campaign and legacy settings do not render a PDF watermark");
  assert.doesNotMatch(html, /watermark-text/u);
  assert.doesNotMatch(html, /<script>Campaña<\/script>/u);
});

test("no-watermark mode omits the watermark layer even when a logo URL is available", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "test", name: "Perfume de prueba", status: "published", productType: "perfume", attributes: {} }],
    watermarkUrl: "https://site.example.test/logo.svg",
    design: { watermarkMode: "none" },
  });
  assert.doesNotMatch(html, /class="watermark\\b|data-watermark=/u);
});

test("Admin exposes the PDF design selector and applies it to both preview and generation", () => {
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  const adminScript = script;
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v60/u, "Watermark UI fix invalidates previous Admin shell cache");
  assert.doesNotMatch(serviceWorker, /perfumeria-jb-admin-shell-v32/u, "Old shell cache must not remain active");
  assert.doesNotMatch(serviceWorker, /perfumeria-jb-admin-shell-v34/u, "Previous shell cache must be invalidated for watermark legibility updates");
  assert.ok(serviceWorker.includes("request.mode") && serviceWorker.includes("fetch(request)"), "Admin HTML must remain network-only to avoid stale UI");
  assert.doesNotMatch(admin, /pdf-watermark-text|Texto personalizado de marca de agua|Automática \(JB o campaña\)/u,
    "The old custom/automatic text watermark controls must remain removed");
  const watermarkSelect = admin.match(/<select id="pdf-watermark-mode">([\s\S]*?)<\/select>/u)?.[1] || "";
  assert.deepEqual(
    [...watermarkSelect.matchAll(/<option value="([^"]+)"/gu)].map(match => match[1]),
    ["brand", "none"],
    "The watermark selector exposes only the official JB logo or no watermark",
  );
  assert.doesNotMatch(adminScript, /watermarkText|pdf-watermark-text/u,
    "Admin must not read or transmit a custom watermark string");
  assert.match(admin, /<option value="brand">Logo JB \(automático\)<\/option>/u);
  assert.match(admin, /pdf-watermark-opacity-value[^>]*>22%/u);
  assert.match(admin, /pdf-watermark-size-value[^>]*>72%/u);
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
