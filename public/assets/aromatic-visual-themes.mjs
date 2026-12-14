const PROFILE_ALIASES = Object.freeze({
  citrica: "cit rico",
  citrico: "cit rico",
  acuatica: "acuatico",
  acuatica: "acuatico",
  amaderada: "amaderado",
  floral: "floral",
  dulce: "dulce",
  fresca: "fresco",
  frutal: "frutal",
  especiada: "especiado",
  ambarada: "ambarado",
  avainillada: "avainillado",
  atalcada: "atalcado",
  almizclada: "almizclado",
  cuero: "cuero",
  aromatica: "aromatico",
});
const SCENES = new Set([
  "citrico", "dulce", "amaderado", "aromatico", "fresco", "acuatico",
  "especiado", "floral", "frutal", "avainillado", "ambarado",
  "atalcado", "cuero", "almizclado",
]);
function slug(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
}
export function getPrimaryAromaticScene(attributes = {}) {
  const profiles = Array.isArray(attributes.aromaticProfiles) ? attributes.aromaticProfiles : [];
  const candidates = [...profiles, attributes.olfactoryFamily];
  for (const candidate of candidates) {
    const normalized = slug(candidate).replace(/-/gu, "");
    const canonical = PROFILE_ALIASES[normalized] || normalized;
    if (SCENES.has(canonical)) return canonical;
    if (canonical === "cit rico") return "citrico";
  }
  return "neutral";
}
export function getAromaticSceneLabel(scene) {
  const labels = {
    citrico: "Cítrico", dulce: "Dulce", amaderado: "Amaderado", aromatico: "Aromático",
    fresco: "Fresco", acuatico: "Acuático", especiado: "Especiado", floral: "Floral",
    frutal: "Frutal", avainillado: "Avainillado", ambarado: "Ambarado",
    atalcado: "Atalcado", cuero: "Cuero", almizclado: "Almizclado",
  };
  return labels[scene] || "Dark Luxury";
}
