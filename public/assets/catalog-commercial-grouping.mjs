/**
 * Groups products by the persisted commercial family, independently from
 * MAISON JB's commercial line. Unknown or missing values remain visible.
 */
export const COMMERCIAL_FAMILY_ORDER = Object.freeze(["Árabe", "Diseñador", "Nicho"]);

const normalizeFamily = value => String(value ?? "").trim().toLocaleLowerCase("es");

export function groupProductsByCommercialFamily(products = []) {
  const groups = new Map();
  for (const product of Array.isArray(products) ? products : []) {
    const rawFamily = String(product?.attributes?.commercialFamily ?? "").trim();
    const knownFamily = COMMERCIAL_FAMILY_ORDER.find(item => normalizeFamily(item) === normalizeFamily(rawFamily));
    const id = knownFamily
      ? "family:" + normalizeFamily(knownFamily).normalize("NFD").replace(/[\u0300-\u036f]/gu, "").replace(/[^a-z0-9]+/gu, "-")
      : rawFamily ? "other:" + normalizeFamily(rawFamily) : "unclassified";
    const label = knownFamily === "Árabe" ? "Árabes"
      : knownFamily === "Diseñador" ? "Diseñadores"
      : knownFamily || rawFamily || "Sin clasificar";
    if (!groups.has(id)) groups.set(id, { id, label, products: [] });
    groups.get(id).products.push(product);
  }
  const rank = group => {
    const index = COMMERCIAL_FAMILY_ORDER.findIndex(item =>
      group.id === "family:" + normalizeFamily(item).normalize("NFD").replace(/[\\u0300-\\u036f]/gu, "").replace(/[^a-z0-9]+/gu, "-")
    );
    return index >= 0 ? index : group.id === "unclassified" ? 1000 : 500;
  };
  return [...groups.values()].sort((a, b) =>
    rank(a) - rank(b) || a.label.localeCompare(b.label, "es", { sensitivity: "base" })
  );
}
