import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fetchPublicFeaturedProducts } from "../public/assets/catalog-featured-products.mjs";

const storefrontHtml = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const featuredCss = readFileSync(new URL("../public/assets/catalog-featured-products.css", import.meta.url), "utf8");
const storeScript = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");

test("featured lookup is global, ignores active filters and stops at the first regular product page", async () => {
  const pages = new Map([
    [1, {
      pages: 4,
      products: Array.from({ length: 12 }, (_, index) => ({
        id: "featured-" + (index + 1), isFeatured: true,
      })),
    }],
    [2, {
      pages: 4,
      products: [
        { id: "featured-13", isFeatured: true },
        { id: "featured-14", isFeatured: true },
        ...Array.from({ length: 10 }, (_, index) => ({
          id: "regular-" + (index + 1), isFeatured: false,
        })),
      ],
    }],
    [3, { pages: 4, products: [{ id: "featured-too-late", isFeatured: true }] }],
  ]);
  const requestedPages = [];
  const featured = await fetchPublicFeaturedProducts(async path => {
    const url = new URL(path, "https://preview.example");
    assert.equal(url.pathname, "/api/catalog");
    assert.deepEqual([...url.searchParams.keys()].sort(), ["locale", "page"]);
    requestedPages.push(Number(url.searchParams.get("page")));
    return pages.get(Number(url.searchParams.get("page")));
  });

  assert.deepEqual(requestedPages, [1, 2]);
  assert.equal(featured.length, 14);
  assert.equal(featured.some(product => product.id.startsWith("regular-")), false);
  assert.deepEqual(featured.map(product => product.id).slice(-2), ["featured-13", "featured-14"]);
});

test("featured lookup returns an empty list when no public product is highlighted", async () => {
  let requestCount = 0;
  const featured = await fetchPublicFeaturedProducts(async () => {
    requestCount += 1;
    return { pages: 3, products: [{ id: "regular-1", isFeatured: false }] };
  });
  assert.deepEqual(featured, []);
  assert.equal(requestCount, 1);
});

