export const STOREFRONT_TEMPLATES = Object.freeze(["classic", "editorial", "luxury", "modern"]);

export const STOREFRONT_CAMPAIGNS = Object.freeze({
  none: "Sin campaña",
  valentines: "San Valentín",
  "mothers-day": "Día de la Madre",
  "fathers-day": "Día del Padre",
  agostinas: "Fiestas Agostinas",
  independence: "Independencia",
  halloween: "Halloween",
  "black-november": "Black November",
  christmas: "Navidad",
  custom: "Campaña personalizada",
});

export const MAX_CURATED_COLLECTIONS = 12;
export const MAX_CURATED_PRODUCTS = 48;

export const DEFAULT_STOREFRONT_SETTINGS = Object.freeze({
  template: "luxury",
  campaignId: "none",
  customCampaignName: "",
  campaignEnabled: false,
  startsAt: null,
  endsAt: null,
  curatedCollections: Object.freeze([]),
  heroCarouselEnabled: false,
  heroProductIds: Object.freeze([]),
  heroCarouselMode: "manual",
  heroCarouselIntervalSeconds: 8,
});

function normalizeCuratedCollections(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new TypeError("Las colecciones curadas deben ser una lista");
  if (value.length > MAX_CURATED_COLLECTIONS) throw new TypeError("Se permiten hasta " + MAX_CURATED_COLLECTIONS + " colecciones curadas");
  const ids = new Set();
  return value.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("La colección " + (index + 1) + " no es válida");
    const id = String(item.id ?? "").trim().toLowerCase();
    const name = String(item.name ?? "").trim().replace(/\s+/gu, " ");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id) || id.length > 40) throw new TypeError("El identificador de la colección no es válido");
    if (ids.has(id)) throw new TypeError("No se permiten identificadores de colección duplicados");
    ids.add(id);
    if (name.length < 2 || name.length > 50) throw new TypeError("El nombre de la colección debe contener entre 2 y 50 caracteres");
    if (!Array.isArray(item.productIds) || item.productIds.length < 1 || item.productIds.length > MAX_CURATED_PRODUCTS) {
      throw new TypeError("Cada colección debe incluir entre 1 y " + MAX_CURATED_PRODUCTS + " productos");
    }
    const productIds = [];
    const seenProducts = new Set();
    for (const rawId of item.productIds) {
      if (typeof rawId !== "string") throw new TypeError("Los identificadores de producto deben ser texto");
      const productId = rawId.trim();
      if (!productId || productId.length > 160 || !/^[a-zA-Z0-9:_-]+$/u.test(productId)) throw new TypeError("Un identificador de producto no es válido");
      if (seenProducts.has(productId)) continue;
      seenProducts.add(productId);
      productIds.push(productId);
    }
    if (!productIds.length) throw new TypeError("Cada colección debe incluir al menos un producto");
    return { id, name, productIds };
  });
}


