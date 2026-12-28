import test from "node:test";
import assert from "node:assert/strict";
import { buildOccasionProductCopy } from "../public/assets/catalog-occasion-copy.mjs";

test("fragrance copy removes repeated terminal punctuation and composes complete Spanish sentences", () => {
  const product = {
    attributes: {
      olfactoryFamily: "Frutal, dulce, gourmand..",
      characterTraits: "Cálido, intenso..",
      topNotes: ["Frutas jugosas.", "cítricos.."],
      heartNotes: ["Jazmín..", "vainilla..."],
      baseNotes: ["Maderas.", "ámbar...", "pachulí.."],
    },
  };
  const copy = buildOccasionProductCopy(product, ["Diario..", "oficina."]);
  assert.equal(
    copy,
    "Una fragancia de perfil frutal, dulce y gourmand, con carácter cálido e intenso. " +
      "Su composición abre con frutas jugosas y cítricos, continúa con jazmín y vainilla " +
      "y deja un fondo de maderas, ámbar y pachulí. Recomendada para diario y oficina."
  );
  assert.doesNotMatch(copy, /\.{2,}|[!?…]{2,}|,\s*[.,]/u);
});

test("single-stage descriptions remain complete and end with one final period", () => {
  const copy = buildOccasionProductCopy({
    attributes: { topNotes: ["Neroli…"] },
  });
  assert.equal(copy, "Su composición abre con neroli.");
  assert.equal((copy.match(/\./gu) || []).length, 1);
});

test("copy with missing olfactory fields uses the editorial fallback", () => {
  assert.equal(
    buildOccasionProductCopy({ attributes: {} }, []),
    "Una selección MAISON JB para descubrir una fragancia con identidad propia."
  );
});

test("the immersive discovery carousel uses only the fragrance title, price and detail action", async () => {
  const { readFile } = await import("node:fs/promises");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const explorer = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(store, /catalog-occasion-copy\.mjs|buildOccasionProductCopyText/u);
  assert.match(store, /renderMaisonImmersiveHero\(recommendedProducts/u);
  assert.match(explorer, /copy\.append\(eyebrow, title, price\)/u);
  assert.match(explorer, /if \(olfactoryProfile\) copy\.append\(olfactoryProfile\)/u);
  assert.match(explorer, /copy\.append\(cta\)/u);
  assert.match(explorer, /maison-hero-slide__olfactory-profile/u);
  assert.doesNotMatch(explorer, /topNotes|heartNotes|baseNotes|attributes\.olfactoryFamily/u);
  assert.match(explorer, /"VER FRAGANCIA"/u);
  assert.doesNotMatch(explorer, /product\.description|olfactoryFamily|maison-occasion-slide/u);
});

test("the public storefront cache key refreshes after copy-runtime changes", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.ok(html.includes("./assets/store.js?"), "The public storefront must load the versioned store.js asset");
  assert.ok(html.includes("occasion-copy=20261216-v1"), "The occasion-copy runtime must bust stale browser caches");
});
