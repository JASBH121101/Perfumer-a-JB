import test from "node:test";
import assert from "node:assert/strict";
import { rankOlfactoryCarouselProducts, buildOccasionCarouselSequence } from "../public/assets/hero-carousel-intelligence.mjs";

test("intelligent ranking prioritizes recorded olfactory coverage and preserves stable ties", () => {
  const sparse = { id: "a", name: "A", attributes: { olfactoryFamily: "Floral" } };
  const rich = { id: "b", name: "B", attributes: { olfactoryFamily: "Amaderada", topNotes: ["Bergamota"], heartNotes: ["Rosa"], baseNotes: ["Cedro"] } };
  const equal = { id: "c", name: "C", attributes: { olfactoryFamily: "Cítrica", topNotes: ["Limón"], baseNotes: ["Almizcle"] } };
  const result = rankOlfactoryCarouselProducts([sparse, rich, equal]);
  assert.equal(result.canRecommend, true);
  assert.deepEqual(result.products.map(item => item.product.id), ["b", "c", "a"]);
  assert.match(result.products[0].reason, /familia olfativa, notas de salida, notas de corazón, notas de fondo/u);
});

test("intelligent ranking falls back to manual order when fewer than two products have olfactory data", () => {
  const products = [
    { id: "a", attributes: {} },
    { id: "b", attributes: { description: "Solo texto comercial" } },
    { id: "c", attributes: { topNotes: ["Limón"] } },
  ];
  const result = rankOlfactoryCarouselProducts(products);
  assert.equal(result.canRecommend, false);
  assert.deepEqual(result.products.map(item => item.product.id), ["a", "b", "c"]);
  assert.match(result.reason, /orden manual/u);
});

test("intelligent ranking never invents olfactory data for an empty catalogue profile", () => {
  const result = rankOlfactoryCarouselProducts([{ id: "a", attributes: {} }]);
  assert.equal(result.products[0].score, 0);
  assert.equal(result.products[0].recordedFields, 0);
  assert.match(result.products[0].reason, /Sin datos olfativos/u);
});

test("occasion discovery uses only explicit Admin tags and ranks by recorded olfactory coverage", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "daily-sparse", name: "Perfume diario", attributes: { timesOfDay: ["Diario"], olfactoryFamily: "Floral" } },
    { id: "daily-rich", name: "Perfume fresco", attributes: { timesOfDay: [" diario "], olfactoryFamily: "Cítrica", topNotes: ["Bergamota"], heartNotes: ["Neroli"], baseNotes: ["Almizcle"] } },
    { id: "office-only", name: "Oficina", attributes: { timesOfDay: ["Oficina"], olfactoryFamily: "Amaderada" } },
    { id: "untagged", name: "Perfume nocturno", description: "Para la noche", attributes: { olfactoryFamily: "Ambarada" } },
  ];
  const groups = buildOccasionDiscoveryGroups(products);
  assert.deepEqual(groups.map(group => group.label), ["Diario"]);
  assert.deepEqual(groups[0].products.map(product => product.id), ["daily-rich", "daily-sparse"]);
  assert.equal(groups[0].selectionMode, "occasion-intelligent");
  assert.match(groups[0].selectionReason, /Ocasión registrada en Admin/u);
});

test("occasion discovery preserves catalogue order when olfactory evidence is insufficient", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "one", attributes: { timesOfDay: ["Noche"] } },
    { id: "two", attributes: { timesOfDay: ["Noche"], description: "Texto comercial" } },
  ];
  const groups = buildOccasionDiscoveryGroups(products);
  assert.equal(groups[0].selectionMode, "catalog-order");
  assert.deepEqual(groups[0].products.map(product => product.id), ["one", "two"]);
});

test("occasion discovery supports multiple explicit occasions without duplicates inside a group", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const shared = { id: "shared", attributes: { timesOfDay: ["Diario", "Oficina"], olfactoryFamily: "Aromática" } };
  const products = [shared, shared, { id: "daily-2", attributes: { timesOfDay: ["Diario"] } },
    { id: "office-2", attributes: { timesOfDay: ["Oficina"] } }];
  const groups = buildOccasionDiscoveryGroups(products, { minimumProducts: 2, maxGroups: 5 });
  assert.deepEqual(groups.map(group => group.label).sort(), ["Diario", "Oficina / Trabajo"]);
  assert.ok(groups.every(group => group.products.length === 2));
});

