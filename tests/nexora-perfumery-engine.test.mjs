import test from "node:test";
import assert from "node:assert/strict";
import { AROMATIC_PROFILE_OPTIONS } from "../public/assets/aromatic-profiles.mjs";
import {
  getNexoraPerfumeryTemplate, getNexoraPerfumerySourceDefinition, getNexoraPerfumeryEngineInfo,
  projectNexoraPublicProduct, searchNexoraPerfumeryCatalog, validateNexoraPerfumeryProduct,
} from "../src/engines/nexora/index.mjs";

const perfume = {
  id: "perfume-001", name: "Citrus Woods", categoryId: "perfumes", productType: "perfume",
  status: "active", price: { amount: 45, currency: "USD" },
  attributes: { classification: "Original", commercialFamily: "Diseñador", brand: "Casa Aroma", concentration: "EDP",
    volumeMl: 100, audience: "Unisex", olfactoryFamily: "Cítrica",
    olfactoryNotes: "Bergamota y maderas", internalCost: 22 },
  images: [{ path: "media/citrus-woods.webp" }], tags: ["nuevo"],
};

test("loads the perfume, body mist, set and decant definitions from NEXORA", () => {
  const result = getNexoraPerfumeryTemplate();
  assert.equal(result.version, 13);
  assert.deepEqual(result.categories.map(item => item.id), ["perfumes", "body-mist", "sets", "decants"]);
  assert.ok(result.categories[0].groups[0].fields.some(item => item.key === "olfactoryFamily" && item.type === "text" && item.searchable));
  assert.ok(result.categories[0].groups[0].fields.some(item => item.key === "aromaticProfiles" && item.type === "multiselect" && item.minSelections === 2 && item.maxSelections === 4));
  const aromaticProfiles = result.categories[0].groups[0].fields.find(item => item.key === "aromaticProfiles");
  assert.equal(aromaticProfiles.type, "multiselect");
  assert.deepEqual(aromaticProfiles.options, AROMATIC_PROFILE_OPTIONS);
  assert.equal(aromaticProfiles.options.length, 24);
  assert.equal(aromaticProfiles.minSelections, 2);
  assert.equal(aromaticProfiles.maxSelections, 4);
  assert.equal(aromaticProfiles.showPublic, true);

  assert.deepEqual(result.categories[0].groups[0].fields.find(item => item.key === "commercialFamily").options, ["Árabe", "Diseñador", "Nicho"]);
  assert.equal(result.categories[0].groups[0].fields.find(item => item.key === "commercialFamily").requiredWhen, undefined);
  const occasions = result.categories[0].groups[0].fields.find(item => item.key === "timesOfDay");
  assert.equal(occasions.type, "multiselect");
  assert.deepEqual(occasions.options, ["Diario", "Oficina / Trabajo", "Salida nocturna", "Fiesta / Eventos", "Cita romántica", "Formal / Ocasión especial", "Casual / Fin de semana", "Gimnasio / Actividad deportiva"]);
  assert.equal(occasions.maxSelections, 8);
  const bodyMistOccasions = result.categories[1].groups[0].fields.find(item => item.key === "timesOfDay");
  assert.equal(bodyMistOccasions.type, "multiselect");
  assert.deepEqual(bodyMistOccasions.options, occasions.options);
  assert.equal(bodyMistOccasions.maxSelections, 8);
  for (const key of ["topNotes", "heartNotes", "baseNotes"]) {
    assert.ok(result.categories[0].groups[0].fields.some(item => item.key === key && item.type === "textarea" && item.showPublic));
  }
  assert.equal(result.categories[0].groups[0].fields.find(item => item.key === "olfactoryNotes").showPublic, false);
  assert.ok(result.categories[0].groups[0].fields.some(item => item.key === "volumeMl" && item.unitCode === "ml"));
  assert.deepEqual(result.categories[0].groups[0].fields.find(item => item.key === "concentration").options,
    ["Parfum", "Extrait", "EDP", "EDT", "EDC", "Eau Fraîche", "Aceite perfumado"]);
  assert.ok(result.categories[0].groups[0].fields.some(item => item.key === "inspiredBrand" && item.showPublic && item.searchable));
  for (const key of ["characterTraits", "intensityLevel", "projectionLevel", "sillageLevel", "timesOfDay", "climateTags"]) {
    assert.ok(result.categories[0].groups[0].fields.some(item => item.key === key && item.showPublic),
      "expected advisor profile field " + key);
  }

});

