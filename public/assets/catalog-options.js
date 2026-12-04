export const TEMPLATE_CATEGORY_META = Object.freeze([
  Object.freeze({ id: "perfumes", name: "Perfumes" }),
  Object.freeze({ id: "body-mist", name: "Bruma corporal" }),
  Object.freeze({ id: "sets", name: "Estuches" }),
  Object.freeze({ id: "decants", name: "Muestras fraccionadas" }),
]);

const CATALOG_CATEGORY_LABELS = Object.freeze({
  "body mist": "Bruma corporal",
  "bruma corporal": "Bruma corporal",
  set: "Estuche",
  sets: "Estuches",
  estuche: "Estuche",
  estuches: "Estuches",
  decant: "Muestra fraccionada",
  decants: "Muestras fraccionadas",
  "muestra fraccionada": "Muestra fraccionada",
  "muestras fraccionadas": "Muestras fraccionadas",
  "perfume/fragrance": "Perfume / Fragancia",
  fragrance: "Fragancia",
  fragrances: "Fragancias",
});

export function getCatalogCategoryLabel(value) {
  const label = String(value ?? "").trim();
  if (!label) return "";
  const key = label.normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es").replace(/[_-]+/gu, " ").replace(/\s*\/\s*/gu, "/")
    .replace(/\s+/gu, " ").trim();
  return CATALOG_CATEGORY_LABELS[key] || label;
}

export function getCurrencySymbol(currency) {
  const code = String(currency ?? "").trim().toUpperCase();
  return code === "NIO" ? "C$" : code === "USD" ? "$" : code;
}

