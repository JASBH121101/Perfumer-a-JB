import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const [adminHtml, compactCss, feedbackJs, feedbackCss, securityJs, promotionsJs, serviceWorker] = await Promise.all([
  read("public/admin/index.html"),
  read("public/assets/maison-jb-admin-compact.css"),
  read("public/assets/admin-feedback.js"),
  read("public/assets/admin-feedback.css"),
  read("public/assets/admin-security-management.js"),
  read("public/assets/admin-promotions.js"),
  read("public/admin/sw.js"),
]);

test("mobile catalog explicitly overrides the desktop table minimum width", () => {
  const desktopFloor = compactCss.indexOf("#admin-panel-catalog .products-compact-table{min-width:590px}");
  const mobileOverride = compactCss.indexOf("/* Override the desktop 590px table floor before rendering mobile product cards. */");
  assert.ok(desktopFloor >= 0, "the desktop table width rule remains identifiable");
  assert.ok(mobileOverride > desktopFloor, "the mobile correction must follow the desktop width rule");
  const mobileBlock = compactCss.slice(mobileOverride, compactCss.indexOf("\n}", mobileOverride));
  assert.match(mobileBlock, /#admin-panel-catalog \.products-compact-table\{[\s\S]*?width:100%;[\s\S]*?min-width:0;/u);
  assert.match(mobileBlock, /#admin-panel-catalog \.products-table-wrap\{[\s\S]*?min-width:0;/u);
  assert.match(mobileBlock, /\.products-table-wrap tbody tr\{/u);
});

test("hidden panel messages cannot become global floating alerts", () => {
  assert.match(feedbackJs, /if \(node\.closest\("\[hidden\]"\)\) return;/u);
});

test("transient Admin feedback fades after 4.5 seconds and loading feedback remains persistent", () => {
  assert.match(feedbackJs, /\}, 4500\);/u);
  assert.match(feedbackJs, /if \(!persistent && type !== "loading"\) scheduleToastExpiry\(record\);/u);
  assert.match(feedbackCss, /\.admin-feedback-toast--leaving/);
  assert.match(feedbackCss, /@keyframes admin-feedback-exit/);
});

test("security audit and backup errors are isolated and the module loads only when opened", () => {
  assert.match(securityJs, /Promise\.allSettled\(/u);
  assert.match(securityJs, /No se pudo cargar la bitácora:/u);
  assert.match(securityJs, /No se pudieron cargar los respaldos:/u);
  assert.match(securityJs, /const loadSecurityModuleIfActive = \(\) =>/u);
  assert.match(securityJs, /if \(dashboard\?\.dataset\.activeModule !== "security"\) return;/u);
  assert.doesNotMatch(securityJs, /\nvoid loadSession\(\)\.catch/u, "security data must not load unconditionally at Admin startup");
});

test("promotion target selectors explain empty category/product data and block invalid saves", () => {
  assert.match(promotionsJs, /No hay categorías activas disponibles/u);
  assert.match(promotionsJs, /No hay productos disponibles/u);
  assert.match(promotionsJs, /select\.disabled = entries\.length === 0;/u);
  assert.match(promotionsJs, /saveButton\.disabled = entries\.length === 0;/u);
  assert.match(promotionsJs, /No se pudieron cargar las opciones/u);
});

test("changed Admin assets and PWA shell use refreshed cache versions", () => {
  assert.match(adminHtml, /admin-feedback\.css\?v=20261231-global-operation-feedback-v2/u);
  assert.match(adminHtml, /maison-jb-admin-compact\.css\?v=20261231-admin-compact-promotions-v3-mobile-width-hotfix/u);
  assert.match(adminHtml, /admin-security-management\.js\?v=20261231-security-lazy-load-separated-results-v3/u);
  assert.match(adminHtml, /admin-promotions\.js\?v=20261231-promotion-scheduling-empty-target-v2/u);
  assert.match(adminHtml, /admin-feedback\.js\?v=20261231-global-operation-feedback-v2/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v126/u);
  assert.match(serviceWorker, /cache\.delete\("\/assets\/admin-security-management\.js"\)/u);
});
