import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("Admin uses the refreshed luxury-dark responsive stylesheet and shell cache", () => {
  assert.match(adminHtml, /admin-mobile-pwa\.css\?v=20261209-luxury-dark-admin-v2/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v77/u);
});

test("Admin action surfaces use the approved dark palette with readable foregrounds", () => {
  assert.match(adminCss, /\.admin-body \.admin-nav\s*\{[^}]*background:\s*#23211D/isu);
  assert.match(adminCss, /\.admin-body \.catalog-module-card\s*\{[^}]*background:\s*#23211D/isu);
  assert.match(adminCss, /\.admin-body \.admin-nav button strong,[\s\S]*?color:\s*var\(--ink\)/u);
  assert.match(adminCss, /border-color:\s*#8A7B64/u);
});

test("Mobile summary shortcuts stay in a two-column grid above the fixed navigation", () => {
  assert.match(adminCss, /\.admin-body \.home-summary-module-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/isu);
  assert.match(adminCss, /\.admin-body \.home-summary-module-grid \.catalog-module-card\s*\{[^}]*min-height:\s*62px/isu);
});
