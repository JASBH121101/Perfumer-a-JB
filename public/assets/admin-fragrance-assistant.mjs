const OLFACTORY_NOTE_FIELDS = Object.freeze(["topNotes", "heartNotes", "baseNotes"]);
const AROMATIC_PROFILE_OPTIONS = Object.freeze([
  "Cítrico", "Dulce", "Gourmand", "Amaderado", "Aromático", "Fresco", "Acuático",
  "Especiado", "Floral", "Frutal", "Avainillado", "Ambarado", "Atalcado", "Cuero", "Almizclado",
]);
const COMMERCIAL_FAMILY_OPTIONS = Object.freeze(["Árabe", "Diseñador", "Nicho"]);
const INTENSITY_OPTIONS = Object.freeze(["Suave", "Moderada", "Intensa", "Muy intensa"]);
const PROJECTION_OPTIONS = Object.freeze(["Cercana", "Moderada", "Alta", "Muy alta"]);
const SILLAGE_OPTIONS = Object.freeze(["Baja", "Moderada", "Alta", "Muy alta"]);
const LONGEVITY_OPTIONS = Object.freeze(["4–6 horas", "6–8 horas", "8–10 horas", "10+ horas", "Por confirmar"]);

function cleanText(value, maxLength = 240) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function cleanNotes(value) {
  const values = Array.isArray(value) ? value : typeof value === "string" ? value.split(/\r\n?|\n|[;,|·]/u) : [];
  const seen = new Set();
  return values.map(item => cleanText(item, 80)).filter(item => {
    if (!item) return false;
    const key = item.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es-NI");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 24);
}

function normalizedKey(value) {
  return cleanText(value, 100).normalize("NFD")
    .replace(/[\\u0300-\\u036f]/gu, "").toLocaleLowerCase("es-NI")
    .replace(/[^a-z0-9]+/gu, " ").trim();
}

function allowedChoice(value, options, aliases = {}) {
  const key = normalizedKey(value);
  if (!key) return "";
  const alias = aliases[key];
  if (alias && options.includes(alias)) return alias;
  return options.find(option => normalizedKey(option) === key) || "";
}

function allowedList(value, options) {
  const values = cleanNotes(value);
  const result = [];
  for (const item of values) {
    const option = allowedChoice(item, options);
    if (option && !result.includes(option)) result.push(option);
  }
  return result.slice(0, 4);
}

/**
 * Converts a JBAE research match into a deliberately narrow, editable admin preview.
 * Research claims remain unconfirmed; commercial and operational fields are excluded.
 */
export function normalizeJbaeFragranceMatch(input, index = 0) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const nested = input.product ?? input.perfume ?? input.fragrance ?? input;
  const value = input.value && typeof input.value === "object" && !Array.isArray(input.value)
    ? input.value
    : {};
  const attributes = nested.attributes ?? nested.profile ?? input.attributes ?? value.attributes ?? value;
  const pyramid = attributes.pyramid ?? value.pyramid ?? {};
  const name = cleanText(nested.name ?? input.name ?? value.name ?? value.identity, 160);
  const brand = cleanText(nested.brand ?? nested.house ?? input.brand ?? input.house ?? value.brand ?? value.house, 120);
  if (!name || !brand) return null;

  const source = input.evidence?.source ?? input.source ?? value.source ?? {};
  const evidenceStatus = cleanText(input.evidence?.status ?? input.status ?? "unconfirmed", 40).toLowerCase();
  const allowedStatuses = new Set(["verified", "cross_checked", "reported", "unconfirmed", "not_found", "unavailable"]);
  const concentration = cleanText(attributes.concentration ?? nested.concentration ?? value.concentration, 40);
  const notes = {
    topNotes: cleanNotes(attributes.topNotes ?? attributes.top_notes ?? pyramid.top ?? value.topNotes),
    heartNotes: cleanNotes(attributes.heartNotes ?? attributes.middleNotes ?? attributes.heart_notes ?? attributes.middle_notes ?? pyramid.heart ?? value.heartNotes),
    baseNotes: cleanNotes(attributes.baseNotes ?? attributes.base_notes ?? pyramid.base ?? value.baseNotes),
  };
  const olfactoryFamily = cleanText(
    attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? attributes.scent_family ??
    nested.family ?? value.family, 100
  );
  const aromaticProfiles = allowedList(
    attributes.aromaticProfiles ?? attributes.aromatic_profiles ?? attributes.profiles ??
    value.aromaticProfiles ?? value.aromatic_profiles,
    AROMATIC_PROFILE_OPTIONS
  );
  const commercialFamily = allowedChoice(
    attributes.commercialFamily ?? attributes.commercial_family ?? value.commercialFamily,
    COMMERCIAL_FAMILY_OPTIONS,
    { arabic: "Árabe", designer: "Diseñador", niche: "Nicho" }
  );
  const intensityLevel = allowedChoice(
    attributes.intensityLevel ?? attributes.intensity_level ?? attributes.intensity ??
    value.intensityLevel ?? value.intensity,
    INTENSITY_OPTIONS,
    { mild: "Suave", soft: "Suave", light: "Suave", moderate: "Moderada", medium: "Moderada", strong: "Intensa", intense: "Intensa", "very intense": "Muy intensa", "very strong": "Muy intensa" }
  );
  const projectionLevel = allowedChoice(
    attributes.projectionLevel ?? attributes.projection_level ?? attributes.projection ??
    value.projectionLevel ?? value.projection,
    PROJECTION_OPTIONS,
    { close: "Cercana", intimate: "Cercana", moderate: "Moderada", medium: "Moderada", high: "Alta", strong: "Alta", "very high": "Muy alta" }
  );
  const sillageLevel = allowedChoice(
    attributes.sillageLevel ?? attributes.sillage_level ?? attributes.sillage ??
    value.sillageLevel ?? value.sillage,
    SILLAGE_OPTIONS,
    { low: "Baja", weak: "Baja", moderate: "Moderada", medium: "Moderada", high: "Alta", strong: "Alta", "very high": "Muy alta", powerful: "Muy alta" }
  );
  const longevity = allowedChoice(
    attributes.longevity ?? attributes.longevityLabel ?? attributes.longevity_label ??
    value.longevity ?? value.longevityLabel,
    LONGEVITY_OPTIONS
  );
  const characterTraits = cleanText(
    attributes.characterTraits ?? attributes.character_traits ?? attributes.character ??
    value.characterTraits ?? value.character, 240
  );
  const timesOfDay = cleanNotes(
    attributes.timesOfDay ?? attributes.times_of_day ?? attributes.occasions ??
    value.timesOfDay ?? value.occasions
  );
  const climateTags = cleanNotes(
    attributes.climateTags ?? attributes.climate_tags ?? attributes.climate ??
    value.climateTags ?? value.climate
  );
  const confidence = Number(input.evidence?.confidence ?? input.confidence);
  return Object.freeze({
    id: cleanText(input.candidateId ?? input.id ?? nested.id, 240) || "match-" + index,
    name,
    brand,
    concentration,
    olfactoryFamily,
    aromaticProfiles: Object.freeze(aromaticProfiles),
    commercialFamily,
    intensityLevel,
    projectionLevel,
    sillageLevel,
    longevity,
    characterTraits,
    timesOfDay: Object.freeze(timesOfDay),
    climateTags: Object.freeze(climateTags),
    ...notes,
    evidenceStatus: allowedStatuses.has(evidenceStatus) ? evidenceStatus : "unconfirmed",
    confidence: Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : null,
    source: Object.freeze({
      name: cleanText(source.name ?? source.label, 120),
      url: cleanText(source.url, 500),
      attribution: cleanText(source.attribution, 240),
      license: cleanText(source.license, 80),
      licenseUrl: cleanText(source.licenseUrl, 500),
      notice: cleanText(source.notice, 500),
    }),
  });
}

export function buildJbaeFragranceFieldPatch(match) {
  if (!match || typeof match !== "object") throw new TypeError("A selected JBAE match is required");
  const patch = {};
  if (match.name) patch.inspiredBy = cleanText(match.name, 160);
  if (match.brand) patch.inspiredBrand = cleanText(match.brand, 120);
  if (match.concentration) patch.concentration = cleanText(match.concentration, 40);
  if (match.commercialFamily && COMMERCIAL_FAMILY_OPTIONS.includes(match.commercialFamily)) {
    patch.commercialFamily = match.commercialFamily;
  }
  if (match.olfactoryFamily) patch.olfactoryFamily = cleanText(match.olfactoryFamily, 100);
  if (Array.isArray(match.aromaticProfiles) && match.aromaticProfiles.length >= 2 &&
      match.aromaticProfiles.length <= 4 &&
      match.aromaticProfiles.every(value => AROMATIC_PROFILE_OPTIONS.includes(value))) {
    patch.aromaticProfiles = [...match.aromaticProfiles];
  }
  for (const [key, value, options] of [
    ["intensityLevel", match.intensityLevel, INTENSITY_OPTIONS],
    ["projectionLevel", match.projectionLevel, PROJECTION_OPTIONS],
    ["sillageLevel", match.sillageLevel, SILLAGE_OPTIONS],
    ["longevity", match.longevity, LONGEVITY_OPTIONS],
  ]) {
    if (value && options.includes(value)) patch[key] = value;
  }
  if (match.characterTraits) patch.characterTraits = cleanText(match.characterTraits, 240);
  if (Array.isArray(match.timesOfDay) && match.timesOfDay.length) {
    patch.timesOfDay = match.timesOfDay.join(", ");
  }
  if (Array.isArray(match.climateTags) && match.climateTags.length) {
    patch.climateTags = match.climateTags.join(", ");
  }
  for (const field of OLFACTORY_NOTE_FIELDS) {
    const notes = cleanNotes(match[field]);
    if (notes.length) patch[field] = notes.join("\\n");
  }
  return Object.freeze(patch);
}
