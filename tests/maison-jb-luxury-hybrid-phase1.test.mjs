import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const account = readFileSync(new URL("../public/assets/customer-account-ui.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/maison-jb-luxury-hybrid-phase1.css", import.meta.url), "utf8");
const commercial = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");

test("Luxury Hybrid Phase 1 exposes a semantic premium header and keeps storefront routes intact", () => {
  assert.match(html, /<header class="site-header maison-header" id="site-header">/u);
  assert.match(html, /<nav class="maison-header-nav" aria-label="Navegación principal">/u);
  assert.match(html, /href="#catalogo">Colección<\/a>/u);
  assert.match(html, /href="#la-casa">La casa<\/a>/u);
  assert.match(html, /id="inicio"/u);
  assert.match(html, /class="maison-mobile-menu"/u);
  assert.match(html, /class="maison-mobile-account-slot"/u);
  assert.match(html, /href="#search"/u);
});

test("Existing account and order actions are repositioned, not reimplemented", () => {
  assert.match(html, /<div class="site-header-account-slot"/u);
  assert.ok(account.includes('document.querySelector(".site-header-account-slot")'));
  assert.ok(account.includes('document.querySelector(".maison-mobile-account-slot")'));
  assert.ok(account.includes('window.matchMedia("(max-width: 520px)")'));
  assert.ok(account.includes('accountViewport?.addEventListener?.("change", moveAccountButton)'));
  assert.equal((html.match(/id="open-order-dialog"/gu) || []).length, 1);
  assert.match(commercial, /\$\("#open-order-dialog"\)\?\.addEventListener\("click", openOrderDialog\)/u);
  assert.match(html, /id="order-dialog"/u);
});

test("Luxury Hybrid Phase 1 uses approved palette tokens, readable contrast and reduced-motion support", () => {
  assert.match(css, /--paper:#111114;[\s\S]*?--white:#1E1E1E;[\s\S]*?--gold:#D4AF37;[\s\S]*?--dark:#5A0D1C/u);
  assert.match(css, /\.maison-header\{[\s\S]*?position:sticky;[\s\S]*?background:rgba\(17,17,20,\.94\)/u);
  assert.match(css, /\.maison-header-brand\{[^}]*justify-self:start;[^}]*width:max-content;[^}]*max-width:100%/u);
  assert.match(css, /#open-order-dialog\.maison-header-order\{[\s\S]*?background:#D4AF37;[\s\S]*?color:#111114/u);
  assert.match(css, /\.site-header-account-slot \.customer-account-open\{[\s\S]*?color:#E7DDE0/u);
  assert.match(css, /\.maison-header-actions>\*\{flex:0 0 auto\}/u);
  assert.match(css, /\.maison-mobile-account-slot \.customer-account-open\{[^}]*min-height:44px/u);
  assert.match(css, /\.site-header-account-slot\{display:none\}/u);
  assert.match(css, /@media\(max-width:520px\)[\s\S]*?\.maison-header-icon\{display:none\}/u);
  assert.match(css, /font-size:12px;font-weight:650/u);
  assert.match(css, /font-size:12px;font-weight:750/u);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/u);
  assert.doesNotMatch(css, /#F6F2E9|#fffdf8|#f0e8dc/iu);
});

test("Phase 1 loads after existing storefront layers without changing API or product logic", () => {
  assert.match(html, /storefront-modal-scroll-lock\.css[^\n]*\n\s*<link rel="stylesheet" href="\.\/assets\/maison-jb-luxury-hybrid-phase1\.css\?v=20261212-luxury-hybrid-phase1-v2">/u);
  assert.match(html, /<script type="module" src="\.\/assets\/store\.js\?v=20261214-unified-product-media-v1[^"]*mobile-catalog-actions=20261214-v3&pagination=20261214-v1&wheel-zoom-anchor=20261214-v1&editorial-collection-filters=20261214-v1&maison-menu=20261214-v1&sensory-catalog=20261214-v1&sensory-catalog=20261214-v1"><\/script>/u);
  assert.match(html, /id="product-grid"/u);
  assert.match(html, /id="product-detail"/u);
});
