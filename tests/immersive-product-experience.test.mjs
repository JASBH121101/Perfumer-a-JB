import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const experience = await readFile(new URL("../public/assets/immersive-product-experience.css", import.meta.url), "utf8");
const scenes = await readFile(new URL("../public/assets/aromatic-visual-scenes.css", import.meta.url), "utf8");
const detailPage = await readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");

test("immersive product-detail stylesheet loads after the global storefront theme", () => {
  const globalTheme = html.indexOf("catalog-global-theme.css");
  const immersive = html.indexOf("immersive-product-experience.css");
  assert.ok(globalTheme >= 0, "The existing global catalog theme remains loaded.");
  assert.ok(immersive > globalTheme, "The immersive layer must load after the global theme.");
  assert.match(html, /immersive-product-experience\.css\?v=20261227-immersive-product-v1/u);
});

test("product ambience follows the aromatic scene already assigned to the real product image", () => {
  assert.match(detailPage, /data-aromatic-scene=/u);
  const sceneNames = [...scenes.matchAll(/data-aromatic-scene="([^"]+)"/gu)].map(match => match[1]);
  for (const scene of new Set(sceneNames)) {
    assert.ok(
      experience.includes(`#product-page:has(.detail-gallery-main[data-aromatic-scene="${scene}"])`),
      `The product-page ambience must support the existing "${scene}" scene.`,
    );
  }
});

test("immersive product detail preserves the full bottle and responsive layouts", () => {
  assert.match(experience, /object-fit: contain !important/u);
  assert.match(experience, /@media \(min-width: 1101px\)/u);
  assert.match(experience, /@media \(max-width: 1100px\)/u);
  assert.match(experience, /@media \(max-width: 650px\)/u);
  assert.match(experience, /prefers-reduced-motion: reduce/u);
  assert.match(detailPage, /id="product-main-image"/u);
  assert.match(detailPage, /id="add-product-to-order"/u);
  assert.match(detailPage, /id="share-product-link"/u);
});