export function formatCatalogPrice(amount, currency) {
  const code = String(currency ?? "").trim().toUpperCase();
  const value = new Intl.NumberFormat("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
  const symbol = getCurrencySymbol(code);
  return symbol ? symbol + " " + value : value;
}

export const PRODUCT_TYPE_LABELS = Object.freeze({
  perfume: "Perfume",
  traditional_attar: "Attar tradicional",
  concentrated_perfume_oil: "Aceite de perfume concentrado",
  attar_labelled_perfume_oil: "Aceite perfumado etiquetado como attar",
  attar_oil: "Aceite attar",
  travel_spray: "Atomizador de viaje",
  manufacturer_sample: "Muestra del fabricante",
  body_mist: "Bruma corporal",
  body_spray: "Aerosol corporal",
  perfume_set: "Estuche de perfumes",
  decant: "Muestra fraccionada",
});

export const PRODUCT_TYPE_HELP = Object.freeze({
  perfume: "Perfume en presentación alcohólica. Elegí su concentración abajo: EDC, EDT, EDP o Parfum/Extrait.",
  traditional_attar: "Attar tradicional: aceite aromático, normalmente sin alcohol. La concentración exacta depende del fabricante.",
  concentrated_perfume_oil: "Aceite de perfume concentrado. Es una presentación oleosa; el porcentaje debe confirmarse con el proveedor.",
  attar_labelled_perfume_oil: "Aceite perfumado comercializado como attar. Conservá la denominación exacta que aparece en la etiqueta.",
  attar_oil: "Aceite attar para aplicación directa. No equivale a Eau de Toilette ni a Eau de Parfum.",
  travel_spray: "Atomizador pequeño para viaje. Describe el envase, no la concentración; registrá EDP, EDT, etc. si la etiqueta lo indica.",
  manufacturer_sample: "Muestra de prueba del fabricante. La concentración corresponde a la fragancia original y debe leerse en su etiqueta.",
  body_mist: "Bruma corporal ligera. No es una categoría equivalente a EDP o EDT.",
  body_spray: "Aerosol corporal. Registrá la denominación declarada por el fabricante.",
  perfume_set: "Conjunto de dos o más productos vendidos como estuche.",
  decant: "Muestra fraccionada de una fragancia original, trasladada a un atomizador pequeño.",
});

export const CONCENTRATION_LABELS = Object.freeze({
  Parfum: "Parfum",
  Extrait: "Extrait de Parfum",
  EDP: "Eau de Parfum (EDP)",
  EDT: "Eau de Toilette (EDT)",
  EDC: "Eau de Cologne (EDC)",
  "Eau Fraîche": "Eau Fraîche / Splash",
  "Aceite perfumado": "Aceite perfumado",
});

export function isCategoryActive(category) {
  return category?.isActive !== false && category?.is_active !== false && category?.active !== false;
}

export function getTemplateIdForCatalogCategory(category) {
  const slug = String(category?.slug || "").toLocaleLowerCase("es");
  const name = String(category?.name || "").toLocaleLowerCase("es");
  const value = (slug + " " + name).normalize("NFD").replace(/[\u0300-\u036f]/gu, "");
  if (TEMPLATE_CATEGORY_META.some(template => template.id === slug)) return slug;
  if (/body[\s-]?mist|bruma corporal|body[\s-]?spray/u.test(value)) return "body-mist";
  if (/\bsets?\b|estuches?/u.test(value)) return "sets";
  if (/decants?|muestras? fraccionadas?/u.test(value)) return "decants";
  return "perfumes";
}

export function getTemplateCategories(categories, selectedId = null) {
  if (!Array.isArray(categories)) return [];
  return categories.flatMap(category => {
    const active = isCategoryActive(category);
    const selected = String(category.id) === String(selectedId || "")
      || String(category.slug || "") === String(selectedId || "");
    if (!active && !selected) return [];
    const templateId = getTemplateIdForCatalogCategory(category);
    const template = TEMPLATE_CATEGORY_META.find(item => item.id === templateId);
    return [{
      id: templateId,
      templateId,
      name: getCatalogCategoryLabel(category.name || category.slug || template?.name || "Perfumes"),
      catalogCategoryId: String(category.id),
      active,
    }];
  });
}

export function getActiveTemplateTypeOptions(categories) {
  const seen = new Set();
  return getTemplateCategories(categories)
    .filter(category => category.active && !seen.has(category.templateId) && seen.add(category.templateId))
    .map(category => {
      const template = TEMPLATE_CATEGORY_META.find(item => item.id === category.templateId);
      return { id: category.templateId, name: template?.name || category.name };
    })
    .sort((a, b) =>
      TEMPLATE_CATEGORY_META.findIndex(item => item.id === a.id) -
      TEMPLATE_CATEGORY_META.findIndex(item => item.id === b.id));
}

export function getVisibleCatalogCategories(categories, selectedId = null) {
  if (!Array.isArray(categories)) return [];
  return categories
    .filter(category => isCategoryActive(category) || String(category.id) === String(selectedId || ""))
    .map(category => ({
      id: String(category.id),
      name: getCatalogCategoryLabel(category.name || category.slug || ""),
      active: isCategoryActive(category),
    }));
}

export function getProductTypeLabel(value) {
  return PRODUCT_TYPE_LABELS[value] || String(value || "").replaceAll("_", " ");
}

export function getProductTypeHelp(value) {
  return PRODUCT_TYPE_HELP[value] || "Tipo de presentación declarado por el fabricante o proveedor.";
}

export function getConcentrationLabel(value) {
  return CONCENTRATION_LABELS[value] || String(value || "");
}

export function isInspirationClassification(value) {
  return value === "Inspiración";
}

export function getInspirationLabel(attributes = {}) {
  if (!isInspirationClassification(attributes?.classification)) return "";
  const fragrance = String(attributes?.inspiredBy || "").trim();
  if (!fragrance) return "";
  const brand = String(attributes?.inspiredBrand || "").trim();
  return "Inspirado en " + fragrance + (brand ? " de " + brand : "");
}

export function parseProductTags(value = "") {
  const seen = new Set();
  return String(value).split(/[\r\n,]+/u).map(item => item.trim()).filter(item => {
    if (!item) return false;
    const key = item.toLocaleLowerCase("es");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
