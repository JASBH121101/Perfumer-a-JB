import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminHtml = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const qrModule = readFileSync(new URL("../public/assets/catalog-share-qr.js", import.meta.url), "utf8");
const qrLibrary = readFileSync(new URL("../public/assets/qrcode-generator.js", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");
const sharingStyles = readFileSync(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");

test("Admin settings expose catalog link, WhatsApp sharing and QR download controls", () => {
  assert.ok(adminHtml.includes('id="public-catalog-url"'));
  assert.ok(adminHtml.includes('id="copy-public-catalog-url"'));
  assert.ok(adminHtml.includes('id="share-public-catalog-whatsapp"'));
  assert.ok(adminHtml.includes('id="generate-public-catalog-qr"'));
  assert.ok(adminHtml.includes('id="public-catalog-qr-panel"'));
  assert.ok(adminHtml.includes('id="download-public-catalog-qr"'));
  assert.ok(adminHtml.includes("catalog-share-qr.js?v=20261203-treinta-catalog-v1"));
});

test("QR generation is local, lazy-loaded and produces a downloadable SVG", () => {
  assert.match(qrModule, /function loadQrLibrary\(\)/u);
  assert.match(qrModule, /new URL\("\.\/qrcode-generator\.js", import\.meta\.url\)/u);
  assert.match(qrModule, /qr\.createSvgTag\(\{ cellSize: 8, margin: 4, scalable: true \}\)/u);
  assert.match(qrModule, /image\/svg\+xml;charset=utf-8/u);
  assert.match(qrModule, /perfumeria-jb-catalogo-qr\.svg/u);
  assert.doesNotMatch(qrModule, /api\.qrserver|quickchart|unpkg\.com|jsdelivr\.net/iu);
  assert.match(qrLibrary, /Copyright \(c\) 2009 Kazuhiko Arase/u);
  assert.match(qrLibrary, /Licensed under the MIT license/u);
});

test("Service worker precaches the new sharing UI and local QR encoder", () => {
  for (const asset of [
    "/assets/catalog-sharing.css",
    "/assets/catalog-sharing.mjs",
    "/assets/catalog-share-qr.js",
    "/assets/qrcode-generator.js",
    "/assets/admin-passkeys.js",
  ]) assert.ok(serviceWorker.includes('"' + asset + '"'), "Missing PWA cache asset " + asset);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v85/u);
});

test("public storefront loads availability presentation and sharing styles", () => {
  assert.match(storefrontHtml, /catalog-sharing\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.ok(storefrontHtml.includes("store.js?v=20261211-keyboard-viewport-v1"));
  assert.match(sharingStyles, /\.product-availability\[data-availability="available"\]/u);
  assert.match(sharingStyles, /\.product-availability\[data-availability="on-order"\]/u);
  assert.match(sharingStyles, /\.product-availability\[data-availability="out-of-stock"\]/u);
  assert.match(sharingStyles, /\.product-availability\[data-availability="unknown"\]/u);
});
