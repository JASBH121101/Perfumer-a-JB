const CAMPAIGN_DEFINITIONS = [
  {
    id: "none", name: "Sin campaña", accent: "#9a7747", deep: "#5a4328",
    paper: "#fbf8f2", ink: "#34291e", kicker: "", subtitle: "", badge: "", motif: "none",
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
    id: "custom", name: "Campaña personalizada", accent: "#9a7747", deep: "#55432f",
    paper: "#f7f2e8", ink: "#3f3427", kicker: "UNA EDICIÓN ESPECIAL JB",
    subtitle: "Una selección preparada para una ocasión especial.",
    badge: "EDICIÓN ESPECIAL", motif: "custom",
  },
];

const clean = value => String(value ?? "").trim();

export function getStorefrontCampaignOptions() {
  return CAMPAIGN_DEFINITIONS.map(({ id, name }) => ({ id, name }));
}

export function resolveStorefrontCampaignDesign(options = {}) {
  const campaign = CAMPAIGN_DEFINITIONS.find(item => item.id === options.campaignId)
    || CAMPAIGN_DEFINITIONS[0];
  const customCampaignName = clean(options.customCampaignName).slice(0, 60);
  const campaignName = campaign.id === "custom"
    ? (customCampaignName || "Campaña especial")
    : campaign.name;

  return Object.freeze({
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
  });
}