function normalizeHeroProductIds(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new TypeError("Los productos del carrusel deben ser una lista");
  if (value.length > 8) throw new TypeError("El carrusel admite hasta 8 productos");
  const seen = new Set();
  const ids = [];
  for (const rawId of value) {
    if (typeof rawId !== "string") throw new TypeError("Los identificadores del carrusel deben ser texto");
    const id = rawId.trim();
    if (!id || id.length > 160 || !/^[a-zA-Z0-9:_-]+$/u.test(id)) throw new TypeError("Un identificador del carrusel no es válido");
    if (seen.has(id)) throw new TypeError("No se permiten productos duplicados en el carrusel");
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

function normalizeTimestamp(value, fieldName) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 40) {
    throw new TypeError(fieldName + " debe ser una fecha válida");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new TypeError(fieldName + " debe ser una fecha válida");
  return new Date(timestamp).toISOString();
}

export function normalizeStorefrontSettings(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La configuración de la tienda debe ser un objeto");
  }

  const template = String(input.template ?? DEFAULT_STOREFRONT_SETTINGS.template);
  if (!STOREFRONT_TEMPLATES.includes(template)) {
    throw new TypeError("La plantilla del catálogo no es válida");
  }

  const campaignId = String(input.campaignId ?? DEFAULT_STOREFRONT_SETTINGS.campaignId);
  if (!Object.hasOwn(STOREFRONT_CAMPAIGNS, campaignId)) {
    throw new TypeError("La campaña seleccionada no es válida");
  }

  const customCampaignName = String(input.customCampaignName ?? "").trim();
  if (customCampaignName.length > 60) {
    throw new TypeError("El nombre de la campaña admite hasta 60 caracteres");
  }
  if (campaignId === "custom" && !customCampaignName) {
    throw new TypeError("Escribí el nombre de la campaña personalizada");
  }

  if (input.campaignEnabled !== undefined && typeof input.campaignEnabled !== "boolean") {
    throw new TypeError("El estado de la campaña debe ser verdadero o falso");
  }
  const campaignEnabled = campaignId !== "none" && input.campaignEnabled === true;
  if (input.heroCarouselEnabled !== undefined && typeof input.heroCarouselEnabled !== "boolean") {
    throw new TypeError("El estado del carrusel debe ser verdadero o falso");
  }
  const heroCarouselEnabled = input.heroCarouselEnabled === true;
  const heroProductIds = normalizeHeroProductIds(input.heroProductIds);
  const heroCarouselMode = input.heroCarouselMode ?? DEFAULT_STOREFRONT_SETTINGS.heroCarouselMode;
  if (!["manual", "automatic", "intelligent"].includes(heroCarouselMode)) {
    throw new TypeError("El modo del carrusel debe ser manual, automático o inteligente");
  }
  const heroCarouselIntervalSeconds = input.heroCarouselIntervalSeconds ?? DEFAULT_STOREFRONT_SETTINGS.heroCarouselIntervalSeconds;
  if (!Number.isInteger(heroCarouselIntervalSeconds) || heroCarouselIntervalSeconds < 5 || heroCarouselIntervalSeconds > 60) {
    throw new TypeError("El intervalo del carrusel debe ser un número entero entre 5 y 60 segundos");
  }
  const startsAt = normalizeTimestamp(input.startsAt, "La fecha de inicio");
  const endsAt = normalizeTimestamp(input.endsAt, "La fecha de finalización");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new TypeError("La finalización debe ser posterior al inicio de la campaña");
  }

  return {
    template,
    campaignId,
    customCampaignName,
    campaignEnabled,
    startsAt,
    endsAt,
    curatedCollections: normalizeCuratedCollections(input.curatedCollections),
    heroCarouselEnabled,
    heroProductIds,
    heroCarouselMode,
    heroCarouselIntervalSeconds,
  };
}

export function resolvePublicStorefrontSettings(input, now = new Date()) {
  let settings;
  try {
    settings = normalizeStorefrontSettings(input ?? {});
  } catch {
    settings = normalizeStorefrontSettings();
  }

  const currentTime = now instanceof Date ? now.getTime() : Date.parse(now);
  const active = settings.campaignEnabled
    && settings.campaignId !== "none"
    && Number.isFinite(currentTime)
    && (!settings.startsAt || currentTime >= Date.parse(settings.startsAt))
    && (!settings.endsAt || currentTime < Date.parse(settings.endsAt));

  return {
    template: settings.template,
    curatedCollections: settings.curatedCollections.map(({ id, name }) => ({ id: "curated:" + id, name, kind: "curated" })),
    heroCarousel: { enabled: settings.heroCarouselEnabled && settings.heroProductIds.length > 0, productIds: settings.heroProductIds, mode: settings.heroCarouselMode, intervalSeconds: settings.heroCarouselIntervalSeconds },
    campaign: {
      id: active ? settings.campaignId : "none",
      name: active
        ? settings.campaignId === "custom"
          ? settings.customCampaignName
          : STOREFRONT_CAMPAIGNS[settings.campaignId]
        : "",
      active,
    },
  };
}
