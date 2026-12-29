import test from "node:test";
import assert from "node:assert/strict";
import { buildFragranceAdvice, buildSimilarFragranceAlternatives } from "../src/advisor/fragrance/advisor.mjs";

const categories = [{ id: "jb-inspiration", name: "Esencias de Inspiración JB" }];
const product = (id, name, attributes, extra = {}) => ({
  id, name, slug: id, categoryId: "perfumes", catalogCategoryId: "jb-inspiration",
  productType: "perfume", status: "published", attributes,
  prices: { USD: 20 }, images: [], ...extra,
});

test("recomienda dentro del catálogo publicado usando familia olfativa", () => {
  const citrus = product("citrus", "Brisa Cítrica", { olfactoryFamily: "Cítrica", topNotes: "Bergamota, limón" });
  const woody = product("woody", "Madera Nocturna", { olfactoryFamily: "Amaderada", topNotes: "Cedro, pachulí" });
  const advice = buildFragranceAdvice({ products: [citrus, woody], categories, message: "Busco una fragancia cítrica y fresca" });
  assert.equal(advice.decision, "matched");
  assert.equal(advice.explanation.productId, "citrus");
  assert.equal(advice.candidates[0].id, "citrus");
});

test("respeta clasificación Inspiración y presupuesto USD sin conversión", () => {
  const inspiration = product("inspiration", "Floral Inspiración", { classification: "Inspiración", olfactoryFamily: "Floral" }, { prices: { USD: 24 } });
  const original = product("original", "Floral Original", { classification: "Original", olfactoryFamily: "Floral" }, { prices: { USD: 18 } });
  const expensive = product("expensive", "Floral caro", { classification: "Inspiración", olfactoryFamily: "Floral" }, { prices: { USD: 30 } });
  const advice = buildFragranceAdvice({
    products: [inspiration, original, expensive], categories,
    message: "Busco una fragancia floral de inspiración hasta US$25",
  });
  assert.deepEqual(advice.candidates.map(item => item.id), ["inspiration"]);
  assert.equal(advice.filters.budget.currency, "USD");
});

test("ignora borradores, sets y categorías no solicitadas", () => {
  const visible = product("visible", "Floral", { olfactoryFamily: "Floral" });
  const draft = product("draft", "Borrador", { olfactoryFamily: "Floral" }, { status: "draft" });
  const set = product("set", "Set floral", { olfactoryFamily: "Floral" }, { productType: "perfume_set" });
  const bodyMist = product("mist", "Bruma", { aroma: "Floral" }, { categoryId: "body-mist", productType: "body_mist" });
  const advice = buildFragranceAdvice({ products: [visible, draft, set, bodyMist], categories, message: "Busco una fragancia floral" });
  assert.equal(advice.candidates.length, 1);
  assert.equal(advice.candidates[0].id, "visible");
});

test("acepta productos activos que el catálogo público también muestra", () => {
  const active = product("active", "Floral activo", { olfactoryFamily: "Floral" }, { status: "active" });
  const advice = buildFragranceAdvice({ products: [active], categories, message: "Busco una fragancia floral" });
  assert.equal(advice.decision, "matched");
  assert.equal(advice.candidates[0].id, "active");
});

test("interpreta presupuesto máximo en córdobas aunque lleve tilde", () => {
  const inBudget = product("nio", "Floral NIO", { olfactoryFamily: "Floral" }, { prices: { NIO: 450 } });
  const overBudget = product("nio-over", "Floral fuera de presupuesto", { olfactoryFamily: "Floral" }, { prices: { NIO: 700 } });
  const advice = buildFragranceAdvice({
    products: [inBudget, overBudget], categories,
    message: "Busco algo floral con presupuesto máximo C$500",
  });
  assert.deepEqual(advice.candidates.map(item => item.id), ["nio"]);
  assert.equal(advice.filters.budget.currency, "NIO");
});

test("solicita aclaración si no reconoce preferencias olfativas", () => {
  const advice = buildFragranceAdvice({ products: [product("one", "Uno", { olfactoryFamily: "Floral" })], categories, message: "Quiero algo especial" });
  assert.equal(advice.decision, "needs_clarification");
  assert.equal(advice.candidates.length, 0);
});

