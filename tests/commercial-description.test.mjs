import test from "node:test";
import assert from "node:assert/strict";
import { buildCommercialFragranceDescription } from "../public/assets/commercial-description.mjs";

test("commercial copy combines only provided fragrance facts with readable catalog detail", () => {
  const description = buildCommercialFragranceDescription({
    concentration: "EDP",
    volumeMl: 100,
    commercialFamily: "Árabe",
    olfactoryFamily: "Ambarada",
    aromaticProfiles: ["Gourmand", "Dulce"],
    topNotes: ["Bergamota", "Pimienta"],
    heartNotes: ["Canela"],
    baseNotes: ["Vainilla", "Haba tonka"],
    characterTraits: "cálido y envolvente",
    intensityLevel: "Intensa",
    projectionLevel: "Alta",
    sillageLevel: "Moderada",
    timesOfDay: "Diario, Oficina / Trabajo",
    longevity: "6–8 horas",
    climateTags: ["Clima fresco"],
  }, { productName: "Honor & Glory" });

  assert.match(description, /Honor & Glory es una fragancia de perfil ambarada y carácter cálido y envolvente/u);
  assert.match(description, /La salida presenta Bergamota y Pimienta/u);
  assert.match(description, /En el corazón aparecen Canela/u);
  assert.match(description, /El fondo reúne Vainilla y Haba tonka/u);
  assert.match(description, /pensada para diario y oficina \/ trabajo/u);
  assert.match(description, /Notas de salida: Bergamota, Pimienta/u);
  assert.match(description, /Ocasión: Diario, Oficina \/ Trabajo/u);
  assert.match(description, /Duración estimada: 6–8 horas/u);
  assert.match(description, /Etiquetas aromáticas: Gourmand, Dulce/u);
});

test("commercial copy does not invent longevity, projection or suitability when facts are absent", () => {
  const description = buildCommercialFragranceDescription({
    olfactoryFamily: "Cítrica",
    topNotes: ["Bergamota"],
  });
  assert.match(description, /de perfil cítrica/u);
  assert.doesNotMatch(description, /Duración estimada:|Proyección:|Estela:|pensada para/u);
});

test("commercial copy returns an empty string when there are no usable facts", () => {
  assert.equal(buildCommercialFragranceDescription({}), "");
  assert.equal(buildCommercialFragranceDescription({ topNotes: [] }), "");
});

test("commercial copy rejects an invalid attributes object", () => {
  assert.throws(() => buildCommercialFragranceDescription(null), /deben ser un objeto/u);
});
