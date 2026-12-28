import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../public/index.html");
const css = read("../public/assets/styles.css");
const mobileCss = read("../public/assets/maison-jb-phase4-mobile-storefront.css");
const adminHtml = read("../public/admin/index.html");
const heroAudit = read("../scripts/audit-maison-jb-hero-centering.mjs");
const immersiveCss = read("../public/assets/storefront-immersive-fragrance-explorer.css");
const phase2Css = read("../public/assets/maison-jb-luxury-hybrid-phase2.css");
const desktopCss = read("../public/assets/maison-jb-desktop-storefront.css");
const edgeToEdgeCss = read("../public/assets/maison-jb-edge-to-edge-responsive.css");

test("MAISON JB static desktop fallback spans one grid column and centers the complete master logo", () => {
  const rule = css.match(/\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(rule, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/u);
  assert.match(rule, /place-items\s*:\s*center/u);
  assert.match(rule, /height\s*:\s*clamp\(360px,\s*42vw,\s*620px\)/u);
  assert.match(rule, /aspect-ratio\s*:\s*auto/u);
  assert.match(html, /<section class="hero hero-image hero-brand"/u);
  assert.match(html, /<img class="hero-image-art"[^>]+width="4572"[^>]+height="3308"/u);
});

test("MAISON JB master logo keeps contain sizing on desktop and mobile", () => {
  const ruleStart = css.indexOf('.hero.hero-image.hero-brand:not([data-hero-mode="carousel"]) .hero-image-art{');
  const ruleEnd = css.indexOf("}", ruleStart);
  const rule = css.slice(ruleStart, ruleEnd);
  assert.ok(rule.includes("object-fit:contain;"));
  assert.ok(rule.includes("max-width:820px;"));
  assert.ok(rule.includes("max-height:100%;"));
  assert.ok(css.includes('.hero.hero-image.hero-brand:not([data-hero-mode="carousel"])'));
  assert.ok(css.includes('width:min(100%,calc(26svh * 1.382))'));
});;

test("public catalogue and Admin invalidate the shared stylesheet cache after the hero repair", () => {
  const expected = "styles.css?v=20261210-maison-jb-cache-fix-v3";
  assert.ok(html.includes(expected), "Public catalogue must request the refreshed stylesheet URL");
  assert.ok(adminHtml.includes(expected), "Admin must request the refreshed shared stylesheet URL");
});

test("MAISON JB static desktop fallback is capped in height and logo width", () => {
  const heroRule = css.match(/\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)\{([^}]*)\}/u)?.[1] ?? "";
  const imageRule = css.match(/\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\) \.hero-image-art\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(heroRule, /height\s*:\s*clamp\(360px,\s*42vw,\s*620px\)/u);
  assert.match(imageRule, /width\s*:\s*min\(100%,\s*820px\)/u);
});


test("MAISON JB mobile static masthead stays compact without resizing the carousel", () => {
  assert.ok(css.includes('.hero.hero-image.hero-brand:not([data-hero-mode="carousel"])'));
  assert.ok(css.includes('padding:clamp(8px,1.5svh,12px) 0;'));
  assert.ok(css.includes('width:min(100%,calc(26svh * 1.382))'));
  assert.ok(css.includes('max-height:26svh;'));
  assert.ok(css.includes('object-fit:contain;'));
  assert.ok(css.includes('object-position:center;'));
  assert.ok(html.includes("mobile-brand-hero=20261216-v3"));
});

test("MAISON JB mobile static hero keeps measured breathing room around the master lockup", () => {
  assert.ok(css.includes('padding:clamp(8px,1.5svh,12px) 0;'));
  assert.ok(css.includes('max-height:26svh;'));
});

test("Hero centering audit follows the current mobile storefront stylesheet version", () => {
  const version = "maison-jb-phase4-mobile-storefront.css?v=20261215-mobile-carousel-explain-v5";
  assert.ok(heroAudit.includes(version));
  assert.ok(html.includes(version));
});


test("the active immersive carousel is isolated from legacy static hero sizing", () => {
  assert.match(immersiveCss, /#occasion-discovery-sections\.aromatic-discovery\[data-hero-mode="carousel"\]\s*\{[\s\S]*?display:\s*block/u);
  assert.match(immersiveCss, /#occasion-discovery-sections\[data-hero-mode="carousel"\] \.maison-hero-carousel\s*\{[\s\S]*?height:\s*auto/u);
  assert.doesNotMatch(immersiveCss, /#inicio\[data-hero-mode="carousel"\]/u);
  assert.doesNotMatch(mobileCss, /#inicio\[data-hero-mode="carousel"\] \.maison-hero-carousel\s*\{[^}]*height:\s*204px/u);
  assert.doesNotMatch(desktopCss, /#inicio\[data-hero-mode="carousel"\]\s*\{[^}]*height:\s*clamp\(500px/u);
  assert.doesNotMatch(phase2Css, /\.maison-hero-carousel\s*\{/u);
});


test("MAISON JB mobile master logo keeps its natural ratio on short-height screens", () => {
  assert.ok(edgeToEdgeCss.includes("calc(34svh * 1.382)"));
  assert.ok(edgeToEdgeCss.includes("height: auto !important;"));
  assert.ok(edgeToEdgeCss.includes("max-height: none !important;"));
  assert.ok(edgeToEdgeCss.includes("aspect-ratio: 4572 / 3308;"));
  assert.ok(html.includes("full-width-hero-catalog-product-v6"));
});
  assert.ok(edgeToEdgeCss.includes("width:min(100%,330px,calc(29svh * 1.382)) !important;"));
  assert.ok(edgeToEdgeCss.includes("max-height:none !important;"));
  assert.ok(!/width:min\\(74vw,330px\\) !important;[\\s\\S]{0,100}max-height:29svh !important;/u.test(edgeToEdgeCss));


test("MAISON JB edge-to-edge discovery uses the exact catalogue content gutter", () => {
  assert.ok(edgeToEdgeCss.includes("--maison-content-gutter: clamp(6px, 1.1vw, 16px);"));
  assert.ok(edgeToEdgeCss.includes("padding-inline:clamp(6px,1.1vw,16px) !important;"));
  assert.ok(edgeToEdgeCss.includes("width: calc(100% + var(--maison-content-gutter) + var(--maison-content-gutter));"));
  assert.ok(edgeToEdgeCss.includes("margin-inline: calc(-1 * var(--maison-content-gutter));"));
  assert.ok(html.includes("maison-jb-edge-to-edge-responsive.css?v=20261228-full-width-hero-catalog-product-v6"));
});
