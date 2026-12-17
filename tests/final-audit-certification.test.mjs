import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [css, storefrontHtml, storeScript, productDetailPageScript, adminHtml, worker, workflow] = await Promise.all([
  readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8"),
  readFile(new URL("../public/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/store.js", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/admin/sw.js", import.meta.url), "utf8"),
  readFile(new URL("../.github/workflows/jb-expert-qa.yml", import.meta.url), "utf8")
]);

test("Final storefront fixes are loaded through versioned assets", () => {
  assert.match(storefrontHtml, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(storefrontHtml, /store\.js\?v=20261216-linear-fragrance-carousel-v1[^"]*brand-hero=20261216-v1[^"]*independent-facets=20261216-v12/u);
  assert.match(storefrontHtml, /maison-jb-dark-luxury\.css\?v=20261212-phase2-accessibility-polish-v2/u);
  assert.match(storefrontHtml, /storefront-modal-scroll-lock\.css\?v=20261211-keyboard-viewport-v1/u);
});

test("Final Admin stylesheet and PWA shell versions are aligned", () => {
  assert.match(adminHtml, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(worker, /perfumeria-jb-admin-shell-v104/u);
  assert.match(worker, /"\/assets\/admin-mobile-pwa\.css"/u);
});

test("Dynamic storefront product and detail images reserve intrinsic dimensions", () => {
  assert.match(storeScript, /image\.loading = index < 2 \? "eager" : "lazy"/u);
  assert.match(storeScript, /image\.decoding = "async"/u);
  assert.match(storeScript, /if \(index === 0\) image\.fetchPriority = "high"/u);
  assert.match(storeScript, /image\.width = 1000;[\s\S]*?image\.height = 1000;/u);
  assert.match(productDetailPageScript, /escapeHtml\(images\[0\]\)[\s\S]*?width="1200" height="1200" fetchpriority="high"/u);
});

test("Admin visual QA runs on an isolated simulated preview, not the Access-protected live route", () => {
  assert.match(workflow, /Auditoría responsive \+ accesibilidad — Admin simulado \(PR\)/u);
  assert.match(workflow, /TARGET_URL: http:\/\/127\.0\.0\.1:8787\//u);
  assert.doesNotMatch(workflow, /https:\/\/perfumeria-jb\.pages\.dev\/admin\//u);
});

test("Final dashboard typography overrides only the small labels reported by visual QA", () => {
  const finalBlock = css.slice(css.lastIndexOf("/* Block 5 — final certification remediations"));
  assert.match(finalBlock, /\.admin-home-dashboard \.card-heading \.eyebrow\s*\{[^}]*font-size:12px/u);
  assert.match(finalBlock, /\.admin-home-dashboard \.admin-home-hint,[\s\S]*?font-size:12px/u);
  assert.match(finalBlock, /\.admin-home-dashboard \.stat-card span\s*\{[^}]*font-size:12px/u);
});


test("Admin service worker replaces its prior shell cache during activation", () => {
  assert.match(worker, /\.filter\(key=>key\.startsWith\("perfumeria-jb-admin-shell-"\)&&key!==CACHE_NAME\)/u);
  assert.match(worker, /caches\.delete\(key\)/u);
});


test("Product grid keeps repeated cards and bottom actions at consistent heights", () => {
  const block = css.slice(css.lastIndexOf("/* Block 5 QA follow-up"));
  assert.match(block, /\.product-grid\s*\{[^}]*grid-auto-rows:1fr/u);
  assert.match(block, /\.product-open\s*\{[^}]*display:flex!important/u);
  assert.match(block, /\.product-info\s*\{[^}]*flex:1/u);
  assert.match(block, /\.product-bottom\s*\{[^}]*margin-top:auto/u);
});

test("Admin inventory empty state uses readable 12px text", () => {
  const block = css.slice(css.lastIndexOf("/* Block 5 QA follow-up"));
  assert.match(block, /\.inventory-stock-alert-note,[\s\S]*?\.inventory-stock-alerts-empty\s*\{[^}]*font-size:12px/u);
  assert.match(block, /\.inventory-stock-alerts-empty>span\s*\{[^}]*font-size:12px/u);
});


test("Uniform product cards do not clip product names, inspiration labels or descriptions", () => {
  const block = css.slice(css.lastIndexOf("/* Block 5 QA follow-up"));
  assert.match(block, /\.product-grid\s*\{[^}]*grid-auto-rows:1fr/u);
  assert.match(block, /\.product-info h3\s*\{[^}]*min-height:2\.2em/u);
  assert.match(block, /\.product-info p\s*\{[^}]*min-height:3\.1em/u);
  const textRules = [
    /\.product-category\s*\{[^}]*\}/u,
    /\.product-info\s+h3\s*\{[^}]*\}/u,
    /\.product-info\s+p\s*\{[^}]*\}/u,
    /\.product-info\s+\.product-inspiration\s*\{[^}]*\}/u
  ].map((pattern) => {
    const rule = block.match(pattern)?.[0];
    assert.ok(rule, `Expected text layout rule: ${pattern}`);
    return rule;
  }).join("\n");
  assert.doesNotMatch(textRules, /-webkit-line-clamp|overflow\s*:\s*hidden/u,
    "Product text must remain unclipped; image-frame overflow is allowed");
});


test("Hybrid payment forms load the refreshed Admin assets and PWA shell", () => {
  assert.ok(adminHtml.includes("admin-mobile-pwa.css?v=20261214-product-photo-roles-v1"));
  assert.ok(adminHtml.includes("admin-v2.js?v=20261216-multi-occasion-picker-v1&jbae-autofill=20261217-research-evidence-v1&jbae-local-cache=20261217-b2-local-cache-v1&product-photo-roles=20261214-v1&saved-photo-review=20261213-v5"));
  assert.match(worker, /perfumeria-jb-admin-shell-v104/u);
});
