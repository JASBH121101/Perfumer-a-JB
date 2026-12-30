import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const { chromium } = await import("playwright");
const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find((arg) => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const target = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/catalog-product-navigation.json"));
if (target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname)) {
  throw new Error("Catalog navigation QA is restricted to the isolated localhost preview.");
}

const category = { id: "qa-perfumes", name: "Perfumes", slug: "perfumes", isActive: true, sortOrder: 0 };
const family = { id: "family:arabe", label: "Árabe", count: 1 };
const products = [
  {
    id: "qa-amber", slug: "amber-night", sku: "QA-AMBER", name: "Amber Night",
    description: "Fragancia sintética para validar navegación, historial y scroll. ".repeat(3),
    status: "published", isFeatured: true, sortOrder: 0, productType: "perfume",
    categoryName: "Perfumes", catalogCategoryId: category.id, availability: "available",
    prices: [{ amount: 800, currency: "NIO" }], images: [{ transparentPath: "/assets/qa-test.svg" }],
    attributes: {
      classification: "Inspiración", inspiredBy: "Amber Oud Gold Edition", inspiredBrand: "Orientica",
      concentration: "EDP", volumeMl: 100, audience: "Unisex",
      aromaticProfiles: ["Amaderado", "Especiado", "Gourmand"],
      olfactoryFamily: "Aromática, amaderada, especiada y cálida",
      topNotes: "Bergamota y cítricos", heartNotes: "Rosa y jazmín", baseNotes: "Ámbar y vainilla",
    },
    tags: ["QA", "Unisex"],
  },
  {
    id: "qa-yara", slug: "yara-candy", sku: "QA-YARA", name: "Yara Candy",
    description: "Fragancia sintética para pruebas de catálogo.", status: "published",
    isFeatured: false, sortOrder: 1, productType: "perfume", categoryName: "Perfumes",
    catalogCategoryId: category.id, availability: "on_order", prices: [{ amount: 750, currency: "NIO" }],
    images: [], attributes: { classification: "Árabe", concentration: "EDP", volumeMl: 100, audience: "Femenino" },
    tags: ["QA"],
  },
  {
    id: "qa-sold-out", slug: "sold-out-fragrance", sku: "QA-OUT", name: "Fragancia Agotada",
    description: "Producto agotado para validar la navegación del detalle. ".repeat(14),
    status: "published", isFeatured: false, sortOrder: 2, productType: "perfume",
    categoryName: "Perfumes", catalogCategoryId: category.id, availability: "out_of_stock",
    prices: [{ amount: 700, currency: "NIO" }], images: [],
    attributes: {
      classification: "Inspiración", brand: "Aromáticos", concentration: "EDP",
      volumeMl: 100, audience: "Unisex",
      aromaticProfiles: ["Dulce", "Especiado", "Avainillado"],
      olfactoryFamily: "Boozy vanilla",
      character: "A warm vanilla-led fragrance with soft tobacco, rich amber and a smooth gourmand character.",
      intensity: "Intensa", projection: "Alta", sillage: "Moderada", longevity: "8–10 horas",
      occasion: "Salida nocturna, cita romántica, eventos formales y ocasiones especiales",
      recommendedClimate: "Frío, clima fresco y templado",
      topNotes: "Lavanda, mirabelle, pimienta rosa y especias aromáticas",
      heartNotes: "Cacao, nuez moscada, davana y acordes cálidos",
      baseNotes: "Vainilla, ámbar, vetiver, maderas suaves y almizcle",
    },
    tags: ["QA"],
  },
];

