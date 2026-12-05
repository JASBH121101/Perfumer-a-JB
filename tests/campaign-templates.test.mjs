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
  assert.equal(design.watermark.enabled, false);
  assert.equal(design.watermark.includeLogo, false);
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

test("campaign identity is carried into the product cards as well as the hero", () => {
  const products = [{ id: "test", name: "Fragancia de prueba", status: "published", productType: "perfume", attributes: {} }];
  for (const id of ["valentines","mothers-day","fathers-day","agostinas","independence","halloween","black-november","christmas","custom"]) {
    const html = buildCatalogPdfHtml({ products, design: { campaignId: id } });
    assert.ok(html.includes("body.pdf-campaign-" + id + " .product-card"), id + " styles the product cards");
    assert.ok(html.includes("body.pdf-campaign-" + id + " .section-title"), id + " styles section headings");
  }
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
  assert.ok(pdf.includes("body.pdf-template-minimal .footer{border-color:#ececec;color:#666"), "Minimal footer text keeps WCAG AA contrast on the template background");
});

test("The official Perfumería JB logo remains the PDF header asset and contains its readable identity", () => {
  const logo = readFileSync(new URL("../public/assets/logo-perfumeria-jb.svg", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(logo, /<title id="title">Perfumería JB<\/title>/u);
  assert.match(logo, /<desc id="desc">Emblema circular dorado/u);
  assert.match(logo, />JB<\/text>/u);
  assert.match(logo, />PERFUMERÍA JB<\/text>/u);
  assert.match(admin, /new URL\("\/assets\/logo-perfumeria-jb\.svg", location\.origin\)/u);
  assert.match(admin, /logoUrl: officialLogoUrl/u);
  assert.doesNotMatch(admin, /watermarkUrl|pdf-watermark/u);
});

test("PDF preview and print omit the watermark layer", () => {
  const pdf = readFileSync(new URL("../public/assets/catalog-pdf.js", import.meta.url), "utf8");
  const html = buildCatalogPdfHtml({
    products: [{ id: "p", name: "Perfume", status: "published", productType: "perfume", attributes: {} }],
    watermarkUrl: "https://site.example.test/logo.svg",
    design: { watermarkMode: "brand" },
  });
  assert.equal(pdf.includes(".watermark{"), false, "PDF stylesheet has no watermark layer");
  assert.doesNotMatch(html, /class="watermark|data-watermark="true"/u);
});


test("Every campaign disables legacy watermark settings", () => {
  for (const campaign of getPdfCampaignOptions()) {
    const design = resolvePdfDesign({ campaignId: campaign.id, watermarkMode: "brand" });
    assert.equal(design.watermark.enabled, false, campaign.id + " disables PDF watermark");
    assert.equal(design.watermark.includeLogo, false, campaign.id + " omits the logo watermark");
    assert.equal(design.watermark.text, "", campaign.id + " never substitutes campaign lettering");
  }
});

test("Default and seasonal designs keep legacy watermark settings disabled", () => {
  const normal = resolvePdfDesign({ campaignId: "none" });
  const seasonal = resolvePdfDesign({ campaignId: "christmas" });
  assert.equal(normal.watermark.includeLogo, false);
  assert.equal(normal.watermark.text, "");
  assert.equal(seasonal.watermark.includeLogo, false);
  assert.equal(seasonal.watermark.text, "");
  assert.equal(seasonal.campaignName, "Navidad");
});

test("Legacy watermark options cannot activate a PDF watermark", () => {
  const branded = resolvePdfDesign({
    campaignId: "halloween",
    watermarkMode: "brand",
    watermarkPosition: "tile",
    watermarkOpacity: 99,
    watermarkSize: 5,
    watermarkText: "NO DEBE REEMPLAZAR EL LOGO",
  });
  assert.equal(branded.watermark.enabled, false);
  assert.equal(branded.watermark.includeLogo, false);
  assert.equal(branded.watermark.text, "");
  assert.equal(branded.watermark.position, "tile");
  assert.equal(branded.watermark.opacity, 0.35);
  assert.equal(branded.watermark.size, 35);
  const none = resolvePdfDesign({ watermarkMode: "none" });
  assert.equal(none.watermark.enabled, false);
  assert.equal(none.watermark.includeLogo, false);
});

test("Custom campaign name is bounded and HTML-escaped without watermark content", () => {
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
  assert.doesNotMatch(html, /watermark--diagonal/u);
  assert.doesNotMatch(html, /data-watermark="true"/u);
  assert.doesNotMatch(html, /--watermark-opacity/u);
  assert.doesNotMatch(html, /watermark-text/u);
  assert.doesNotMatch(html, /<script>Campaña<\/script>/u);
});

test("Legacy watermark options cannot render a layer even when a logo URL is available", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "test", name: "Perfume de prueba", status: "published", productType: "perfume", attributes: {} }],
    watermarkUrl: "https://site.example.test/logo.svg",
    design: { watermarkMode: "none" },
  });
  assert.doesNotMatch(html, /class="watermark|data-watermark="true"/u);
});

test("Admin exposes the PDF design selector and applies it to both preview and generation", () => {
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const script = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
  const adminScript = script;
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v69/u, "Admin shell cache rotates with the watermark-free dialog");
  assert.doesNotMatch(serviceWorker, /perfumeria-jb-admin-shell-v32/u, "Old shell cache must not remain active");
  assert.doesNotMatch(serviceWorker, /perfumeria-jb-admin-shell-v34/u, "Previous shell cache must be invalidated for watermark legibility updates");
  assert.ok(serviceWorker.includes("request.mode") && serviceWorker.includes("fetch(request)"), "Admin HTML must remain network-only to avoid stale UI");
  assert.doesNotMatch(admin, /pdf-watermark|Marca de agua|Texto personalizado de marca de agua|Opacidad|Patrón repetido/iu,
    "The PDF dialog no longer exposes watermark controls");
  assert.doesNotMatch(adminScript, /watermarkUrl|pdf-watermark|watermarkMode|watermarkOpacity|watermarkSize|watermarkPosition/u,
    "Admin no longer reads or transmits retired watermark settings");
  assert.match(admin, /El logotipo oficial de Perfumería JB se conserva en el encabezado/u);
  assert.match(adminScript, /logoUrl: officialLogoUrl/u);
  for (const id of ["pdf-design-dialog", "pdf-template", "pdf-campaign"]) {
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