test("preview demo borrows real public perfume records only when explicitly requested", async () => {
  const previousLocation = globalThis.location;
  globalThis.location = { hostname: "feature-maison-jb-featured-p.perfumeria-jb.pages.dev", search: "?featuredPreviewDemo=1" };
  const requestedPages = [];
  const sourceProducts = [
    { id: "designer-1", slug: "designer-1", productType: "perfume", categoryName: "Perfumes", availability: "available", images: [{ path: "/media/one.webp" }], isFeatured: false },
    { id: "body-mist-1", productType: "body_mist", categoryName: "Body Mist", availability: "available", images: [{ path: "/media/mist.webp" }], isFeatured: false },
    { id: "no-photo-1", productType: "perfume", categoryName: "Perfumes", availability: "available", images: [], isFeatured: false },
    { id: "sold-out-1", productType: "perfume", categoryName: "Perfumes", availability: "out_of_stock", images: [{ path: "/media/sold.webp" }], isFeatured: false },
    { id: "niche-1", slug: "niche-1", productType: "perfume", categoryName: "Perfumes", availability: "on_order", images: [{ path: "/media/two.webp" }], isFeatured: false },
  ];
  try {
    const featured = await fetchPublicFeaturedProducts(async path => {
      const url = new URL(path, "https://preview.example");
      requestedPages.push(Number(url.searchParams.get("page")));
      return { pages: 1, products: sourceProducts };
    });
    assert.deepEqual(requestedPages, [1, 1]);
    assert.deepEqual(featured.map(product => product.id), ["designer-1", "niche-1"]);
    assert.ok(featured.every(product => product.isFeatured === true));
    assert.ok(sourceProducts.every(product => product.isFeatured === false), "source catalog objects must remain unchanged");
  } finally {
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});


test("featured preview demo stays disabled on the production Pages hostname even with the query flag", async () => {
  const previousLocation = globalThis.location;
  globalThis.location = { hostname: "perfumeria-jb.pages.dev", search: "?featuredPreviewDemo=1" };
  try {
    const featured = await fetchPublicFeaturedProducts(async () => ({
      pages: 1,
      products: [{
        id: "regular-production",
        productType: "perfume",
        categoryName: "Perfumes",
        availability: "available",
        images: [{ path: "/media/production.webp" }],
        isFeatured: false,
      }],
    }));
    assert.deepEqual(featured, []);
  } finally {
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("featured preview demo rejects hash-based deployment URLs even with the query flag", async () => {
  const previousLocation = globalThis.location;
  globalThis.location = { hostname: "2be0c71d.perfumeria-jb.pages.dev", search: "?featuredPreviewDemo=1" };
  try {
    const featured = await fetchPublicFeaturedProducts(async () => ({
      pages: 1,
      products: [{
        id: "regular-production-hash",
        productType: "perfume",
        categoryName: "Perfumes",
        availability: "available",
        images: [{ path: "/media/production-hash.webp" }],
        isFeatured: false,
      }],
    }));
    assert.deepEqual(featured, []);
  } finally {
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
  }
});

test("preview demo remains disabled without the explicit query flag", async () => {
  const previousLocation = globalThis.location;
  delete globalThis.location;
  let requestCount = 0;
  try {
    const featured = await fetchPublicFeaturedProducts(async () => {
      requestCount += 1;
      return {
        pages: 1,
        products: [{ id: "regular-1", productType: "perfume", categoryName: "Perfumes", availability: "available", images: [{ path: "/media/one.webp" }], isFeatured: false }],
      };
    });
    assert.deepEqual(featured, []);
    assert.equal(requestCount, 1);
  } finally {
    if (previousLocation !== undefined) globalThis.location = previousLocation;
  }
});

test("featured products remain a separate section after the brand Hero and before the catalog", () => {
  const heroIndex = storefrontHtml.indexOf('<section class="hero hero-image hero-brand" id="inicio"');
  const featuredIndex = storefrontHtml.indexOf('id="featured-products-section"');
  const catalogIndex = storefrontHtml.indexOf('<section class="catalog-section" id="catalogo">');
  assert.ok(heroIndex >= 0 && featuredIndex > heroIndex && catalogIndex > featuredIndex);
  assert.ok(storefrontHtml.includes('id="featured-products-grid"'));
  assert.ok(storefrontHtml.includes('featured-products-section" aria-labelledby="featured-products-title" hidden'));
  assert.match(storeScript, /fetchPublicFeaturedProducts\(request\)/u);
  assert.match(storeScript, /product\.isFeatured === true/u);
});

test("featured rail isolates card geometry and uses a wide touch-scroll carousel", () => {
  assert.match(featuredCss, /grid-template-columns:\s*repeat\(4,minmax\(0,1fr\)\)/u);
  assert.match(featuredCss, /aspect-ratio:3 \/ 4/u);
  assert.match(featuredCss, /display:flex !important/u);
  assert.match(featuredCss, /flex-flow:row nowrap !important/u);
  assert.match(featuredCss, /flex:0 0 min\(82%,340px\) !important/u);
  assert.match(featuredCss, /overflow-x:auto !important/u);
  assert.match(featuredCss, /scroll-snap-type:x mandatory !important/u);
  assert.match(featuredCss, /@media\(prefers-reduced-motion:reduce\)/u);
});

test("featured rail compacts only mobile cards without cropping photos", () => {
  assert.match(featuredCss, /flex:0 0 min\(75%,310px\) !important/u);
  assert.match(featuredCss, /aspect-ratio:5 \/ 6 !important/u);
  assert.match(featuredCss, /object-fit:contain !important/u);
  assert.match(featuredCss, /product-sensory-family[\s\S]*?font-size:10px !important/u);
  assert.match(featuredCss, /product-bottom \.text-link[\s\S]*?min-height:36px !important/u);
  assert.match(featuredCss, /@media\(max-width:760px\)/u);
});

test("featured preview skips automatic subject framing while the normal catalog keeps it", () => {
  assert.match(storeScript, /renderProducts\(featured, grid, \{ frameImages: false \}\)/u);
  assert.match(storeScript, /frameImages = true/u);
  assert.match(storeScript, /if \(frameImages\) frameProductImages\(targetGrid\)/u);
});

test("featured rail resolves before catalog rendering to prevent late layout shifts during history restoration", () => {
  const start = storeScript.indexOf("async function loadCatalog(");
  const end = storeScript.indexOf("\n}", start);
  const loadCatalog = storeScript.slice(start, end);
  const featuredReady = loadCatalog.indexOf("await loadFeaturedProductsOnce();");
  const catalogRequest = loadCatalog.indexOf("const data = await request");
  assert.ok(start >= 0 && featuredReady >= 0 && catalogRequest > featuredReady);
});


test("Destacados uses the editorial card treatment without changing product content or photo fitting", () => {
  assert.match(featuredCss, /featured-products-subtitle[\s\S]*?max-width:\s*none/u);
  assert.match(featuredCss, /product-availability\[data-availability="available"\][\s\S]*?color:\s*#D8C58C/u);
  assert.match(featuredCss, /aspect-ratio:\s*4 \/ 5 !important/u);
  assert.match(featuredCss, /object-fit:\s*contain !important/u);
  assert.match(featuredCss, /product-sensory-family[\s\S]*?border-radius:\s*999px/u);
  assert.match(featuredCss, /product-bottom \.product-price[\s\S]*?color:\s*#E4D2A9/u);
  assert.match(featuredCss, /@media \(prefers-reduced-motion: reduce\)/u);
});


test("Destacados removes inherited card and image padding for full-bleed 3:4 photography", () => {
  assert.match(featuredCss, /\.featured-products-grid > \.product-card\.product-card--sensory\s*\{[\s\S]*?padding:\s*0 !important/u);
  assert.match(featuredCss, /\.featured-products-grid > \.product-card\.product-card--sensory > \.product-visual\s*\{[\s\S]*?aspect-ratio:\s*3 \/ 4 !important/u);
  assert.match(featuredCss, /\.featured-products-grid \.product-visual\.has-image \.product-image-frame > img\s*\{[\s\S]*?padding:\s*0 !important/u);
  assert.match(featuredCss, /object-fit:\s*contain !important/u);
});
