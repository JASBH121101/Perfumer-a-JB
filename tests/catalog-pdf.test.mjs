import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCatalogPdfHtml,
  filterCatalogProductsForPdf,
} from "../public/assets/catalog-pdf.js";

const categories = [
  { id: "perfumes", name: "Perfumes", isActive: true, sortOrder: 1 },
  { id: "body", name: "Body mist", isActive: true, sortOrder: 2 },
  { id: "old", name: "Antigua", isActive: false, sortOrder: 3 },
];
const products = [
  { id: "p1", name: "Sauvage Inspiración", status: "published", catalogCategoryId: "perfumes", productType: "perfume", sortOrder: 2, attributes: { classification: "Inspiración", availability: "available" } },
  { id: "p2", name: "Libre Original", status: "published", catalogCategoryId: "perfumes", productType: "perfume", isFeatured: true, sortOrder: 9, attributes: { classification: "Original", commercialFamily: "Diseñador", availability: "on_order" } },
  { id: "p3", name: "Bruma floral", status: "published", catalogCategoryId: "body", productType: "body_mist", attributes: { aroma: "Rosas", availability: "available" } },
  { id: "p4", name: "Borrador", status: "draft", catalogCategoryId: "perfumes", productType: "perfume", attributes: {} },
  { id: "p5", name: "Categoría antigua", status: "published", catalogCategoryId: "old", productType: "perfume", attributes: {} },
];

test("PDF filter includes only public products and skips products in inactive categories", () => {
  const result = filterCatalogProductsForPdf(products, categories);
  assert.deepEqual(result.map(product => product.id), ["p2", "p3", "p1"]);
});

