export const TEMPLATE_CATEGORY_META = Object.freeze([
  Object.freeze({ id: "perfumes", name: "Perfumes" }),
  Object.freeze({ id: "body-mist", name: "Body mist" }),
  Object.freeze({ id: "sets", name: "Sets" }),
  Object.freeze({ id: "decants", name: "Decants" }),
  Object.freeze({ id: "general-products", name: "Productos generales" }),
]);

const CATALOG_CATEGORY_LABELS = Object.freeze({
  mujer: "Dama",
  hombre: "Caballero",
  "body mist": "Body mist",
  "bruma corporal": "Body mist",
  set: "Set",
  sets: "Sets",
  estuche: "Set",
  estuches: "Sets",
  decant: "Decant",
  decants: "Decants",
  "muestra fraccionada": "Decant",
  "muestras fraccionadas": "Decants",
  "perfume/fragrance": "Fragancia",
  "perfume/fragancia": "Fragancia",
  "perfumes/fragancias": "Fragancia",
  "fragancias/perfumes": "Fragancia",
  "fragancia perfume": "Fragancia",
  "perfume fragancia": "Fragancia",
  fragrance: "Fragancia",
  fragrances: "Fragancias",
});

export function getCatalogCategoryLabel(value) {
  const label = String(value ?? "").trim();
  if (!label) return "";
  const normalizeKey = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es").replace(/[_-]+/gu, " ").replace(/\s+/gu, " ").trim();
  const key = normalizeKey(label).replace(/\s*\/\s*/gu, "/");
  if (CATALOG_CATEGORY_LABELS[key]) return CATALOG_CATEGORY_LABELS[key];
  return label.split(/(\s*\/\s*|\s*·\s*)/u).map(part => {
    if (/^(\s*\/\s*|\s*·\s*)$/u.test(part)) return part;
    return CATALOG_CATEGORY_LABELS[normalizeKey(part)] || part;
  }).join("");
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
  body_mist: "Body mist",
  body_spray: "Aerosol corporal",
  perfume_set: "Set",
  decant: "Decant",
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

export function getTemplateIdForCatalogCategory(category, productTemplates = []) {
  const slug = String(category?.slug || "").toLocaleLowerCase("es");
  const name = String(category?.name || "").toLocaleLowerCase("es");
  const value = (slug + " " + name).normalize("NFD").replace(/[\u0300-\u036f]/gu, "");
  const explicitTemplateId = String(category?.templateId ?? category?.template_id ?? "").trim();
  const registeredIds = new Set([
    ...TEMPLATE_CATEGORY_META.map(template => template.id),
    ...(Array.isArray(productTemplates) ? productTemplates.map(template => String(template?.id || "")) : []),
  ]);
  if (explicitTemplateId && registeredIds.has(explicitTemplateId)) return explicitTemplateId;
  if (TEMPLATE_CATEGORY_META.some(template => template.id === slug)) return slug;
  if (/body[\s-]?mist|bruma corporal|body[\s-]?spray/u.test(value)) return "body-mist";
  if (/\bsets?\b|estuches?/u.test(value)) return "sets";
  if (/decants?|muestras? fraccionadas?/u.test(value)) return "decants";
  if (/perfumes?|fragrance|fragancia/u.test(value)) return "perfumes";
  return "general-products";
}

export function getTemplateCategories(categories, selectedId = null, productTemplates = []) {
  if (!Array.isArray(categories)) return [];
  return categories.flatMap(category => {
    const active = isCategoryActive(category);
    const selected = String(category.id) === String(selectedId || "")
      || String(category.slug || "") === String(selectedId || "");
    if (!active && !selected) return [];
    const templateId = getTemplateIdForCatalogCategory(category, productTemplates);
    const template = TEMPLATE_CATEGORY_META.find(item => item.id === templateId)
      || productTemplates.find(item => String(item?.id) === templateId);
    const parentId = category.parentCategoryId ?? category.parent_category_id ?? null;
    const parent = parentId == null
      ? null
      : categories.find(item => String(item.id) === String(parentId));
    const categoryName = getCatalogCategoryLabel(category.name || category.slug || template?.name || "Productos");
    const parentName = parent?.name ? getCatalogCategoryLabel(parent.name) : "";
    return [{
      ...(template || {}),
      id: templateId,
      templateId,
      name: parentName ? parentName + " / " + categoryName : categoryName,
      catalogCategoryId: String(category.id),
      parentCategoryId: parentId == null ? null : String(parentId),
      active,
    }];
  });
}

export function getActiveTemplateTypeOptions(categories, productTemplates = []) {
  const seen = new Set();
  return getTemplateCategories(categories, null, productTemplates)
    .filter(category => category.active && !seen.has(category.templateId) && seen.add(category.templateId))
    .map(category => {
      const template = TEMPLATE_CATEGORY_META.find(item => item.id === category.templateId)
        || productTemplates.find(item => String(item?.id) === category.templateId);
      return { id: category.templateId, name: template?.name || category.name };
    })
    .sort((a, b) => {
      const aIndex = TEMPLATE_CATEGORY_META.findIndex(item => item.id === a.id);
      const bIndex = TEMPLATE_CATEGORY_META.findIndex(item => item.id === b.id);
      if (aIndex < 0 && bIndex < 0) return a.name.localeCompare(b.name, "es");
      if (aIndex < 0) return 1;
      if (bIndex < 0) return -1;
      return aIndex - bIndex;
    });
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
