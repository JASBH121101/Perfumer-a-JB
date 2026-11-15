import test from "node:test";
import assert from "node:assert/strict";
import {
  getConcentrationLabel,
  getProductTypeHelp,
  getProductTypeLabel,
  getTemplateCategories,
  getVisibleCatalogCategories,
} from "../public/assets/catalog-options.js";

const categories = [
  { id: "c-perfumes", name: "Perfumes", slug: "perfumes", isActive: true },
  { id: "c-body", name: "Body mist", slug: "body-mist", isActive: true },
  { id: "c-sets", name: "Sets", slug: "sets", isActive: false },
  { id: "c-decants", name: "Decants", slug: "decants", isActive: false },
];

test("inactive categories disappear from new-product template and commercial selectors", () => {
  assert.deepEqual(getTemplateCategories(categories).map(item => item.id), ["perfumes", "body-mist"]);
  assert.deepEqual(getVisibleCatalogCategories(categories).map(item => item.id), ["c-perfumes", "c-body"]);
});

test("an existing product keeps its inactive category visible while it is edited", () => {
  const templates = getTemplateCategories(categories, "sets");
  assert.deepEqual(templates.map(item => item.id), ["perfumes", "body-mist", "sets"]);
  assert.equal(templates.at(-1).active, false);
  const commercial = getVisibleCatalogCategories(categories, "c-decants");
  assert.equal(commercial.at(-1).id, "c-decants");
  assert.equal(commercial.at(-1).active, false);
});

test("product type options are presented in Spanish with a useful explanation", () => {
  assert.equal(getProductTypeLabel("traditional_attar"), "Attar tradicional");
  assert.match(getProductTypeHelp("travel_spray"), /envase, no la concentración/u);
});

test("concentration options spell out their abbreviations and approximate range", () => {
  assert.match(getConcentrationLabel("Parfum"), /según fabricante.*Extrait/u);
  assert.match(getConcentrationLabel("Extrait"), /15–40 %/u);
  assert.match(getConcentrationLabel("EDP"), /Eau de Parfum \(EDP\).*10–20 %/u);
  assert.match(getConcentrationLabel("EDT"), /Eau de Toilette \(EDT\).*5–15 %/u);
  assert.match(getConcentrationLabel("EDC"), /Eau de Cologne \(EDC\).*3–8 %/u);
  assert.match(getConcentrationLabel("Eau Fraîche"), /Splash.*1–3 %/u);
});
