const NOTE_SPLIT_PATTERN = /\\r\\n?|\\n|[;,|·]/u;
const NOTE_PREFIX_PATTERN = /^[\\s•▪◦–—-]+/u;

function normalizeKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/gu, "")
    .toLocaleLowerCase("es-NI");
}

/**
 * Parse fragrance notes while preserving their entered order.
 * Newline is the preferred separator; comma, semicolon, pipe and middle dot
 * remain supported for legacy records and pasted lists.
 */
export function parseOlfactoryNotes(value) {
  const sources = Array.isArray(value) ? value : [value];
  const candidates = sources.flatMap(source =>
    String(source ?? "").split(NOTE_SPLIT_PATTERN)
  );
  const seen = new Set();
  const notes = [];

  for (const candidate of candidates) {
    const note = String(candidate ?? "").replace(NOTE_PREFIX_PATTERN, "").trim();
    if (!note) continue;
    const key = normalizeKey(note);
    if (seen.has(key)) continue;
    seen.add(key);
    notes.push(note);
  }

  return notes;
}

export function formatOlfactoryNotes(value) {
  return parseOlfactoryNotes(value).join(" · ");
}

export function serializeOlfactoryNotes(value) {
  return parseOlfactoryNotes(value).join("\\n");
}
