import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/maison-jb-edge-to-edge-responsive.css", import.meta.url), "utf8");

test("the compact hero keeps the original master SVG and visually hides its duplicated HTML slogan", () => {
  assert.match(html, /<h1 class="maison-hero-tagline" data-brand-tagline>Tu estilo, tu esencia\.<\/h1>/u);
  assert.match(html, /maison-jb-logo-principal-borgona\.svg[^"]*" alt="MAISON JB\. Tu estilo, tu esencia\." width="4572" height="3308"/u);
  assert.match(css, /#inicio\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\) \{[\s\S]*?height: clamp\(250px, 44vw, 500px\)/u);
  assert.match(css, /#inicio\.hero\.hero-image\.hero-brand \.maison-hero-tagline\[data-brand-tagline\] \{[\s\S]*?clip-path: inset\(50%\)/u);
  assert.match(css, /#inicio\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\) \.hero-image-art \{[\s\S]*?object-fit: contain/u);
});

test("the edge-to-edge stylesheet loads after every existing storefront presentation layer", () => {
  const lastImmersive = html.indexOf("storefront-immersive-fragrance-explorer.css");
  const edgeLayer = html.indexOf("maison-jb-edge-to-edge-responsive.css?v=20261228-full-width-hero-catalog-product-v7");
  assert.ok(lastImmersive >= 0);
  assert.ok(edgeLayer > lastImmersive);
  assert.ok(edgeLayer > html.indexOf("immersive-product-experience.css"));
});

test("main catalogue, product grid and recommendation carousel use the full available row with a small gutter", () => {
  assert.match(css, /#storefront-main,[\s\S]*?#catalogo\.catalog-section \{[\s\S]*?width: 100%[\s\S]*?max-width: none/u);
  assert.match(css, /#catalogo\.catalog-section \{[\s\S]*?padding-inline: var\(--maison-content-gutter\)/u);
  assert.match(css, /#catalogo #product-grid,[\s\S]*?width: 100%[\s\S]*?max-width: none/u);
  assert.match(css, /#catalogo #occasion-discovery-sections\.aromatic-discovery \{[\s\S]*?width: calc\(100% \+ var\(--maison-content-gutter\) \+ var\(--maison-content-gutter\)\)/u);
  assert.match(css, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-immersive-selector,[\s\S]*?width: 100%/u);
});

test("product-detail shell, fragrance selector and main gallery photo are no longer confined by the old 1320px shell and 5vw inset", () => {
  assert.match(css, /#product-page \.product-page-shell \{[\s\S]*?width: 100%[\s\S]*?max-width: none[\s\S]*?margin-inline: 0/u);
  assert.match(css, /#product-page \.storefront-fragrance-nav,[\s\S]*?width: 100%[\s\S]*?max-width: none/u);
  assert.match(css, /#product-page \.detail-gallery-main > #product-main-image \{[\s\S]*?width: 100%[\s\S]*?object-fit: contain !important[\s\S]*?padding: 0/u);
  assert.match(css, /@media \(max-width: 1100px\)[\s\S]*?#product-page \.product-detail-layout \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/u);
});


test("desktop first viewport is tighter without changing mobile filter geometry", () => {
  assert.match(css, /@media \(min-width: 901px\)[\s\S]*?\.hero-image-art\s*\{[\s\S]*?width: min\(36vw, 450px\) !important;/u);
  assert.match(css, /#catalogo\.catalog-section\s*\{[\s\S]*?padding-block-start: 26px !important;/u);
  assert.match(css, /#catalogo \.catalog-theme-switch-row\s*\{[\s\S]*?margin: 0 0 6px !important;/u);
  assert.match(css, /#catalogo \.catalog-tools\s*\{[\s\S]*?margin: 16px 0 16px !important;/u);
  assert.ok(css.includes("margin-block: 28px 36px !important;"));
  assert.match(css, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-hero-carousel\s*\{[\s\S]*?grid-template-rows: minmax\(420px, min\(58svh, 620px\)\) auto auto !important;/u);
  assert.match(css, /#product-page \.detail-gallery-main > #product-main-image\s*\{[\s\S]*?object-fit: contain !important;[\s\S]*?transform: none !important;/u);
});


test("Desktop carousel keeps viewport bleed and contained bottle within the media stage", () => {
  assert.ok(css.includes("#occasion-discovery-sections.aromatic-discovery[data-hero-mode=\"carousel\"] {"));
  assert.ok(css.includes("margin-block: 28px 36px !important;"));
  assert.ok(css.includes("margin-inline: calc(-1 * var(--maison-content-gutter)) !important;"));
  assert.ok(css.includes("width: calc(100% + var(--maison-content-gutter) + var(--maison-content-gutter)) !important;"));
  assert.ok(css.includes('#occasion-discovery-sections[data-hero-mode="carousel"] .maison-hero-slide__media {'));
  assert.ok(css.includes("padding: clamp(14px, 2vw, 28px) clamp(18px, 3vw, 44px) !important;"));
  assert.ok(css.includes('#occasion-discovery-sections[data-hero-mode="carousel"] .maison-hero-slide__image-trigger {'));
  assert.ok(css.includes("height: 100% !important;"));
  assert.ok(css.includes("max-height: 100% !important;"));
  assert.ok(css.includes('#occasion-discovery-sections[data-hero-mode="carousel"] .maison-hero-slide__image-trigger > .maison-hero-slide__image {'));
  assert.ok(css.includes("object-fit: contain !important;"));
});