test("PDF filter applies availability and classification independently", () => {
  assert.deepEqual(
    filterCatalogProductsForPdf(products, categories, { availability: "on_order" }).map(item => item.id),
    ["p2"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(products, categories, { classification: "Inspiración" }).map(item => item.id),
    ["p1"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(products, categories, { classification: "Original" }).map(item => item.id),
    ["p2"],
  );
});

test("PDF filter groups all perfume presentations and separates Body mist, Sets and Decants", () => {
  const mixed = [
    ...products,
    { id: "attar", name: "Attar", status: "published", catalogCategoryId: "perfumes", productType: "traditional_attar", attributes: {} },
    { id: "set", name: "Set", status: "published", catalogCategoryId: "perfumes", productType: "perfume_set", attributes: {} },
    { id: "decant", name: "Decant", status: "published", catalogCategoryId: "perfumes", productType: "decant", attributes: {} },
  ];
  assert.deepEqual(
    filterCatalogProductsForPdf(mixed, categories, { productType: "perfumes" }).map(item => item.id).sort(),
    ["attar", "p1", "p2"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(mixed, categories, { productType: "body-mist" }).map(item => item.id),
    ["p3"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(mixed, categories, { productType: "sets" }).map(item => item.id),
    ["set"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(mixed, categories, { productType: "decants" }).map(item => item.id),
    ["decant"],
  );
});

test("PDF filter applies category and preserves storefront featured/sort ordering", () => {
  assert.deepEqual(
    filterCatalogProductsForPdf(products, categories, { categoryId: "body" }).map(item => item.id),
    ["p3"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(products, categories).map(item => item.id),
    ["p2", "p3", "p1"],
  );
});

test("PDF parent category filter includes its direct subcategories only", () => {
  const hierarchy = [
    { id: "root", name: "Fragancias", isActive: true, parentCategoryId: null },
    { id: "women", name: "Mujer", isActive: true, parentCategoryId: "root" },
    { id: "men", name: "Hombre", isActive: true, parentCategoryId: "root" },
    { id: "body", name: "Body mist", isActive: true, parentCategoryId: null },
  ];
  const items = [
    { id: "root-product", name: "Fragancia genérica", status: "published", catalogCategoryId: "root", productType: "perfume", attributes: {} },
    { id: "women-product", name: "Fragancia mujer", status: "published", catalogCategoryId: "women", productType: "perfume", attributes: {} },
    { id: "men-product", name: "Fragancia hombre", status: "published", catalogCategoryId: "men", productType: "perfume", attributes: {} },
    { id: "body-product", name: "Bruma", status: "published", catalogCategoryId: "body", productType: "body_mist", attributes: {} },
  ];
  assert.deepEqual(
    filterCatalogProductsForPdf(items, hierarchy, { categoryId: "root" }).map(item => item.id),
    ["root-product", "men-product", "women-product"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(items, hierarchy, { categoryId: "women" }).map(item => item.id),
    ["women-product"],
  );
});

test("PDF renders the inspiration reference and only the commercial perfume essentials", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "fragrance", name: "JB Blue", status: "published", catalogCategoryId: "perfumes",
      productType: "perfume", description: "Aroma fresco que no debe aparecer en el PDF",
      attributes: {
        classification: "Inspiración", inspiredBy: "Sauvage", inspiredBrand: "Dior",
        brand: "Maison Alhambra", concentration: "EDP", volumeMl: 100, audience: "Hombre",
        olfactoryFamily: "Amaderada", topNotes: "Bergamota", heartNotes: "Lavanda", baseNotes: "Ambroxan",
        intensityLevel: "Intensa", projectionLevel: "Alta", sillageLevel: "Alta", timesOfDay: ["Día"], climateTags: ["Cálido"],
      },
      prices: { USD: 49.99, NIO: 1830 },
      images: [{ path: "/media/products/blue.webp" }],
    }],
    categories,
    imageUrl: item => "https://photos.example.test" + item.path,
    logoUrl: "https://site.example.test/logo.svg",
    publicUrl: "https://site.example.test/",
    dateLabel: "15 de noviembre de 2026",
  });
  assert.match(html, /JB Blue/u);
  assert.match(html, /Inspirado en:<\/strong> Sauvage/u);
  assert.match(html, /Marca de referencia:<\/strong> Dior/u);
  assert.match(html, /EDP/u);
  assert.match(html, /100 ml/u);
  assert.match(html, /Caballero/u);
  assert.match(html, /Salida/u);
  assert.match(html, /Bergamota/u);
  assert.match(html, /Corazón/u);
  assert.match(html, /Lavanda/u);
  assert.match(html, /Fondo/u);
  assert.match(html, /Ambroxan/u);
  assert.match(html, /49\.99/u);
  assert.match(html, /C\$/u);
  assert.match(html, /photos\.example\.test\/media\/products\/blue\.webp/u);
  assert.doesNotMatch(html, /Aroma fresco que no debe aparecer/u);
  assert.doesNotMatch(html, /Maison Alhambra/u);
  assert.doesNotMatch(html, /Amaderada|Intensa|Proyección|Estela|Momentos de uso|Clima recomendado/u);
});
test("PDF renders format-specific fields for Body mist and Sets", () => {
  const html = buildCatalogPdfHtml({
    products: [
      { id: "mist", name: "Bruma Rosa", status: "published", productType: "body_mist", attributes: { aroma: "Rosas", volumeMl: 250, olfactoryFamily: "Floral" } },
      { id: "set", name: "Set regalo", status: "published", productType: "perfume_set", attributes: { contents: "Perfume + crema", pieceCount: 2, audience: "Mujer" } },
    ],
  });
  assert.match(html, /Aroma/u);
  assert.match(html, /Rosas/u);
  assert.match(html, /250 ml/u);
  assert.match(html, /Productos incluidos/u);
  assert.match(html, /Perfume \+ crema/u);
  assert.match(html, /2 piezas/u);
  assert.match(html, /Dama/u);
});

test("PDF resolves a decant origin name and never exposes an opaque product identifier", () => {
  const parent = { id: "parent-1", name: "Libre Eau de Parfum", status: "published", productType: "perfume", attributes: {} };
  const decant = { id: "decant-1", name: "Libre 5 ml", status: "published", productType: "decant", attributes: { parentFragranceId: "parent-1", volumeMl: 5 } };
  const html = buildCatalogPdfHtml({ products: [decant], allProducts: [parent, decant] });
  assert.match(html, /Perfume de origen/u);
  assert.match(html, /Libre Eau de Parfum/u);
  assert.doesNotMatch(html, /parent-1/u);
  const unknown = buildCatalogPdfHtml({
    products: [{ ...decant, attributes: { parentFragranceId: "e3e70682-c209-4cac-a29f-6fbed82c07cd" } }],
  });
  assert.match(unknown, /Consultar en tienda/u);
  assert.doesNotMatch(unknown, /e3e70682-c209/u);
});

test("PDF shows both public WhatsApp contacts by carrier and hides private contacts", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "p", name: "Perfume", status: "published", productType: "perfume", attributes: {} }],
    contacts: [
      { label: "Tigo", phone: "+505 8888 1111", showPublic: true, isPrimary: false },
      { label: "Claro", phone: "+505 7777 2222", showPublic: true, isPrimary: true },
      { label: "Privado", phone: "+505 6666 3333", showPublic: false, isPrimary: false },
    ],
  });
  assert.match(html, /WhatsApp Claro/u);
  assert.match(html, /WhatsApp Tigo/u);
  assert.match(html, /wa\.me\/50577772222/u);
  assert.match(html, /wa\.me\/50588881111/u);
  assert.doesNotMatch(html, /Privado/u);
});

