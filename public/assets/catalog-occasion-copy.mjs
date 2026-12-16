const defaultTagValues = (value, limit = 3) => {
  const source = Array.isArray(value) ? value : [value];
  return source.flatMap(item => String(item ?? "").split(/[,;|\\n]+/u))
    .map(item => item.replace(/\\s+/gu, " ").trim())
    .filter(Boolean)
    .slice(0, limit);
};

const cleanCopyValue = value => String(value ?? "")
  .replace(/\\s+/gu, " ")
  .trim()
  .replace(/^[\\s.,;:!?…]+|[\\s.,;:!?…]+$/gu, "")
  .trim();

const lowerInitial = value => {
  const clean = cleanCopyValue(value);
  return clean ? clean[0].toLocaleLowerCase("es") + clean.slice(1) : "";
};

const spanishConjunction = value => /^(?:i(?!e)|hi(?!e))/iu.test(String(value ?? "").trim())
  ? "e"
  : "y";

const joinSpanishList = values => {
  const clean = values.map(lowerInitial).filter(Boolean);
  if (clean.length < 2) return clean[0] || "";
  const last = clean[clean.length - 1];
  const conjunction = spanishConjunction(last);
  return clean.length === 2
    ? clean[0] + " " + conjunction + " " + last
    : clean.slice(0, -1).join(", ") + " " + conjunction + " " + last;
};

const getCleanTags = (value, tagValues, limit = 3) =>
  (typeof tagValues === "function" ? tagValues(value, limit) : defaultTagValues(value, limit))
    .map(cleanCopyValue)
    .filter(Boolean);

/**
 * Build a complete, customer-facing fragrance description.
 * Source fields may contain trailing periods or other punctuation; clean each
 * field before composing sentences so the result never doubles punctuation.
 */
export function buildOccasionProductCopy(product, occasions = [], tagValues = defaultTagValues) {
  const attributes = product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
  const familyValues = getCleanTags(attributes.olfactoryFamily || attributes.aromaticProfiles, tagValues, 3);
  const characterValues = getCleanTags(attributes.characterTraits, tagValues, 3);
  const topNotes = getCleanTags(attributes.topNotes, tagValues, 3);
  const heartNotes = getCleanTags(attributes.heartNotes, tagValues, 3);
  const baseNotes = getCleanTags(attributes.baseNotes, tagValues, 3);
  const sentences = [];

  const family = joinSpanishList(familyValues);
  const character = joinSpanishList(characterValues);
  if (family && character) {
    sentences.push("Una fragancia de perfil " + family + ", con carácter " + character + ".");
  } else if (family) {
    sentences.push("Una fragancia de perfil " + family + ".");
  } else if (character) {
    sentences.push("Una fragancia de carácter " + character + ".");
  }

  const noteStages = [];
  if (topNotes.length) noteStages.push("abre con " + joinSpanishList(topNotes));
  if (heartNotes.length) noteStages.push("continúa con " + joinSpanishList(heartNotes));
  if (baseNotes.length) noteStages.push("deja un fondo de " + joinSpanishList(baseNotes));
  if (noteStages.length) {
    const composition = noteStages.length === 1
      ? noteStages[0]
      : noteStages.slice(0, -1).join(", ") + " y " + noteStages[noteStages.length - 1];
    sentences.push("Su composición " + composition + ".");
  }

  const occasionValues = (Array.isArray(occasions) ? occasions : [occasions])
    .map(lowerInitial)
    .filter(Boolean);
  if (occasionValues.length) {
    sentences.push("Recomendada para " + joinSpanishList(occasionValues) + ".");
  }

  return sentences.length
    ? sentences.join(" ")
    : "Una selección MAISON JB para descubrir una fragancia con identidad propia.";
}