const report = {
  schemaVersion: 1,
  target: target.origin + target.pathname,
  generatedAt: new Date().toISOString(),
  environment: "Playwright Chromium + isolated local preview + synthetic GET-only API fixtures",
  passed: false,
  checks: [],
  measurements: {},
  failures: [],
  apiMutations: [],
  syntheticAnalyticsEvents: [],
  syntheticReviewResponses: [],
  pageErrors: [],
  consoleErrors: [],
  resourceErrors: [],
  syntheticReviewRequests: [],
};
const check = (condition, name, details = {}) => {
  if (!condition) {
    report.failures.push({ name, details });
    throw new Error(name);
  }
  report.checks.push({ name, passed: true, ...details });
};
const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": target.origin,
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Accept, Content-Type",
  "access-control-allow-credentials": "true",
  vary: "Origin",
};
let departmentFixtureMode = "multiple";
const listResponse = (page) => ({
  success: true,
  page,
  pages: 2,
  total: products.length,
  products: page === 1 ? products.slice(0, 2) : products.slice(2),
  categories: [category],
  departments: departmentFixtureMode === "single"
    ? [{ id: "beauty", label: "BEAUTY" }]
    : [{ id: "beauty", label: "BEAUTY" }, { id: "fashion", label: "FASHION" }],
  segments: [],
  classifications: [{ id: "classification:inspiracion", label: "Inspiraciones", count: 2 }, { id: "classification:original", label: "Originales", count: 1 }],
  families: [family, { id: "family:disenador", label: "Diseñador", count: 1 }],
  productTypes: [{ id: "perfumes", label: "Perfumes / Fragancias", count: 2 }, { id: "body-mist", label: "Body Mist", count: 1 }],
  collections: [],
  contacts: [],
  storefront: {},
  photosEnabled: true,
});
const detailResponse = (slug) => {
  const product = products.find((item) => item.slug === slug);
  return product ? { success: true, product: { ...product, contacts: [] } } : null;
};

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.on("pageerror", error => report.pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") report.consoleErrors.push(message.text());
  });
  page.on("request", request => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname.startsWith("/api/catalog/") && url.pathname.endsWith("/reviews")) {
      report.syntheticReviewRequests.push({ method: request.method(), path: url.pathname });
    }
    if (url.pathname.startsWith("/api/") && request.method() !== "GET" &&
        !(request.method() === "POST" && url.pathname === "/api/analytics/events")) {
      report.apiMutations.push({ method: request.method(), path: url.pathname });
    }
    if (request.method() === "POST" && url.pathname === "/api/analytics/events") {
      report.syntheticAnalyticsEvents.push({ method: request.method(), path: url.pathname });
    }
  });
  const syntheticAnalyticsResponses = [];
  page.on("response", response => {
    const request = response.request();
    const url = new URL(response.url());
    if (response.status() >= 400) {
      report.resourceErrors.push({ status: response.status(), method: request.method(), url: response.url() });
    }
    if (request.method() === "GET" && url.pathname.startsWith("/api/catalog/") && url.pathname.endsWith("/reviews")) {
      report.syntheticReviewResponses.push({ status: response.status(), path: url.pathname });
    }
    if (request.method() === "POST" && url.pathname === "/api/analytics/events") {
      syntheticAnalyticsResponses.push({ status: response.status(), body: response.status() === 202 ? "accepted" : "unexpected" });
    }
  });
  await page.route(url => url.origin === target.origin && url.pathname === "/assets/qa-test.svg", route => route.fulfill({
    status: 200,
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#30242A"/><rect x="35" y="18" width="30" height="64" rx="8" fill="#D4AF37"/><rect x="43" y="9" width="14" height="12" fill="#A8893A"/></svg>',
  }));
  await page.route("**/api/**", async route => {
    const incoming = route.request();
    const url = new URL(incoming.url());
    if (incoming.method() === "POST" && url.pathname === "/api/analytics/events") {
      await route.fulfill({
        status: 202,
        headers: jsonHeaders,
        body: JSON.stringify({ success: true, recorded: false, synthetic: true }),
      });
      return;
    }
    if (incoming.method() !== "GET") {
      await route.fulfill({
        status: 405, headers: jsonHeaders,
        body: JSON.stringify({ success: false, message: "Navigation QA uses GET-only synthetic fixtures." }),
      });
      return;
    }
    const reviewsPrefix = "/api/catalog/";
    const reviewsSuffix = "/reviews";
    const reviewSlugPath = url.pathname.startsWith(reviewsPrefix) && url.pathname.endsWith(reviewsSuffix)
      ? url.pathname.slice(reviewsPrefix.length, -reviewsSuffix.length)
      : "";
    if (reviewSlugPath && !reviewSlugPath.includes("/")) {
      let reviewSlug = "";
      try {
        reviewSlug = decodeURIComponent(reviewSlugPath);
      } catch {
        reviewSlug = "";
      }
      const reviewProduct = products.find((item) => item.slug === reviewSlug && item.status === "published");
      await route.fulfill({
        status: reviewProduct ? 200 : 404,
        headers: jsonHeaders,
        body: JSON.stringify(reviewProduct
          ? { success: true, reviews: [] }
          : { success: false, error: "product_not_found" }),
      });
      return;
    }
    if (url.pathname === "/api/catalog") {
      const pageNumber = Math.max(1, Number(url.searchParams.get("page") || 1));
      await route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(listResponse(pageNumber)) });
      return;
    }
    if (url.pathname.startsWith("/api/catalog/")) {
      const slug = decodeURIComponent(url.pathname.slice("/api/catalog/".length));
      const payload = detailResponse(slug);
      await route.fulfill({
        status: payload ? 200 : 404, headers: jsonHeaders,
        body: JSON.stringify(payload || { success: false, error: "product_not_found" }),
      });
      return;
    }
    await route.fulfill({ status: 404, headers: jsonHeaders, body: JSON.stringify({ success: false }) });
  });

  await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll("#product-grid [data-product]").length === 2, null, { timeout: 15000 });
  await page.waitForFunction(() => {
    const nav = document.querySelector("#department-navigation");
    return nav && !nav.hidden && nav.querySelectorAll(".department-nav-link").length === 3;
  }, null, { timeout: 10000 });
  check(
    await page.locator("#department-navigation").evaluate(node => !node.hidden && node.querySelectorAll(".department-nav-link").length === 3),
    "Department navigation is visible when multiple published departments are available",
  );

  departmentFixtureMode = "single";
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => {
    const nav = document.querySelector("#department-navigation");
    return nav && nav.hidden && nav.children.length === 0;
  }, null, { timeout: 10000 });
  check(
    await page.locator("#department-navigation").evaluate(node => node.hidden && node.children.length === 0),
    "Department navigation is hidden and cleared when only one published department is available",
  );

  departmentFixtureMode = "multiple";
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.locator("#catalog-count").waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => {
    const nav = document.querySelector("#department-navigation");
    return nav && !nav.hidden && nav.querySelectorAll(".department-nav-link").length === 3;
  }, null, { timeout: 10000 });
  check(
    await page.locator("#department-navigation").evaluate(node => !node.hidden && node.querySelectorAll(".department-nav-link").length === 3),
    "Department navigation returns when a second published department becomes available",
  );

  // Measure the real product card before changing facets; use synthetic catalogue data only.
  await page.setViewportSize({ width: 390, height: 844 });
  const compactCardGeometry = await page.evaluate(() => {
    const card = document.querySelector("#product-grid > .product-card");
    const media = card?.querySelector(":scope > .product-visual");
    const kind = card?.querySelector(".product-kind");
    const profile = card?.querySelector(".product-sensory-profile");
    const profileLabel = profile?.querySelector(":scope > .product-sensory-profile__label");
    const profileChips = Array.from(profile?.querySelectorAll(":scope > .product-sensory-family") || []);
    const firstChip = profileChips[0] || null;
    const statusStrip = card?.querySelector(":scope > .product-status-strip");
    const availability = statusStrip?.querySelector(":scope > .product-availability");
    const info = card?.querySelector(".product-info");
    const bottom = card?.querySelector(".product-bottom");
    const cardRect = card?.getBoundingClientRect();
    const mediaRect = media?.getBoundingClientRect();
    const imageOpen = media?.querySelector(":scope > .product-image-open");
    const imageOpenRect = imageOpen?.getBoundingClientRect();
    const infoRect = info?.getBoundingClientRect();
    const profileStyle = profile ? getComputedStyle(profile) : null;
    const chipStyle = firstChip ? getComputedStyle(firstChip) : null;
    const availabilityRect = availability?.getBoundingClientRect();
    const statusStripRect = statusStrip?.getBoundingClientRect();
    const statusStripStyle = statusStrip ? getComputedStyle(statusStrip) : null;
    const availabilityStyle = availability ? getComputedStyle(availability) : null;
    return {
      cardCount: document.querySelectorAll("#product-grid > .product-card").length,
      cardText: card?.innerText || "",
      cardHeight: cardRect?.height ?? 0,
      productGridRows: card?.parentElement ? getComputedStyle(card.parentElement).gridTemplateRows : "missing",
      cardRows: card ? getComputedStyle(card).gridTemplateRows : "missing",
      productOpenGeometry: (() => {
        const node = card?.querySelector(":scope > .product-open");
        const rect = node?.getBoundingClientRect();
        const style = node ? getComputedStyle(node) : null;
        return {
          height: rect?.height ?? 0,
          minHeight: style?.minHeight ?? "missing",
          flex: style?.flex ?? "missing",
          display: style?.display ?? "missing",
          padding: style?.padding ?? "missing",
        };
      })(),
      infoGeometry: (() => {
        const node = info;
        const rect = node?.getBoundingClientRect();
        const style = node ? getComputedStyle(node) : null;
        return {
          height: rect?.height ?? 0,
          minHeight: style?.minHeight ?? "missing",
          flex: style?.flex ?? "missing",
          display: style?.display ?? "missing",
          gap: style?.gap ?? "missing",
          padding: style?.padding ?? "missing",
          children: Array.from(node?.children || []).map(child => {
            const childRect = child.getBoundingClientRect();
            const childStyle = getComputedStyle(child);
            return {
              className: child.className.baseVal ?? child.className,
              text: (child.textContent || "").trim().slice(0, 70),
              height: childRect.height,
              width: childRect.width,
              margin: childStyle.margin,
              padding: childStyle.padding,
              minHeight: childStyle.minHeight,
              lineHeight: childStyle.lineHeight,
              display: childStyle.display,
              gap: childStyle.gap,
            };
          }),
        };
      })(),
      profileGeometry: (() => {
        const rect = profile?.getBoundingClientRect();
        const labelRect = profileLabel?.getBoundingClientRect();
        const chipRects = profileChips.map(chip => chip.getBoundingClientRect());
        const horizontalGaps = [];
        for (let i = 0; i < chipRects.length; i += 1) {
          for (let j = i + 1; j < chipRects.length; j += 1) {
            if (Math.abs(chipRects[i].top - chipRects[j].top) > 2) continue;
            const left = chipRects[i].left <= chipRects[j].left ? chipRects[i] : chipRects[j];
            const right = left === chipRects[i] ? chipRects[j] : chipRects[i];
            horizontalGaps.push(right.left - left.right);
          }
        }
        return {
          height: rect?.height ?? 0,
          labelHeight: labelRect?.height ?? 0,
          labelToChipGap: labelRect && chipRects[0] ? chipRects[0].top - labelRect.bottom : -1,
          labelFullRow: Boolean(rect && labelRect && labelRect.width >= rect.width - 1),
          minimumSameRowChipGap: horizontalGaps.length ? Math.min(...horizontalGaps) : null,
          columnGap: profile ? getComputedStyle(profile).columnGap : "missing",
          rowGap: profile ? getComputedStyle(profile).rowGap : "missing",
          chips: profileChips.map((chip, index) => ({
            text: chip.textContent.trim(),
            width: chipRects[index]?.width ?? 0,
            height: chipRects[index]?.height ?? 0,
            top: chipRects[index] ? chipRects[index].top - (rect?.top ?? 0) : 0,
          })),
        };
      })(),
      imageWidth: mediaRect?.width ?? 0,
      imageHeight: mediaRect?.height ?? 0,
      imageRatio: mediaRect?.height ? mediaRect.width / mediaRect.height : 0,
      computedAspectRatio: media ? getComputedStyle(media).aspectRatio : "missing",
      computedHeight: media ? getComputedStyle(media).height : "missing",
      inlineHeight: media?.style.height || "",
      offsetWidth: media?.offsetWidth ?? 0,
      offsetHeight: media?.offsetHeight ?? 0,
      transform: media ? getComputedStyle(media).transform : "missing",
      kindDisplay: kind ? getComputedStyle(kind).display : "missing",
      profileDisplay: profileStyle?.display ?? "missing",
      profileLabelText: profileLabel?.textContent?.trim() ?? "",
      profileChipCount: profileChips.length,
      profileChipTexts: profileChips.map(chip => chip.textContent.trim()),
      profileChipDisplay: chipStyle?.display ?? "missing",
      profileChipBorderWidth: chipStyle?.borderTopWidth ?? "missing",
      profileChipWhiteSpace: chipStyle?.whiteSpace ?? "missing",
      profileInsideInfo: Boolean(info && profile && info.contains(profile)),
      imageOpenPosition: imageOpen ? getComputedStyle(imageOpen).position : "missing",
      imageOpenInsideVisual: Boolean(media && imageOpen && media.contains(imageOpen)),
      imageOpenWithinVisual: Boolean(imageOpenRect && mediaRect &&
        imageOpenRect.left >= mediaRect.left - 1 &&
        imageOpenRect.top >= mediaRect.top - 1 &&
        imageOpenRect.right <= mediaRect.right + 1 &&
        imageOpenRect.bottom <= mediaRect.bottom + 1),
      imageOpenInfoOverlap: Boolean(imageOpenRect && infoRect &&
        Math.min(imageOpenRect.right, infoRect.right) > Math.max(imageOpenRect.left, infoRect.left) + 1 &&
        Math.min(imageOpenRect.bottom, infoRect.bottom) > Math.max(imageOpenRect.top, infoRect.top) + 1),
      availabilityPosition: availability ? getComputedStyle(availability).position : "missing",
      availabilityTextAlign: availabilityStyle?.textAlign ?? "missing",
      statusStripJustifyContent: statusStripStyle?.justifyContent ?? "missing",
      statusStripAlignItems: statusStripStyle?.alignItems ?? "missing",
      availabilityInsideInfo: Boolean(info && availability && info.contains(availability)),
      availabilityInsideVisual: Boolean(media && availability && media.contains(availability)),
      availabilityWithinImage: Boolean(availabilityRect && mediaRect &&
        availabilityRect.left >= mediaRect.left - 1 &&
        availabilityRect.top >= mediaRect.top - 1 &&
        availabilityRect.right <= mediaRect.right + 1 &&
        availabilityRect.bottom <= mediaRect.bottom + 1),
      availabilityStripAboveImage: Boolean(statusStripRect && mediaRect &&
        statusStripRect.bottom <= mediaRect.top + 1),
      availabilityStripHeight: statusStripRect?.height ?? 0,
      availabilityTop: availability && cardRect ? availabilityRect.top - cardRect.top : -1,
      availabilityTopOffset: availabilityRect && mediaRect ? availabilityRect.top - mediaRect.top : -1,
      availabilityRightOffset: availabilityRect && mediaRect ? mediaRect.right - availabilityRect.right : -1,
      bottomDirection: bottom ? getComputedStyle(bottom).flexDirection : "missing",
      bottomLinkBorder: bottom?.querySelector(".text-link")
        ? getComputedStyle(bottom.querySelector(".text-link")).borderTopWidth : "missing",
    };
  });
  check(
    compactCardGeometry.cardCount > 0 &&
    Math.abs(compactCardGeometry.imageRatio - 0.75) <= 0.03 &&
    compactCardGeometry.computedAspectRatio === "3 / 4" &&
    compactCardGeometry.cardHeight <= compactCardGeometry.imageHeight + 215 &&
    compactCardGeometry.kindDisplay === "none" &&
    compactCardGeometry.profileDisplay === "flex" &&
    compactCardGeometry.profileLabelText === "Perfil aromático" &&
    compactCardGeometry.profileInsideInfo &&
    compactCardGeometry.profileChipCount >= 3 &&
    compactCardGeometry.profileChipTexts.includes("Gourmand") &&
    compactCardGeometry.profileChipDisplay === "flex" &&
    compactCardGeometry.profileChipBorderWidth === "1px" &&
    compactCardGeometry.profileChipWhiteSpace === "normal" &&
    compactCardGeometry.profileGeometry.labelFullRow &&
    compactCardGeometry.profileGeometry.labelToChipGap >= 5 &&
    compactCardGeometry.profileGeometry.columnGap === "12px" &&
    compactCardGeometry.profileGeometry.rowGap === "9px" &&
    (compactCardGeometry.profileGeometry.minimumSameRowChipGap === null ||
      compactCardGeometry.profileGeometry.minimumSameRowChipGap >= 8) &&
    !compactCardGeometry.cardText.includes("Aromática, amaderada, especiada y cálida") &&
    compactCardGeometry.availabilityPosition === "static" &&
    compactCardGeometry.availabilityTextAlign === "center" &&
    compactCardGeometry.statusStripJustifyContent === "center" &&
    compactCardGeometry.statusStripAlignItems === "center" &&
    !compactCardGeometry.availabilityInsideInfo &&
    !compactCardGeometry.availabilityInsideVisual &&
    !compactCardGeometry.availabilityWithinImage &&
    compactCardGeometry.availabilityStripAboveImage &&
    compactCardGeometry.availabilityStripHeight >= 24 &&
    compactCardGeometry.availabilityStripHeight <= 32 &&
    compactCardGeometry.bottomDirection === "row" &&
    compactCardGeometry.bottomLinkBorder === "0px",
    "Mobile product cards keep the bottle unobstructed and render separate aromatic-profile chips",
    compactCardGeometry,
  );
  report.measurements.compactMobileProductCard = compactCardGeometry;

  // Recheck profile spacing on a wide desktop card, then restore the mobile viewport.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(100);
  const desktopProfileGeometry = await page.evaluate(() => {
    const card = document.querySelector("#product-grid > .product-card");
    const profile = card?.querySelector(".product-sensory-profile");
    const label = profile?.querySelector(":scope > .product-sensory-profile__label");
    const chips = Array.from(profile?.querySelectorAll(":scope > .product-sensory-family") || []);
    const profileRect = profile?.getBoundingClientRect();
    const labelRect = label?.getBoundingClientRect();
    const chipRects = chips.map(chip => chip.getBoundingClientRect());
    const gaps = [];
    for (let i = 0; i < chipRects.length; i += 1) {
      for (let j = i + 1; j < chipRects.length; j += 1) {
        if (Math.abs(chipRects[i].top - chipRects[j].top) > 2) continue;
        const left = chipRects[i].left <= chipRects[j].left ? chipRects[i] : chipRects[j];
        const right = left === chipRects[i] ? chipRects[j] : chipRects[i];
        gaps.push(right.left - left.right);
      }
    }
    return {
      cardWidth: card?.getBoundingClientRect().width ?? 0,
      display: profile ? getComputedStyle(profile).display : "missing",
      columnGap: profile ? getComputedStyle(profile).columnGap : "missing",
      rowGap: profile ? getComputedStyle(profile).rowGap : "missing",
      profileWidth: profileRect?.width ?? 0,
      labelWidth: labelRect?.width ?? 0,
      labelFullRow: Boolean(profileRect && labelRect && labelRect.width >= profileRect.width - 1),
      labelToChipGap: labelRect && chipRects[0] ? chipRects[0].top - labelRect.bottom : -1,
      minimumSameRowChipGap: gaps.length ? Math.min(...gaps) : null,
      chipCount: chips.length,
    };
  });
  check(
    desktopProfileGeometry.display === "flex" &&
    desktopProfileGeometry.chipCount >= 3 &&
    desktopProfileGeometry.labelFullRow &&
    desktopProfileGeometry.labelToChipGap >= 5 &&
    desktopProfileGeometry.columnGap === "12px" &&
    desktopProfileGeometry.rowGap === "9px" &&
    (desktopProfileGeometry.minimumSameRowChipGap === null ||
      desktopProfileGeometry.minimumSameRowChipGap >= 8),
    "Desktop product cards render separated aromatic-profile chips below their own label",
    desktopProfileGeometry,
  );
  report.measurements.desktopAromaticProfileSpacing = desktopProfileGeometry;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(50);

  check(
    compactCardGeometry.imageOpenPosition === "absolute" &&
    compactCardGeometry.imageOpenInsideVisual &&
    compactCardGeometry.imageOpenWithinVisual &&
    !compactCardGeometry.imageOpenInfoOverlap,
    "Product image zoom button stays inside the photo and never overlaps product details",
    compactCardGeometry,
  );

  // Exercise the real photo viewer with a local SVG fixture; no product data is mutated.
  const imageViewer = page.locator("#product-image-viewer-catalogo");
  await page.locator("#product-grid > .product-card .product-image-open").first().click();
  await page.waitForFunction(() => {
    const viewer = document.querySelector("#product-image-viewer-catalogo");
    return viewer && !viewer.hidden && Boolean(viewer.querySelector(".product-image-lightbox__image")?.src);
  }, null, { timeout: 5000 });
  check(
    await imageViewer.isVisible() &&
    (await imageViewer.locator(".product-image-lightbox__image").getAttribute("src"))?.endsWith("/assets/qa-test.svg"),
    "Product photo opens in its dedicated accessible image viewer",
  );
  await imageViewer.locator(".product-image-lightbox__close").click();
  await page.waitForFunction(() => document.querySelector("#product-image-viewer-catalogo")?.hidden === true, null, { timeout: 5000 });
  check(await imageViewer.isHidden(), "Photo viewer close button restores the catalog");

  // Exercise product details, local cart add/remove and the order view without sending an order.
  await page.locator("#product-grid > .product-card .product-open").first().click();
  await page.waitForFunction(() =>
    document.querySelector("#product-page")?.hidden === false &&
    document.querySelector("#product-page-title")?.textContent?.trim() === "Amber Night",
    null,
    { timeout: 10000 },
  );

  // Validate the full desktop detail composition and light-mode text contrast.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(100);
  const desktopProductDetail = await page.evaluate(() => {
    const media = document.querySelector("#product-detail .product-detail-media");
    const title = document.querySelector("#product-detail .detail-title");
    const description = document.querySelector("#product-detail .product-detail-description");
    const note = document.querySelector("#product-detail .product-olfactory-note p");
    const tag = document.querySelector("#product-detail .product-detail-tags span");
    const before = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme", "light");
    const lightNoteColor = note ? getComputedStyle(note).color : "missing";
    const lightTagColor = tag ? getComputedStyle(tag).color : "missing";
    const lightNoteBackground = note ? getComputedStyle(note.parentElement).backgroundColor : "missing";
    if (before === null) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", before);
    return {
      mediaPosition: media ? getComputedStyle(media).position : "missing",
      mediaTop: media ? getComputedStyle(media).top : "missing",
      titleFontSize: title ? Number.parseFloat(getComputedStyle(title).fontSize) : 0,
      descriptionFontSize: description ? Number.parseFloat(getComputedStyle(description).fontSize) : 0,
      noteFontSize: note ? Number.parseFloat(getComputedStyle(note).fontSize) : 0,
      notePresent: Boolean(note),
      detailTagPresent: Boolean(tag),
      lightNoteColor,
      lightTagColor,
      lightNoteBackground,
    };
  });
  check(
    desktopProductDetail.mediaPosition === "sticky" &&
    desktopProductDetail.titleFontSize >= 44 &&
    desktopProductDetail.descriptionFontSize >= 16 &&
    desktopProductDetail.notePresent &&
    desktopProductDetail.noteFontSize >= 14 &&
    desktopProductDetail.lightNoteColor === "rgb(75, 64, 53)" &&
    desktopProductDetail.detailTagPresent &&
    desktopProductDetail.lightTagColor === "rgb(77, 54, 26)",
    "Desktop product detail keeps its gallery visible, scales up copy and preserves light-mode contrast",
    desktopProductDetail,
  );
  report.measurements.desktopProductDetail = desktopProductDetail;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(60);

  await page.locator("#add-product-to-order").click();
  await page.waitForFunction(() =>
    document.querySelector("#order-dialog")?.hidden === false &&
    document.querySelector("#order-cart-items .order-cart-row") &&
    document.querySelector("#open-order-dialog")?.textContent?.includes("(1)"),
    null,
    { timeout: 5000 },
  );
  check(
    await page.locator("#order-cart-items .order-cart-row").count() === 1 &&
    (await page.locator("#order-cart-items").innerText()).includes("Amber Night"),
    "Adding a fragrance creates one local order-cart row and opens the order view",
  );
  await page.locator("#order-cart-items .order-cart-remove").click();
  await page.waitForFunction(() =>
    document.querySelector("#order-cart-items .order-cart-empty") &&
    document.querySelector("#open-order-dialog")?.textContent?.includes("(0)"),
    null,
    { timeout: 5000 },
  );
  check(true, "Order cart remove action returns to its empty state");
  await page.locator("#close-order-dialog").click();
  await page.waitForFunction(() => document.querySelector("#order-dialog")?.hidden === true, null, { timeout: 5000 });
  await page.locator("#back-to-catalog").click();
  await page.waitForFunction(() => document.querySelector("#product-page")?.hidden === true, null, { timeout: 5000 });

  await page.locator("#open-order-dialog").click();
  await page.waitForFunction(() => document.querySelector("#order-dialog")?.hidden === false, null, { timeout: 5000 });
  check(
    await page.locator("#open-order-dialog").getAttribute("aria-expanded") === "true" &&
    await page.locator("#order-cart-items .order-cart-empty").isVisible(),
    "Mi pedido button opens the empty order view with synchronized accessibility state",
  );
  await page.locator("#close-order-dialog").click();
  await page.waitForFunction(() => document.querySelector("#order-dialog")?.hidden === true, null, { timeout: 5000 });

  const menu = page.locator(".catalog-heading-actions .maison-mobile-menu");
  const menuSummary = menu.locator(":scope > summary");
  await menuSummary.click();
  await page.waitForFunction(() => {
    const element = document.querySelector(".catalog-heading-actions .maison-mobile-menu");
    return Boolean(element?.open && getComputedStyle(element.querySelector(":scope > nav")).display !== "none");
  }, null, { timeout: 5000 });
  const menuGeometry = await menu.locator(":scope > nav").evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: rect.width, viewport: window.innerWidth, links: node.querySelectorAll("a[href]").length };
  });
  check(
    menuGeometry.links === 4 &&
    menuGeometry.left >= -1 &&
    menuGeometry.right <= menuGeometry.viewport + 1,
    "Mobile navigation opens within the viewport and exposes all four destinations",
    menuGeometry,
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector(".catalog-heading-actions .maison-mobile-menu")?.open === false, null, { timeout: 5000 });
  check(await menuSummary.evaluate(node => document.activeElement === node), "Escape closes the mobile navigation and restores focus");
  await menuSummary.click();
  await menu.locator('a[href="#catalogo"]').click();
  await page.waitForFunction(() => document.querySelector(".catalog-heading-actions .maison-mobile-menu")?.open === false, null, { timeout: 5000 });
  check(true, "Selecting Colección closes the mobile menu");

  // Verify each taxonomy selector updates only its own route dimension.
  await page.locator("#inspiration-filter").selectOption("classification:inspiracion");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("clasificacion") === "classification:inspiracion", null, { timeout: 5000 });
  await page.locator("#inspiration-filter").selectOption("");
  await page.waitForFunction(() => !new URL(location.href).searchParams.has("clasificacion"), null, { timeout: 5000 });
  const categoryOptions = await page.locator("#category-filter option").evaluateAll(options => options.map(option => ({ value: option.value, label: option.textContent })));
  check(categoryOptions.some(option => option.value === "category:perfumes") && !categoryOptions.some(option => option.value.startsWith("productType:")) && !categoryOptions.some(option => option.label === "Todas las categorías"), "Category dropdown contains only active Admin categories without duplicate product-type groups", { categoryOptions });
  await page.locator("#category-filter").selectOption("category:perfumes");
  await page.waitForFunction(() => {
    const url = new URL(location.href);
    return url.searchParams.get("categoria") === "perfumes" || url.searchParams.get("category") === "perfumes" || url.searchParams.get("coleccion") === "category:perfumes";
  }, null, { timeout: 5000 });
  await page.locator("#category-filter").selectOption("");
  await page.waitForFunction(() => {
    const url = new URL(location.href);
    return !url.searchParams.has("categoria") && !url.searchParams.has("category") && url.searchParams.get("coleccion") !== "category:perfumes";
  }, null, { timeout: 5000 });
  // Select a commercial classification independently before responsive measurements.
  await page.locator("#family-filter").selectOption(family.id);
  await page.waitForFunction(() => new URL(location.href).searchParams.get("familia") === "family:arabe", null, { timeout: 5000 });

  const responsiveFilterMatrix = [];
  for (const viewport of [
    { name: "mobile-360", width: 360, height: 800 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "desktop-1024", width: 1024, height: 900 },
    { name: "desktop-1440", width: 1440, height: 1000 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(80);
    const geometry = await page.evaluate(() => {
      const catalog = document.querySelector(".catalog-section");
      const visible = selector => {
        const node = document.querySelector(selector);
        return Boolean(node && !node.hidden && getComputedStyle(node).display !== "none");
      };
            const familySelect = document.querySelector("#family-filter");
      const familyWrapper = document.querySelector("#family-navigation");
      const familyStyle = familyWrapper ? getComputedStyle(familyWrapper) : null;
      const familySelectRect = familySelect?.getBoundingClientRect();
      const inspirationVisible = visible("#inspiration-filter-wrap");
      const group = document.querySelector(".catalog-filter-groups");
      const groupStyle = group ? getComputedStyle(group) : null;
      const tools = document.querySelector(".catalog-tools");
      const overflowElements = [...document.body.querySelectorAll("*")].map(node => {
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          tag: node.tagName.toLowerCase(),
          id: node.id || "",
          className: typeof node.className === "string" ? node.className : "",
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          width: Math.round(rect.width * 10) / 10,
          display: style.display,
          overflowX: style.overflowX,
        };
      }).filter(item => item.display !== "none" && item.width > 0 && (item.right > window.innerWidth + 1 || item.left < -1))
        .sort((a, b) => b.right - a.right).slice(0, 12);
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        overflowElements,
        catalogWidth: catalog?.clientWidth ?? 0,
        catalogScrollWidth: catalog?.scrollWidth ?? 0,
        searchWidth: document.querySelector("#search")?.getBoundingClientRect().width ?? 0,
        categoryVisible: visible("#category-filter-wrap"),
        availabilityVisible: visible("#availability-filter-wrap"),
        inspirationVisible,
        classificationVisible: visible("#family-navigation"),
        inspirationHeight: document.querySelector("#inspiration-filter")?.getBoundingClientRect().height ?? 0,
        categoryHeight: document.querySelector("#category-filter")?.getBoundingClientRect().height ?? 0,
        classificationHeight: familySelectRect?.height ?? 0,
        availabilityHeight: document.querySelector("#availability-filter")?.getBoundingClientRect().height ?? 0,
        familyValue: familySelect?.value ?? "",
        familyWrapperBackground: familyStyle?.backgroundColor ?? "",
        familyWrapperBorder: familyStyle?.borderTopColor ?? "",
        groupColumns: groupStyle?.gridTemplateColumns ?? "",
        toolsColumns: tools ? getComputedStyle(tools).gridTemplateColumns : "",
        visibleFilterRows: (() => {
          const selectors = ["#inspiration-filter-wrap", "#category-filter-wrap", "#family-navigation", "#availability-filter-wrap"];
          const rects = selectors.map(selector => document.querySelector(selector))
            .filter(node => node && !node.hidden && getComputedStyle(node).display !== "none")
            .map(node => node.getBoundingClientRect());
          const rows = [];
          for (const rect of rects) {
            let row = rows.find(item => Math.abs(item.top - rect.top) <= 3);
            if (!row) { row = { top: rect.top, count: 0 }; rows.push(row); }
            row.count += 1;
          }
          return { count: rects.length, rowCount: rows.length, sizes: rows.map(row => row.count).sort((a, b) => b - a) };
        })(),
      };
    });
    check(
      geometry.catalogWidth > 0 &&
      geometry.catalogScrollWidth <= geometry.catalogWidth + 1 &&
      geometry.documentWidth <= viewport.width + 1,
      "Catalog filter layout has no horizontal overflow at " + viewport.name,
      geometry,
    );
    check(
      geometry.inspirationHeight >= 30 && geometry.categoryHeight >= 30 && geometry.classificationHeight >= 30 && geometry.availabilityHeight >= 30,
      "All four dropdowns retain usable touch dimensions at " + viewport.name,
      geometry,
    );
    check(
      geometry.classificationVisible && geometry.familyWrapperBackground === "rgb(30, 30, 30)" &&
      geometry.familyWrapperBorder === "rgb(73, 55, 64)",
      "Commercial classification dropdown remains a distinct MAISON JB control at " + viewport.name,
      geometry,
    );
    if (viewport.width <= 650) {
      check(
        geometry.toolsColumns.trim().split(" ").filter(Boolean).length === 2 && geometry.inspirationVisible && geometry.classificationVisible && geometry.visibleFilterRows.count === 4 && geometry.visibleFilterRows.rowCount === 2 && geometry.visibleFilterRows.sizes[0] === 2 && geometry.visibleFilterRows.sizes[1] === 2,
        "Mobile filters use two columns and keep inspiration and commercial classification separate at " + viewport.name,
        geometry,
      );
    }
    responsiveFilterMatrix.push({ ...viewport, ...geometry });
    await page.screenshot({ path: resolve(dirname(outputPath), "catalog-filters-" + viewport.name + ".png"), fullPage: true });
  }
  report.measurements.responsiveFilterMatrix = responsiveFilterMatrix;
  await page.setViewportSize({ width: 390, height: 844 });

  await page.locator("#search").fill("ambar");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "ambar", null, { timeout: 5000 });
  await page.waitForFunction(() => Boolean(document.querySelector("#family-filter")?.value === "family:arabe"), null, { timeout: 10000 });
  await page.waitForFunction(() => {
    const url = new URL(location.href);
    return url.searchParams.get("q") === "ambar" && url.searchParams.get("familia") === "family:arabe";
  }, null, { timeout: 5000 });
  await page.locator("#next-page").click();
  await page.waitForFunction(() => {
    const url = new URL(location.href);
    return url.searchParams.get("page") === "2" &&
      document.querySelector("#page-label")?.textContent?.includes("Página 2 de 2") &&
      Boolean(document.querySelector('[data-product="sold-out-fragrance"]'));
  }, null, { timeout: 15000 });

  // The storefront enables smooth scrolling globally. Make this fixture scroll
  // deterministic so the captured baseline is the settled catalog position,
  // rather than a transient frame during a CSS smooth-scroll animation.
  let catalogScrollY = await page.evaluate(() => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ top: 500, behavior: "auto" });
    const settledTop = window.scrollY;
    root.style.scrollBehavior = previousBehavior;
    return settledTop;
  });
  check(catalogScrollY > 0, "Catalog history stores a non-zero scroll position", { catalogScrollY });
  report.measurements.catalogScrollY = catalogScrollY;

  const soldOutProductCard = page.locator('#product-grid [data-product="sold-out-fragrance"]');
  // Playwright may scroll a card into view before clicking it. Capture the
  // actual viewport position inside the click event so the restoration check
  // compares against the position the storefront really saved.
  await soldOutProductCard.evaluate(element => {
    window.__jbQaCatalogClickScrollY = null;
    element.addEventListener("click", () => {
      window.__jbQaCatalogClickScrollY = window.scrollY;
    }, { capture: true, once: true });
  });
  await soldOutProductCard.click();
  const clickScrollY = await page.evaluate(() => Number(window.__jbQaCatalogClickScrollY));
  check(
    Number.isFinite(clickScrollY) && clickScrollY > 0,
    "Product opening captures the actual catalog viewport position at click time",
    { initialCatalogScrollY: catalogScrollY, clickScrollY },
  );
  catalogScrollY = clickScrollY;
  await page.waitForFunction(() =>
    document.querySelector("#product-page-title")?.textContent?.trim() === "Fragancia Agotada" &&
    document.querySelector("#product-detail .product-detail-availability")?.getAttribute("data-availability") === "out-of-stock",
    null,
    { timeout: 15000 },
  );
  const savedCatalogScrollY = await page.evaluate(() => Number(history.state?.jbCatalogScrollY));
  check(
    Number.isFinite(savedCatalogScrollY) && Math.abs(savedCatalogScrollY - catalogScrollY) <= 3,
    "Product history entry stores the catalog position captured at click time",
    { clickScrollY: catalogScrollY, savedCatalogScrollY },
  );
  const productUrl = new URL(page.url());
  check(
    productUrl.searchParams.get("q") === "ambar" &&
    productUrl.searchParams.get("familia") === "family:arabe" &&
    productUrl.searchParams.get("page") === "2" &&
    productUrl.searchParams.get("producto") === "sold-out-fragrance",
    "Product URL preserves search, collection and pagination context",
    { url: productUrl.href },
  );

  // Audit the real product-detail DOM at three desktop widths. The fixture contains
  // long fragrance attributes and olfactory notes to expose clipping and collisions.
  const desktopDetailMatrix = [];
  for (const viewport of [
    { name: "desktop-1280", width: 1280, height: 900 },
    { name: "desktop-1440", width: 1440, height: 960 },
    { name: "desktop-1920", width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(100);
    const geometry = await page.locator("#product-detail").evaluate(detail => {
      const rect = element => {
        const value = element?.getBoundingClientRect();
        return value ? {
          left: value.left, right: value.right, top: value.top, bottom: value.bottom,
          width: value.width, height: value.height,
        } : null;
      };
      const intersects = (left, right) => Boolean(left && right &&
        Math.min(left.right, right.right) - Math.max(left.left, right.left) > 1 &&
        Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top) > 1);
      const overlapPairs = elements => {
        const boxes = elements.map(element => ({ name: element.className || element.tagName, box: rect(element) }))
          .filter(entry => entry.box && entry.box.width > 0 && entry.box.height > 0);
        const overlaps = [];
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            if (intersects(boxes[i].box, boxes[j].box)) {
              overlaps.push([boxes[i].name, boxes[j].name]);
            }
          }
        }
        return overlaps;
      };
      const summary = detail.querySelector(".product-detail-summary");
      const media = detail.querySelector(".product-detail-media");
      const layout = detail.querySelector(".product-detail-layout");
      const notes = detail.querySelector(".product-olfactory-notes");
      const noteGrid = detail.querySelector(".product-olfactory-note-grid");
      const attributes = detail.querySelector(".detail-attributes");
      const actions = detail.querySelector(".product-detail-actions");
      const visibleSummaryChildren = Array.from(summary?.children || []).filter(element => {
        const style = getComputedStyle(element);
        const box = rect(element);
        return style.display !== "none" && style.visibility !== "hidden" && box?.width > 0 && box?.height > 0;
      });
      const noteItems = Array.from(noteGrid?.querySelectorAll(":scope > .product-olfactory-note") || []);
      const attributeItems = Array.from(attributes?.querySelectorAll(":scope > div") || []);
      const actionItems = Array.from(actions?.children || []).filter(element => {
        const style = getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden";
      });
      const title = summary?.querySelector(".detail-title");
      const description = summary?.querySelector(".product-detail-description");
      const noteTitle = notes?.querySelector("h2");
      const noteText = notes?.querySelector(".product-olfactory-note p");
      const noteLabel = notes?.querySelector(".product-olfactory-note span");
      const attributeValue = attributes?.querySelector("dd");
      const attributeLabel = attributes?.querySelector("dt");
      const actionButton = actions?.querySelector(".button");
      const font = element => element ? Number.parseFloat(getComputedStyle(element).fontSize) : 0;
      const detailBox = rect(detail);
      const layoutBox = rect(layout);
      const mediaBox = rect(media);
      const summaryBox = rect(summary);
      const notesBox = rect(notes);
      const attributesBox = rect(attributes);
      const actionsBox = rect(actions);
      return {
        viewportWidth: document.documentElement.clientWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        detailClientWidth: detail.clientWidth,
        detailScrollWidth: detail.scrollWidth,
        detailBox, layoutBox, mediaBox, summaryBox, notesBox, attributesBox, actionsBox,
        columnsSeparate: Boolean(mediaBox && summaryBox && mediaBox.right <= summaryBox.left + 1),
        summaryHorizontalOverflow: Boolean(summary && summary.scrollWidth > summary.clientWidth + 1),
        notesHorizontalOverflow: Boolean(notes && notes.scrollWidth > notes.clientWidth + 1),
        attributesHorizontalOverflow: Boolean(attributes && attributes.scrollWidth > attributes.clientWidth + 1),
        actionsHorizontalOverflow: Boolean(actions && actions.scrollWidth > actions.clientWidth + 1),
        summaryChildOverlaps: overlapPairs(visibleSummaryChildren),
        olfactoryColumnOverlaps: overlapPairs(noteItems),
        attributeTileOverlaps: overlapPairs(attributeItems),
        actionControlOverlaps: overlapPairs(actionItems),
        fonts: {
          title: font(title), description: font(description), notesTitle: font(noteTitle),
          notesText: font(noteText), notesLabel: font(noteLabel),
          attributeValue: font(attributeValue), attributeLabel: font(attributeLabel),
          actionButton: font(actionButton),
        },
        noteColumnCount: noteItems.length,
        attributeTileCount: attributeItems.length,
        summaryChildCount: visibleSummaryChildren.length,
      };
    });
    const noOverlap = geometry.columnsSeparate &&
      geometry.summaryChildOverlaps.length === 0 &&
      geometry.olfactoryColumnOverlaps.length === 0 &&
      geometry.attributeTileOverlaps.length === 0 &&
      geometry.actionControlOverlaps.length === 0;
    const noOverflow = geometry.documentScrollWidth <= viewport.width + 1 &&
      geometry.detailScrollWidth <= geometry.detailClientWidth + 1 &&
      !geometry.summaryHorizontalOverflow &&
      !geometry.notesHorizontalOverflow &&
      !geometry.attributesHorizontalOverflow &&
      !geometry.actionsHorizontalOverflow;
    const readable = geometry.fonts.title >= 46 &&
      geometry.fonts.description >= 16 &&
      geometry.fonts.notesTitle >= 25 &&
      geometry.fonts.notesText >= 15 &&
      geometry.fonts.notesLabel >= 12 &&
      geometry.fonts.attributeValue >= 15 &&
      geometry.fonts.attributeLabel >= 12 &&
      geometry.fonts.actionButton >= 15;
    check(noOverlap, "Desktop product detail has no overlapping columns, notes, attributes or actions at " + viewport.name, geometry);
    check(noOverflow, "Desktop product detail has no horizontal overflow at " + viewport.name, geometry);
    check(readable, "Desktop product detail typography meets the readable size floor at " + viewport.name, geometry);
    desktopDetailMatrix.push({ ...viewport, ...geometry });
    await page.screenshot({
      path: resolve(dirname(outputPath), "product-detail-" + viewport.name + ".png"),
      fullPage: true,
    });
  }
  report.measurements.desktopProductDetailMatrix = desktopDetailMatrix;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(80);

  const scrollStyle = await page.locator("#product-page").evaluate(element => {
    const style = getComputedStyle(element);
    return {
      position: style.position,
      overflowY: style.overflowY,
      overscrollBehaviorY: style.overscrollBehaviorY,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
  });
  check(
    scrollStyle.position === "fixed" &&
    ["auto", "scroll"].includes(scrollStyle.overflowY) &&
    scrollStyle.overscrollBehaviorY === "contain" &&
    scrollStyle.scrollHeight > scrollStyle.clientHeight,
    "Product detail is an isolated vertical scroll container",
    scrollStyle,
  );

  const detailGeometry = await page.locator("#product-page").evaluate(element => ({
    viewportWidth: document.documentElement.clientWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    detailClientWidth: element.clientWidth,
    detailScrollWidth: element.scrollWidth,
  }));
  check(
    detailGeometry.documentScrollWidth <= detailGeometry.viewportWidth &&
    detailGeometry.detailScrollWidth <= detailGeometry.detailClientWidth,
    "Product detail stays within the mobile viewport without horizontal overflow",
    detailGeometry,
  );
  report.measurements.detailGeometry = detailGeometry;

  const bodyScrollBeforeEdges = await page.evaluate(() => window.scrollY);
  const scrollHost = page.locator("#product-page");
  await scrollHost.evaluate(element => { element.scrollTop = element.scrollHeight; });
  const detailAtBottom = await scrollHost.evaluate(element => element.scrollTop);
  await page.mouse.move(190, 420);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(120);
  const bodyScrollAtBottom = await page.evaluate(() => window.scrollY);
  await scrollHost.evaluate(element => { element.scrollTop = 0; });
  const detailAtTop = await scrollHost.evaluate(element => element.scrollTop);
  await page.mouse.wheel(0, -700);
  await page.waitForTimeout(120);
  const bodyScrollAtTop = await page.evaluate(() => window.scrollY);
  check(
    detailAtBottom > 0 && detailAtTop === 0 &&
    bodyScrollAtBottom === bodyScrollBeforeEdges &&
    bodyScrollAtTop === bodyScrollBeforeEdges,
    "Detail top/bottom scroll boundaries never chain into the catalog behind",
    { bodyScrollBeforeEdges, bodyScrollAtBottom, bodyScrollAtTop, detailAtBottom, detailAtTop },
  );

  await scrollHost.evaluate(element => { element.scrollTop = Math.min(240, element.scrollHeight - element.clientHeight); });
  await page.waitForTimeout(80);
  const persistedDetailScroll = await scrollHost.evaluate(element => element.scrollTop);
  await page.goBack();
  await page.waitForFunction(() => document.querySelector("#product-page")?.hidden === true, null, { timeout: 10000 });
  await page.waitForFunction(() => document.querySelector("#page-label")?.textContent?.includes("Página 2 de 2"), null, { timeout: 10000 });
  // loadCatalog updates the DOM before its promise continuation restores the
  // saved window scroll. Wait for that restoration instead of racing the UI.
  await page.waitForFunction(
    expected => Math.abs(window.scrollY - expected) <= 3,
    catalogScrollY,
    { timeout: 5000 },
  );

  const restoredCatalog = await page.evaluate(() => ({
    query: document.querySelector("#search")?.value,
    family: document.querySelector("#family-filter")?.value ?? "",
    label: document.querySelector("#page-label")?.textContent,
    scrollY: window.scrollY,
    url: location.href,
  }));
  check(
    restoredCatalog.query === "ambar" &&
    restoredCatalog.family === family.id &&
    restoredCatalog.label.includes("Página 2 de 2") &&
    !new URL(restoredCatalog.url).searchParams.has("producto") &&
    Math.abs(restoredCatalog.scrollY - catalogScrollY) <= 3,
    "Back to catalog restores search, collection, page and scroll position",
    { ...restoredCatalog, expectedScrollY: catalogScrollY },
  );

  await page.goBack();
  await page.waitForFunction(() => document.querySelector("#page-label")?.textContent?.includes("Página 1 de 2"), null, { timeout: 10000 });
  const previousCatalogUrl = new URL(page.url());
  const previousSearch = await page.locator("#search").inputValue();
  const previousFamily = await page.locator("#family-filter").inputValue();
  check(
    previousCatalogUrl.searchParams.get("q") === "ambar" &&
    previousCatalogUrl.searchParams.get("familia") === "family:arabe" &&
    !previousCatalogUrl.searchParams.has("page") &&
    previousSearch === "ambar" &&
    previousFamily === family.id,
    "Browser back restores the previous filtered catalog entry",
    { url: previousCatalogUrl.href, previousSearch, previousFamily },
  );

  await page.goForward();
  await page.waitForFunction(() => document.querySelector("#page-label")?.textContent?.includes("Página 2 de 2"), null, { timeout: 10000 });
  await page.goForward();
  await page.waitForFunction(() =>
    document.querySelector("#product-page")?.hidden === false &&
    document.querySelector("#product-page-title")?.textContent?.trim() === "Fragancia Agotada" &&
    document.querySelector("#product-page")?.dataset.historyScrollRestoration === "complete",
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(180);
  const restoredDetailState = await scrollHost.evaluate(element => ({
    scrollTop: element.scrollTop,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
    restoration: element.dataset.historyScrollRestoration,
  }));
  const restoredDetailScroll = restoredDetailState.scrollTop;
  const restoredHistoryScroll = await page.evaluate(() => window.history.state?.jbProductScrollY ?? null);
  check(
    new URL(page.url()).searchParams.get("producto") === "sold-out-fragrance" &&
    Math.abs(restoredDetailScroll - persistedDetailScroll) <= 3,
    "Browser forward reopens the same product and restores its detail scroll position",
    { url: page.url(), persistedDetailScroll, restoredDetailScroll, restoredHistoryScroll, ...restoredDetailState },
  );
  await page.locator("#back-to-catalog").click();
  await page.waitForFunction(() => document.querySelector("#product-page")?.hidden === true, null, { timeout: 10000 });

  const directUrl = new URL(target.href);
  directUrl.searchParams.set("q", "ambar");
  directUrl.searchParams.set("familia", family.id);
  directUrl.searchParams.set("page", "2");
  directUrl.searchParams.set("producto", "sold-out-fragrance");
  await page.goto(directUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() =>
    document.querySelector("#product-page")?.hidden === false &&
    document.querySelector("#product-page-title")?.textContent?.trim() === "Fragancia Agotada" &&
    window.history.state?.jbProductPage === true &&
    window.history.state?.jbProductDirect === true,
    null,
    { timeout: 15000 },
  );
  check(
    new URL(page.url()).searchParams.get("producto") === "sold-out-fragrance",
    "A shareable product URL opens the complete detail page directly",
    { url: page.url() },
  );
  await page.locator("#back-to-catalog").click();
  await page.waitForFunction(() =>
    document.querySelector("#product-page")?.hidden === true &&
    !new URL(location.href).searchParams.has("producto"),
    null,
    { timeout: 10000 },
  );
  check(
    new URL(page.url()).searchParams.get("q") === "ambar" &&
    new URL(page.url()).searchParams.get("familia") === family.id &&
    new URL(page.url()).searchParams.get("page") === "2",
    "Closing a direct product link returns to the filtered catalog instead of leaving the site",
    { url: page.url() },
  );
  const closedProductRouteState = await page.evaluate(() => ({
    productPage: window.history.state?.jbProductPage,
    bodyLocked: document.body.classList.contains("is-product-page"),
  }));
  check(
    closedProductRouteState.productPage === false && !closedProductRouteState.bodyLocked,
    "Closing a direct product route clears the product-history marker and releases the body scroll lock",
    closedProductRouteState,
  );

  check(report.apiMutations.length === 0, "Navigation audit performs no business API mutations", { apiMutations: report.apiMutations });
  check(report.syntheticAnalyticsEvents.length > 0 && report.syntheticAnalyticsEvents.every(event => event.path === "/api/analytics/events"), "Only synthetic analytics ingestion is permitted", { syntheticAnalyticsEvents: report.syntheticAnalyticsEvents });
  check(syntheticAnalyticsResponses.length > 0 && syntheticAnalyticsResponses.every(response => response.status === 202), "Synthetic analytics POST receives 202 without persistence", { syntheticAnalyticsResponses });
  check(report.syntheticReviewRequests.length > 0 && report.syntheticReviewResponses.length === report.syntheticReviewRequests.length && report.syntheticReviewResponses.every(response => response.status === 200), "Public product reviews GET uses an isolated empty fixture", { requests: report.syntheticReviewRequests, responses: report.syntheticReviewResponses });
  check(report.pageErrors.length === 0, "Navigation flow has no uncaught browser errors", { pageErrors: report.pageErrors });
  check(report.consoleErrors.length === 0, "Navigation flow has no browser console errors", { consoleErrors: report.consoleErrors });
  check(report.resourceErrors.length === 0, "Navigation flow has no failed HTTP resources", { resourceErrors: report.resourceErrors });
  report.measurements.catalogScrollY = catalogScrollY;
  report.measurements.persistedDetailScroll = persistedDetailScroll;
  report.measurements.restoredDetailScroll = restoredDetailScroll;
  report.passed = report.failures.length === 0;
  await context.close();
} catch (error) {
  if (!report.failures.length) {
    let diagnostics = null;
    let diagnosticsError = null;
    try {
      const activePage = browser?.contexts()?.[0]?.pages()?.[0];
      if (activePage && !activePage.isClosed()) {
        diagnostics = await activePage.evaluate(expectedCatalogScrollY => {
          const catalog = document.querySelector("#storefront-main");
          const productPage = document.querySelector("#product-page");
          const root = document.documentElement;
          return {
            expectedCatalogScrollY,
            windowScrollY: window.scrollY,
            rootScrollTop: root.scrollTop,
            bodyScrollTop: document.body.scrollTop,
            documentScrollHeight: root.scrollHeight,
            bodyScrollHeight: document.body.scrollHeight,
            documentClientHeight: root.clientHeight,
            documentScrollWidth: root.scrollWidth,
            catalogHidden: catalog?.hidden ?? null,
            catalogDisplay: catalog ? getComputedStyle(catalog).display : null,
            catalogHeight: catalog?.getBoundingClientRect().height ?? null,
            productPageHidden: productPage?.hidden ?? null,
            bodyClass: document.body.className,
            rootScrollBehavior: getComputedStyle(root).scrollBehavior,
            historyState: history.state,
            url: location.href,
          };
        }, report.measurements.catalogScrollY ?? null);
      }
    } catch (diagnosticFailure) {
      diagnosticsError = diagnosticFailure instanceof Error ? diagnosticFailure.message : String(diagnosticFailure);
    }
    report.failures.push({
      name: "Unexpected catalog navigation audit runtime failure",
      message: error instanceof Error ? error.message : String(error),
      diagnostics,
      diagnosticsError,
    });
  }
} finally {
  await browser?.close().catch(() => {});
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({
    passed: report.passed,
    checks: report.checks.length,
    failures: report.failures,
    output: outputPath,
  }, null, 2) + "\n");
}
if (!report.passed) process.exitCode = 1;
