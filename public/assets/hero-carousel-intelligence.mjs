const OLFACTORY_FIELDS = Object.freeze([
  ["olfactoryFamily", "familia olfativa", 2],
  ["aromaticProfiles", "perfiles aromáticos", 1],
  ["topNotes", "notas de salida", 1],
  ["heartNotes", "notas de corazón", 1],
  ["middleNotes", "notas de corazón", 1],
  ["baseNotes", "notas de fondo", 1],
  ["accords", "acordes", 1],
]);

function hasValue(value) {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(item => typeof item === "string" && item.trim().length > 0);
  return false;
}

/**
 * Ranks only products explicitly selected by the catalogue owner.
 * It uses recorded olfactory fields; it does not infer notes, occasions or performance.
 */
export function rankOlfactoryCarouselProducts(products = []) {
  if (!Array.isArray(products)) throw new TypeError("Los productos del carrusel deben ser una lista");
  const ranked = products.map((product, index) => {
    const attributes = product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
    const recorded = [];
    let score = 0;
    for (const [key, label, weight] of OLFACTORY_FIELDS) {
      if (!hasValue(attributes[key])) continue;
      if (key === "middleNotes" && hasValue(attributes.heartNotes)) continue;
      recorded.push(label);
      score += weight;
    }
    const reason = recorded.length
      ? "Perfil olfativo registrado: " + recorded.join(", ") + "."
      : "Sin datos olfativos suficientes; se conserva su posición manual.";
    return { product, index, score, recordedFields: recorded.length, reason };
  });
  const eligibleCount = ranked.filter(item => item.recordedFields > 0).length;
  const canRecommend = eligibleCount >= 2;
  if (canRecommend) ranked.sort((a, b) => b.score - a.score || a.index - b.index);
  return Object.freeze({
    canRecommend,
    products: Object.freeze(ranked.map(({ product, score, recordedFields, reason }) =>
      Object.freeze({ product, score, recordedFields, reason }))),
    reason: canRecommend
      ? "Ordenado por cobertura de información olfativa registrada. Solo se consideran productos seleccionados por el propietario."
      : "No hay dos productos seleccionados con datos olfativos registrados; se mantiene el orden manual.",
  });
}