test("timesOfDay is an optional multi-select contract for perfume and body mist products", () => {
  const selected = ["Diario", "Oficina / Trabajo", "Salida nocturna"];
  const valid = validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: selected },
  });
  assert.deepEqual(valid.attributes.timesOfDay, selected);
  assert.deepEqual(projectNexoraPublicProduct(valid).attributes.timesOfDay, selected);

  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: "Diario" },
  }), /array of unique allowed options/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: ["Diario", "Diario"] },
  }), /array of unique allowed options/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: ["Diario", "Ocasión inventada"] },
  }), /array of unique allowed options/u);
  const allAllowed = ["Diario", "Oficina / Trabajo", "Salida nocturna", "Fiesta / Eventos", "Cita romántica", "Formal / Ocasión especial", "Casual / Fin de semana", "Gimnasio / Actividad deportiva"];
  assert.deepEqual(validateNexoraPerfumeryProduct({
    ...perfume, attributes: { ...perfume.attributes, timesOfDay: allAllowed },
  }).attributes.timesOfDay, allAllowed);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, timesOfDay: [...allAllowed, "Extra"] },
  }), /array of unique allowed options/u);

  const bodyMist = validateNexoraPerfumeryProduct({
    id: "mist-1", name: "Fresh Mist", categoryId: "body-mist", productType: "body_mist",
    status: "active", attributes: { brand: "Casa Aroma", timesOfDay: selected },
    price: { amount: 12, currency: "USD" },
  });
  assert.deepEqual(bodyMist.attributes.timesOfDay, selected);
});

test("translates labels while keeping stable field keys", () => {
  const es = getNexoraPerfumeryTemplate("es").categories[0].groups[0].fields.find(item => item.key === "brand");
  const en = getNexoraPerfumeryTemplate("en").categories[0].groups[0].fields.find(item => item.key === "brand");
  assert.equal(es.key, en.key);
  assert.equal(es.label, "Marca comercial");
  assert.equal(en.label, "Brand");
});

test("validates perfume and keeps source price currency intact", () => {
  const result = validateNexoraPerfumeryProduct(perfume);
  assert.equal(result.price.amount, 45);
  assert.equal(result.price.currency, "USD");
  assert.equal(result.attributes.volumeMl, 100);
});


test("all 24 canonical aromatic profiles are accepted by the NEXORA server contract", () => {
  for (const profile of AROMATIC_PROFILE_OPTIONS) {
    const companion = profile === AROMATIC_PROFILE_OPTIONS[0]
      ? AROMATIC_PROFILE_OPTIONS[1]
      : AROMATIC_PROFILE_OPTIONS[0];
    const selected = [profile, companion];
    const result = validateNexoraPerfumeryProduct({
      ...perfume,
      attributes: { ...perfume.attributes, aromaticProfiles: selected },
    });
    assert.deepEqual(result.attributes.aromaticProfiles, selected, "NEXORA rejected canonical profile: " + profile);
  }
});

test("aromatic profiles are optional for legacy perfumes and validate unique allowed options", () => {
  const legacy = validateNexoraPerfumeryProduct(perfume);
  assert.equal(legacy.attributes.aromaticProfiles, undefined);

  const selected = ["Cítrico", "Amaderado", "Aromático"];
  const result = validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: selected },
  });
  assert.deepEqual(result.attributes.aromaticProfiles, selected);
  const projected = projectNexoraPublicProduct(result);
  assert.deepEqual(projected.attributes.aromaticProfiles, selected);

  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico"] },
  }), /at least 2 selections/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Dulce", "Amaderado", "Aromático", "Fresco"] },
  }), /at most 4 selections/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Cítrico"] },
  }), /unique allowed options/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, aromaticProfiles: ["Cítrico", "Aquatic"] },
  }), /unique allowed options/u);
});

test("rejects mismatched categories and invalid template options", () => {
  assert.throws(() => validateNexoraPerfumeryProduct({ ...perfume, categoryId: "body-mist" }), /incompatible/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume, attributes: { ...perfume.attributes, concentration: "Ultra Concentré" },
  }), /not an allowed option/u);
});