test("PDF safely escapes product text and provides a branded image fallback", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "p", name: "<script>alert(1)</script>", status: "published", productType: "perfume", description: "A & B", attributes: {}, images: [] }],
  });
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/u);
  assert.doesNotMatch(html, /A &amp; B/u, "Product descriptions are intentionally excluded from the compact PDF");
  assert.match(html, /product-placeholder/u);
  assert.match(html, /Imprimir \/ Guardar PDF/u);
});


test("PDF renders product-specific WhatsApp Claro and Tigo links plus advisor", () => {
  const html = buildCatalogPdfHtml({
    products: [{ id: "p", name: "Noches de Oro", slug: "noches-de-oro", status: "published", productType: "perfume", attributes: {} }],
    contacts: [
      { label: "Tigo", phone: "+505 8888 1111", showPublic: true, isPrimary: false },
      { label: "Claro", phone: "+505 7777 2222", showPublic: true, isPrimary: true },
    ],
    publicUrl: "https://jasbh121101.github.io/Perfumer-a-JB/",
    logoUrl: "https://jasbh121101.github.io/Perfumer-a-JB/assets/logo-jb-mark.svg",
    watermarkUrl: "https://jasbh121101.github.io/Perfumer-a-JB/assets/logo-jb-mark.svg",
  });
  assert.match(html, /wa\.me\/50577772222\?text=/u);
  assert.match(html, /wa\.me\/50588881111\?text=/u);
  assert.match(html, /WhatsApp Claro/u);
  assert.match(html, /WhatsApp Tigo/u);
  const whatsappHref = html.match(/href="(https:\/\/wa\.me\/50577772222\?text=[^"]+)"/u)?.[1];
  assert.ok(whatsappHref, "product WhatsApp Claro link is present");
  const whatsappMessage = new URL(whatsappHref).searchParams.get("text");
  assert.equal(whatsappMessage, "Hola, MAISON JB. Estoy interesado en Noches de Oro. ¿Podrían brindarme más información?");
  assert.match(html, /asesoria=Noches\+de\+Oro#asesor/u);
  assert.match(html, /class="product-action whatsapp-action whatsapp-claro"/u);
  assert.match(html, /class="product-action whatsapp-action whatsapp-tigo"/u);
  assert.match(html, /border-radius:999px/u);
  assert.match(html, /min-height:32px/u);
  assert.match(html, /class="product-action advisor-action"/u);
  assert.doesNotMatch(html, /data-watermark="true"|class="watermark/u, "PDF must not render a watermark layer");
});

test("PDF omits long advisor profile text and retains only useful perfume specifications", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "p", name: "Fragancia Completa", status: "published", productType: "perfume",
      description: "Descripción larga para la web, no para el PDF",
      attributes: {
        concentration: "EDP", volumeMl: 100, audience: "Unisex",
        topNotes: "Bergamota", heartNotes: "Jazmín", baseNotes: "Vainilla",
        characterTraits: ["Fresco", "Limpio"], intensityLevel: "moderada",
        projectionLevel: "media", sillageLevel: "moderada", timesOfDay: ["Día", "Noche"],
        climateTags: ["Cálido"],
      },
    }],
  });
  assert.match(html, /EDP/u);
  assert.match(html, /100 ml/u);
  assert.match(html, /Unisex/u);
  assert.match(html, /Bergamota/u);
  assert.match(html, /Jazmín/u);
  assert.match(html, /Vainilla/u);
  assert.doesNotMatch(html, /Descripción larga|Fresco, Limpio|Intensidad|Proyección|Estela|Momentos de uso|Clima recomendado/u);
});
test("PDF groups inspiration fragrances in a dedicated JB collection without duplicating them", () => {
  const html = buildCatalogPdfHtml({
    products: [
      { id: "o", name: "Original Clásico", status: "published", productType: "perfume", attributes: { classification: "Original" } },
      { id: "i", name: "Inspiración Ámbar", status: "published", productType: "perfume", attributes: { classification: "Inspiración", inspiredBy: "Amber Oud", availability: "available" } },
      { id: "b", name: "Inspiración Nocturna", status: "published", productType: "perfume", attributes: { classification: "Inspiración", inspiredBy: "Night", availability: "on_order" } },
    ],
  });
  assert.match(html, /Esencias de Inspiración MAISON JB/u);
  assert.match(html, /2 fragancias de inspiración/u);
  assert.ok(html.indexOf("Original Clásico") < html.indexOf("Esencias de Inspiración MAISON JB"));
  assert.equal((html.match(/Inspiración Ámbar/g) || []).length, 1);
  assert.equal((html.match(/Inspiración Nocturna/g) || []).length, 1);
  assert.match(html, /class="availability available">Disponible/u);
  assert.match(html, /class="availability on-order">Bajo pedido/u);
});


