import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCatalogOrderMessage,
  buildCatalogOrderWhatsAppUrl,
} from "../public/assets/catalog-commercial.mjs";

const items = [
  {
    name: "Amber Night",
    quantity: 2,
    price: "C$800.00",
    availability: "available",
    url: "https://perfumeria-jb.pages.dev/?producto=amber-night",
    stockQuantity: 9,
    purchaseCost: 350,
  },
  {
    name: "Yara Candy",
    quantity: 1,
    price: "C$750.00",
    availability: "on_order",
    url: "https://perfumeria-jb.pages.dev/?producto=yara-candy",
  },
];

test("commercial order message includes public order details and never internal inventory or cost fields", () => {
  const message = buildCatalogOrderMessage(items, {
    catalogUrl: "https://perfumeria-jb.pages.dev/",
  });
  assert.match(message, /Amber Night × 2/u);
  assert.match(message, /Yara Candy × 1/u);
  assert.match(message, /C\$800\.00/u);
  assert.match(message, /Bajo pedido/u);
  assert.match(message, /confirmen disponibilidad, precio final y opciones de entrega/u);
  assert.match(message, /no confirma una compra ni un pago/u);
  assert.doesNotMatch(message, /stockQuantity|purchaseCost|350/u);
});

test("commercial order URL validates the phone and encodes the customer request", () => {
  const url = buildCatalogOrderWhatsAppUrl("+505 8888 7777", items, {
    catalogUrl: "https://perfumeria-jb.pages.dev/",
  });
  assert.match(url, /^https:\/\/wa\.me\/50588887777\?text=/u);
  assert.match(decodeURIComponent(url), /Amber Night × 2/u);
  assert.throws(() => buildCatalogOrderWhatsAppUrl("123", items), /8 y 15 dígitos/u);
});

test("out-of-stock products cannot enter a customer order request", () => {
  assert.throws(() => buildCatalogOrderMessage([
    { name: "Agotado", quantity: 1, availability: "out_of_stock" },
  ]), /no se puede incluir/u);
});

test("order helper rejects invalid quantities and unsafe product URLs", () => {
  assert.throws(() => buildCatalogOrderMessage([
    { name: "Perfume", quantity: 0, availability: "available" },
  ]), /cantidad/u);
  const message = buildCatalogOrderMessage([
    { name: "Perfume", quantity: 1, availability: "available", url: "javascript:alert(1)" },
  ]);
  assert.doesNotMatch(message, /javascript:/u);
});

test("public storefront exposes WhatsApp ordering while PDF generation stays in Admin", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../public/assets/catalog-commercial.css", import.meta.url), "utf8");
  const commercialUi = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(html, /catalog-pdf-download|Generar catálogo PDF/u);
  assert.match(html, /id="order-dialog"/u);
  assert.match(html, /id="send-order-whatsapp"[^>]*type="button"/u);
  assert.match(html, /id="order-customer-form"/u);
  assert.match(html, /id="order-customer-consent"/u);
  assert.match(html, /id="send-order-whatsapp"/u);
  assert.match(html, /catalog-commercial\.css\?v=20261205-order-only-layout-v1/u);
  assert.doesNotMatch(commercialUi, /filterCatalogProductsForPdf|catalog-pdf\\.js|openPublicCatalogPdf/u);
  assert.match(store, /initializeCatalogCommercialUI/u);
  assert.match(store, /submitOrder:\\s*body => postRequest\\("\/public-orders", body\\)/u);
  assert.match(commercialUi, /customer\\.consent/u);
  assert.match(commercialUi, /idempotencyKey/u);
  assert.match(store, /submitOrder:\s*body => postRequest\("\/public-orders", body\)/u);
  assert.match(commercialUi, /customer\\.consent/u);
  assert.match(commercialUi, /idempotencyKey/u);
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(admin, /id="export-pdf"[^>]*>Generar PDF/u);
  assert.match(commercialUi, /buildCatalogOrderWhatsAppUrl/u);
  assert.doesNotMatch(commercialUi, /window\\.open|catalog-pdf\\.js|openPublicCatalogPdf/u, "public catalog actions must not launch PDF generation");
  assert.match(commercialUi, /data-order-quantity/u);
  assert.match(commercialUi, /data-remove-order-item/u);
  assert.doesNotMatch(store, /\/api\/admin\/sales\/orders/u);
  assert.match(css, /\.order-dialog/u);
  assert.match(css, /overscroll-behavior:\s*contain/u);
  assert.match(css, /touch-action:\s*pan-y/u);
});

test("saved order reference and customer contact are included in WhatsApp without exposing secondary contacts", () => {
  const url = buildCatalogOrderWhatsAppUrl("+505 8888 7777", items, {
    catalogUrl: "https://perfumeria-jb.pages.dev/",
    orderReference: "JB-20261208-QA001",
    customerName: "Cliente QA",
    customerPhone: "+505 8777 6666",
  });
  const parsed = new URL(url);
  const message = parsed.searchParams.get("text");
  assert.equal(parsed.pathname, "/50588887777");
  assert.match(message, /Referencia: JB-20261208-QA001/u);
  assert.match(message, /Cliente: Cliente QA/u);
  assert.match(message, /WhatsApp de contacto: \+50587776666/u);
  assert.doesNotMatch(message, /purchaseCost|stockQuantity|50586665555/u);
});

test("customer phone normalizer strips punctuation and rejects malformed numbers", () => {
  const url = buildCatalogOrderWhatsAppUrl("+505 8888 7777", items, {
    customerPhone: "+505 (8777) 6666",
  });
  assert.match(decodeURIComponent(url), /WhatsApp de contacto: \+50587776666/u);
  assert.throws(() => buildCatalogOrderWhatsAppUrl("+505 8888 7777", items, {
    customerPhone: "123",
  }), /8 y 15 dígitos/u);
});
