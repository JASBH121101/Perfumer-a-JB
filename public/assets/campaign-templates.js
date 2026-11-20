const TEMPLATE_DEFINITIONS = [
  { id: "classic", name: "JB Clásica", description: "Identidad habitual de Perfumería JB.", accent: "#9a7747", paper: "#ffffff" },
  { id: "editorial", name: "Editorial", description: "Composición limpia con acentos cálidos y tipografía editorial.", accent: "#82674b", paper: "#fffdfa" },
  { id: "luxury", name: "Luxury", description: "Cabecera oscura, detalles dorados y presentación premium.", accent: "#b28b56", paper: "#ffffff" },
  { id: "modern", name: "Comercial", description: "Contraste claro y fichas de producto más dinámicas.", accent: "#35665e", paper: "#ffffff" },
];

const CAMPAIGN_DEFINITIONS = [
  { id: "none", name: "Sin campaña", watermark: "PERFUMERÍA JB", accent: "#9a7747" },
  { id: "valentines", name: "San Valentín", watermark: "SAN VALENTÍN", accent: "#a84562" },
  { id: "mothers-day", name: "Día de la Madre", watermark: "DÍA DE LA MADRE", accent: "#a56f80" },
  { id: "fathers-day", name: "Día del Padre", watermark: "DÍA DEL PADRE", accent: "#53687d" },
  { id: "agostinas", name: "Fiestas Agostinas", watermark: "FIESTAS AGOSTINAS", accent: "#b76c30" },
  { id: "independence", name: "Independencia", watermark: "ORGULLO NICARAGÜENSE", accent: "#28558a" },
  { id: "halloween", name: "Halloween", watermark: "HALLOWEEN", accent: "#9b5a2c" },
  { id: "black-november", name: "Black November", watermark: "BLACK NOVEMBER", accent: "#8b7048" },
  { id: "christmas", name: "Navidad", watermark: "FELIZ NAVIDAD", accent: "#9b3f36" },
  { id: "custom", name: "Campaña personalizada", watermark: "", accent: "#9a7747" },
];

const WATERMARK_MODES = new Set(["auto", "brand", "campaign", "combined", "none"]);
const WATERMARK_POSITIONS = new Set(["center", "diagonal", "tile"]);
const clean = value => String(value ?? "").trim();

function boundedNumber(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export function getPdfTemplateOptions() {
  return TEMPLATE_DEFINITIONS.map(({ id, name, description }) => ({ id, name, description }));
}

export function getPdfCampaignOptions() {
  return CAMPAIGN_DEFINITIONS.map(({ id, name }) => ({ id, name }));
}

export function resolvePdfDesign(options = {}) {
  const template = TEMPLATE_DEFINITIONS.find(item => item.id === options.templateId) || TEMPLATE_DEFINITIONS[0];
  const campaign = CAMPAIGN_DEFINITIONS.find(item => item.id === options.campaignId) || CAMPAIGN_DEFINITIONS[0];
  const requestedMode = WATERMARK_MODES.has(options.watermarkMode) ? options.watermarkMode : "auto";
  const watermarkMode = requestedMode === "auto"
    ? (campaign.id === "none" ? "brand" : "campaign")
    : requestedMode;
  const position = WATERMARK_POSITIONS.has(options.watermarkPosition) ? options.watermarkPosition : "center";
  const customCampaignName = clean(options.customCampaignName).slice(0, 60);
  const customWatermarkText = clean(options.watermarkText).slice(0, 48);
  const campaignName = campaign.id === "custom"
    ? (customCampaignName || "Campaña especial")
    : campaign.name;
  const campaignWatermark = campaign.id === "custom"
    ? (customWatermarkText || campaignName.toLocaleUpperCase("es"))
    : campaign.watermark;
  const watermarkText = customWatermarkText || campaignWatermark;
  const includeLogo = watermarkMode === "brand" || watermarkMode === "combined";
  const includeCampaignText = watermarkMode === "campaign" || watermarkMode === "combined" || Boolean(customWatermarkText);
  const watermarkEnabled = watermarkMode !== "none";
  const opacity = boundedNumber(options.watermarkOpacity, 6.5, 2, 15);
  const size = boundedNumber(options.watermarkSize, 52, 20, 80);
  const accent = campaign.id === "none" ? template.accent : campaign.accent;

  return Object.freeze({
    templateId: template.id,
    templateName: template.name,
    campaignId: campaign.id,
    campaignName: campaign.id === "none" ? "" : campaignName,
    accent,
    paper: template.paper,
    watermark: Object.freeze({
      enabled: watermarkEnabled,
      includeLogo: watermarkEnabled && includeLogo,
      text: watermarkEnabled && includeCampaignText ? watermarkText : "",
      position,
      opacity: opacity / 100,
      size,
    }),
  });
}