test("PDF uses full-width product cards and readable olfactory detail columns", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "inspiration-layout",
      name: "Inspiración Ámbar Intenso",
      status: "published",
      productType: "perfume",
      attributes: {
        classification: "Inspiración",
        inspiredBy: "Amber Oud Gold Edition",
        inspiredBrand: "Orientica",
        topNotes: "Bergamota, notas verdes y frutas dulces",
        heartNotes: "Rosa, jazmín y notas florales",
        baseNotes: "Ámbar, vainilla, almizcle y maderas cálidas",
      },
      images: [{ path: "/media/inspiration.webp" }],
    }],
    imageUrl: () => "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==",
  });
  const baseGrid = html.indexOf(".grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}");
  const readableGrid = html.indexOf(".grid{grid-template-columns:minmax(0,1fr);gap:8px}");
  assert.ok(baseGrid >= 0, "The base catalog grid rule remains identifiable");
  assert.ok(readableGrid > baseGrid, "The readable single-column print layout overrides the two-column base grid");
  assert.match(html, /\.product-card\{grid-template-columns:minmax\(50mm,34%\) minmax\(0,1fr\);gap:10px;padding:6px 8px;align-items:center\}/u);
  assert.match(html, /\.product-visual\{position:relative;display:block;min-width:0;width:100%;height:40mm;min-height:40mm;padding:0;border:0;overflow:hidden/u);
  assert.match(html, /data-product-image-frame="true"[^>]*loading="eager" decoding="async"/u);
  assert.ok(html.includes("body.pdf-template-editorial .product-copy .inspiration{color:#5A0D1C}"));
  assert.match(html, /\.product-notes\{display:grid;gap:2px;margin:5px 0 0/u);
  assert.match(html, /\.product-specs\{display:flex;align-items:center;gap:4px;flex-wrap:wrap/u);
  assert.match(html, /\.product-notes div\{display:grid;grid-template-columns:48px minmax\(0,1fr\)/u);
  assert.match(html, /@media print\{[\s\S]*?\.grid\{grid-template-columns:minmax\(0,1fr\)/u);
  assert.match(html, /@media screen and \(max-width:600px\)\{body\{box-sizing:border-box;width:100%;max-width:100%/u);
  assert.match(html, /\.page\{width:100%;max-width:none;min-width:0;padding:12px\}/u);
  assert.match(html, /\.pdf-cover\{width:100%;height:auto;aspect-ratio:210\/297\}/u);
});

test("PDF product photo column stretches to the full card height on screen and print", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "tall-copy",
      name: "Perfume con descripción extensa",
      status: "published",
      productType: "perfume",
      attributes: {
        topNotes: "Bergamota, mandarina, limón siciliano y hojas verdes",
        heartNotes: "Jazmín, rosa, lavanda, especias suaves y flores blancas",
        baseNotes: "Vainilla, ámbar, almizcle, cedro, sándalo y pachulí",
      },
      images: [{ path: "/media/perfume.webp" }],
    }],
  });
  const fixedPhotoRule = html.indexOf(".product-visual{position:relative;display:block;min-width:0;width:100%;height:40mm;min-height:40mm");
  const stretchRule = html.lastIndexOf(".product-visual{height:auto;min-height:40mm;align-self:stretch}");
  const printStretchRule = html.lastIndexOf("@media print{.product-card{align-items:stretch}");
  assert.ok(fixedPhotoRule >= 0, "the original minimum photo area remains as a floor");
  assert.ok(stretchRule > fixedPhotoRule, "the photo column overrides the fixed height and stretches with its card");
  assert.ok(printStretchRule > stretchRule, "the print stylesheet repeats the full-height stretch behavior");
  assert.ok(html.includes(".product-card{align-items:stretch}"));
  assert.ok(html.includes(".product-image{height:100%;min-height:100%}"));
  assert.ok(html.includes(".product-placeholder{height:100%;min-height:40mm;align-self:stretch}"));
});

test("PDF cover is a distinct first A4 page and product content starts after it", () => {
  const html = buildCatalogPdfHtml({
    products: [products[0]],
    coverImageUrl: "https://site.example.test/assets/pdf-cover-jb.avif",
  });
  assert.ok(html.indexOf('class="pdf-cover"') < html.indexOf('<main class="page">'));
  assert.match(html, /data-cover="true"/u);
  assert.match(html, /pdf-cover-jb\.avif/u);
  assert.ok(html.includes("@page :first{margin:0}"));
  assert.ok(html.includes(".pdf-cover{position:relative;z-index:1;width:210mm;height:297mm"));
  assert.match(html, /break-after:page/u);
});

test("PDF remains compatible when no cover image is passed", () => {
  const html = buildCatalogPdfHtml({ products: [products[0]] });
  assert.doesNotMatch(html, /class="pdf-cover"/u);
  assert.doesNotMatch(html, /@page :first/u);
});

test("public storefront uses the approved full MAISON JB lockup without cropping", () => {
  const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const hero = readFileSync(new URL("../public/assets/maison-jb-logo-principal-borgona.svg", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  assert.match(storefront, /<section class="hero hero-image hero-brand"/u);
  assert.ok(storefront.includes('src="./assets/maison-jb-logo-principal-borgona.svg?v=20261210-maison-jb-master-svg-v1"'));
  assert.ok(storefront.includes('alt="MAISON JB. Tu estilo, tu esencia."'));
  assert.ok(storefront.includes('width="4572" height="3308"'));
  assert.ok(hero.includes('viewBox="0 0 4572 3308"'));
  assert.match(hero, /<title[^>]*>Maison JB - fondo borgoña<\/title>/u);
  assert.ok(hero.includes('fill="#5A0D1C"'));
  assert.ok(hero.includes('fill="#D4AF37"'));
  assert.match(styles, /\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)\{[^}]*height:clamp\(360px,42vw,620px\)/u);
  assert.match(styles, /\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\) \.hero-image-art\{[^}]*width:min\(100%,820px\)[^}]*object-fit:contain/u);
  assert.match(styles, /\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\) \.hero-image-art\{[^}]*object-fit:contain/u);
  assert.match(styles, /@media\(max-width:650px\)\{\.hero\.hero-image\.hero-brand:not\(\[data-hero-mode="carousel"\]\)\{[^}]*aspect-ratio:auto/u);
  assert.doesNotMatch(storefront, /hero-image-hotspot|hero-buttons\.css/u);
  assert.equal(hero.includes("<image href="), false);
});

