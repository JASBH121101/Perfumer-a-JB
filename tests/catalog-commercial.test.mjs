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
    orderReference: "JB-QA-1234",
    customerName: "Jared Blanco",
  });
  assert.match(message, /Referencia: JB-QA-1234/u);
  assert.match(message, /Cliente: Jared Blanco/u);
  assert.match(message, /Amber Night × 2/u);
  assert.match(message, /Yara Candy × 1/u);
  assert.match(message, /C\$800\.00/u);
  assert.match(message, /Bajo pedido/u);
  assert.match(message, /confirmen disponibilidad, precio final y opciones de entrega/u);
  assert.match(message, /no confirma una compra ni un pago/u);
  assert.doesNotMatch(message, /stockQuantity|purchaseCost|350/u);
});

test("commercial order includes a clear payment preference without treating it as payment", () => {
  const transfer = buildCatalogOrderMessage(items, { paymentMethod: "transfer" });
  const cod = buildCatalogOrderMessage(items, { paymentMethod: "cash_on_delivery" });
  assert.match(transfer, /Forma de pago preferida: Transferencia/u);
  assert.match(cod, /Forma de pago preferida: Contraentrega \(pago al recibir\)/u);
  assert.match(cod, /no confirma una compra ni un pago/u);
  assert.throws(() => buildCatalogOrderMessage(items, { paymentMethod: "cash" }), /transferencia o contraentrega/u);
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

test("public storefront orders through WhatsApp and Admin has no catalog PDF export", () => {
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../public/assets/catalog-commercial.css", import.meta.url), "utf8");
  const commercialUi = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(html, /catalog-pdf-download|Generar catálogo PDF/u);
  assert.match(html, /id="order-dialog"/u);
  assert.match(html, /id="send-order-whatsapp"/u);
  assert.match(html, /id="order-customer-form"/u);
  assert.match(html, /name="phone"[^>]*required/u);
  assert.match(html, /name="paymentMethod" required/u);
  assert.match(html, /value="transfer"/u);
  assert.match(html, /value="cash_on_delivery"/u);
  assert.doesNotMatch(html, /<option value="cash">Efectivo<\/option>/u);
  assert.match(commercialUi, /paymentMethod,\s*customer/u);
  assert.match(commercialUi, /paymentMethod: persistedPaymentMethod,\s*\}\)/u);
  assert.match(commercialUi, /order\.paymentMethod/u);
  assert.match(commercialUi, /paymentPreferenceChanged/u);
  assert.match(html, /catalog-commercial\.css\?v=20261208-persisted-orders-v1/u);
  assert.doesNotMatch(commercialUi, /filterCatalogProductsForPdf|catalog-pdf\.js|openPublicCatalogPdf/u);
  assert.match(store, /initializeCatalogCommercialUI/u);
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(admin, /admin-nav-pdf|admin-panel-pdf|preview-pdf|export-pdf|catalog-pdf/i);
  assert.match(commercialUi, /buildCatalogOrderWhatsAppUrl/u);
  assert.match(commercialUi, /window\.open\("about:blank"/u, "WhatsApp popup is reserved synchronously for the user-initiated submission");
  assert.doesNotMatch(commercialUi, /catalog-pdf\.js|openPublicCatalogPdf/u, "public catalog actions must not launch PDF generation");
  assert.match(commercialUi, /localStorage\.setItem/u);
  assert.match(commercialUi, /createOrder\(/u);
  assert.match(commercialUi, /pendingIdempotencyKey/u);
  assert.match(commercialUi, /data-order-quantity/u);
  assert.match(commercialUi, /data-remove-order-item/u);
  assert.doesNotMatch(store, /\/api\/admin\/sales\/orders/u);
  assert.match(css, /\.order-dialog/u);
  assert.match(css, /overscroll-behavior:\s*contain/u);
  assert.match(css, /touch-action:\s*pan-y/u);
});
