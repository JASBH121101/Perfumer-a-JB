import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  buildCatalogWhatsAppShareUrl,
  buildProductInquiryMessage,
  getAvailabilityPresentation,
} from "../public/assets/catalog-sharing.mjs";

test("public availability has clear states without revealing exact inventory", () => {
  assert.deepEqual(getAvailabilityPresentation("available"), { key: "available", label: "Disponible" });
  assert.deepEqual(getAvailabilityPresentation("on_order"), { key: "on-order", label: "Bajo pedido" });
  assert.deepEqual(getAvailabilityPresentation("on-order"), { key: "on-order", label: "Bajo pedido" });
  assert.deepEqual(getAvailabilityPresentation("Bajo pedido"), { key: "on-order", label: "Bajo pedido" });
  assert.deepEqual(getAvailabilityPresentation("out_of_stock"), { key: "out-of-stock", label: "Agotado" });
  assert.deepEqual(getAvailabilityPresentation("unknown legacy state"), { key: "unknown", label: "Por confirmar" });
  assert.deepEqual(getAvailabilityPresentation(undefined), { key: "unknown", label: "Por confirmar" });
});

test("product inquiry includes product, displayed price and commercial availability only", () => {
  const message = buildProductInquiryMessage({
    name: "Amber Night",
    price: "C$800.00",
    availability: "out_of_stock",
  });
  assert.match(message, /Amber Night/u);
  assert.match(message, /C\$800\.00/u);
  assert.match(message, /Agotado/u);
  assert.doesNotMatch(message, /stockQuantity|purchaseCost|inventario interno/iu);
});

test("catalog WhatsApp share URL contains only the public catalog link", () => {
  const result = buildCatalogWhatsAppShareUrl("https://perfumeria-jb.pages.dev/");
  assert.match(result, /^https:\/\/wa\.me\/\?text=/u);
  assert.match(decodeURIComponent(result), /https:\/\/perfumeria-jb\.pages\.dev\//u);
  assert.match(decodeURIComponent(result), /Te comparto el catálogo de JB/u);
  const branded = buildCatalogWhatsAppShareUrl("https://example.com/catalogo", "Tienda Selecta");
  assert.match(decodeURIComponent(branded), /Te comparto el catálogo de Tienda Selecta/u);
  assert.throws(() => buildCatalogWhatsAppShareUrl("javascript:alert(1)"), /HTTP or HTTPS/u);
});

test("local QR generator produces a valid scalable SVG without a network service", () => {
  const source = readFileSync(new URL("../public/assets/qrcode-generator.js", import.meta.url), "utf8");
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  assert.equal(typeof sandbox.qrcode, "function");
  const qr = sandbox.qrcode(0, "M");
  qr.addData("https://perfumeria-jb.pages.dev/");
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
  assert.match(svg, /^<svg[\s>]/u);
  assert.match(svg, /<path/u);
  assert.doesNotMatch(svg, /<(?:script|foreignObject)|(?:href|xlink:href)=["']https?:\/\//iu);
});