test("occasion ranking prioritizes verified availability and explains each product without inventing demand", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const common = { timesOfDay: ["Diario"], olfactoryFamily: "Cítrica", topNotes: ["Bergamota"] };
  const products = [
    { id: "out", availability: "out_of_stock", attributes: { ...common } },
    { id: "order", availability: "on_order", attributes: { ...common } },
    { id: "available", availability: "available", attributes: { ...common } },
  ];
  const groups = buildOccasionDiscoveryGroups(products);
  assert.deepEqual(groups[0].products.map(product => product.id), ["available", "order", "out"]);
  assert.match(groups[0].selectionReason, /disponibilidad registrada/u);
  assert.doesNotMatch(groups[0].selectionReason, /demanda real|temporada actual/u);
  assert.match(groups[0].recommendations[0].reason, /disponibilidad confirmada/u);
  assert.match(groups[0].recommendations[1].reason, /bajo pedido/u);
  assert.match(groups[0].recommendations[2].reason, /agotado/u);
});

test("availability priority cannot be outweighed by richer olfactory metadata", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    {
      id: "out-rich",
      availability: "out_of_stock",
      attributes: {
        timesOfDay: ["Diario"],
        olfactoryFamily: "Amaderada",
        aromaticProfiles: ["Amaderado", "Especiado"],
        topNotes: ["Bergamota"],
        heartNotes: ["Canela"],
        baseNotes: ["Cedro"],
        accords: ["amaderado", "especiado"],
      },
    },
    {
      id: "available-sparse",
      availability: "available",
      attributes: { timesOfDay: ["Diario"], olfactoryFamily: "Cítrica" },
    },
    {
      id: "on-order-medium",
      availability: "on_order",
      attributes: { timesOfDay: ["Diario"], olfactoryFamily: "Floral", topNotes: ["Rosa"] },
    },
    {
      id: "unknown-rich",
      attributes: {
        timesOfDay: ["Diario"],
        olfactoryFamily: "Oriental",
        topNotes: ["Ámbar"],
        heartNotes: ["Vainilla"],
        baseNotes: ["Sándalo"],
      },
    },
  ];
  const groups = buildOccasionDiscoveryGroups(products);
  assert.deepEqual(
    groups[0].products.map(product => product.id),
    ["available-sparse", "on-order-medium", "unknown-rich", "out-rich"],
  );
  assert.match(groups[0].selectionReason, /disponibilidad registrada primero/u);
  assert.match(groups[0].selectionReason, /cobertura olfativa como desempate/u);
  assert.match(groups[0].recommendations[0].reason, /disponibilidad confirmada/u);
  assert.match(groups[0].recommendations[3].reason, /actualmente agotado/u);
});

test("availability-only occasion ranking explains missing olfactory evidence accurately", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "order", availability: "on_order", attributes: { timesOfDay: ["Oficina"] } },
    { id: "available", availability: "available", attributes: { timesOfDay: ["Oficina"] } },
  ];
  const groups = buildOccasionDiscoveryGroups(products);
  assert.deepEqual(groups[0].products.map(product => product.id), ["available", "order"]);
  assert.match(groups[0].recommendations[0].reason, /Sin datos olfativos registrados; disponibilidad confirmada/u);
  assert.match(groups[0].selectionReason, /disponibilidad registrada/u);
});

test("curated starter occasions classify Good Girl Clásico and Born in Roma without overriding explicit Admin tags", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "good-girl", name: "Good Girl Clásico", attributes: {} },
    { id: "born", name: "Born in Roma", attributes: {} },
    { id: "manual", name: "Manual", attributes: { timesOfDay: ["Oficina / Trabajo"] } },
  ];
  const groups = buildOccasionDiscoveryGroups(products, { minimumProducts: 1, maxGroups: 12 });
  const labelsFor = id => groups.filter(group => group.products.some(product => product.id === id)).map(group => group.label).sort();
  assert.deepEqual(labelsFor("good-girl"), ["Cita romántica", "Formal / Ocasión especial", "Salida nocturna"]);
  assert.deepEqual(labelsFor("born"), ["Cita romántica", "Fiesta / Eventos", "Salida nocturna"]);
  assert.deepEqual(labelsFor("manual"), ["Oficina / Trabajo"]);
});


test("an explicitly empty Admin occasion list disables curated starter recommendations", async () => {
  const { buildOccasionDiscoveryGroups } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "good-girl-empty", name: "Good Girl Clásico", attributes: { timesOfDay: [] } },
    { id: "born-default", name: "Born in Roma", attributes: {} },
  ];
  const groups = buildOccasionDiscoveryGroups(products, { minimumProducts: 1, maxGroups: 12 });
  const labelsFor = id => groups.filter(group => group.products.some(product => product.id === id)).map(group => group.label).sort();
  assert.deepEqual(labelsFor("good-girl-empty"), []);
  assert.deepEqual(labelsFor("born-default"), ["Cita romántica", "Fiesta / Eventos", "Salida nocturna"]);
});


