export const DEFAULT_CATALOG_SETTINGS = Object.freeze({
  primaryCurrency: "USD",
  photosEnabled: true,
  stockLowThreshold: 3,
  catalogFacetVisibility: "auto",
});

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
  };
}
