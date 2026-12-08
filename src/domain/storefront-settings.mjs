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

export const DEFAULT_STOREFRONT_SETTINGS = Object.freeze({
  template: "luxury",
  brandMark: "JB",
  brandName: "",
  brandTagline: "Calidad, elegancia y selección.",
  campaignId: "none",
  customCampaignName: "",
  campaignEnabled: false,
  startsAt: null,
  endsAt: null,
});

function normalizeTimestamp(value, fieldName) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 40) {
    throw new TypeError(fieldName + " debe ser una fecha válida");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new TypeError(fieldName + " debe ser una fecha válida");
  return new Date(timestamp).toISOString();
}

function normalizeBrandText(value, fallback, fieldName, maxLength, { required = false } = {}) {
  const text = String(value ?? fallback)
    .replace(/[\u0000-\u001f\u007f]/gu, "")
    .trim();
  if (text.length > maxLength) {
    throw new TypeError(fieldName + " admite hasta " + maxLength + " caracteres");
  }
  if (required && !text) throw new TypeError(fieldName + " no puede estar vacío");
  return text;
}

export function normalizeStorefrontSettings(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La configuración de la tienda debe ser un objeto");
  }

  const hasBrandIdentityConfig = ["brandMark", "brandName", "brandTagline"].some(key => Object.hasOwn(input, key));
  const requestedTemplate = String(input.template ?? DEFAULT_STOREFRONT_SETTINGS.template);
  // Legacy records without brand fields predate the approved dark-luxury identity.
  const template = !hasBrandIdentityConfig && requestedTemplate === "classic" ? "luxury" : requestedTemplate;
  if (!STOREFRONT_TEMPLATES.includes(template)) {
    throw new TypeError("La plantilla del catálogo no es válida");
  }

  const brandMark = normalizeBrandText(
    input.brandMark, DEFAULT_STOREFRONT_SETTINGS.brandMark, "El emblema JB", 8, { required: true },
  );
  const brandName = normalizeBrandText(
    input.brandName, DEFAULT_STOREFRONT_SETTINGS.brandName, "El nombre comercial", 80,
  );
  const brandTagline = normalizeBrandText(
    input.brandTagline, DEFAULT_STOREFRONT_SETTINGS.brandTagline, "El mensaje comercial", 120,
  );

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
  const startsAt = normalizeTimestamp(input.startsAt, "La fecha de inicio");
  const endsAt = normalizeTimestamp(input.endsAt, "La fecha de finalización");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new TypeError("La finalización debe ser posterior al inicio de la campaña");
  }

  return {
    template,
    brandMark,
    brandName,
    brandTagline,
    campaignId,
    customCampaignName,
    campaignEnabled,
    startsAt,
    endsAt,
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
    brand: {
      mark: settings.brandMark,
      name: settings.brandName,
      label: settings.brandName || settings.brandMark,
      tagline: settings.brandTagline,
    },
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