test("public catalog keeps its order action and advisor access without hero CTAs or PDF export", () => {
  const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const commercial = readFileSync(new URL("../public/assets/catalog-commercial-ui.mjs", import.meta.url), "utf8");
  const advisor = readFileSync(new URL("../public/assets/advisor-ui.js", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.match(storefront, /class="hero hero-image(?: hero-brand)?"/u);
  assert.ok(storefront.includes('width="4572" height="3308"'));
  assert.ok(storefront.includes('id="open-order-dialog"'));
  assert.ok(storefront.includes('id="advisor-fab"'));
  assert.ok(storefront.includes('<section id="advisor-dialog" class="advisor-dialog storefront-inline-view"'));
  assert.doesNotMatch(storefront, /catalog-pdf-download|Generar catálogo PDF|hero-image-hotspot/u);
  assert.doesNotMatch(commercial, /openPublicCatalogPdf|catalog-pdf-download|catalog-pdf\.js/u);
  assert.doesNotMatch(store, /catalog-pdf-download/u);
  assert.match(admin, /id="export-pdf"[^>]*>Generar PDF/u);
  assert.match(store, /function openAdvisorDialog\(\)/u);
  assert.match(advisor, /view\.hidden = false/u);
});
test("PDF cover remains a valid optimized AVIF asset", () => {
  const bytes = readFileSync(new URL("../public/assets/pdf-cover-jb.avif", import.meta.url));
  assert.equal(bytes.subarray(4, 8).toString("ascii"), "ftyp");
  assert.ok(bytes.subarray(8, 12).toString("ascii").startsWith("avif"));
  assert.equal(bytes.length, 32815);
});

test("primary MAISON JB vector asset preserves the approved lockup and brand palette", () => {
  const hero = readFileSync(new URL("../public/assets/maison-jb-logo-principal-borgona.svg", import.meta.url), "utf8");
  assert.match(hero, /width="4572px" height="3308px"/u);
  assert.match(hero, /viewBox="0 0 4572 3308"/u);
  assert.match(hero, /<title[^>]*>Maison JB - fondo borgoña<\/title>/u);
  assert.match(hero, /fill="#5A0D1C"/u);
  assert.match(hero, /fill="#D4AF37"/u);
  assert.match(hero, /fill-rule="evenodd"/u);
  assert.doesNotMatch(hero, /<image\s+href=/u);
});

test("Admin PDF export uses the approved MAISON JB master lockup as its full-page cover", () => {
  const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
  assert.match(admin, /coverImageUrl: new URL\("\/assets\/maison-jb-logo-principal-borgona\.svg\?v=20261210-maison-jb-master-svg-v1"/u);
});

test("public metadata presents MAISON JB as a fragrance house", () => {
  const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const head = storefront.slice(0, storefront.indexOf("</head>"));
  const descriptionLines = head.split(String.fromCharCode(10)).filter(line =>
    line.includes('name="description"') || line.includes('property="og:description"') || line.includes('name="twitter:description"'),
  );
  assert.equal(descriptionLines.length, 3);
  for (const line of descriptionLines) {
    assert.match(line, /fragancias que dejan huella|esencias para cada ocasión/iu);
    assert.doesNotMatch(line, /belleza, moda y estilo de vida|selección de productos/iu);
  }
});

test("PDF filter supports the active status, explicit availability and uncategorized products", () => {
  const active = {
    id: "active-generic",
    name: "Genérico activo",
    status: "active",
    catalogCategoryId: null,
    productType: "perfume",
    attributes: { classification: "Genérico", availability: "available" },
  };
  const published = {
    id: "published-order",
    name: "Original bajo pedido",
    status: "published",
    catalogCategoryId: "perfumes",
    productType: "perfume",
    attributes: { classification: "Original", commercialFamily: "Nicho", availability: "on_order" },
  };
  const selected = [active, published];
  assert.deepEqual(
    filterCatalogProductsForPdf(selected, categories, { availability: "available" }).map(item => item.id),
    ["active-generic"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(selected, categories, { availability: "on_order" }).map(item => item.id),
    ["published-order"],
  );
  assert.deepEqual(
    filterCatalogProductsForPdf(selected, categories, { classification: "Genérico" }).map(item => item.id),
    ["active-generic"],
  );
});

test("PDF combines category, commercial classification, availability and product type filters", () => {
  const candidates = [
    { id: "match", name: "Match", status: "published", catalogCategoryId: "perfumes", productType: "perfume", attributes: { classification: "Genérico", availability: "available" } },
    { id: "wrong-availability", name: "Pedido", status: "published", catalogCategoryId: "perfumes", productType: "perfume", attributes: { classification: "Genérico", availability: "on_order" } },
    { id: "wrong-classification", name: "Original", status: "published", catalogCategoryId: "perfumes", productType: "perfume", attributes: { classification: "Original", commercialFamily: "Nicho", availability: "available" } },
    { id: "wrong-type", name: "Set", status: "published", catalogCategoryId: "perfumes", productType: "perfume_set", attributes: { classification: "Genérico", availability: "available" } },
    { id: "wrong-category", name: "Bruma", status: "published", catalogCategoryId: "body", productType: "perfume", attributes: { classification: "Genérico", availability: "available" } },
  ];
  assert.deepEqual(
    filterCatalogProductsForPdf(candidates, categories, {
      availability: "available",
      classification: "Genérico",
      productType: "perfumes",
      categoryId: "perfumes",
    }).map(item => item.id),
    ["match"],
  );
});

test("PDF escapes product descriptions and filter descriptions in generated HTML", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "safe-product",
      name: "Producto seguro",
      description: "<img src=x onerror=alert(1)> & perfume",
      status: "published",
      productType: "perfume",
      attributes: {},
    }],
    filterDescription: "<svg onload=alert(1)>",
  });
  assert.doesNotMatch(html, /&lt;img src=x onerror=alert\(1\)&gt; &amp; perfume/u,
    "Product descriptions are intentionally omitted from the compact PDF");
  assert.doesNotMatch(html, /&lt;svg onload=alert\(1\)&gt;/u,
    "Filter descriptions are omitted from the compact catalog header");
  assert.equal(html.includes("<img src=x onerror=alert(1)>"), false);
  assert.equal(html.includes("<svg onload=alert(1)>"), false);
});


