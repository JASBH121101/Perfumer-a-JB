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


function occasionLabels(value) {
  const source = Array.isArray(value) ? value : [value];
  return [...new Set(source
    .flatMap(item => String(item ?? "").split(/[,;|\n]+/u))
    .map(item => item.replace(/\s+/gu, " ").trim())
    .filter(Boolean))];
}

const PUBLIC_OCCASION_KEYS = new Set([
  "diario",
  "oficina",
  "oficina trabajo",
  "salida nocturna",
  "fiesta eventos",
  "cita romantica",
  "formal ocasion especial",
  "casual fin de semana",
  "gimnasio actividad deportiva",
]);

const CURATED_STARTER_OCCASIONS = Object.freeze({
  "good girl clasico": Object.freeze(["Cita romántica", "Salida nocturna", "Formal / Ocasión especial"]),
  "born in roma": Object.freeze(["Salida nocturna", "Fiesta / Eventos", "Cita romántica"]),
});

function resolveProductOccasions(product, attributes) {
  // A saved empty array is an explicit owner decision to show no occasion tags.
  // Curated starter assignments apply only when the product has no saved field.
  if (Object.prototype.hasOwnProperty.call(attributes, "timesOfDay")) {
    return occasionLabels(attributes.timesOfDay);
  }
  const name = occasionKey(product?.name);
  return [...(CURATED_STARTER_OCCASIONS[name] || [])];
}

function occasionKey(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es").replace(/[^a-z0-9]+/gu, " ").trim();
}

/**
 * Selects products with explicit Admin occasion tags, plus the two curated starter
 * assignments approved for the current catalogue. Explicit Admin tags take precedence.
 * Ranking uses recorded olfactory data and availability; it does not infer demand.
 */
export function buildOccasionDiscoveryGroups(products = [], {
  minimumProducts = 2,
  maxGroups = 5,
} = {}) {
  if (!Array.isArray(products)) throw new TypeError("Los productos deben ser una lista");
  if (!Number.isInteger(minimumProducts) || minimumProducts < 1 || minimumProducts > 50) {
    throw new RangeError("minimumProducts debe estar entre 1 y 50");
  }
  if (!Number.isInteger(maxGroups) || maxGroups < 1 || maxGroups > 12) {
    throw new RangeError("maxGroups debe estar entre 1 y 12");
  }

  const grouped = new Map();
  for (const product of products) {
    if (!product || typeof product !== "object") continue;
    const attributes = product.attributes && typeof product.attributes === "object"
      ? product.attributes : {};
    for (const label of resolveProductOccasions(product, attributes)) {
      const key = occasionKey(label);
      if (!key) continue;
      if (!grouped.has(key)) grouped.set(key, { label, products: [], identities: new Set() });
      const group = grouped.get(key);
      const identity = product.id === undefined || product.id === null ? product : String(product.id);
      if (group.identities.has(identity)) continue;
      group.identities.add(identity);
      group.products.push(product);
    }
  }

  return Object.freeze([...grouped.values()]
    .filter(group => group.products.length >= minimumProducts)
    .map(group => {
      const ranked = rankOlfactoryCarouselProducts(group.products);
      const recommendations = ranked.products.map((item, index) => {
        const availability = String(item.product?.availability ?? "").trim().toLowerCase();
        const availabilitySignals = {
          available: { score: 3, reason: "disponibilidad confirmada" },
          on_order: { score: 1, reason: "disponible bajo pedido" },
          out_of_stock: { score: -2, reason: "actualmente agotado" },
        };
        const signal = availabilitySignals[availability];
        return {
          ...item,
          index,
          score: item.score + (signal?.score ?? 0),
          availabilityKnown: Boolean(signal),
          reason: [item.recordedFields > 0 ? item.reason : "Sin datos olfativos registrados", signal?.reason].filter(Boolean).join("; "),
        };
      });
      const hasOlfactorySignals = recommendations.some(item => item.recordedFields > 0);
      const hasAvailabilitySignals = recommendations.some(item => item.availabilityKnown);
      const hasReliableSignals = hasOlfactorySignals || hasAvailabilitySignals;
      if (hasReliableSignals) {
        recommendations.sort((a, b) => b.score - a.score || a.index - b.index);
      }
      const rankingBasis = [
        hasOlfactorySignals ? "cobertura olfativa registrada" : "",
        hasAvailabilitySignals ? "disponibilidad registrada" : "",
      ].filter(Boolean).join(" y ");
      return Object.freeze({
        label: group.label,
        products: Object.freeze(recommendations.map(item => item.product)),
        recommendations: Object.freeze(recommendations.map(({ product, score, reason }) =>
          Object.freeze({ productId: String(product?.id ?? ""), score, reason }))),
        selectionMode: hasReliableSignals ? "occasion-intelligent" : "catalog-order",
        selectionReason: hasReliableSignals
          ? "Ocasión registrada en Admin; orden sugerido por " + rankingBasis + ". No se infieren demanda ni temporada."
          : "Ocasión registrada en Admin; se conserva el orden del catálogo porque no hay señales olfativas ni de disponibilidad suficientes.",
      });
    })
    .sort((a,b) => b.products.length - a.products.length || a.label.localeCompare(b.label, "es"))
    .slice(0, maxGroups));
}


/**
 * Builds one continuous editorial sequence from all occasion groups.
 * A fragrance appears once, with every recorded/curated occasion attached to it.
 * Ordering inherits the deterministic group and product ranking; no sales demand
 * or seasonal popularity is inferred.
 */
export function buildOccasionCarouselSequence(products = [], {
  maxGroups = 12,
} = {}) {
  const groups = buildOccasionDiscoveryGroups(products, {
    minimumProducts: 1,
    maxGroups,
  });
  const sequence = new Map();

  for (const group of groups) {
    // Public carousel only renders the Admin's supported occasion taxonomy.
    // Legacy "Oficina" remains accepted; arbitrary free-text tags stay out of discovery.
    if (!PUBLIC_OCCASION_KEYS.has(occasionKey(group.label))) continue;
    for (const product of group.products) {
      const identity = product?.id === undefined || product?.id === null
        ? product
        : "product:" + String(product.id);
      if (!sequence.has(identity)) {
        const recommendation = group.recommendations.find(item =>
          item.productId === String(product?.id ?? "")
        );
        sequence.set(identity, {
          product,
          occasions: [],
          reason: recommendation?.reason ?? group.selectionReason,
          score: recommendation?.score ?? 0,
        });
      }
      const entry = sequence.get(identity);
      if (!entry.occasions.includes(group.label)) entry.occasions.push(group.label);
    }
  }

  return Object.freeze([...sequence.values()].map(entry => Object.freeze({
    product: entry.product,
    occasions: Object.freeze([...entry.occasions]),
    score: entry.score,
    reason: entry.reason,
  })));
}
