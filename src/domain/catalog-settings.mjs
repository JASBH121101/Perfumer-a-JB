export const DEFAULT_FRAGRANCE_PRICE_RANGES = Object.freeze({
  arabes: Object.freeze({ base: null, minimum: null, maximum: null }),
  designers: Object.freeze({ base: null, minimum: null, maximum: null }),
  niche: Object.freeze({ base: null, minimum: null, maximum: null }),
});

export const DEFAULT_CATALOG_SETTINGS = Object.freeze({
  primaryCurrency: "USD",
  photosEnabled: true,
  stockLowThreshold: 3,
  catalogFacetVisibility: "auto",
  fragrancePriceRanges: DEFAULT_FRAGRANCE_PRICE_RANGES,
});

function normalizePriceBound(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    throw new TypeError(label + " debe ser un importe positivo y válido");
  }
  return amount;
}

export function normalizeFragrancePriceRanges(input = DEFAULT_FRAGRANCE_PRICE_RANGES) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Los rangos de precio por familia deben ser un objeto");
  }
  const result = {};
  for (const family of ["arabes", "designers", "niche"]) {
    const source = input[family] ?? DEFAULT_FRAGRANCE_PRICE_RANGES[family];
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      throw new TypeError("La configuración de precio para " + family + " debe ser un objeto");
    }
    const base = normalizePriceBound(source.base, family + ".base");
    const minimum = normalizePriceBound(source.minimum, family + ".minimum");
    const maximum = normalizePriceBound(source.maximum, family + ".maximum");
    if (minimum !== null && maximum !== null && minimum > maximum) {
      throw new TypeError("El precio mínimo no puede superar al máximo en " + family);
    }
    if (base !== null && minimum !== null && base < minimum) {
      throw new TypeError("El precio base no puede ser inferior al mínimo en " + family);
    }
    if (base !== null && maximum !== null && base > maximum) {
      throw new TypeError("El precio base no puede superar al máximo en " + family);
    }
    result[family] = { base, minimum, maximum };
  }
  return result;
}

export function normalizeStockLowThreshold(value = DEFAULT_CATALOG_SETTINGS.stockLowThreshold) {
  const threshold = Number(value);
  if (!Number.isSafeInteger(threshold) || threshold < 1 || threshold > 100000) {
    throw new TypeError("El umbral de stock bajo debe ser un número entero entre 1 y 100000 unidades");
  }
  return threshold;
}

export function normalizeCatalogSettings(input = {}, { enabledCurrencies = [] } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La configuración del catálogo debe ser un objeto");
  }
  if (!Array.isArray(enabledCurrencies)) {
    throw new TypeError("Las monedas habilitadas deben ser una lista");
  }

  const primaryCurrency = String(input.primaryCurrency ?? DEFAULT_CATALOG_SETTINGS.primaryCurrency)
    .trim()
    .toUpperCase();
  const enabledCodes = enabledCurrencies.map(item =>
    String(typeof item === "string" ? item : item?.code ?? "").trim().toUpperCase()
  ).filter(Boolean);

  if (!/^[A-Z]{3}$/u.test(primaryCurrency)) {
    throw new TypeError("Seleccioná una moneda principal válida");
  }
  if (!enabledCodes.includes(primaryCurrency)) {
    throw new TypeError("La moneda principal debe estar habilitada en el catálogo");
  }
  if (input.photosEnabled !== undefined && typeof input.photosEnabled !== "boolean") {
    throw new TypeError("La visibilidad de las fotografías debe ser verdadera o falsa");
  }
  const catalogFacetVisibility = String(input.catalogFacetVisibility ?? DEFAULT_CATALOG_SETTINGS.catalogFacetVisibility).trim();
  if (!["auto", "show", "hide"].includes(catalogFacetVisibility)) {
    throw new TypeError("La visibilidad de los filtros debe ser automática, visible u oculta");
  }

  return {
    primaryCurrency,
    photosEnabled: input.photosEnabled ?? DEFAULT_CATALOG_SETTINGS.photosEnabled,
    stockLowThreshold: normalizeStockLowThreshold(input.stockLowThreshold ?? DEFAULT_CATALOG_SETTINGS.stockLowThreshold),
    catalogFacetVisibility,
    fragrancePriceRanges: normalizeFragrancePriceRanges(input.fragrancePriceRanges ?? DEFAULT_FRAGRANCE_PRICE_RANGES),
  };
}
