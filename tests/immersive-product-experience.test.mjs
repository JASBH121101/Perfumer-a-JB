import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const experience = await readFile(new URL("../public/assets/immersive-product-experience.css", import.meta.url), "utf8");
const scenes = await readFile(new URL("../public/assets/aromatic-visual-scenes.css", import.meta.url), "utf8");
const detailPage = await readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
const carousel = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.mjs", import.meta.url), "utf8");
const carouselCss = await readFile(new URL("../public/assets/storefront-immersive-fragrance-explorer.css", import.meta.url), "utf8");
const carouselBackdropCss = await readFile(new URL("../public/assets/storefront-carousel-photo-backdrop.css", import.meta.url), "utf8");

test("immersive product-detail stylesheet loads after the global storefront theme", () => {
  const globalTheme = html.indexOf("catalog-global-theme.css");
  const immersive = html.indexOf("immersive-product-experience.css");
  assert.ok(globalTheme >= 0, "The existing global catalog theme remains loaded.");
  assert.ok(immersive > globalTheme, "The immersive layer must load after the global theme.");
  assert.match(html, /immersive-product-experience\.css\?v=20261228-immersive-product-masonry-v2/u);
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
  assert.match(detailPage, /data-image-preview=/u);
  assert.match(detailPage, /id="add-product-to-order"/u);
  assert.match(detailPage, /id="share-product-link"/u);
});


test("the featured fragrance carousel advances every 4.5 seconds under explicit button control", () => {
  assert.match(carousel, /autoplayInterval = "4500"/u);
  assert.match(carousel, /window\.setInterval\([\s\S]*?4500\)/u);
  assert.match(carousel, /window\.clearInterval\(autoplayTimer\)/u);
  assert.match(carousel, /maison-immersive-toggle/u);
  assert.match(carousel, /autoplayPaused = !autoplayPaused/u);
  assert.doesNotMatch(carousel, /carousel\.matches\(":hover"\)|querySelector\(":focus-visible"\)|document\.hidden/u);
});

test("product attributes use a balanced two-column masonry layout to remove blank cells", () => {
  assert.match(experience, /\.detail-attributes\s*\{[\s\S]*?column-count:\s*2/u);
  assert.match(experience, /\.detail-attributes\s*>\s*div\s*\{[\s\S]*?break-inside:\s*avoid/u);
  assert.match(experience, /column-fill:\s*balance/u);
});


test("the fragrance carousel exposes a manual pause/play control for its 4.5-second rotation", () => {
  assert.match(carousel, /maison-immersive-toggle/u);
  assert.match(carousel, /autoplayPaused = !autoplayPaused/u);
  assert.match(carousel, /Pausar carrusel/u);
  assert.match(carousel, /Reproducir carrusel/u);
  assert.match(carousel, /if \(!autoplayPaused\) activate\(activeIndex \+ 1\)/u);
  assert.doesNotMatch(carousel, /carousel\.matches\(":hover"\)|querySelector\(":focus-visible"\)|document\.hidden/u);
});

test("bottle images in the carousel are keyboard-accessible full-screen viewer triggers", () => {
  assert.match(carousel, /maison-hero-slide__image-trigger/u);
  assert.match(carousel, /setAttribute\("data-image-preview", imageUrl\)/u);
  assert.match(carousel, /Ampliar fotografía de /u);
  assert.match(carousel, /suppressImageClickUntil/u);
  assert.match(carousel, /closest\("\.maison-hero-slide__image-trigger"\)/u);
  assert.match(carouselCss, /cursor:\s*zoom-in/u);
});

test("the fragrance carousel fills the photo stage with a soft copy of the bottle image without obscuring the portrait", () => {
  assert.ok(html.indexOf("storefront-carousel-photo-backdrop.css") > html.indexOf("storefront-immersive-fragrance-explorer.css"));
  assert.match(carousel, /case "maison-hero-slide__backdrop"/u);
  assert.match(carousel, /backdrop\.src = imageUrl/u);
  assert.match(carousel, /backdrop\.alt = ""/u);
  assert.match(carousel, /media\.append\(backdrop, glow, imageTrigger, signature\)/u);
  assert.match(carouselBackdropCss, /object-fit:\s*cover/u);
  assert.match(carouselBackdropCss, /filter:\s*blur\(34px\) brightness\(\.42\) saturate\(\.86\)/u);
  assert.match(carouselBackdropCss, /pointer-events:\s*none/u);
  assert.match(carouselBackdropCss, /\.maison-hero-slide__image-trigger\s*\{[^}]*z-index:\s*2/u);
});