test("no compara formatos de perfume diferentes como si fueran equivalentes", () => {
  const perfume = product("one", "Perfume", { olfactoryFamily: "Floral" });
  const attar = product("two", "Attar", { olfactoryFamily: "Floral" }, { productType: "traditional_attar" });
  const advice = buildFragranceAdvice({ products: [perfume, attar], categories, message: "Busco algo floral" });
  assert.equal(advice.decision, "needs_product_type_clarification");
});


test("uses the public fragrance profile to honor non-intrusive and daily-use preferences", () => {
  const softlyFresh = product("soft-fresh", "Brisa Suave", {
    olfactoryFamily: "Cítrica",
    characterTraits: ["Fresco", "Limpio"],
    intensityLevel: "soft",
    projectionLevel: "close",
    sillageLevel: "low",
    timesOfDay: ["Diario"],
    climateTags: ["Tropical"],
  });
  const advice = buildFragranceAdvice({
    products: [softlyFresh],
    categories,
    message: "Busco algo fresco, suave, no hostigoso para uso diario en clima tropical",
  });
  assert.equal(advice.decision, "matched");
  assert.equal(advice.explanation.productId, "soft-fresh");
});

test("matches Spanish fruity family and converts public Spanish intensity values", () => {
  const fruity = product("fruity", "Fruta Viva", {
    olfactoryFamily: "Frutal",
    intensityLevel: "Suave",
    projectionLevel: "Cercana",
    sillageLevel: "Baja",
  });
  const advice = buildFragranceAdvice({
    products: [fruity], categories, message: "Busco un aroma frutal, suave",
  });
  assert.equal(advice.decision, "matched");
  assert.equal(advice.candidates[0].id, "fruity");
});

test("does not infer Fresh character from unrelated citrus family data", () => {
  const citrus = product("citrus-only", "Cítrico", { olfactoryFamily: "Cítrica" });
  const advice = buildFragranceAdvice({
    products: [citrus], categories, message: "Busco algo fresco",
  });
  assert.notEqual(advice.decision, "matched");
});

test("treats Arabic as an olfactory preference, not an original commercial family, for Inspiration", () => {
  const inspiration = product("arabic-inspiration", "Inspiración Oriental Floral", {
    classification: "Inspiración", olfactoryFamily: ["Ámbar", "Floral"],
  });
  const original = product("arabic-original", "Original Árabe Floral", {
    classification: "Original", commercialFamily: "Árabe", olfactoryFamily: ["Ámbar", "Floral"],
  });
  const advice = buildFragranceAdvice({
    products: [inspiration, original], categories,
    message: "Busco una inspiración floral",
  });
  assert.equal(advice.decision, "matched");
  assert.deepEqual(advice.candidates.map(item => item.id), ["arabic-inspiration"]);
  assert.equal(advice.filters.commercialFamily, null);
});


test("honors explicit Body Mist and Body Spray format requests", () => {
  const bodyMist = product("mist", "Bruma floral", { olfactoryFamily: "Floral" }, {
    categoryId: "body-mist", productType: "body_mist",
  });
  const bodySpray = product("spray", "Spray floral", { olfactoryFamily: "Floral" }, {
    categoryId: "body-mist", productType: "body_spray",
  });
  const advice = buildFragranceAdvice({
    products: [bodyMist, bodySpray], categories,
    message: "Busco un body mist floral",
  });
  assert.equal(advice.decision, "matched");
  assert.deepEqual(advice.filters.productTypes, ["body_mist"]);
  assert.deepEqual(advice.candidates.map(item => item.id), ["mist"]);
});

test("honors explicit Travel Spray format without comparing it to full perfume bottles", () => {
  const travel = product("travel", "Cítrico de viaje", { olfactoryFamily: "Cítrica" }, {
    productType: "travel_spray",
  });
  const fullBottle = product("full", "Cítrico 100 ml", { olfactoryFamily: "Cítrica" });
  const advice = buildFragranceAdvice({
    products: [travel, fullBottle], categories,
    message: "Busco un travel spray cítrico",
  });
  assert.equal(advice.decision, "matched");
  assert.deepEqual(advice.candidates.map(item => item.id), ["travel"]);
});


