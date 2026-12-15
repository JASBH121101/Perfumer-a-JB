const OLFACTORY_NOTE_FIELDS = Object.freeze(["topNotes", "heartNotes", "baseNotes"]);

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
  const olfactoryFamily = cleanText(attributes.olfactoryFamily ?? attributes.scentFamily ?? attributes.family ?? attributes.scent_family ?? nested.family ?? value.family, 100);
  const confidence = Number(input.evidence?.confidence ?? input.confidence);
  return Object.freeze({
    id: cleanText(input.candidateId ?? input.id ?? nested.id, 240) || "match-" + index,
    name,
    brand,
    concentration,
    olfactoryFamily,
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
  if (match.olfactoryFamily) patch.olfactoryFamily = cleanText(match.olfactoryFamily, 100);
  for (const field of OLFACTORY_NOTE_FIELDS) {
    const notes = cleanNotes(match[field]);
    if (notes.length) patch[field] = notes.join("\n");
  }
  return Object.freeze(patch);
}
