const TEMPLATE_DEFINITIONS = [
  { id: "classic", name: "Clásica", description: "Presentación clara alternativa.", accent: "#D4AF37", paper: "#F6F2E9" },
  { id: "editorial", name: "Editorial", description: "Composición de revista, jerarquía tipográfica y fichas con ritmo editorial.", accent: "#D4AF37", paper: "#F6F2E9" },
  { id: "luxury", name: "Luxury", description: "Lujo oscuro, carbón, dorado oficial MAISON JB y tipografía refinada.", accent: "#D4AF37", paper: "#1E1E1E" },
  { id: "modern", name: "Comercial", description: "Composición contemporánea, bloques de color y lectura dinámica.", accent: "#5A0D1C", paper: "#F6F2E9" },
  { id: "minimal", name: "Minimalista", description: "Diseño limpio, tipografía ligera, divisores discretos y máximo espacio visual.", accent: "#5A0D1C", paper: "#ffffff" },
];

const CAMPAIGN_DEFINITIONS = [
  {
    id: "none", name: "Sin campaña", accent: "#D4AF37", deep: "#5A0D1C",
    paper: "#F6F2E9", ink: "#1E1E1E", kicker: "", subtitle: "", badge: "", motif: "none",
  },
  {
    id: "valentines", name: "San Valentín", accent: "#b44765", deep: "#63263d",
    paper: "#fff0f4", ink: "#54283a", kicker: "CELEBRÁ EL AMOR",
    subtitle: "Fragancias para compartir momentos que se quedan en la memoria.",
    badge: "EDICIÓN PARA DOS", motif: "heart",
  },
  {
    id: "mothers-day", name: "Día de la Madre", accent: "#aa788b", deep: "#694353",
    paper: "#fff5f6", ink: "#4c3540", kicker: "CON CARIÑO, PARA MAMÁ",
    subtitle: "Una selección delicada para celebrar a quien hace cada día especial.",
    badge: "EDICIÓN FLORAL", motif: "flower",
  },
  {
    id: "fathers-day", name: "Día del Padre", accent: "#526f8b", deep: "#203c58",
    paper: "#eef3f8", ink: "#24394d", kicker: "ESTILO QUE DEJA HUELLA",
    subtitle: "Aromas con carácter para celebrar su esencia y personalidad.",
    badge: "SELECCIÓN ESPECIAL", motif: "crest",
  },
  {
    id: "agostinas", name: "Fiestas Agostinas", accent: "#bd7137", deep: "#713d21",
    paper: "#fff3e3", ink: "#57351f", kicker: "CELEBRÁ NUESTRAS FIESTAS",
    subtitle: "Aromas para acompañar encuentros, tradición y celebración.",
    badge: "EDICIÓN AGOSTINA", motif: "sun",
  },
  {
    id: "independence", name: "Independencia", accent: "#28558a", deep: "#173b68",
    paper: "#eef4fb", ink: "#203b5a", kicker: "ORGULLO QUE NOS UNE",
    subtitle: "Una selección inspirada en nuestra identidad y espíritu nicaragüense.",
    badge: "EDICIÓN AZUL Y BLANCO", motif: "star",
  },
  {
    id: "halloween", name: "Halloween", accent: "#b46b32", deep: "#321f35",
    paper: "#28202e", ink: "#fff0df", kicker: "UNA ESENCIA MISTERIOSA",
    subtitle: "Fragancias intensas para una temporada fuera de lo común.",
    badge: "EDICIÓN NOCTURNA", motif: "moon",
  },
  {
    id: "black-november", name: "Black November", accent: "#c5a15d", deep: "#171411",
    paper: "#211e1a", ink: "#f8efdf", kicker: "OPORTUNIDADES QUE BRILLAN",
    subtitle: "Descubrí tus fragancias favoritas en una selección especial.",
    badge: "EDICIÓN BLACK", motif: "spark",
  },
  {
    id: "christmas", name: "Navidad", accent: "#c5a15d", deep: "#194637",
    paper: "#edf5ef", ink: "#203d32", kicker: "COMPARTÍ LA MAGIA",
    subtitle: "Detalles aromáticos para regalar, celebrar y crear recuerdos.",
    badge: "EDICIÓN NAVIDEÑA", motif: "winter",
  },
  {
    id: "custom", name: "Campaña personalizada", accent: "#D4AF37", deep: "#5A0D1C",
    paper: "#F6F2E9", ink: "#1E1E1E", kicker: "UNA EDICIÓN ESPECIAL JB",
    subtitle: "Una selección preparada para una ocasión especial.",
    badge: "EDICIÓN ESPECIAL", motif: "custom",
  },
];

const WATERMARK_MODES = new Set(["brand", "none"]);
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
  const template = TEMPLATE_DEFINITIONS.find(item => item.id === options.templateId) || TEMPLATE_DEFINITIONS.find(item => item.id === "luxury");
  const campaign = CAMPAIGN_DEFINITIONS.find(item => item.id === options.campaignId) || CAMPAIGN_DEFINITIONS[0];
  const watermarkMode = WATERMARK_MODES.has(options.watermarkMode) ? options.watermarkMode : "brand";
  const position = WATERMARK_POSITIONS.has(options.watermarkPosition) ? options.watermarkPosition : "center";
  const customCampaignName = clean(options.customCampaignName).slice(0, 60);
  const campaignName = campaign.id === "custom"
    ? (customCampaignName || "Campaña especial")
    : campaign.name;
  const watermarkEnabled = false; // Bloque 3: el catálogo PDF ya no renderiza marcas de agua.
  const opacity = boundedNumber(options.watermarkOpacity, 22, 5, 35);
  const size = boundedNumber(options.watermarkSize, 72, 35, 90);
  const accent = campaign.id === "none" ? template.accent : campaign.accent;

  return Object.freeze({
    templateId: template.id,
    templateName: template.name,
    campaignId: campaign.id,
    campaignName: campaign.id === "none" ? "" : campaignName,
    campaignKicker: campaign.kicker,
    campaignSubtitle: campaign.subtitle,
    campaignBadge: campaign.badge,
    campaignMotif: campaign.motif,
    campaignTheme: Object.freeze({
      accent: campaign.accent,
      deep: campaign.deep,
      paper: campaign.paper,
      ink: campaign.ink,
    }),
    accent,
    paper: template.paper,
    watermark: Object.freeze({
      enabled: watermarkEnabled,
      includeLogo: watermarkEnabled,
      text: "",
      position,
      opacity: opacity / 100,
      size,
    }),
  });
}