test("resolves inspiration references exactly and keeps flankers separate", () => {
  const sauvage = product("sauvage-inspired", "Inspiración Sauvage", {
    classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior",
  });
  const sauvageElixir = product("sauvage-elixir-inspired", "Inspiración Sauvage Elixir", {
    classification: "Inspiración", inspiredBy: "Sauvage Elixir", inspiredBrand: "Dior",
  });
  const libre = product("libre-inspired", "Inspiración Libre", {
    classification: "Inspiración", inspiredBy: "Libre", inspiredBrand: "Yves Saint Laurent",
  });
  const original = product("sauvage-original", "Sauvage Original", {
    classification: "Original", commercialFamily: "Diseñador",
  });
  const products = [sauvage, sauvageElixir, libre, original];

  const baseReference = buildFragranceAdvice({
    products, categories, message: "Quiero una inspiración de Sauvage",
  });
  assert.equal(baseReference.decision, "matched");
  assert.deepEqual(baseReference.candidates.map(item => item.id), ["sauvage-inspired"]);
  assert.equal(baseReference.candidates[0].inspiredBy, "Sauvage");
  assert.equal(baseReference.candidates[0].inspiredBrand, "Dior");

  const flankerReference = buildFragranceAdvice({
    products, categories, message: "Quiero una inspiración de Sauvage Elixir",
  });
  assert.deepEqual(flankerReference.candidates.map(item => item.id), ["sauvage-elixir-inspired"]);

  const combinedReference = buildFragranceAdvice({
    products, categories, message: "Quiero una inspiración de Dior Sauvage",
  });
  assert.deepEqual(combinedReference.candidates.map(item => item.id), ["sauvage-inspired"]);

  const byBrand = buildFragranceAdvice({
    products: [sauvage, sauvageElixir, libre], categories,
    message: "Busco una fragancia de inspiración de Dior",
  });
  assert.deepEqual(byBrand.candidates.map(item => item.id), ["sauvage-inspired", "sauvage-elixir-inspired"]);
});

test("filters Inspiration products when customer asks for floral inspiration under budget", () => {
  const inspiration = product("inspiration-floral", "Floral de Inspiración", {
    classification: "Inspiración", inspiredBy: "J'adore", inspiredBrand: "Dior", olfactoryFamily: "Floral",
  }, { prices: { USD: 22 } });
  const original = product("original-floral", "Floral Original", {
    classification: "Original", commercialFamily: "Nicho", olfactoryFamily: "Floral",
  }, { prices: { USD: 20 } });
  const advice = buildFragranceAdvice({
    products: [inspiration, original], categories,
    message: "Busco una fragancia floral de inspiración hasta US$25",
  });
  assert.deepEqual(advice.candidates.map(item => item.id), ["inspiration-floral"]);
  assert.equal(advice.candidates[0].inspiredBy, "J'adore");
});

test("asks for scent preferences when customer only says Inspiration", () => {
  const advice = buildFragranceAdvice({
    products: [product("inspiration", "Inspiración floral", { classification: "Inspiración", olfactoryFamily: "Floral" })],
    categories,
    message: "Quiero una fragancia de inspiración",
  });
  assert.equal(advice.decision, "needs_clarification");
  assert.equal(advice.filters.classification, "inspiracion");
});


test("recognizes plural Inspiraciones as a commercial classification filter", () => {
  const inspiration = product("inspiration-plural", "Inspiración Floral", {
    classification: "Inspiración", olfactoryFamily: "Floral",
  });
  const original = product("original-plural", "Original Floral", {
    classification: "Original", commercialFamily: "Diseñador", olfactoryFamily: "Floral",
  });
  const advice = buildFragranceAdvice({
    products: [inspiration, original], categories,
    message: "Busco inspiraciones florales",
  });
  assert.deepEqual(advice.candidates.map(item => item.id), ["inspiration-plural"]);
});

 
test("similar fragrance alternatives use note/profile overlap and require published in-stock perfume records", () => {
  const reference = {
    name: "Stronger With You",
    brand: "Emporio Armani",
    olfactoryFamily: "Amaderada acuática",
    accords: ["Woody", "Aquatic", "Sweet"],
    topNotes: ["Cardamom", "Pink pepper"],
    heartNotes: ["Sage"],
    baseNotes: ["Vanilla", "Chestnut", "Cedar"],
  };
  const close = product("close", "Ámbar Nocturno", {
    olfactoryFamily: "Amaderada acuática",
    aromaticProfiles: ["Amaderado", "Acuático", "Dulce"],
    topNotes: ["Cardamomo", "Pimienta rosa"],
    heartNotes: ["Salvia"],
    baseNotes: ["Vainilla", "Castaña", "Cedro"],
  }, { availability: "available", availableQuantity: 2 });
  const low = product("low", "Brisa Floral", {
    olfactoryFamily: "Floral",
    aromaticProfiles: ["Floral"],
    topNotes: ["Limón", "Naranja"],
    heartNotes: ["Lavanda"],
    baseNotes: ["Musgo"],
  }, { availability: "available", availableQuantity: 3 });
  const outOfStock = product("out", "Reserva Nocturna", close.attributes, {
    availability: "out_of_stock", availableQuantity: 0,
  });
  const onOrder = product("order", "Pedido Nocturno", close.attributes, {
    availability: "on_order", availableQuantity: 0,
  });
  const bodyMist = product("mist", "Bruma Similar", close.attributes, {
    productType: "body_mist", availability: "available", availableQuantity: 5,
  });
  const result = buildSimilarFragranceAlternatives({
    products: [low, outOfStock, onOrder, bodyMist, close],
    reference,
  });
  assert.equal(result.referenceDataSufficient, true);
  assert.deepEqual(result.alternatives.map(item => item.id), ["close"]);
  assert.equal(result.alternatives[0].similarity, 100);
  assert.equal(result.minimumSimilarity, 60);
});

