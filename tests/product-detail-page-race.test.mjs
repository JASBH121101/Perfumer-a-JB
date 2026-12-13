import test from "node:test";
import assert from "node:assert/strict";
import { initializeProductDetailPage } from "../public/assets/product-detail-page.mjs";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function createHarness(request) {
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
    attributeLabels: {},
    safeWhatsAppContactUrl: () => null,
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
