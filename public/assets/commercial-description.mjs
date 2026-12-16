const NOTE_FIELDS = Object.freeze([
  ["topNotes", "Notas de salida"],
  ["heartNotes", "Notas de corazón"],
  ["baseNotes", "Notas de fondo"],
]);

function text(value, limit = 240) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).replace(/\\s+/gu, " ").trim().slice(0, limit);
}

function list(value) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string" ? value.split(/[,;|·\\r\\n]+/u) : [];
  const seen = new Set();
  return values.map(item => text(item, 80)).filter(item => {
    if (!item) return false;
    const key = item.normalize("NFD").replace(/[\\u0300-\\u036f]/gu, "").toLocaleLowerCase("es-NI");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 12);
}

function joinNatural(values) {
  if (values.length < 2) return values[0] || "";
  if (values.length === 2) return values[0] + " y " + values[1];
  return values.slice(0, -1).join(", ") + " y " + values.at(-1);
}

function addLine(lines, label, value) {
  const clean = Array.isArray(value) ? joinNatural(list(value)) : text(value);
  if (clean) lines.push(label + ": " + clean);
}

/**
 * Builds editable Spanish catalog copy from explicit product facts only.
 * It does not infer performance, suitability, ingredients or longevity.
 */
export function buildCommercialFragranceDescription(attributes = {}, { productName = "" } = {}) {
  if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) {
    throw new TypeError("Los atributos de la fragancia deben ser un objeto");
  }

  const name = text(productName, 120);
  const family = text(attributes.olfactoryFamily, 100);
  const profiles = list(attributes.aromaticProfiles);
  const character = text(attributes.characterTraits, 180);
  const occasions = list(attributes.timesOfDay);
  const top = list(attributes.topNotes);
  const heart = list(attributes.heartNotes);
  const base = list(attributes.baseNotes);
  const introParts = [];
  const profile = family || joinNatural(profiles);
  if (profile) introParts.push("de perfil " + profile.toLocaleLowerCase("es"));
  if (character) introParts.push("y carácter " + character.toLocaleLowerCase("es"));
  const subject = name ? name + " es una fragancia" : "Una fragancia";
  const paragraphs = [];
  if (introParts.length) {
    paragraphs.push(subject + " " + introParts.join(" ") + ".");
  } else if (top.length || heart.length || base.length) {
    paragraphs.push(subject + " cuya composición se descubre a través de sus distintas notas.");
  } else if (occasions.length) {
    paragraphs.push(subject + " seleccionada para acompañar diferentes momentos.");
  }

  const noteStages = [];
  if (top.length) noteStages.push("La salida presenta " + joinNatural(top) + ".");
  if (heart.length) noteStages.push("En el corazón aparecen " + joinNatural(heart) + ".");
  if (base.length) noteStages.push("El fondo reúne " + joinNatural(base) + ".");
  if (noteStages.length) paragraphs.push(noteStages.join(" "));
  if (occasions.length) {
    paragraphs.push("Una opción pensada para " + joinNatural(occasions).toLocaleLowerCase("es") + ".");
  }

  const details = [];
  addLine(details, "Concentración", attributes.concentration);
  addLine(details, "Contenido", attributes.volumeMl ? text(attributes.volumeMl) + " ml" : "");
  addLine(details, "Categoría / estilo", attributes.commercialFamily);
  addLine(details, "Familia olfativa", family);
  addLine(details, "Etiquetas aromáticas", profiles);
  for (const [key, label] of NOTE_FIELDS) addLine(details, label, attributes[key]);
  addLine(details, "Carácter del aroma", character);
  addLine(details, "Intensidad", attributes.intensityLevel);
  addLine(details, "Proyección", attributes.projectionLevel);
  addLine(details, "Estela", attributes.sillageLevel);
  addLine(details, "Ocasión", occasions);
  addLine(details, "Duración estimada", attributes.longevity);
  addLine(details, "Clima recomendado", attributes.climateTags);

  if (!paragraphs.length && !details.length) return "";
  return [
    ...paragraphs,
    details.length ? "Perfil de la fragancia\\n" + details.join("\\n") : "",
  ].filter(Boolean).join("\\n\\n");
}
