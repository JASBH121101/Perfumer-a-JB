import test from "node:test";
import assert from "node:assert/strict";
import {
  buildShopifyCatalogUrl,
  buildShopifyProductShareUrl,
  hasShopifyCatalogRouteChanged,
  readShopifyCatalogRoute,
} from "../public/assets/shopify-catalog.mjs";

test("catalog route reads and preserves the public audience filter", () => {
  const route = readShopifyCatalogRoute("?genero=hombre&page=2");
  assert.equal(route.audience, "hombre");
  const url = buildShopifyCatalogUrl("https://example.test/?genero=mujer", { ...route, audience: "unisex" });
  assert.equal(new URL(url).searchParams.get("genero"), "unisex");
});

test("Shopify collection route restores a category from a shareable collection URL", () => {
  const route = readShopifyCatalogRoute("?coleccion=category%3Afragancias&page=2&q=ambar");
  assert.equal(route.category, "fragancias");
  assert.equal(route.segment, "");
  assert.equal(route.collection, "category:fragancias");
  assert.equal(route.page, 2);
  assert.equal(route.query, "ambar");
});

test("Shopify collection route preserves category context for a commercial family", () => {
  const route = readShopifyCatalogRoute("?categoria=perfumes&coleccion=family%3Aarabe");
  assert.equal(route.category, "perfumes");
  assert.equal(route.segment, "family:arabe");
  assert.equal(route.collection, "family:arabe");
});

test("legacy category and segment links remain readable", () => {
  const route = readShopifyCatalogRoute("?category=perfumes&segment=classification%3Ainspiracion");
  assert.equal(route.category, "perfumes");
  assert.equal(route.segment, "classification:inspiracion");
  assert.equal(route.collection, "classification:inspiracion");
});

test("browser history treats product page changes separately from catalogue route changes", () => {
  const catalogue = { page: 2, query: "ambar", category: "perfumes", segment: "family:arabe", collection: "family:arabe" };
  assert.equal(hasShopifyCatalogRouteChanged(catalogue, { ...catalogue, productSlug: "amber-night" }), false);
  assert.equal(hasShopifyCatalogRouteChanged(catalogue, { ...catalogue, page: 1 }), true);
  assert.equal(hasShopifyCatalogRouteChanged(catalogue, { ...catalogue, query: "santal" }), true);
  assert.equal(hasShopifyCatalogRouteChanged(catalogue, { ...catalogue, collection: "category:perfumes" }), true);
});

test("product detail URL preserves collection and search context", () => {
  const url = buildShopifyProductShareUrl(
    "https://perfumeria-jb.pages.dev/?coleccion=family%3Aarabe&q=ambar",
    "amber-night",
  );
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("coleccion"), "family:arabe");
  assert.equal(parsed.searchParams.get("q"), "ambar");
  assert.equal(parsed.searchParams.get("producto"), "amber-night");
});