test("carousel canonicalizes English and legacy occasion aliases into one public group", async () => {
  const {
    buildOccasionDiscoveryGroups,
    buildOccasionCarouselSequence,
  } = await import("../public/assets/hero-carousel-intelligence.mjs");
  const products = [
    { id: "office-en", name: "Office English", attributes: { timesOfDay: ["Office"] } },
    { id: "office-legacy", name: "Office Legacy", attributes: { timesOfDay: ["Oficina"] } },
    { id: "office-canonical", name: "Office Canonical", attributes: { timesOfDay: ["Oficina / Trabajo"] } },
    { id: "daily-en", name: "Daily English", attributes: { timesOfDay: ["Daily"] } },
    { id: "daily-es", name: "Daily Spanish", attributes: { timesOfDay: ["Diario"] } },
    { id: "unknown", name: "Unknown occasion", attributes: { timesOfDay: ["Universidad"] } },
  ];
  const groups = buildOccasionDiscoveryGroups(products, { minimumProducts: 1, maxGroups: 12 });
  assert.deepEqual(
    groups.map(group => group.label).sort((a, b) => a.localeCompare(b, "es")),
    ["Diario", "Oficina / Trabajo", "Universidad"],
  );
  const officeGroup = groups.find(group => group.label === "Oficina / Trabajo");
  assert.equal(officeGroup.products.length, 3);
  const sequence = buildOccasionCarouselSequence(products);
  const labelsFor = id => sequence.find(item => item.product.id === id)?.occasions ?? [];
  assert.deepEqual(labelsFor("office-en"), ["Oficina / Trabajo"]);
  assert.deepEqual(labelsFor("office-legacy"), ["Oficina / Trabajo"]);
  assert.deepEqual(labelsFor("office-canonical"), ["Oficina / Trabajo"]);
  assert.deepEqual(labelsFor("daily-en"), ["Diario"]);
  assert.deepEqual(labelsFor("daily-es"), ["Diario"]);
  assert.deepEqual(labelsFor("unknown"), []);
});

test("linear carousel emits each fragrance once and carries all assigned occasions", () => {
  const shared = {
    id: "shared",
    name: "Perfume compartido",
    attributes: { timesOfDay: ["Diario", "Oficina"], olfactoryFamily: "Amaderada", topNotes: ["Bergamota"] },
  };
  const products = [
    shared,
    { id: "daily", name: "Diario", attributes: { timesOfDay: ["Diario"], olfactoryFamily: "Cítrica" } },
    { id: "office", name: "Oficina", attributes: { timesOfDay: ["Oficina / Trabajo"], olfactoryFamily: "Aromática" } },
  ];
  const sequence = buildOccasionCarouselSequence(products);
  assert.deepEqual(sequence.map(item => item.product.id), ["shared", "daily", "office"]);
  assert.deepEqual(sequence[0].occasions, ["Diario", "Oficina / Trabajo"]);
  assert.deepEqual(sequence[1].occasions, ["Diario"]);
  assert.deepEqual(sequence[2].occasions, ["Oficina / Trabajo"]);
  assert.equal(new Set(sequence.map(item => item.product.id)).size, sequence.length);
});

test("linear carousel respects explicit empty Admin occasions and uses only approved curated defaults", () => {
  const products = [
    { id: "empty", name: "Good Girl Clásico", attributes: { timesOfDay: [] } },
    { id: "curated", name: "Born in Roma", attributes: {} },
  ];
  const sequence = buildOccasionCarouselSequence(products);
  assert.deepEqual(sequence.map(item => item.product.id), ["curated"]);
  assert.deepEqual(sequence[0].occasions, ["Cita romántica", "Fiesta / Eventos", "Salida nocturna"]);
});


test("linear carousel ignores occasion tags outside the Admin public taxonomy", () => {
  const products = [
    { id: "daily", name: "Diario", attributes: { timesOfDay: ["Diario"] } },
    { id: "office", name: "Oficina", attributes: { timesOfDay: ["Oficina / Trabajo"] } },
    { id: "university", name: "Universidad", attributes: { timesOfDay: ["Universidad"] } },
  ];
  const sequence = buildOccasionCarouselSequence(products);
  assert.deepEqual(sequence.map(item => item.product.id), ["daily", "office"]);
  assert.ok(sequence.every(item => item.occasions.every(label => label !== "Universidad")));
});
