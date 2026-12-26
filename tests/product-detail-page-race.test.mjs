import test from "node:test";
import assert from "node:assert/strict";
import { initializeProductDetailPage } from "../public/assets/product-detail-page.mjs";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function createHarness(request, { safeWhatsAppContactUrl = () => null, attributeLabels = {} } = {}) {
  const detail = {
    innerHTML: "",
    attributes: new Map(),
    setAttribute(name, value) { this.attributes.set(name, value); },
    removeAttribute(name) { this.attributes.delete(name); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
  const page = initializeProductDetailPage({
    $: selector => selector === "#product-detail" ? detail : null,
    request,
    escapeHtml: value => String(value ?? "").replace(/[&<>"]/gu, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[char]),
    priceText: () => "C$1,000.00",
    publicImageUrl: () => null,
    getInspirationLabel: () => "",
    getCatalogCategoryLabel: () => "Perfume",
    getAvailabilityPresentation: () => ({ key: "available", label: "Disponible" }),
    buildProductInquiryMessage: () => "",
    attributeLabels,
    safeWhatsAppContactUrl,
    getCatalogProducts: () => [],
    onAddToOrder: () => {},
    shareProduct: async () => {},
    frameProductImages: () => {},
  });
  return { detail, page };
}

function product(slug) {
  return {
    product: {
      id: "id-" + slug,
      slug,
      name: slug === "born-in-roma" ? "Born in Roma" : "Invictus",
      categoryName: "Perfumes",
      attributes: {},
      availability: "available",
      images: [],
      contacts: [],
      tags: [],
      prices: [],
      description: slug + " description",
    },
  };
}

test("replaces the previous product immediately with a loading skeleton", async () => {
  const pending = deferred();
  const { detail, page } = createHarness(() => pending.promise);
  detail.innerHTML = "<h1>Born in Roma</h1><img src='/born-in-roma.webp'>";
  const renderPromise = page.render("invictus");

  assert.match(detail.innerHTML, /product-detail-skeleton/u);
  assert.match(detail.innerHTML, /Cargando información del producto/u);
  assert.doesNotMatch(detail.innerHTML, /Born in Roma|born-in-roma\.webp/u);
  assert.equal(detail.attributes.get("aria-busy"), "true");

  pending.resolve(product("invictus"));
  assert.equal(await renderPromise, true);
  assert.match(detail.innerHTML, /Invictus/u);
  assert.doesNotMatch(detail.innerHTML, /Born in Roma/u);
  assert.equal(detail.attributes.has("aria-busy"), false);
});

test("ignores an out-of-order response when navigating Born in Roma → Invictus", async () => {
  const born = deferred();
  const invictus = deferred();
  const { detail, page } = createHarness(slug => slug === "born-in-roma" ? born.promise : invictus.promise);

  const bornPromise = page.render("born-in-roma");
  const invictusPromise = page.render("invictus");

  invictus.resolve(product("invictus"));
  assert.equal(await invictusPromise, true);
  assert.match(detail.innerHTML, /Invictus/u);

  born.resolve(product("born-in-roma"));
  assert.equal(await bornPromise, false);
  assert.match(detail.innerHTML, /Invictus/u);
  assert.doesNotMatch(detail.innerHTML, /Born in Roma/u);
});



test("renders every valid public WhatsApp contact with the primary contact first", async () => {
  const result = product("invictus");
  result.product.contacts = [
    { id: "tigo", label: "Tigo", phone: "+505 7537 8948", showPublic: true, isPrimary: false },
    { id: "hidden", label: "Otro", phone: "+505 7000 0000", showPublic: false, isPrimary: true },
    { id: "claro", label: "Claro", phone: "+505 5768 3840", showPublic: true, isPrimary: true },
  ];
  const { detail, page } = createHarness(async () => result, {
    safeWhatsAppContactUrl: contact => {
      const digits = String(contact.phone || "").replace(/\D/gu, "");
      return digits.length >= 8 && digits.length <= 15 ? "https://wa.me/" + digits : null;
    },
  });

  assert.equal(await page.render("invictus"), true);
  assert.equal((detail.innerHTML.match(/class="product-whatsapp-button/g) || []).length, 2);
  assert.ok(detail.innerHTML.indexOf("WhatsApp Claro") < detail.innerHTML.indexOf("WhatsApp Tigo"));
  assert.match(detail.innerHTML, /https:\/\/wa\.me\/50557683840/u);
  assert.match(detail.innerHTML, /https:\/\/wa\.me\/50575378948/u);
  assert.doesNotMatch(detail.innerHTML, /70000000|WhatsApp Otro/u);
});

test("uses a generic WhatsApp label when only one public contact exists", async () => {
  const result = product("invictus");
  result.product.contacts = [
    { id: "claro", label: "Claro", phone: "+505 5768 3840", showPublic: true, isPrimary: true },
  ];
  const { detail, page } = createHarness(async () => result, {
    safeWhatsAppContactUrl: contact => {
      const digits = String(contact.phone || "").replace(/\D/gu, "");
      return digits.length >= 8 && digits.length <= 15 ? "https://wa.me/" + digits : null;
    },
  });

  assert.equal(await page.render("invictus"), true);
  assert.equal((detail.innerHTML.match(/class="product-whatsapp-button/g) || []).length, 1);
  assert.match(detail.innerHTML, /Consultar por WhatsApp/u);
  assert.doesNotMatch(detail.innerHTML, /WhatsApp Claro/u);
});

test("formats perfume volume in millilitres and uses the Spanish estimated-longevity label", async () => {
  const result = product("invictus");
  result.product.attributes = { volumeMl: 100, longevity: "8–10 horas", concentration: "EDP" };
  const { detail, page } = createHarness(async () => result, {
    attributeLabels: {
      volumeMl: "Contenido",
      longevity: "Duración estimada",
      concentration: "Concentración",
    },
  });

  assert.equal(await page.render("invictus"), true);
  assert.ok(detail.innerHTML.includes("<dt>Contenido</dt><dd>100 ml</dd>"));
  assert.ok(detail.innerHTML.includes("<dt>Duración estimada</dt><dd>8–10 horas</dd>"));
  assert.ok(!detail.innerHTML.includes("<dt>Longevity</dt>"));
});

test("does not duplicate the ml suffix when a legacy volume value already includes its unit", async () => {
  const result = product("invictus");
  result.product.attributes = { contentMl: "100 ml" };
  const { detail, page } = createHarness(async () => result, {
    attributeLabels: { contentMl: "Contenido" },
  });

  assert.equal(await page.render("invictus"), true);
  assert.ok(detail.innerHTML.includes("<dt>Contenido</dt><dd>100 ml</dd>"));
  assert.doesNotMatch(detail.innerHTML, /100 ml ml/u);
});

test("shows a recoverable error state without restoring stale product content", async () => {
  const pending = deferred();
  const { detail, page } = createHarness(() => pending.promise);
  detail.innerHTML = "<h1>Born in Roma</h1>";
  const renderPromise = page.render("invictus");
  pending.reject(new Error("No se pudo cargar Invictus."));
  assert.equal(await renderPromise, false);
  assert.match(detail.innerHTML, /No se pudo cargar Invictus\./u);
  assert.match(detail.innerHTML, /Volver al catálogo/u);
  assert.doesNotMatch(detail.innerHTML, /Born in Roma/u);
  assert.equal(detail.attributes.has("aria-busy"), false);
});