test("requires a decant to point to an active perfume and positive mL", () => {
  const decant = {
    id: "decant-1", name: "Citrus Woods 5ml", categoryId: "decants", productType: "decant",
    attributes: { parentFragranceId: "perfume-001", volumeMl: 5 },
    price: { amount: 8, currency: "USD" },
  };
  assert.equal(validateNexoraPerfumeryProduct(decant, { products: [perfume] }).attributes.volumeMl, 5);
  assert.throws(() => validateNexoraPerfumeryProduct(decant), /existing catalog perfume/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...decant, attributes: { parentFragranceId: "perfume-001", volumeMl: 0 },
  }, { products: [perfume] }), /below its allowed minimum/u);
});

test("keeps perfume sets separate from perfume product records", () => {
  const set = validateNexoraPerfumeryProduct({
    id: "set-1", name: "Gift Set", categoryId: "sets", productType: "perfume_set",
    attributes: { brand: "Casa Aroma", contents: "Perfume + miniatura", pieceCount: 2 },
  });
  assert.equal(set.productType, "perfume_set");
  assert.throws(() => validateNexoraPerfumeryProduct({ ...set, categoryId: "perfumes" }), /incompatible/u);
});

test("public projection omits internal attributes and drafts", () => {
  const result = projectNexoraPublicProduct(perfume);
  assert.equal(result.attributes.brand, "Casa Aroma");
  assert.equal(result.attributes.internalCost, undefined);
  assert.equal(result.price.currency, "USD");
  assert.equal(projectNexoraPublicProduct({ ...perfume, status: "draft" }), null);
});

test("search only returns active catalog products and checks public searchable fields", () => {
  const draft = { ...perfume, id: "draft-1", name: "Secret Citrus", status: "draft" };
  const found = searchNexoraPerfumeryCatalog([perfume, draft], { query: "casa aroma" });
  assert.deepEqual(found.map(item => item.id), ["perfume-001"]);
  assert.equal(searchNexoraPerfumeryCatalog([perfume], { olfactoryFamily: "Cítrica" }).length, 1);
});

test("engine metadata identifies the improved motor branch and adapted runtime", () => {
  const info = getNexoraPerfumeryEngineInfo();
  const source = getNexoraPerfumerySourceDefinition();
  assert.equal(info.runtime, "Node.js ESM");
  assert.equal(info.currencyConversion, false);
  assert.equal(source.sourceBranch, "NEXORA-Core");
  assert.equal(source.sourceCommit, "d5f4cf9f66255fd268c84478552d22655fc64ebd");
});

test("inspiration products require both the reference perfume and its original brand", () => {
  const inspired = {
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Inspiración", commercialFamily: "Diseñador", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  };
  const result = validateNexoraPerfumeryProduct(inspired);
  assert.equal(result.attributes.inspiredBy, "Sauvage");
  assert.equal(result.attributes.inspiredBrand, "Dior");
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...inspired, attributes: { ...inspired.attributes, inspiredBy: "" },
  }), /inspiredBy (?:is required|must be a non-empty string)/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...inspired, attributes: { ...inspired.attributes, inspiredBrand: "" },
  }), /inspiredBrand (?:is required|must be a non-empty string)/u);
});

test("public projection hides stale inspiration details for original and generic products", () => {
  const source = {
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Original", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  };
  const result = projectNexoraPublicProduct(source);
  assert.equal(result.attributes.inspiredBy, undefined);
  assert.equal(result.attributes.inspiredBrand, undefined);
});

test("original perfumes require an Arabic, designer or niche commercial family", () => {
  for (const family of ["Árabe", "Diseñador", "Nicho"]) {
    const result = validateNexoraPerfumeryProduct({
      ...perfume,
      attributes: { ...perfume.attributes, commercialFamily: family },
    });
    assert.equal(result.attributes.commercialFamily, family);
  }
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, commercialFamily: "" },
  }), /commercialFamily is required/u);
  assert.throws(() => validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, commercialFamily: "Genérico" },
  }), /not an allowed option/u);
});

test("inspirations retain their own commercial family while generic products do not", () => {
  const inspired = validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Inspiración", commercialFamily: "Nicho", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  });
  assert.equal(inspired.attributes.commercialFamily, "Nicho");
  const projected = projectNexoraPublicProduct({
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Inspiración", commercialFamily: "Nicho", inspiredBy: "Sauvage", inspiredBrand: "Dior" },
  });
  assert.equal(projected.attributes.commercialFamily, "Nicho");
  const generic = validateNexoraPerfumeryProduct({
    ...perfume,
    attributes: { ...perfume.attributes, classification: "Genérico", commercialFamily: "Nicho" },
  });
  assert.equal(generic.attributes.commercialFamily, undefined);
});
