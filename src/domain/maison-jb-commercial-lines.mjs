/**
 * Public commercial lines for MAISON JB.
 *
 * These lines describe how a fragrance is developed or supplied. They are
 * intentionally independent from catalog departments, product templates,
 * fragrance classification, and curated collections.
 *
 * Legacy products stay unassigned until an authorized person classifies them.
 * Do not infer a line from a product name, brand, category, or existing
 * "Original / Inspiración / Genérico" classification.
 */
export const MAISON_JB_COMMERCIAL_LINES = Object.freeze([
  Object.freeze({
    id: "essences-privees",
    name: "ESSENCES PRIVÉES",
    subtitle: "Creaciones originales de la casa",
    description: "Composiciones exclusivas desarrolladas por MAISON JB.",
    sortOrder: 10,
  }),
  Object.freeze({
    id: "maison-jb-signature",
    name: "MAISON JB SIGNATURE",
    subtitle: "Fragancias preparadas por la casa",
    description: "Inspiraciones olfativas en presentaciones exclusivas.",
    sortOrder: 20,
  }),
  Object.freeze({
    id: "fragancias",
    name: "FRAGANCIAS",
    subtitle: "Inspiraciones para cada estilo",
    description: "Una selección de aromas inspirados en fragancias reconocidas.",
    sortOrder: 30,
  }),
]);

const COMMERCIAL_LINE_BY_ID = new Map(
  MAISON_JB_COMMERCIAL_LINES.map(line => [line.id, line]),
);

/**
 * Normalize a known MAISON JB commercial line ID.
 * Empty values remain null so existing products can stay unclassified.
 * Unknown IDs are rejected rather than silently creating new sections.
 */
export function normalizeMaisonJbCommercialLineId(value) {
  if (value == null || (typeof value === "string" && value.trim() === "")) return null;
  if (typeof value !== "string") {
    throw new TypeError("commercialLineId must be a string or null");
  }
  const id = value.trim().toLowerCase();
  if (!COMMERCIAL_LINE_BY_ID.has(id)) {
    throw new TypeError("Unsupported MAISON JB commercial line: " + id);
  }
  return id;
}

export function getMaisonJbCommercialLine(value) {
  const id = normalizeMaisonJbCommercialLineId(value);
  return id === null ? null : COMMERCIAL_LINE_BY_ID.get(id);
}

export function listMaisonJbCommercialLines() {
  return MAISON_JB_COMMERCIAL_LINES.map(line => ({ ...line }));
}