test("catalog state writes stable shareable collection and product parameters", () => {
  const url = buildShopifyCatalogUrl("https://perfumeria-jb.pages.dev/?category=old", {
    category: "perfumes",
    segment: "family:arabe",
    collection: "family:arabe",
    query: "ambar",
    page: 3,
    productSlug: "amber-night",
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("category"), null);
  assert.equal(parsed.searchParams.get("categoria"), "perfumes");
  assert.equal(parsed.searchParams.get("coleccion"), "family:arabe");
  assert.equal(parsed.searchParams.get("q"), "ambar");
  assert.equal(parsed.searchParams.get("page"), "3");
  assert.equal(parsed.searchParams.get("producto"), "amber-night");
});

test("route parser rejects invalid page values and bounds product slugs", () => {
  const route = readShopifyCatalogRoute("?page=-1&producto=" + "x".repeat(200));
  assert.equal(route.page, 1);
  assert.equal(route.productSlug.length, 160);
  assert.throws(() => buildShopifyProductShareUrl("https://perfumeria-jb.pages.dev/", ""), /slug/u);
});

test("inspiration filtering and product sharing are connected to the storefront", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const historyNavigation = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
  const productDetail = await readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/assets/shopify-catalog.css", import.meta.url), "utf8");
  assert.ok(html.includes('id="inspiration-filter-wrap"'));
  assert.ok(html.includes("shopify-catalog.css?v=20261214-two-photo-roles-v1"));
  assert.match(store, /renderInspirations(data.classifications || [])/u);
  assert.match(store, /history.pushState/u);
  assert.match(store, /jbProductPage: false/u);
  assert.match(store, /window\.addEventListener\("popstate"/u);
  assert.match(store, /hasShopifyCatalogRouteChanged\(previous, next\)/u);
  assert.match(historyNavigation, /syncCatalogUrl\(\{ push: false \}\)/u);
  assert.doesNotMatch(productDetail, /id="copy-product-link"/u);
  assert.match(productDetail, /id="share-product-link"/u);
  assert.match(css, /\.collection-nav-link\[aria-pressed="true"\]/u);
});


test("search typing replaces its URL state and Enter closes the mobile keyboard without adding history entries", async () => {
  const { readFile } = await import("node:fs/promises");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const navigation = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
  const start = navigation.indexOf("function bindSearchInput(");
  const end = navigation.indexOf("\n  function persistProductScrollPosition", start);
  const handler = navigation.slice(start, end);
  assert.ok(store.includes("productHistoryNavigation.bindSearchInput("));
  assert.ok(store.includes("searchNavigation.cancel();"));
  assert.ok(handler.includes('input?.addEventListener("input", () => {'));
  assert.ok(handler.includes("syncCatalogUrl({ push: false })"));
  assert.ok(handler.includes('event.key === "Enter"'));
  assert.ok(handler.includes('event.key === "Escape"'));
  assert.ok(handler.includes("input.blur()"));
  assert.doesNotMatch(handler, /syncCatalogUrl\(\{\s*push:\s*hasShopifyCatalogRouteChanged/u);
});


test("Shopify mobile product cards keep inspiration, availability and action labels readable", async () => {
  const { readFile } = await import("node:fs/promises");
  const styles = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
  const sharing = await readFile(new URL("../public/assets/catalog-sharing.css", import.meta.url), "utf8");
  assert.ok(styles.includes(".product-info .product-inspiration{font-size:12px!important;}"));
  assert.ok(styles.includes(".product-bottom .text-link{font-size:12px;}"));
  assert.ok(sharing.includes(".product-availability{font-size:12px}"));
});


test("catalog navigation restores the maximum of history scroll and the opening-page fallback", async () => {
  const { readFile } = await import("node:fs/promises");
  const historyNavigation = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
  assert.match(historyNavigation, /export function resolveCatalogScrollPosition\(savedValue, fallback = 0\)/u);
  assert.match(historyNavigation, /return Math\.max\(savedTop, fallbackY\)/u);
  assert.match(historyNavigation, /resolveCatalogScrollPosition\(history\.state\?\.jbCatalogScrollY, fallback\)/u);
});

test("product detail has isolated scroll and catalog history restores route and scroll state", async () => {
  const { readFile } = await import("node:fs/promises");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const historyNavigation = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../public/assets/shopify-catalog.css", import.meta.url), "utf8");
  assert.match(store, /history\.scrollRestoration = "manual"/u);
  assert.match(store, /loadCatalog\(\{ preserveHistoryScroll: true \}\)/u);
  assert.match(store, /rememberProductScrollPosition\(state\.productSlug, currentProductPage\.scrollTop\)/u);
  assert.match(store, /productHistoryNavigation\.clearPendingScrollPersistence\(\)/u);
  assert.match(historyNavigation, /jbCatalogScrollY/u);
  assert.match(historyNavigation, /jbProductScrollY/u);
  assert.match(historyNavigation, /restoreCatalogScrollFromHistory\(fallback = 0\)/u);
  assert.match(historyNavigation, /root\.style\.scrollBehavior = "auto"/u);
  assert.match(historyNavigation, /setTimeout\(persistCatalogScrollPosition, 140\)/u);
  assert.match(historyNavigation, /setTimeout\(persistProductScrollPosition, 120\)/u);
  assert.match(historyNavigation, /jbProductScrollY: top/u);
  assert.match(css, /body\.is-product-page\{overflow:hidden/u);
  assert.match(css, /\.product-page\{[\s\S]*?position:fixed[\s\S]*?overflow-y:auto[\s\S]*?overscroll-behavior-y:contain/u);
  assert.ok(html.includes("store.js?v=20261228-carousel-pause-fullscreen-zoom-v3"));
});



test("direct product links persist as product history entries without requiring a prior catalog entry", async () => {
  const { readFile } = await import("node:fs/promises");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  assert.ok(store.includes("showProductFromCurrentRoute(state.productSlug, { direct: true })"));
  assert.ok(store.includes("jbProductDirect: direct || history.state?.jbProductDirect === true"));
  assert.ok(store.includes("history.state?.jbProductDirect !== true"));
  assert.ok(store.includes("jbProductDirect: false"));
});

test("product history navigation retains the per-product scroll position independently of transient history state", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../public/assets/product-history-navigation.mjs", import.meta.url), "utf8");
  assert.match(source, /const productScrollPositions = new Map\(\)/u);
  assert.match(source, /function rememberProductScrollPosition\(slug, value\)/u);
  assert.match(source, /function readProductScrollPosition\(slug\)/u);
  assert.match(source, /productScrollPositions\.get\(key\)/u);
  assert.match(source, /rememberProductScrollPosition\(state\.productSlug, page\.scrollTop\)/u);
  assert.match(source, /jbProductScrollY: top/u);
});


test("availability filter defaults to all and supports available, on-order and out-of-stock routes", () => {
  assert.equal(readShopifyCatalogRoute("?q=ambar").availability, "");
  assert.equal(readShopifyCatalogRoute("?availability=available").availability, "available");
  assert.equal(readShopifyCatalogRoute("?availability=on_order").availability, "on_order");
  assert.equal(readShopifyCatalogRoute("?availability=out_of_stock").availability, "out_of_stock");
  const route = { page: 1, query: "", category: "", segment: "", collection: "", availability: "", department: "" };
  assert.equal(hasShopifyCatalogRouteChanged(route, { ...route, availability: "on_order" }), true);
  const url = new URL(buildShopifyCatalogUrl("https://perfumeria-jb.pages.dev/", {
    ...route, availability: "on_order"
  }));
  assert.equal(url.searchParams.get("availability"), "on_order");
  assert.equal(readShopifyCatalogRoute(url.search).availability, "on_order");
  const outOfStockUrl = new URL(buildShopifyCatalogUrl("https://perfumeria-jb.pages.dev/", {
    ...route, availability: "out_of_stock"
  }));
  assert.equal(outOfStockUrl.searchParams.get("availability"), "out_of_stock");
  assert.equal(readShopifyCatalogRoute(outOfStockUrl.search).availability, "out_of_stock");
});


test("commercial department and curated collection routes survive share and history navigation", () => {
  const route = readShopifyCatalogRoute("?department=beauty&coleccion=curated%3Aweekend-edit&page=2");
  assert.equal(route.department, "beauty");
  assert.equal(route.collection, "curated:weekend-edit");
  assert.equal(route.segment, "");
  assert.equal(route.page, 2);
  assert.equal(hasShopifyCatalogRouteChanged(route, { ...route, department: "fashion" }), true);
  const url = new URL(buildShopifyCatalogUrl("https://maison-jb.example/", route));
  assert.equal(url.searchParams.get("department"), "beauty");
  assert.equal(url.searchParams.get("coleccion"), "curated:weekend-edit");
  assert.equal(readShopifyCatalogRoute(url.search).department, "beauty");
  assert.equal(readShopifyCatalogRoute("?department=unknown").department, "");
});

test("storefront renders commercial department navigation and carries selected filters to the API", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  assert.ok(html.includes('id="department-navigation"'));
  assert.match(store, /function renderDepartmentNavigation\(departments\)/u);
  assert.match(store, /renderDepartmentNavigation\(data\.departments \|\| \[\]\)/u);
  assert.match(store, /params\.set\("department", state\.department\)/u);
  assert.match(store, /params\.set\("collection", state\.collection\)/u);
  assert.match(store, /state\.department = id/u);
});


test("product type filter survives shared URLs and browser history changes", () => {
  const route = readShopifyCatalogRoute("?productType=body-mist&segment=classification%3Aoriginal");
  assert.equal(route.productType, "body-mist");
  assert.equal(route.segment, "classification:original");
  assert.equal(hasShopifyCatalogRouteChanged(route, { ...route, productType: "sets" }), true);
  const url = new URL(buildShopifyCatalogUrl("https://perfumeria-jb.pages.dev/", route));
  assert.equal(url.searchParams.get("productType"), "body-mist");
  assert.equal(readShopifyCatalogRoute(url.search).productType, "body-mist");
});

test("commercial classification and family filters round-trip through shareable URLs and browser history", () => {
  const route = readShopifyCatalogRoute("?clasificacion=classification%3Ainspiracion&familia=family%3Adisenador");
  assert.equal(route.classification, "classification:inspiracion");
  assert.equal(route.family, "family:disenador");
  assert.equal(hasShopifyCatalogRouteChanged(route, { ...route, family: "family:arabe" }), true);
  const url = new URL(buildShopifyCatalogUrl("https://maison-jb.example/", route));
  assert.equal(url.searchParams.get("clasificacion"), "classification:inspiracion");
  assert.equal(url.searchParams.get("familia"), "family:disenador");
  const restored = readShopifyCatalogRoute(url.search);
  assert.equal(restored.classification, route.classification);
  assert.equal(restored.family, route.family);
});


test("popstate compares every storefront facet and restores catalog scroll only once", async () => {
  const { readFile } = await import("node:fs/promises");
  const store = await readFile(new URL("../public/assets/store.js", import.meta.url), "utf8");
  const start = store.indexOf('window.addEventListener("popstate", () => {');
  const end = store.indexOf("\n});", start);
  const handler = store.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /productType: state\.productType/u);
  assert.match(handler, /classification: state\.classification/u);
  assert.match(handler, /family: state\.family/u);
  assert.match(handler, /hideProductPage\(\{ restoreScroll: false \}\)/u);
  assert.doesNotMatch(handler, /hideProductPage\(\{ restoreScroll: !catalogRouteChanged \}\)/u);
  assert.match(handler, /restoreCatalogScrollAfterLayout\(productPageReturnScrollY\)/u);
});

test("commercial browser audit validates replace-only search history and Enter blur", async () => {
  const { readFile } = await import("node:fs/promises");
  const audit = await readFile(new URL("../scripts/audit-public-commercial-flow.mjs", import.meta.url), "utf8");
  const start = audit.indexOf('auditPhase = "search-history-replace"');
  const end = audit.indexOf("const preservedCatalogScrollY", start);
  const searchAudit = audit.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(searchAudit, /initialSearchHistoryLength/u);
  assert.match(searchAudit, /history\.length/u);
  assert.match(searchAudit, /await searchInput\.press\("Enter"\)/u);
  assert.match(searchAudit, /document\.activeElement !== input/u);
  assert.doesNotMatch(searchAudit, /page\.goBack\(\)/u);
  assert.doesNotMatch(searchAudit, /page\.goForward\(\)/u);
});
