/**
 * Canonical aromatic-profile taxonomy for the MAISON JB catalogue.
 *
 * Aromatic profiles describe perceptible facets/accords. They are deliberately
 * independent from the technical olfactory-family field.
 */
export const AROMATIC_PROFILE_OPTIONS = Object.freeze([
  "Cítrico",
  "Dulce",
  "Gourmand",
  "Amaderado",
  "Aromático",
  "Fresco",
  "Acuático",
  "Especiado",
  "Floral",
  "Frutal",
  "Avainillado",
  "Ambarado",
  "Atalcado",
  "Cuero",
  "Almizclado",
  "Verde",
  "Herbal",
  "Terroso",
  "Ahumado",
  "Resinoso",
  "Cremoso",
  "Mineral",
  "Ozónico",
  "Musgoso",
]);

function normalizeKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLocaleLowerCase("es-NI")
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

const PROFILE_ALIASES = Object.freeze([
  ["citrus", "Cítrico"], ["citrusy", "Cítrico"], ["citrus notes", "Cítrico"], ["citric", "Cítrico"],
  ["citrico", "Cítrico"], ["citrica", "Cítrico"],
  ["sweet", "Dulce"], ["sugary", "Dulce"], ["caramelized", "Dulce"], ["dulce", "Dulce"],
  ["gourmand", "Gourmand"], ["gourmand notes", "Gourmand"],
  ["woody", "Amaderado"], ["wood", "Amaderado"], ["woody notes", "Amaderado"],
  ["amaderado", "Amaderado"], ["amaderada", "Amaderado"],
  ["aromatic", "Aromático"], ["aromatic notes", "Aromático"], ["aromatica", "Aromático"], ["aromatico", "Aromático"],
  ["fresh", "Fresco"], ["fresh notes", "Fresco"], ["fresca", "Fresco"], ["fresco", "Fresco"],
  ["aquatic", "Acuático"], ["aquatic notes", "Acuático"], ["marine", "Acuático"], ["marine notes", "Acuático"],
  ["acuatico", "Acuático"], ["acuática", "Acuático"], ["acuatico", "Acuático"],
  ["spicy", "Especiado"], ["warm spicy", "Especiado"], ["hot spicy", "Especiado"], ["especiado", "Especiado"], ["especiada", "Especiado"],
  ["floral", "Floral"], ["floral notes", "Floral"],
  ["fruity", "Frutal"], ["frutal", "Frutal"], ["frutal notes", "Frutal"],
  ["vanilla", "Avainillado"], ["vanillic", "Avainillado"], ["vanilla like", "Avainillado"], ["vainilla", "Avainillado"], ["avainillado", "Avainillado"],
  ["amber", "Ambarado"], ["ambery", "Ambarado"], ["ambarado", "Ambarado"], ["ambarada", "Ambarado"],
  ["powdery", "Atalcado"], ["atalcado", "Atalcado"], ["atalcada", "Atalcado"],
  ["leather", "Cuero"], ["leathery", "Cuero"], ["cuero", "Cuero"],
  ["musky", "Almizclado"], ["musk", "Almizclado"], ["almizclado", "Almizclado"], ["almizclada", "Almizclado"],
  ["green", "Verde"], ["green notes", "Verde"], ["leafy", "Verde"], ["verde", "Verde"],
  ["herbal", "Herbal"], ["herbaceous", "Herbal"], ["herbal notes", "Herbal"], ["herbalico", "Herbal"], ["herbalica", "Herbal"],
  ["earthy", "Terroso"], ["earthy notes", "Terroso"], ["terroso", "Terroso"], ["terrosa", "Terroso"],
  ["smoky", "Ahumado"], ["smoke", "Ahumado"], ["smoky notes", "Ahumado"], ["ahumado", "Ahumado"], ["ahumada", "Ahumado"],
  ["resinous", "Resinoso"], ["resin", "Resinoso"], ["balsamic", "Resinoso"], ["resinoso", "Resinoso"], ["resinosa", "Resinoso"],
  ["creamy", "Cremoso"], ["milky", "Cremoso"], ["cremoso", "Cremoso"], ["cremosa", "Cremoso"],
  ["mineral", "Mineral"], ["mineralic", "Mineral"], ["mineral notes", "Mineral"],
  ["ozonic", "Ozónico"], ["ozone", "Ozónico"], ["ozonic notes", "Ozónico"], ["ozonico", "Ozónico"],
  ["mossy", "Musgoso"], ["moss", "Musgoso"], ["oakmoss", "Musgoso"], ["musgoso", "Musgoso"], ["musgosa", "Musgoso"],
].map(([alias, label]) => Object.freeze([normalizeKey(alias), label])));

const COMPOUND_ALIASES = new Map([
  ["woody aquatic", ["Amaderado", "Acuático"]],
  ["aquatic woody", ["Acuático", "Amaderado"]],
  ["fresh spicy", ["Fresco", "Especiado"]],
  ["fruity gourmand", ["Frutal", "Gourmand"]],
  ["sweet gourmand", ["Dulce", "Gourmand"]],
  ["amber vanilla", ["Ambarado", "Avainillado"]],
  ["green aromatic", ["Verde", "Aromático"]],
  ["smoky woody", ["Ahumado", "Amaderado"]],
]);

/**
 * Converts stored/provider labels into the canonical Spanish options.
 * Unknown labels are omitted rather than leaked into public UI in English.
 */
export function normalizeAromaticProfiles(value, limit = 4) {
  const source = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,;|\n]+/u)
      : [];
  const result = [];
  const seen = new Set();
  const add = label => {
    if (!AROMATIC_PROFILE_OPTIONS.includes(label) || seen.has(label)) return;
    seen.add(label);
    result.push(label);
  };

  for (const raw of source) {
    const key = normalizeKey(raw);
    if (!key) continue;
    const compound = COMPOUND_ALIASES.get(key);
    if (compound) {
      compound.forEach(add);
      continue;
    }
    let matched = false;
    for (const [alias, label] of PROFILE_ALIASES) {
      if (key === alias || key.includes(" " + alias) || key.startsWith(alias + " ") || key.endsWith(" " + alias)) {
        add(label);
        matched = true;
      }
    }
    if (!matched && AROMATIC_PROFILE_OPTIONS.includes(String(raw).trim())) add(String(raw).trim());
  }
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(0, Math.floor(Number(limit))) : 4;
  return result.slice(0, safeLimit);
}