test("similarity preserves Gourmand and Dulce as separate olfactory profile signals", () => {
  const reference = {
    name: "Referencia Gourmand",
    accords: ["Gourmand"],
    topNotes: ["Bergamota", "Cardamomo"],
    heartNotes: ["Lavanda"],
    baseNotes: ["Vainilla"],
    olfactoryFamily: "Amaderada",
  };
  const candidate = product("sweet", "Dulce Amaderado", {
    olfactoryFamily: "Amaderado",
    aromaticProfiles: ["Dulce"],
    topNotes: ["Bergamota", "Cardamomo"],
    heartNotes: ["Lavanda"],
    baseNotes: ["Vainilla"],
  }, { availability: "available", availableQuantity: 1 });
  const result = buildSimilarFragranceAlternatives({ products: [candidate], reference });
  assert.equal(result.alternatives.length, 1);
  assert.deepEqual(result.alternatives[0].matchedProfiles, []);
  assert.ok(result.alternatives[0].similarity >= 60);
});

test("similarity never invents a percentage when the researched reference has fewer than three notes", () => {
  const candidate = product("candidate", "Candidato", {
    topNotes: ["Bergamota", "Cardamomo", "Lavanda"],
  }, { availability: "available", availableQuantity: 1 });
  const result = buildSimilarFragranceAlternatives({
    products: [candidate],
    reference: { name: "Referencia incompleta", topNotes: ["Bergamota", "Cardamomo"] },
  });
  assert.equal(result.referenceDataSufficient, false);
  assert.deepEqual(result.alternatives, []);
});


test("profile fallback recommends clean and fresh alternatives when exact note overlap is below threshold", () => {
  const reference = {
    name: "Sauvage", brand: "Dior",
    aromaticProfiles: ["Fresco", "Especiado", "Aromático"],
    olfactoryFamily: "Aromática",
    topNotes: ["Bergamota", "Pimienta"],
  };
  const invictus = product("invictus", "Invictus clásico", {
    aromaticProfiles: ["Fresco", "Acuático", "Limpio", "Jabonoso"],
    olfactoryFamily: "Aromática acuática",
    topNotes: ["Toronja", "Laurel", "Notas marinas"],
  }, { availability: "available", availableQuantity: 2 });
  const result = buildSimilarFragranceAlternatives({ products: [invictus], reference });
  assert.equal(result.referenceDataSufficient, true);
  assert.equal(result.alternatives[0].id, "invictus");
  assert.equal(result.alternatives[0].matchType, "profile");
  assert.ok(result.alternatives[0].matchedProfiles.includes("fresh"));
});

test("profile-only fallback never recommends products with no shared aromatic profile", () => {
  const candidate = product("floral", "Floral", {
    aromaticProfiles: ["Floral", "Dulce"],
    olfactoryFamily: "Floral",
  }, { availability: "available", availableQuantity: 2 });
  const result = buildSimilarFragranceAlternatives({
    products: [candidate],
    reference: { name: "Sauvage", aromaticProfiles: ["Fresco", "Especiado"], olfactoryFamily: "Aromática" },
  });
  assert.deepEqual(result.alternatives, []);
});