test("storefront and Admin reference fresh cache-busted performance assets", () => {
  const storefront = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  assert.ok(storefront.includes("styles.css?v=20261210-maison-jb-cache-fix-v3"));
  assert.ok(storefront.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
  assert.match(admin, /styles\.css\?v=\d{8}-[a-z0-9-]+/u);
  assert.match(admin, /admin-v2\.js\?v=\d{8}-[a-z0-9-]+/u);
});

test("PDF product photo is eager, marked for safe framing and fills a 40 mm image frame", () => {
  const source = "https://images.example.test/perfume-original.webp";
  const html = buildCatalogPdfHtml({
    products: [{
      id: "photo-frame",
      name: "Perfume con fotografía",
      status: "published",
      productType: "perfume",
      attributes: {},
      images: [{ path: source }],
    }],
  });
  assert.ok(html.includes('data-product-image-frame="true"'));
  assert.ok(html.includes('src="https://images.example.test/perfume-original.webp"'));
  assert.ok(html.includes('loading="eager" decoding="async"'));
  assert.match(html, /\.product-visual\{position:relative;display:block;min-width:0;width:100%;height:40mm;min-height:40mm;padding:0;border:0;overflow:hidden/u);
  assert.match(html, /\.product-image\{position:absolute;inset:0;display:block;width:100%;height:100%;padding:0;border:0;object-fit:contain/u);
  assert.ok(html.includes(".product-image:not(.is-subject-framed){object-position:center top;transform:scale(1.22);transform-origin:center 4%}"), "fallback framing zooms toward the upper bottle edge to reclaim empty space below without cropping the cap");
});

test("PDF uses a tighter photo frame and flows inspiration products into available page space", () => {
  const html = buildCatalogPdfHtml({
    products: [
      { id: "standard", name: "Perfume estándar", status: "published", productType: "perfume", attributes: { classification: "Original" } },
      { id: "inspiration", name: "Perfume inspiración", status: "published", productType: "perfume", attributes: { classification: "Inspiración", inspiredBy: "Referencia" } },
    ],
  });
  assert.ok(html.includes("height:40mm;min-height:40mm"));
  assert.ok(html.includes(".inspiration-collection.starts-new-page{break-before:auto;page-break-before:auto}"));
  assert.ok(html.lastIndexOf(".inspiration-collection.starts-new-page{break-before:auto;page-break-before:auto}") > html.indexOf(".inspiration-collection.starts-new-page{break-before:page"));
});


test("PDF normalizes each fragrance phase and keeps the entered note order", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "note-order",
      name: "Notas en orden",
      status: "published",
      productType: "perfume",
      attributes: {
        topNotes: "Bergamota\nLimón\nMandarina",
        heartNotes: "Jazmín\nRosa",
        baseNotes: "Vainilla\nÁmbar",
      },
    }],
  });
  assert.ok(html.includes("Bergamota · Limón · Mandarina"));
  assert.ok(html.includes("Jazmín · Rosa"));
  assert.ok(html.includes("Vainilla · Ámbar"));
  assert.ok(
    html.indexOf("Bergamota · Limón · Mandarina") < html.indexOf("Jazmín · Rosa") &&
    html.indexOf("Jazmín · Rosa") < html.indexOf("Vainilla · Ámbar"),
    "PDF must preserve the top, heart, base sequence",
  );
});

test("PDF keeps legacy single-field fragrance notes readable", () => {
  const html = buildCatalogPdfHtml({
    products: [{
      id: "legacy-notes",
      name: "Fragancia antigua",
      status: "published",
      productType: "perfume",
      attributes: { olfactoryNotes: "Bergamota, Jazmín, Vainilla" },
    }],
  });
  assert.ok(html.includes("Bergamota · Jazmín · Vainilla"));
});


test("PDF defaults to MAISON JB and preserves complete cover artwork", () => {
  const html = buildCatalogPdfHtml({
    products: [products[0]],
    coverImageUrl: "https://site.example.test/assets/pdf-cover-jb.avif",
    logoUrl: "https://site.example.test/logo.svg",
  });
  assert.match(html, /MAISON JB — Catálogo/u);
  assert.match(html, /alt="Emblema MAISON JB"/u);
  assert.match(html, /background:#5A0D1C/u);
  assert.match(html, /object-fit:contain/u);
});
