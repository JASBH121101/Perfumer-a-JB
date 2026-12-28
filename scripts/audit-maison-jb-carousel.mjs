import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const { chromium } = await import("playwright");
const args = process.argv.slice(2);
const readArg = (name, fallback) => {
  const value = args.find(arg => arg.startsWith("--" + name + "="));
  return value ? value.slice(name.length + 3) : fallback;
};
const targetUrl = new URL(readArg("url", process.env.TARGET_URL || "http://127.0.0.1:8787/"));
const outputPath = resolve(readArg("output", ".jb-expert-qa/reports/maison-jb-immersive-hero.json"));
const screenshotRoot = resolve(readArg("screenshots", ".jb-expert-qa/reports/maison-jb-immersive-hero-evidence"));
if (!["http:", "https:"].includes(targetUrl.protocol) || !["127.0.0.1", "localhost"].includes(targetUrl.hostname)) {
  throw new Error("MAISON JB immersive fragrance hero audit is restricted to the isolated localhost preview");
}

const viewports = [
  { name: "mobile-320", width: 320, height: 720 },
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-short-667", width: 390, height: 667 },
  { name: "mobile-480", width: 480, height: 900 },
  { name: "mobile-breakpoint-650", width: 650, height: 900 },
  { name: "desktop-breakpoint-651", width: 651, height: 900 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-820", width: 820, height: 1180 },
  { name: "small-desktop-1024", width: 1024, height: 768 },
  { name: "laptop-1280", width: 1280, height: 800 },
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "desktop-1536", width: 1536, height: 960 },
  { name: "wide-1920", width: 1920, height: 1080 },
];
const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];
await mkdir(dirname(outputPath), { recursive: true });
await mkdir(screenshotRoot, { recursive: true });

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    const pageErrors = [];
    let initial = null;
    page.on("pageerror", error => pageErrors.push(String(error.message || error).slice(0, 240)));

    await page.route("**/assets/runtime-config.js*", route => route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: "window.PERFUMERIA_CONFIG = Object.freeze({ apiBaseUrl: window.location.origin + '/api/' });",
    }));
    await page.route(url => url.origin === targetUrl.origin && /^\/assets\/synthetic-daily-[a-z0-9-]+\.svg$/iu.test(url.pathname), route => route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 400 600\"><defs><linearGradient id=\"b\" x2=\"0\" y2=\"1\"><stop stop-color=\"#D4AF37\"/><stop offset=\"1\" stop-color=\"#5A0D1C\"/></linearGradient></defs><rect width=\"400\" height=\"600\" fill=\"#171417\"/><path d=\"M150 120h100v70l35 40v260q-85 35-170 0V230l35-40z\" fill=\"url(#b)\" stroke=\"#E6C96F\" stroke-width=\"8\"/><rect x=\"170\" y=\"70\" width=\"60\" height=\"55\" rx=\"8\" fill=\"#D4AF37\"/><path d=\"M170 300h60\" stroke=\"#171417\" stroke-width=\"8\"/></svg>"
    }));
    await page.route("**/api/catalog**", async route => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname === "/api/catalog" && route.request().method() === "GET") {
        const data = {
          success: true,
          products: [
            {
              id: "daily-yara-candy",
              slug: "daily-yara-candy",
              name: "Yara Candy",
              description: "Fragancia gourmand frutal con salida luminosa y un fondo cálido de vainilla. Una opción dulce y envolvente para el día a día.",
              categoryName: "Fragancias",
              productType: "perfume",
              price: { amount: 750, currency: "NIO" },
              availability: "available",
              images: ["/assets/synthetic-daily-yara.svg"],
              attributes: {
                brand: "Lattafa",
                timesOfDay: ["Diario"],
                olfactoryFamily: "Frutal, dulce, gourmand..",
                aromaticProfiles: ["frutal", "dulce", "gourmand"],
                topNotes: ["Frutos rojos..", "cítricos..."],
                heartNotes: ["Flores blancas..", "jazmín."],
                baseNotes: ["Vainilla...", "pachulí..", "ámbar."]
              }
            },
            {
              id: "daily-fresh",
              slug: "daily-fresh",
              name: "Fresh Daily",
              description: "Aroma fresco y cítrico con matices verdes y un fondo limpio de almizcle. Ideal para acompañar la rutina diaria.",
              categoryName: "Fragancias",
              productType: "perfume",
              price: { amount: 800, currency: "NIO" },
              availability: "available",
              images: ["/assets/synthetic-daily-fresh.svg"],
              attributes: {
                brand: "MAISON JB",
                timesOfDay: ["Diario"],
                olfactoryFamily: "Fresca, cítrica",
                aromaticProfiles: ["fresco", "cítrico"],
                topNotes: ["Bergamota"],
                heartNotes: ["Neroli"],
                baseNotes: ["Almizcle"]
              }
            },
            {
              id: "university-only",
              slug: "university-only",
              name: "Universidad",
              categoryName: "Fragancias",
              productType: "perfume",
              price: { amount: 790, currency: "NIO" },
              availability: "available",
              images: ["/assets/synthetic-daily-university.svg"],
              attributes: {
                timesOfDay: ["Universidad"],
                olfactoryFamily: "Amaderada"
              }
            }
          ],
          total: 3,
          page: 1,
          pageSize: 12,
          pages: 1,
          categories: [{ id: "fragancias", slug: "fragancias", name: "Fragancias", active: true }],
          departments: [],
          segments: [],
          productTypes: [],
          selectedProductType: "",
          classifications: [{ id: "classification:inspiracion", label: "Inspiración", count: 2 }],
          selectedClassification: "",
          families: [{ id: "family:arabe", label: "Árabe", count: 2 }],
          selectedFamily: "",
          collections: [],
          contacts: [],
          photosEnabled: true,
          catalogFacetVisibility: "auto",
          heroProducts: [],
          storefront: {
            template: "luxury",
            curatedCollections: [],
            heroCarousel: { enabled: false, productIds: [], mode: "manual", intervalSeconds: 8 },
            campaign: { id: "none", name: "", active: false },
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json; charset=utf-8",
          body: JSON.stringify(data),
        });
        return;
      }
      await route.continue();
    });

    try {
      await page.goto(targetUrl.href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => {
        const brandHero = document.querySelector("#inicio");
        const logoBox = brandHero?.querySelector("[data-hero-static]");
        const logo = logoBox?.querySelector(".hero-image-art");
        const discovery = document.querySelector("#occasion-discovery-sections");
        const carousel = discovery?.querySelector(".maison-hero-carousel");
        const image = carousel?.querySelector(".maison-hero-slide:not([hidden]) .maison-hero-slide__image");
        return Boolean(
          brandHero && brandHero.dataset.heroMode === "static" &&
          logoBox && !logoBox.hidden && logo?.complete && logo.naturalWidth > 0 &&
          discovery && !discovery.hidden && discovery.dataset.heroMode === "carousel" &&
          carousel && carousel.querySelectorAll(".maison-hero-slide").length >= 2 &&
          image?.complete && image.naturalWidth > 0
        );
      }, null, { timeout: 20000 });

      await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));

      initial = await page.evaluate(() => {
        const brandHero = document.querySelector("#inicio");
        const logoBox = brandHero?.querySelector("[data-hero-static]");
        const logo = logoBox?.querySelector(".hero-image-art");
        const tagline = brandHero?.querySelector("[data-brand-tagline]");
        const discovery = document.querySelector("#occasion-discovery-sections");
        const carousel = discovery?.querySelector(".maison-hero-carousel");
        const activeSlide = carousel?.querySelector(".maison-hero-slide:not([hidden])");
        const image = activeSlide?.querySelector(".maison-hero-slide__image");
        const media = activeSlide?.querySelector(".maison-hero-slide__media");
        const copy = activeSlide?.querySelector(".maison-hero-slide__copy");
        const cta = copy?.querySelector(".maison-hero-slide__cta");
        const olfactoryProfile = copy?.querySelector(".maison-hero-slide__olfactory-profile");
        const selector = carousel?.querySelector(".maison-immersive-selector");
        const controls = carousel?.querySelector(".maison-immersive-controls");
        const pauseControl = controls?.querySelector(".maison-immersive-toggle");
        const imageTrigger = activeSlide?.querySelector(".maison-hero-slide__image-trigger");
        const slidesHost = carousel?.querySelector(".maison-immersive-slides");
        const catalog = document.querySelector("#catalogo");
        const filters = document.querySelector(".catalog-tools");
        const productGrid = document.querySelector("#product-grid");
        const logoRect = logo?.getBoundingClientRect();
        const heroRect = brandHero?.getBoundingClientRect();
        const logoBoxRect = logoBox?.getBoundingClientRect();
        const carouselRect = carousel?.getBoundingClientRect();
        const sectionRect = discovery?.getBoundingClientRect();
        const slideRect = activeSlide?.getBoundingClientRect();
        const mediaRect = media?.getBoundingClientRect();
        const imageRect = image?.getBoundingClientRect();
        const copyRect = copy?.getBoundingClientRect();
        const ctaRect = cta?.getBoundingClientRect();
        const olfactoryProfileRect = olfactoryProfile?.getBoundingClientRect();
        const selectorRect = selector?.getBoundingClientRect();
        const controlsRect = controls?.getBoundingClientRect();
        const slidesHostRect = slidesHost?.getBoundingClientRect();
        const filterRect = filters?.getBoundingClientRect();
        const gridRect = productGrid?.getBoundingClientRect();
        const catalogRect = catalog?.getBoundingClientRect();
        const advisorFab = document.querySelector("#advisor-fab");
        const fabRect = advisorFab?.getBoundingClientRect();
        const fabStyle = advisorFab ? getComputedStyle(advisorFab) : null;
        const advisorFabStyle = fabStyle;
        const slides = [...(carousel?.querySelectorAll(".maison-hero-slide") || [])];
        const selectorButtons = [...(selector?.querySelectorAll(".maison-immersive-selector__item") || [])];
        const activeCopyChildren = [...(copy?.children || [])].map(node => node.className || node.tagName.toLowerCase());
        const rect = node => node ? {
          left: Number(node.left.toFixed(2)),
          right: Number(node.right.toFixed(2)),
          top: Number(node.top.toFixed(2)),
          bottom: Number(node.bottom.toFixed(2)),
          width: Number(node.width.toFixed(2)),
          height: Number(node.height.toFixed(2)),
        } : null;
        const activeImageUrl = image?.currentSrc || image?.src || "";
        const logoImageUrl = logo?.currentSrc || logo?.src || "";
        const copyFits = Boolean(copy && copy.scrollHeight <= copy.clientHeight + 2);
        const olfactoryProfileStyle = olfactoryProfile ? getComputedStyle(olfactoryProfile) : null;
        const olfactoryProfileInsideCopy = Boolean(copyRect && olfactoryProfileRect &&
          olfactoryProfileRect.left >= copyRect.left - 1 &&
          olfactoryProfileRect.right <= copyRect.right + 1 &&
          olfactoryProfileRect.top >= copyRect.top - 1 &&
          olfactoryProfileRect.bottom <= copyRect.bottom + 1);
        const activeImageInsideMedia = Boolean(mediaRect && imageRect &&
          imageRect.left >= mediaRect.left - 2 && imageRect.right <= mediaRect.right + 2 &&
          imageRect.top >= mediaRect.top - 2 && imageRect.bottom <= mediaRect.bottom + 2);
        const carouselContentFits = Boolean(carouselRect && slidesHostRect && selectorRect && controlsRect &&
          slidesHostRect.top >= carouselRect.top - 2 && slidesHostRect.bottom <= carouselRect.bottom + 2 &&
          selectorRect.top >= carouselRect.top - 2 && selectorRect.bottom <= carouselRect.bottom + 2 &&
          controlsRect.top >= carouselRect.top - 2 && controlsRect.bottom <= carouselRect.bottom + 2);
        const advisorTargets = [
          cta,
          ...Array.from(controls?.querySelectorAll("button") || []),
          ...Array.from(selectorButtons),
        ].filter(Boolean);
        const advisorOverlaps = fabRect ? advisorTargets.filter(target => {
          const r = target.getBoundingClientRect();
          return r.width > 0 && r.height > 0 &&
            fabRect.left < r.right + 12 && fabRect.right > r.left - 12 &&
            fabRect.top < r.bottom + 12 && fabRect.bottom > r.top - 12;
        }).length : 0;
        const logoStyle = logo ? getComputedStyle(logo) : null;
        const taglineStyle = tagline ? getComputedStyle(tagline) : null;
        const catalogStyle = catalog ? getComputedStyle(catalog) : null;
        const carouselStyle = carousel ? getComputedStyle(carousel) : null;
        const copyStyle = copy ? getComputedStyle(copy) : null;
        const slideStyle = activeSlide ? getComputedStyle(activeSlide) : null;
        const mediaStyle = media ? getComputedStyle(media) : null;
        const ctaStyle = cta ? getComputedStyle(cta) : null;
        const visibleSelectors = [...document.querySelectorAll(".catalog-tools .filter-select-wrap")]
          .filter(node => !node.hidden && getComputedStyle(node).display !== "none");
        const filterMetrics = visibleSelectors.map(wrapper => {
          const select = wrapper.querySelector("select");
          const label = wrapper.querySelector(".filter-control-label");
          const wrapperBounds = wrapper.getBoundingClientRect();
          const selectBounds = select?.getBoundingClientRect();
          return {
            width: wrapperBounds.width,
            height: wrapperBounds.height,
            labelSize: Number.parseFloat(label ? getComputedStyle(label).fontSize : "0"),
            selectWidth: selectBounds?.width || 0,
            selectHeight: selectBounds?.height || 0,
            selectFontSize: Number.parseFloat(select ? getComputedStyle(select).fontSize : "0"),
            selectInside: Boolean(selectBounds &&
              selectBounds.left >= wrapperBounds.left - 1 &&
              selectBounds.right <= wrapperBounds.right + 1 &&
              selectBounds.top >= wrapperBounds.top - 1 &&
              selectBounds.bottom <= wrapperBounds.bottom + 1),
          };
        });
        return {
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          heroMode: brandHero?.dataset.heroMode || "",
          brandHeroBounds: rect(heroRect),
          logoBoxBounds: rect(logoBoxRect),
          logoBounds: rect(logoRect),
          logoVisible: Boolean(logo && !logoBox.hidden && logo.getClientRects().length),
          logoLoaded: Boolean(logo?.complete && logo.naturalWidth > 0),
          logoAlt: logo?.alt || "",
          logoWidthAttribute: logo?.getAttribute("width") || "",
          logoHeightAttribute: logo?.getAttribute("height") || "",
          logoNaturalWidth: logo?.naturalWidth || 0,
          logoNaturalHeight: logo?.naturalHeight || 0,
          logoObjectFit: logoStyle?.objectFit || "",
          logoAspectRatioDelta: logo?.naturalWidth && logo?.naturalHeight && logoRect?.height
            ? Math.abs((logoRect.width / logoRect.height) - (logo.naturalWidth / logo.naturalHeight)) : 0,
          tagline: tagline?.textContent?.trim() || "",
          taglinePosition: taglineStyle?.position || "",
          taglineWidth: Number.parseFloat(taglineStyle?.width || "0"),
          taglineHeight: Number.parseFloat(taglineStyle?.height || "0"),
          taglineClipPath: taglineStyle?.clipPath || "",
          catalogPaddingLeft: Number.parseFloat(catalogStyle?.paddingLeft || "0"),
          catalogPaddingRight: Number.parseFloat(catalogStyle?.paddingRight || "0"),
          discoveryTouchesViewportEdges: Boolean(sectionRect &&
            sectionRect.left <= 1 && sectionRect.right >= window.innerWidth - 1),
          heroCarouselInOriginalSlotHidden: Boolean(brandHero?.querySelector("[data-hero-carousel]")?.hidden),
          discoveryVisible: Boolean(discovery && !discovery.hidden),
          discoveryMode: discovery?.dataset.heroMode || "",
          carouselBounds: rect(carouselRect),
          discoveryBounds: rect(sectionRect),
          slideBounds: rect(slideRect),
          slideDisplay: slideStyle?.display || "",
          mediaBounds: rect(mediaRect),
          copyBounds: rect(copyRect),
          imageBounds: rect(imageRect),
          imageLoaded: Boolean(image?.complete && image.naturalWidth > 0),
          imageSource: activeImageUrl,
          imageNaturalWidth: image?.naturalWidth || 0,
          imageNaturalHeight: image?.naturalHeight || 0,
          imageObjectFit: image ? getComputedStyle(image).objectFit : "",
          imageInsideMedia: activeImageInsideMedia,
          copyContentFits: copyFits,
          copyChildren: activeCopyChildren,
          olfactoryProfileVisible: Boolean(olfactoryProfile && olfactoryProfile.getClientRects().length),
          olfactoryProfileText: olfactoryProfile?.textContent?.trim() || "",
          olfactoryProfileBounds: rect(olfactoryProfileRect),
          olfactoryProfileInsideCopy,
          olfactoryProfileFontSize: Number.parseFloat(olfactoryProfileStyle?.fontSize || "0"),
          ctaVisible: Boolean(cta && cta.getClientRects().length),
          ctaText: cta?.textContent?.trim() || "",
          pauseControlVisible: Boolean(pauseControl && pauseControl.getClientRects().length),
          pauseControlText: pauseControl?.textContent?.trim() || "",
          pauseControlPressed: pauseControl?.getAttribute("aria-pressed") || "",
          autoplayInterval: carousel?.dataset.autoplayInterval || "",
          imageTriggerVisible: Boolean(imageTrigger && imageTrigger.getClientRects().length),
          imageTriggerAccessibleName: imageTrigger?.getAttribute("aria-label") || "",
          imageTriggerSource: imageTrigger?.getAttribute("data-image-preview") || "",
          ctaBounds: rect(ctaRect),
          ctaInsideCopy: Boolean(copyRect && ctaRect && ctaRect.bottom <= copyRect.bottom + 1),
          ctaFontSize: Number.parseFloat(ctaStyle?.fontSize || "0"),
          selectorLabel: selector?.querySelector(".maison-immersive-selector__label")?.textContent?.trim() || "",
          selectorLabelFontSize: Number.parseFloat(selector?.querySelector(".maison-immersive-selector__label")
            ? getComputedStyle(selector.querySelector(".maison-immersive-selector__label")).fontSize : "0"),
          eyebrowFontSize: Number.parseFloat(activeSlide?.querySelector(".maison-hero-slide__eyebrow")
            ? getComputedStyle(activeSlide.querySelector(".maison-hero-slide__eyebrow")).fontSize : "0"),
          selectorCount: selectorButtons.length,
          selectorBounds: rect(selectorRect),
          controlsBounds: rect(controlsRect),
          controlsPosition: controls ? getComputedStyle(controls).position : "",
          slidesHostBounds: rect(slidesHostRect),
          carouselContentFits,
          carouselHeight: carouselRect?.height || 0,
          carouselGridRows: carouselStyle?.gridTemplateRows || "",
          copyOverflow: Boolean(copy && copy.scrollHeight > copy.clientHeight + 2),
          copyFontSize: Number.parseFloat(copyStyle?.fontSize || "0"),
          filterBounds: rect(filterRect),
          filterMetrics,
          productGridBounds: rect(gridRect),
          logoBeforeCatalog: Boolean(brandHero && catalog && (brandHero.compareDocumentPosition(catalog) & Node.DOCUMENT_POSITION_FOLLOWING)),
          discoveryAfterFilters: Boolean(filterRect && sectionRect && sectionRect.top >= filterRect.bottom - 2),
          discoveryBeforeProductGrid: Boolean(sectionRect && gridRect && gridRect.top >= sectionRect.bottom - 2),
          noDuplicateOccasionCarousel: !discovery?.querySelector(".maison-occasion-carousel, .maison-occasion-slide"),
          noPageHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
          activeProductSlug: carousel?.dataset.activeProduct || "",
          slideCount: slides.length,
          visibleSlideCount: slides.filter(slide => !slide.hidden && getComputedStyle(slide).display !== "none").length,
          onlyFeaturedRecommendations: slides.every(slide => !/Universidad/u.test(slide.innerText)),
          advisorFabBounds: rect(fabRect),
          advisorFabHidden: Boolean(advisorFabStyle?.visibility === "hidden"),
          advisorFabObstructed: advisorFab?.dataset.obstructed || "",
          advisorFabOverlapsCarouselControls: advisorOverlaps,
          advisorFabCollisionResolved: Boolean(advisorFab && (
            advisorOverlaps === 0 ||
            (advisorFab?.dataset.obstructed === "true" && advisorFabStyle?.visibility === "hidden" && advisorFab.tabIndex === -1)
          )),
        };
      });

      const productPageLayout = await page.evaluate(() => {
        const root = document.createElement("div");
        root.id = "product-page";
        root.className = "product-page";
        root.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1;";
        root.innerHTML = `
          <div class="product-page-shell">
            <nav class="storefront-fragrance-nav"><div class="storefront-fragrance-nav__heading"><p class="storefront-fragrance-nav__eyebrow">MAISON JB · EXPLORADOR</p></div><div class="storefront-fragrance-nav__items"><button class="storefront-fragrance-nav__item">Fragancia de prueba</button></div></nav>
            <div class="product-detail-layout">
              <div class="product-detail-media"><div class="detail-gallery"><button class="detail-gallery-main"><img id="product-main-image" alt="" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="></button></div></div>
              <section class="product-detail-summary"><h1 class="detail-title">Perfume de prueba</h1></section>
            </div>
          </div>`;
        document.body.append(root);
        const bounds = node => {
          const r = node.getBoundingClientRect();
          return { left: r.left, right: r.right, width: r.width, height: r.height };
        };
        const shell = root.querySelector(".product-page-shell");
        const selector = root.querySelector(".storefront-fragrance-nav");
        const photo = root.querySelector(".detail-gallery-main");
        const image = root.querySelector("#product-main-image");
        const result = {
          viewportWidth: innerWidth,
          root: bounds(root),
          shell: bounds(shell),
          shellPaddingLeft: Number.parseFloat(getComputedStyle(shell).paddingLeft),
          shellPaddingRight: Number.parseFloat(getComputedStyle(shell).paddingRight),
          selector: bounds(selector),
          photo: bounds(photo),
          image: bounds(image),
          noHorizontalOverflow: root.scrollWidth <= innerWidth + 1,
        };
        root.remove();
        return result;
      });

      const checks = {
        originalBrandLogoRemainsVisible: initial.logoVisible && initial.logoLoaded,
        originalBrandLogoSourceAndIntrinsicSize: initial.logoImageUrl.includes("maison-jb-logo-principal-borgona.svg") && initial.logoWidthAttribute === "4572" && initial.logoHeightAttribute === "3308",
        originalBrandLogoUsesContain: initial.logoObjectFit === "contain",
        originalBrandLogoRetainsRatio: initial.logoAspectRatioDelta <= 0.02,
        originalBrandLogoIsVisuallyBalanced: Boolean(initial.logoBounds && initial.brandHeroBounds &&
          initial.logoBounds.width <= initial.viewportWidth * .92 &&
          initial.logoBounds.height <= initial.brandHeroBounds.height + 1),
        originalBrandTaglineIsPresentButNotDuplicatedVisually: initial.tagline === "Tu estilo, tu esencia." &&
          initial.taglinePosition === "absolute" && initial.taglineWidth <= 1.1 &&
          initial.taglineHeight <= 1.1 && initial.taglineClipPath.includes("inset"),
        catalogUsesOnlySmallSideGutters: initial.catalogPaddingLeft <= 20.5 && initial.catalogPaddingRight <= 20.5,
        discoveryCarouselReachesViewportEdges: initial.discoveryTouchesViewportEdges,
        originalHeroDoesNotHostTheNewCarousel: initial.heroMode === "static" && initial.heroCarouselInOriginalSlotHidden,
        immersiveCarouselUsesExistingDiscoverySlot: initial.discoveryVisible && initial.discoveryMode === "carousel",
        carouselBetweenFiltersAndProductGrid: initial.discoveryAfterFilters && initial.discoveryBeforeProductGrid,
        multipleRecommendedProductsRendered: initial.slideCount >= 2 && initial.visibleSlideCount === 1,
        selectorHasRecommendedOptions: initial.selectorCount >= 2 && initial.selectorLabel === "ELEGÍ TU FRAGANCIA",
        recommendedBottleImageLoaded: initial.imageLoaded,
        bottleImageStaysInsideMedia: initial.imageInsideMedia,
        minimalCopyOnly: initial.copyChildren.length === (initial.olfactoryProfileVisible ? 5 : 4) &&
          initial.copyChildren[0] === "maison-hero-slide__eyebrow" &&
          initial.copyChildren[1] === "maison-hero-slide__title" &&
          initial.copyChildren[2] === "maison-hero-slide__price" &&
          initial.copyChildren[initial.olfactoryProfileVisible ? 3 : 3] ===
            (initial.olfactoryProfileVisible ? "maison-hero-slide__olfactory-profile" : "maison-hero-slide__cta") &&
          initial.copyChildren[initial.olfactoryProfileVisible ? 4 : 3] === "maison-hero-slide__cta",
        olfactoryProfileUsesOnlyCompactAromaticLabels: !initial.olfactoryProfileVisible ||
          /^PERFIL OLFATIVO\\s+[A-ZÁÉÍÓÚÜÑ\\s·]+$/u.test(initial.olfactoryProfileText),
        olfactoryProfileStaysInsideCopy: !initial.olfactoryProfileVisible ||
          (initial.olfactoryProfileInsideCopy && initial.olfactoryProfileFontSize >= 7),
        fragranceCTAVisible: initial.ctaVisible && initial.ctaText === "VER FRAGANCIA" && initial.ctaInsideCopy,
        fragranceCarouselPauseControlPresent: initial.pauseControlVisible && ["PAUSAR", "REPRODUCIR"].includes(initial.pauseControlText) && initial.autoplayInterval === "4500",
        fragranceBottleOpensFullscreen: initial.imageTriggerVisible && initial.imageTriggerAccessibleName.startsWith("Ampliar fotografía de ") && Boolean(initial.imageTriggerSource),
        fragranceCTAReadable: initial.ctaFontSize >= 11,
        selectorLabelReadable: initial.selectorLabelFontSize >= 9,
        carouselEyebrowReadable: initial.eyebrowFontSize >= 8,
        controlsStayInsideCarousel: initial.carouselContentFits,
        mobileHeroUsesBalancedSideBySideLayout: initial.viewportWidth > 900 || Boolean(
          initial.copyBounds && initial.mediaBounds &&
          initial.copyBounds.right <= initial.mediaBounds.left + 2 &&
          initial.copyBounds.width >= initial.viewportWidth * .35 &&
          initial.mediaBounds.width >= initial.viewportWidth * .38
        ),
        mobileControlsStayInDocumentFlow: initial.viewportWidth > 900 || initial.controlsPosition !== "absolute",
        desktopCopyAndCTAStayContained: initial.viewportWidth <= 900 || Boolean(initial.copyContentFits && initial.ctaInsideCopy),
        noPageHorizontalOverflow: initial.noPageHorizontalOverflow,
        existingOccasionCarouselWasReplaced: initial.noDuplicateOccasionCarousel,
        featuredProductsArePreserved: initial.onlyFeaturedRecommendations,
        advisorFabDoesNotCoverCarouselActions: initial.advisorFabCollisionResolved,
        catalogFiltersRemainReadable: initial.filterMetrics.length === 4 && initial.filterMetrics.every(metric =>
          metric.width >= 120 && metric.height >= 58 && metric.labelSize >= 12 &&
          metric.selectHeight >= 39 && metric.selectFontSize >= 12 && metric.selectInside
        ),
        productDetailShellUsesSmallSideGutters: productPageLayout.shellPaddingLeft <= 20.5 &&
          productPageLayout.shellPaddingRight <= 20.5,
        productDetailExplorerUsesFullWidth: productPageLayout.selector.width >= productPageLayout.viewportWidth - 44 &&
          productPageLayout.photo.width >= (productPageLayout.viewportWidth <= 1100
            ? productPageLayout.viewportWidth - 44
            : productPageLayout.shell.width * .45),
        productDetailPhotoAndExplorerRemainWithinViewport: productPageLayout.noHorizontalOverflow &&
          productPageLayout.photo.left >= 0 && productPageLayout.photo.right <= productPageLayout.viewportWidth + 1 &&
          productPageLayout.selector.left >= 0 && productPageLayout.selector.right <= productPageLayout.viewportWidth + 1,
      };

      if (viewport.name === "mobile-390") {
        const carouselSelector = "#occasion-discovery-sections .maison-hero-carousel";
        const getActive = () => page.locator(carouselSelector);
        const pauseButton = page.locator("#occasion-discovery-sections .maison-immersive-toggle");
        if (await pauseButton.getAttribute("aria-pressed") !== "true") await pauseButton.click();
        const firstSlug = initial.activeProductSlug;
        const nextButton = page.locator('#occasion-discovery-sections .maison-immersive-arrow[aria-label="Siguiente fragancia"]');
        await nextButton.click();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#occasion-discovery-sections .maison-hero-carousel")?.dataset.activeProduct !== previousSlug;
        }, firstSlug, { timeout: 3000 });
        checks.nextControlChangesRecommendedProduct =
          (await getActive().getAttribute("data-active-product")) !== firstSlug;

        const secondSlug = await getActive().getAttribute("data-active-product");
        await page.locator("#occasion-discovery-sections .maison-immersive-selector__item").first().click();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#occasion-discovery-sections .maison-hero-carousel")?.dataset.activeProduct !== previousSlug;
        }, secondSlug, { timeout: 3000 });
        checks.selectorChangesRecommendedProduct =
          (await getActive().getAttribute("data-active-product")) === firstSlug;

        const mediaBounds = await page.locator("#occasion-discovery-sections .maison-hero-slide:not([hidden]) .maison-hero-slide__media").boundingBox();
        await page.mouse.move(mediaBounds.x + mediaBounds.width * .78, mediaBounds.y + mediaBounds.height * .48);
        await page.mouse.down();
        await page.mouse.move(mediaBounds.x + mediaBounds.width * .24, mediaBounds.y + mediaBounds.height * .48, { steps: 5 });
        await page.mouse.up();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#occasion-discovery-sections .maison-hero-carousel")?.dataset.activeProduct !== previousSlug;
        }, firstSlug, { timeout: 3000 });
        checks.swipeChangesRecommendedProduct = true;

        const beforeKeyboard = await getActive().getAttribute("data-active-product");
        await getActive().focus();
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#occasion-discovery-sections .maison-hero-carousel")?.dataset.activeProduct !== previousSlug;
        }, beforeKeyboard, { timeout: 3000 });
        checks.keyboardChangesRecommendedProduct = true;

        const originalPauseState = await pauseButton.getAttribute("aria-pressed");
        await pauseButton.click();
        const toggledPauseState = await pauseButton.getAttribute("aria-pressed");
        await pauseButton.click();
        const restoredPauseState = await pauseButton.getAttribute("aria-pressed");
        checks.pauseButtonTogglesAutoplay = toggledPauseState !== originalPauseState && restoredPauseState === originalPauseState;

        const photoButton = page.locator("#occasion-discovery-sections .maison-hero-slide:not([hidden]) .maison-hero-slide__image-trigger");
        await photoButton.click();
        const viewer = page.locator(".product-image-lightbox:not([hidden])");
        await viewer.waitFor({ state: "visible", timeout: 4000 });
        checks.imageOpensFullscreenViewer = await viewer.evaluate(node => {
          const bounds = node.getBoundingClientRect();
          return getComputedStyle(node).position === "fixed" &&
            bounds.width >= innerWidth - 2 && bounds.height >= innerHeight - 2;
        });
        const zoomIn = viewer.locator(".product-image-lightbox__zoom-button[aria-label='Aumentar zoom']");
        await zoomIn.click();
        checks.fullscreenViewerZoomsProductPhoto = await viewer.locator(".product-image-lightbox__zoom-level").textContent() === "150%";
        await viewer.locator(".product-image-lightbox__close").click();
        await viewer.waitFor({ state: "hidden", timeout: 4000 });
      }

      const failedChecks = Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name);
      if (failedChecks.length) throw new Error("Original logo and in-place discovery carousel failed: " + failedChecks.join(", ") +
        "; measures=" + JSON.stringify({ logo: initial.logoBounds, carousel: initial.carouselBounds, copy: initial.copyBounds, media: initial.mediaBounds }));

      if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));
      await page.screenshot({ path: resolve(screenshotRoot, viewport.name + "-original-logo-discovery-carousel.png"), fullPage: false });
      results.push({ viewport, checks, initial });
    } catch (error) {
      failures.push({
        viewport: viewport.name,
        error: String(error?.message || error).slice(0, 1200),
        pageErrors,
        initial,
      });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const report = {
  audit: "MAISON JB original logo + in-place immersive discovery carousel responsive QA",
  mode: "isolated synthetic GET-only local preview; production is not modified",
  target: targetUrl.origin,
  viewportCount: viewports.length,
  passed: failures.length === 0 && results.length === viewports.length,
  results,
  failures,
};
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ output: outputPath, passed: report.passed, viewportCount: report.viewportCount, results: results.length, failures }, null, 2));
if (!report.passed) process.exitCode = 1;
