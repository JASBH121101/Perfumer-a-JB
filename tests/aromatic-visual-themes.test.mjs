import test from "node:test";
import assert from "node:assert/strict";
import { getPrimaryAromaticScene, getAromaticSceneLabel } from "../public/assets/aromatic-visual-themes.mjs";

test("maps all fourteen aromatic profiles to a distinct studio scene", () => {
  const profiles = ["Cítrico","Dulce","Amaderado","Aromático","Fresco","Acuático","Especiado","Floral","Frutal","Avainillado","Ambarado","Atalcado","Cuero","Almizclado"];
  const scenes = profiles.map(profile => getPrimaryAromaticScene({ aromaticProfiles: [profile] }));
  assert.equal(new Set(scenes).size, 14);
  assert.ok(scenes.every(scene => scene !== "neutral"));
});

test("uses the first selected profile as the visual lead and preserves secondary profile data", () => {
  const attributes = { aromaticProfiles: ["Acuático","Amaderado","Fresco"] };
  assert.equal(getPrimaryAromaticScene(attributes), "acuatico");
  assert.deepEqual(attributes.aromaticProfiles, ["Acuático","Amaderado","Fresco"]);
});

test("falls back to the legacy olfactory family when no profile tags exist", () => {
  assert.equal(getPrimaryAromaticScene({ olfactoryFamily: "Cítrica" }), "citrico");
  assert.equal(getPrimaryAromaticScene({ olfactoryFamily: "Amaderada" }), "amaderado");
});

test("uses the neutral Dark Luxury scene for products without a known aromatic family", () => {
  assert.equal(getPrimaryAromaticScene({}), "neutral");
  assert.equal(getAromaticSceneLabel("neutral"), "Dark Luxury");
});
