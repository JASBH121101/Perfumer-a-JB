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
        const hero = document.querySelector("#inicio");
        const staticContent = hero?.querySelector("[data-hero-static]");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const image = carousel?.querySelector(".maison-hero-slide:not([hidden]) .maison-hero-slide__image");
        return Boolean(hero && staticContent?.hidden && carousel && !carousel.hidden &&
          carousel.querySelectorAll(".maison-hero-slide").length >= 2 &&
          image?.complete && image.naturalWidth > 0);
      }, null, { timeout: 20000 });
      await page.waitForFunction(() => {
        const section = document.querySelector("#occasion-discovery-sections");
        return Boolean(section && !section.hidden &&
          section.querySelectorAll(".maison-occasion-slide").length === 2 &&
          section.querySelector(".maison-occasion-heading h2")?.textContent?.trim() === "Para cada ocasión" &&
          section.querySelector(".maison-occasion-slide:not([hidden]) .maison-occasion-slide__profiles .maison-occasion-slide__profile")?.textContent?.trim().length > 0 &&
          section.querySelector(".maison-occasion-slide:not([hidden]) .maison-occasion-slide__cta")?.textContent?.trim() === "VER FRAGANCIA");
      }, null, { timeout: 20000 });

      // Let layout and ResizeObserver-driven obstruction checks settle before
      // measuring actual pointer hit-target intersections.
      await page.evaluate(() => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }));
      await page.waitForFunction(() => {
        const fab = document.querySelector("#advisor-fab");
        if (!fab) return false;
        const section = document.querySelector("#occasion-discovery-sections");
        const activeSlide = section?.querySelector(".maison-occasion-slide:not([hidden])");
        const targets = [
          activeSlide?.querySelector(".maison-occasion-slide__cta"),
          section?.querySelector(".maison-occasion-carousel__controls"),
          activeSlide?.querySelector(".maison-occasion-slide__image-open"),
        ].filter(Boolean);
        const fabRect = fab.getBoundingClientRect();
        const clearance = 12;
        const overlaps = targets.some(target => {
          const rect = target.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 &&
            fabRect.left < rect.right + clearance && fabRect.right > rect.left - clearance &&
            fabRect.top < rect.bottom + clearance && fabRect.bottom > rect.top - clearance;
        });
        return !overlaps || (fab.dataset.obstructed === "true" &&
          getComputedStyle(fab).visibility === "hidden" && fab.tabIndex === -1);
      }, null, { timeout: 5000 });

      initial = await page.evaluate(() => {
        const hero = document.querySelector("#inicio");
        const staticContent = hero?.querySelector("[data-hero-static]");
        const carousel = hero?.querySelector("[data-hero-carousel]");
        const activeHeroSlide = carousel?.querySelector(".maison-hero-slide:not([hidden])");
        const image = activeHeroSlide?.querySelector(".maison-hero-slide__image");
        const heroMedia = activeHeroSlide?.querySelector(".maison-hero-slide__media");
        const heroCopy = activeHeroSlide?.querySelector(".maison-hero-slide__copy");
        const heroControls = carousel?.querySelector(".maison-immersive-controls");
        const heroSelector = carousel?.querySelector(".maison-immersive-selector");
        const heroSlidesHost = carousel?.querySelector(".maison-immersive-slides");
        const catalog = document.querySelector("#catalogo");
        const heroRect = hero?.getBoundingClientRect();
        const imageRect = image?.getBoundingClientRect();
        const heroMediaRect = heroMedia?.getBoundingClientRect();
        const heroCopyRect = heroCopy?.getBoundingClientRect();
        const heroControlsStyle = heroControls ? getComputedStyle(heroControls) : null;
        const heroSlideStyle = activeHeroSlide ? getComputedStyle(activeHeroSlide) : null;
        const heroSlidesHostRect = heroSlidesHost?.getBoundingClientRect();
        const carouselRect = carousel?.getBoundingClientRect();
        const heroSelectorRect = heroSelector?.getBoundingClientRect();
        const heroControlsRect = heroControls?.getBoundingClientRect();
        const catalogRect = catalog?.getBoundingClientRect();
        const slides = [...(carousel?.querySelectorAll(".maison-hero-slide") || [])];
        const occasion = document.querySelector("#occasion-discovery-sections");
        const occasionSlides = [...(occasion?.querySelectorAll(".maison-occasion-slide") || [])];
        const activeOccasionSlide = occasionSlides.find(slide => !slide.hidden);
        const occasionCopy = occasion?.innerText || "";
        const availabilitySelect = document.querySelector("#availability-filter");
        const availabilityOption = availabilitySelect?.selectedOptions?.[0];
        const availabilityStyle = availabilitySelect ? getComputedStyle(availabilitySelect) : null;
        const availabilityRect = availabilitySelect?.getBoundingClientRect();
        const catalogFilterControls = [...document.querySelectorAll(".catalog-section .catalog-tools .filter-select-wrap")]
          .filter(wrapper => !wrapper.hidden && getComputedStyle(wrapper).display !== "none")
          .map(wrapper => {
            const select = wrapper.querySelector("select");
            const label = wrapper.querySelector(".filter-control-label");
            const wrapperRect = wrapper.getBoundingClientRect();
            const selectRect = select?.getBoundingClientRect();
            return {
              id: wrapper.id || wrapper.className.toString(),
              label: label?.textContent?.trim() || "",
              wrapperWidth: Number(wrapperRect.width.toFixed(2)),
              wrapperHeight: Number(wrapperRect.height.toFixed(2)),
              labelFontSize: Number.parseFloat(label ? getComputedStyle(label).fontSize : "0"),
              selectWidth: Number((selectRect?.width || 0).toFixed(2)),
              selectHeight: Number((selectRect?.height || 0).toFixed(2)),
              selectFontSize: Number.parseFloat(select ? getComputedStyle(select).fontSize : "0"),
              selectInsideWrapper: Boolean(selectRect &&
                selectRect.left >= wrapperRect.left - 1 &&
                selectRect.right <= wrapperRect.right + 1 &&
                selectRect.top >= wrapperRect.top - 1 &&
                selectRect.bottom <= wrapperRect.bottom + 1),
            };
          });
        const occasionIntro = occasion?.querySelector(".maison-occasion-intro");
        const occasionIntroStyle = occasionIntro ? getComputedStyle(occasionIntro) : null;
        const profileTag = activeOccasionSlide?.querySelector(".maison-occasion-slide__profile");
        const fragranceCta = activeOccasionSlide?.querySelector(".maison-occasion-slide__cta");
        const advisorInput = document.querySelector("#advisor-message");
        const advisorInputStyle = advisorInput ? getComputedStyle(advisorInput) : null;
        const advisorFab = document.querySelector("#advisor-fab");
        const advisorFabRect = advisorFab?.getBoundingClientRect();
        const advisorFabStyle = advisorFab ? getComputedStyle(advisorFab) : null;
        const occasionSlideRect = activeOccasionSlide?.getBoundingClientRect();
        const occasionMedia = activeOccasionSlide?.querySelector(".maison-occasion-slide__media");
        const occasionMediaRect = occasionMedia?.getBoundingClientRect();
        const occasionMediaStyle = occasionMedia ? getComputedStyle(occasionMedia) : null;
        const occasionImageButton = activeOccasionSlide?.querySelector(".maison-occasion-slide__image-open");
        const occasionImageButtonRect = occasionImageButton?.getBoundingClientRect();
        const occasionCarouselTargets = [
          fragranceCta,
          occasion?.querySelector(".maison-occasion-carousel__controls"),
          occasionImageButton,
        ].filter(Boolean);
        const advisorFabCarouselOverlapCount = advisorFabRect
          ? occasionCarouselTargets.filter(target => {
              const targetRect = target.getBoundingClientRect();
              return targetRect.width > 0 && targetRect.height > 0 &&
                advisorFabRect.left < targetRect.right && advisorFabRect.right > targetRect.left &&
                advisorFabRect.top < targetRect.bottom && advisorFabRect.bottom > targetRect.top;
            }).length
          : 0;
        const advisorFabCollisionClearance = 12;
        const advisorFabCarouselClearanceOverlapCount = advisorFabRect
          ? occasionCarouselTargets.filter(target => {
              const targetRect = target.getBoundingClientRect();
              return targetRect.width > 0 && targetRect.height > 0 &&
                advisorFabRect.left < targetRect.right + advisorFabCollisionClearance &&
                advisorFabRect.right > targetRect.left - advisorFabCollisionClearance &&
                advisorFabRect.top < targetRect.bottom + advisorFabCollisionClearance &&
                advisorFabRect.bottom > targetRect.top - advisorFabCollisionClearance;
            }).length
          : 0;
        const advisorFabCarouselCollisionResolved = Boolean(advisorFab && (
          advisorFabCarouselOverlapCount === 0 ||
          (advisorFab.dataset.obstructed === "true" &&
            advisorFabStyle?.visibility === "hidden" &&
            advisorFab.tabIndex === -1)
        ));
        const advisorFabCarouselClearanceResolved = Boolean(advisorFab && (
          advisorFabCarouselClearanceOverlapCount === 0 ||
          (advisorFab.dataset.obstructed === "true" &&
            advisorFabStyle?.visibility === "hidden" &&
            advisorFab.tabIndex === -1)
        ));
        const occasionPosition = occasion?.querySelector(".maison-occasion-carousel__position");
        const occasionPause = occasion?.querySelector(".maison-occasion-carousel__pause");
        const occasionPositionStyle = occasionPosition ? getComputedStyle(occasionPosition) : null;
        const occasionPauseStyle = occasionPause ? getComputedStyle(occasionPause) : null;
        const occasionImage = activeOccasionSlide?.querySelector(".maison-occasion-slide__image");
        const occasionImageRect = occasionImage?.getBoundingClientRect();
        const occasionImageStyle = occasionImage ? getComputedStyle(occasionImage) : null;
        const occasionSlideCopy = activeOccasionSlide?.querySelector(".maison-occasion-slide__copy");
        const occasionCopyRect = occasionSlideCopy?.getBoundingClientRect();
        const occasionDescription = activeOccasionSlide?.querySelector(".maison-occasion-slide__description");
        const occasionProfileStyle = profileTag ? getComputedStyle(profileTag) : null;
        const occasionCtaStyle = fragranceCta ? getComputedStyle(fragranceCta) : null;
        const occasionGridColumns = activeOccasionSlide
          ? getComputedStyle(activeOccasionSlide).gridTemplateColumns : "";
        const occasionVisibleSlideCount = occasionSlides.filter(slide =>
          !slide.hidden && getComputedStyle(slide).display !== "none" &&
          slide.getBoundingClientRect().width > 0 && slide.getBoundingClientRect().height > 0
        ).length;
        const occasionSlideMediaBounds = occasionMediaRect ? {
          left: occasionMediaRect.left, right: occasionMediaRect.right,
          top: occasionMediaRect.top, bottom: occasionMediaRect.bottom,
          width: occasionMediaRect.width, height: occasionMediaRect.height,
        } : null;
        const occasionSlideCopyBounds = occasionCopyRect ? {
          left: occasionCopyRect.left, right: occasionCopyRect.right,
          top: occasionCopyRect.top, bottom: occasionCopyRect.bottom,
          width: occasionCopyRect.width, height: occasionCopyRect.height,
        } : null;
        const occasionDescriptionStyle = activeOccasionSlide?.querySelector(".maison-occasion-slide__description")
          ? getComputedStyle(activeOccasionSlide.querySelector(".maison-occasion-slide__description")) : null;
        const occasionNotesStyle = activeOccasionSlide?.querySelector(".maison-occasion-slide__notes")
          ? getComputedStyle(activeOccasionSlide.querySelector(".maison-occasion-slide__notes")) : null;
        const occasionTitleStyle = activeOccasionSlide?.querySelector(".maison-occasion-slide__title")
          ? getComputedStyle(activeOccasionSlide.querySelector(".maison-occasion-slide__title")) : null;
        const occasionEyebrowStyle = activeOccasionSlide?.querySelector(".maison-occasion-slide__eyebrow")
          ? getComputedStyle(activeOccasionSlide.querySelector(".maison-occasion-slide__eyebrow")) : null;
        const occasionProfileFontSize = profileTag ? Number.parseFloat(getComputedStyle(profileTag).fontSize) : 0;
        const occasionColumnWidths = occasionGridColumns.split(" ").map(value => Number.parseFloat(value)).filter(Number.isFinite);
        const occasionMediaColumnRatio = occasionColumnWidths.length === 2 && occasionColumnWidths.reduce((sum, value) => sum + value, 0) > 0
          ? occasionColumnWidths[0] / occasionColumnWidths.reduce((sum, value) => sum + value, 0) : 0;
        return {
          heroMode: hero?.dataset.heroMode || "",
          heroVisible: Boolean(hero && hero.getClientRects().length && getComputedStyle(hero).display !== "none"),
          staticCoverVisible: Boolean(staticContent && !staticContent.hidden && staticContent.getClientRects().length),
          carouselHidden: Boolean(carousel?.hidden),
          activeHeroSlug: activeHeroSlide?.dataset.productSlug || "",
          activeHeroName: activeHeroSlide?.querySelector(".maison-hero-slide__title")?.textContent?.trim() || "",
          heroSelectorCount: carousel?.querySelectorAll(".maison-immersive-selector__item").length || 0,
          heroMediaCenterX: heroMediaRect ? heroMediaRect.left + heroMediaRect.width / 2 : 0,
          heroSlideDisplay: heroSlideStyle?.display || "",
          heroMediaBounds: heroMediaRect ? { top: heroMediaRect.top, bottom: heroMediaRect.bottom, left: heroMediaRect.left, right: heroMediaRect.right, width: heroMediaRect.width, height: heroMediaRect.height } : null,
          heroCopyBounds: heroCopyRect ? { top: heroCopyRect.top, bottom: heroCopyRect.bottom, left: heroCopyRect.left, right: heroCopyRect.right, width: heroCopyRect.width, height: heroCopyRect.height } : null,
          heroCopyContentFits: Boolean(heroCopy && heroCopy.scrollHeight <= heroCopy.clientHeight + 2),
          heroCtaBottom: heroCopy?.querySelector(".maison-hero-slide__cta")?.getBoundingClientRect().bottom || 0,
          heroSlidesHostBottom: heroSlidesHostRect?.bottom || 0,
          carouselBounds: carouselRect ? { top: carouselRect.top, bottom: carouselRect.bottom, height: carouselRect.height } : null,
          selectorBounds: heroSelectorRect ? { top: heroSelectorRect.top, bottom: heroSelectorRect.bottom } : null,
          controlsBounds: heroControlsRect ? { top: heroControlsRect.top, bottom: heroControlsRect.bottom } : null,
          carouselHeightMode: carousel ? getComputedStyle(carousel).height : "",
          carouselMaxHeight: carousel ? getComputedStyle(carousel).maxHeight : "",
          carouselContentFits: Boolean(carouselRect && heroSlidesHostRect && heroSelectorRect && heroControlsRect &&
            heroSlidesHostRect.top >= carouselRect.top - 2 &&
            heroSlidesHostRect.bottom <= carouselRect.bottom + 2 &&
            heroSelectorRect.top >= carouselRect.top - 2 &&
            heroSelectorRect.bottom <= carouselRect.bottom + 2 &&
            heroControlsRect.top >= carouselRect.top - 2 &&
            heroControlsRect.bottom <= carouselRect.bottom + 2),
          heroControlsPosition: heroControlsStyle?.position || "",
          heroControlsTop: heroControls?.getBoundingClientRect().top || 0,
          renderedProductSlides: slides.length,
          brandImageLoaded: Boolean(image?.complete && image.naturalWidth > 0),
          brandImageSource: image?.currentSrc || image?.src || "",
          heroHeight: heroRect?.height || 0,
          heroTop: heroRect?.top || 0,
          imageHeight: imageRect?.height || 0,
          viewportHeight: window.innerHeight,
          viewportWidth: window.innerWidth,
          imageCentered: Boolean(heroMediaRect && imageRect && Math.abs((heroMediaRect.left + heroMediaRect.width / 2) - (imageRect.left + imageRect.width / 2)) <= 22),
          imageWithinHero: Boolean(heroRect && imageRect && imageRect.left >= heroRect.left - 2 && imageRect.right <= heroRect.right + 2 && imageRect.top >= heroRect.top - 2 && imageRect.bottom <= heroRect.bottom + 2),
          heroBeforeCatalog: Boolean(hero && catalog && (hero.compareDocumentPosition(catalog) & Node.DOCUMENT_POSITION_FOLLOWING)),
          catalogStartsAfterHero: Boolean(heroRect && catalogRect && catalogRect.top >= heroRect.bottom - 2),
          pageHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          heading: hero?.querySelector("[data-brand-tagline]")?.textContent?.trim() || "",
          dailyCarouselVisible: Boolean(occasion && !occasion.hidden),
          dailyOccasionHeading: occasion?.querySelector(".maison-occasion-heading h2")?.textContent?.trim() || "",
          dailyActiveProfiles: [...(activeOccasionSlide?.querySelectorAll(".maison-occasion-slide__profile") || [])].map(node => node.textContent.trim()).filter(Boolean),
          dailyHasFragranceCta: fragranceCta?.textContent?.trim() === "VER FRAGANCIA",
          dailyCarouselSlides: occasionSlides.length,
          dailyOnlyProducts: occasionSlides.every(slide => !/Universidad/u.test(slide.innerText)),
          dailyMinimalSlideCopy: Boolean(profileTag && fragranceCta) &&
            !activeOccasionSlide?.querySelector(".maison-occasion-slide__occasion, .maison-occasion-slide__price"),
          dailySlideHasLoadedImage: Boolean(activeOccasionSlide?.querySelector(".maison-occasion-slide__image")?.complete &&
            activeOccasionSlide.querySelector(".maison-occasion-slide__image").naturalWidth > 0),
          dailyNoInternalCopy: !/Ocasión registrada en Admin|No se infieren demanda|cobertura olfativa registrada/u.test(occasionCopy),
          activeDailyImageSource: activeOccasionSlide?.querySelector(".maison-occasion-slide__image")?.currentSrc || "",
          availabilitySelectedLabel: availabilityOption?.textContent?.trim() || "",
          availabilitySelectedValue: availabilitySelect?.value ?? "missing",
          catalogFilterControls,
          availabilitySelectWidth: availabilityRect?.width || 0,
          availabilitySelectColor: availabilityStyle?.color || "",
          availabilitySelectOpacity: Number(availabilityStyle?.opacity || 0),
          occasionIntroFontSize: Number.parseFloat(occasionIntroStyle?.fontSize || "0"),
          occasionSlideHeight: occasionSlideRect?.height || 0,
          occasionImageHeight: occasionImageRect?.height || 0,
          occasionImageWithinMedia: Boolean(occasionMediaRect && occasionImageRect &&
            occasionImageRect.left >= occasionMediaRect.left - 1 &&
            occasionImageRect.right <= occasionMediaRect.right + 1 &&
            occasionImageRect.top >= occasionMediaRect.top - 1 &&
            occasionImageRect.bottom <= occasionMediaRect.bottom + 1),
          occasionMediaBounds: occasionMediaRect ? { left: occasionMediaRect.left, right: occasionMediaRect.right, top: occasionMediaRect.top, bottom: occasionMediaRect.bottom, width: occasionMediaRect.width, height: occasionMediaRect.height } : null,
          occasionImageBounds: occasionImageRect ? { left: occasionImageRect.left, right: occasionImageRect.right, top: occasionImageRect.top, bottom: occasionImageRect.bottom, width: occasionImageRect.width, height: occasionImageRect.height } : null,
          occasionImageButtonBounds: occasionImageButtonRect ? { left: occasionImageButtonRect.left, right: occasionImageButtonRect.right, top: occasionImageButtonRect.top, bottom: occasionImageButtonRect.bottom, width: occasionImageButtonRect.width, height: occasionImageButtonRect.height } : null,
          occasionImageButtonWithinMedia: Boolean(occasionMediaRect && occasionImageButtonRect &&
            occasionImageButtonRect.left >= occasionMediaRect.left - 1 &&
            occasionImageButtonRect.right <= occasionMediaRect.right + 1 &&
            occasionImageButtonRect.top >= occasionMediaRect.top - 1 &&
            occasionImageButtonRect.bottom <= occasionMediaRect.bottom + 1),
          occasionCopyBelowMedia: Boolean(occasionMediaRect && occasionCopyRect &&
            occasionCopyRect.top >= occasionMediaRect.bottom - 1),
          occasionCopyBesideMedia: Boolean(occasionMediaRect && occasionCopyRect &&
            occasionCopyRect.left >= occasionMediaRect.right - 1 &&
            occasionCopyRect.top < occasionMediaRect.bottom &&
            occasionCopyRect.bottom > occasionMediaRect.top),
          occasionImageClearsCopyBoundary: Boolean(occasionImageRect && occasionCopyRect &&
            (window.innerWidth > 650
              ? occasionImageRect.right <= occasionCopyRect.left + 1
              : occasionImageRect.bottom <= occasionCopyRect.top + 1)),
          occasionSlideDisplay: activeOccasionSlide ? getComputedStyle(activeOccasionSlide).display : "",
          occasionSlideFlexDirection: activeOccasionSlide ? getComputedStyle(activeOccasionSlide).flexDirection : "",
          occasionMediaOverflowY: occasionMediaStyle?.overflowY || "",
          occasionImageObjectFit: occasionImageStyle?.objectFit || "",
          occasionImageFilter: occasionImageStyle?.filter || "",
          occasionProfileFontSize: Number.parseFloat(occasionProfileStyle?.fontSize || "0"),
          occasionCtaFontSize: Number.parseFloat(occasionCtaStyle?.fontSize || "0"),
          occasionPositionFontSize: Number.parseFloat(occasionPositionStyle?.fontSize || "0"),
          occasionPauseFontSize: Number.parseFloat(occasionPauseStyle?.fontSize || "0"),
          advisorFabCarouselOverlapCount,
          advisorFabCarouselClearanceOverlapCount,
          advisorFabCarouselCollisionResolved,
          advisorFabCarouselClearanceResolved,
          advisorFabBounds: advisorFabRect ? {
            left: advisorFabRect.left, right: advisorFabRect.right,
            top: advisorFabRect.top, bottom: advisorFabRect.bottom,
            width: advisorFabRect.width, height: advisorFabRect.height,
          } : null,
          advisorFabDataObstructed: advisorFab?.dataset.obstructed || "",
          advisorFabVisibility: advisorFabStyle?.visibility || "",
          advisorFabTabIndex: advisorFab?.tabIndex ?? null,
          occasionActionBounds: occasionCarouselTargets.map(target => {
            const rect = target.getBoundingClientRect();
            return {
              className: target.className?.toString?.() || target.className || "",
              left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
              width: rect.width, height: rect.height,
            };
          }),
          occasionGridColumns,
          occasionVisibleSlideCount,
          occasionMediaColumnRatio,
          occasionSlideMediaBounds,
          occasionSlideCopyBounds,
          occasionDescriptionFontSize: Number.parseFloat(occasionDescriptionStyle?.fontSize || "0"),
          occasionDescriptionOverflow: occasionDescription
            ? Math.max(0, occasionDescription.scrollHeight - occasionDescription.clientHeight) : 0,
          occasionNotesFontSize: Number.parseFloat(occasionNotesStyle?.fontSize || "0"),
          occasionTitleFontSize: Number.parseFloat(occasionTitleStyle?.fontSize || "0"),
          occasionEyebrowFontSize: Number.parseFloat(occasionEyebrowStyle?.fontSize || "0"),
          occasionProfileFontSize,
          duplicateOccasionIntroVisible: Boolean(occasionIntro && getComputedStyle(occasionIntro).display !== "none"),
          advisorInputBackground: advisorInputStyle?.backgroundColor || "",
          advisorInputTextColor: advisorInputStyle?.color || "",
          advisorFabWidth: advisorFabRect?.width || 0,
          advisorFabHeight: advisorFabRect?.height || 0,
        };
      });

      const checks = {
        heroVisible: initial.heroVisible,
        staticBrandCoverIsReplaced: !initial.staticCoverVisible,
        fragranceCarouselVisible: !initial.carouselHidden,
        multipleFragranceSlidesRendered: initial.renderedProductSlides >= 2,
        fragranceSelectorHasOptions: initial.heroSelectorCount >= 2,
        heroStartsInCarouselMode: initial.heroMode === "carousel",
        brandImageLoaded: initial.brandImageLoaded,
        brandImageCentered: initial.imageCentered,
        brandImageStaysWithinHero: initial.imageWithinHero,
        mobileHeroUsesBalancedSideBySideLayout: initial.viewportWidth > 900 || Boolean(
          initial.heroSlideDisplay === "grid" && initial.heroMediaBounds && initial.heroCopyBounds &&
          initial.heroCopyBounds.right <= initial.heroMediaBounds.left + 2 &&
          initial.heroMediaBounds.width >= initial.viewportWidth * 0.38 &&
          initial.heroCopyBounds.width >= initial.viewportWidth * 0.35 &&
          initial.heroCopyBounds.height >= 60
        ),
        mobileHeroControlsStayInDocumentFlow: initial.viewportWidth > 900 || initial.heroControlsPosition !== "absolute",
        carouselContainerExpandsToFitItsRows: initial.carouselContentFits,
        mobileHeroDoesNotClipCopy: initial.viewportWidth > 900 || Boolean(
          initial.heroSlidesHostBottom >= (initial.heroCopyBounds?.bottom || 0) - 2 &&
          initial.heroHeight >= (initial.heroCopyBounds?.bottom || 0) - (initial.heroTop || 0)
        ),
        desktopHeroCopyStaysInsideItsStage: initial.viewportWidth <= 900 || Boolean(
          initial.heroCopyBounds && initial.heroMediaBounds &&
          initial.heroCopyBounds.top >= initial.heroMediaBounds.top - 2 &&
          initial.heroCopyBounds.bottom <= initial.heroMediaBounds.bottom + 2
        ),
        desktopHeroContentAndCTAStayVisible: initial.viewportWidth <= 900 || Boolean(
          initial.heroCopyContentFits && initial.heroCtaBottom > 0 &&
          initial.heroCtaBottom <= (initial.heroCopyBounds?.bottom || 0) + 1
        ),
        mobileBrandHeroUsesCompactHeight: initial.viewportWidth > 650 || (initial.heroHeight <= initial.viewportHeight * 1.2 && initial.imageHeight <= initial.viewportHeight * 0.62),
        heroPrecedesCatalog: initial.heroBeforeCatalog && initial.catalogStartsAfterHero,
        noPageHorizontalOverflow: !initial.pageHorizontalOverflow,
        accessibleBrandHeading: initial.heading === "Tu estilo, tu esencia.",
        dailyCarouselVisible: initial.dailyCarouselVisible,
        onlyDailyOccasionSelected: initial.dailyOccasionHeading === "Para cada ocasión" && initial.dailyActiveProfiles.length > 0 && initial.dailyOnlyProducts,
        dailySlideHasMinimalCopy: initial.dailyMinimalSlideCopy && initial.dailyHasFragranceCta,
        dailyCarouselHasTwoProductSlides: initial.dailyCarouselSlides === 2,
        dailyProductImageLoaded: initial.dailySlideHasLoadedImage,
        noInternalRankingCopyInPublicCarousel: initial.dailyNoInternalCopy,
        availabilityDefaultVisible: initial.availabilitySelectedLabel === "Todas" &&
          initial.availabilitySelectedValue === "" && initial.availabilitySelectWidth >= 56 &&
          initial.availabilitySelectColor !== "rgba(0, 0, 0, 0)" && initial.availabilitySelectOpacity > 0,
        catalogFilterControlsMeetResponsiveDimensions: (() => {
          const desktop = initial.viewportWidth > 900;
          const tablet = initial.viewportWidth > 650 && initial.viewportWidth <= 900;
          const mobileNarrow = initial.viewportWidth <= 380;
          const minimums = desktop
            ? { wrapperHeight: 60, labelFontSize: 12, selectHeight: 40, selectFontSize: 12, wrapperWidth: 125 }
            : tablet
              ? { wrapperHeight: 60, labelFontSize: 12, selectHeight: 40, selectFontSize: 12, wrapperWidth: 125 }
              : mobileNarrow
                ? { wrapperHeight: 58, labelFontSize: 12, selectHeight: 39, selectFontSize: 12, wrapperWidth: 120 }
                : { wrapperHeight: 60, labelFontSize: 12, selectHeight: 40, selectFontSize: 12, wrapperWidth: 130 };
          return initial.catalogFilterControls.length === 4 &&
            initial.catalogFilterControls.every(control =>
              control.wrapperHeight >= minimums.wrapperHeight &&
              control.wrapperWidth >= minimums.wrapperWidth &&
              control.labelFontSize >= minimums.labelFontSize &&
              control.selectHeight >= minimums.selectHeight &&
              control.selectFontSize >= minimums.selectFontSize &&
              control.selectWidth >= minimums.wrapperWidth - 24 &&
              control.selectInsideWrapper
            );
        })(),
        mobileOccasionCarouselReadable: initial.viewportWidth > 650 ||
          (initial.occasionSlideDisplay === "flex" &&
            initial.occasionSlideFlexDirection === "column" &&
            initial.occasionSlideHeight <= 600 &&
            initial.occasionImageHeight >= 180 &&
            initial.occasionImageHeight <= 340),
        mobileTypographyBalanced: initial.viewportWidth > 650 ||
          (initial.occasionProfileFontSize >= 12 &&
            initial.occasionCtaFontSize >= 12 &&
            initial.occasionPositionFontSize >= 12 &&
            initial.occasionPauseFontSize >= 12),
        carouselEditorialDescriptionNotClipped: initial.viewportWidth <= 650 ||
          initial.occasionDescriptionOverflow <= 1,
        advisorFabDoesNotCoverOccasionActions: initial.advisorFabCarouselCollisionResolved,
        advisorFabKeepsTwelvePixelClearanceFromOccasionActions: initial.advisorFabCarouselClearanceResolved,
        fragrancePhotoElementStaysInsideItsStage: initial.occasionImageWithinMedia,
        fragrancePhotoButtonStaysInsideItsStage: initial.occasionImageButtonWithinMedia,
        fragrancePhotoStaysInsideItsStage: initial.occasionImageWithinMedia && initial.occasionImageButtonWithinMedia,
        copyMatchesResponsivePhotoLayout: initial.viewportWidth > 650
          ? initial.occasionCopyBesideMedia
          : initial.occasionCopyBelowMedia,
        photoCannotOverlapAromaticLabels: initial.occasionImageClearsCopyBoundary,
        carouselUsesResponsiveLayout: initial.viewportWidth > 650
          ? initial.occasionSlideDisplay === "grid" &&
            initial.occasionGridColumns.trim().split(/\s+/u).length === 2
          : initial.occasionSlideDisplay === "flex" && initial.occasionSlideFlexDirection === "column",
        onlyOneOccasionSlideIsActuallyVisible: initial.occasionVisibleSlideCount === 1,
        desktopTypographyMeetsLegibilityFloor: initial.viewportWidth <= 650 ||
          (initial.occasionTitleFontSize >= 28 &&
            initial.occasionDescriptionFontSize >= (initial.viewportWidth > 1100 ? 16 : 15) &&
            initial.occasionNotesFontSize >= 14 &&
            initial.occasionEyebrowFontSize >= 12 &&
            initial.occasionProfileFontSize >= 12 &&
            initial.occasionCtaFontSize >= 12),
        carouselEditorialTypographyLegible: initial.viewportWidth <= 650 ||
          (initial.occasionTitleFontSize >= 28 &&
            initial.occasionDescriptionFontSize >= (initial.viewportWidth > 1100 ? 16 : 15) &&
            initial.occasionNotesFontSize >= 14 &&
            initial.occasionEyebrowFontSize >= 12 &&
            initial.occasionProfileFontSize >= 12 &&
            initial.occasionCtaFontSize >= 12),
        desktopColumnsHaveBalancedEditorialProportions: initial.viewportWidth <= 650 ||
          (initial.occasionMediaColumnRatio >= 0.38 &&
            initial.occasionMediaColumnRatio <= 0.52 &&
            initial.occasionSlideMediaBounds?.height >= 380 &&
            initial.occasionSlideCopyBounds?.height >= 380 &&
            Math.abs(initial.occasionSlideMediaBounds.top - initial.occasionSlideCopyBounds.top) <= 2 &&
            Math.abs(initial.occasionSlideMediaBounds.bottom - initial.occasionSlideCopyBounds.bottom) <= 2),
        mobileTypographyMeetsLegibilityFloor: initial.viewportWidth > 650 ||
          (initial.occasionNotesFontSize >= 13 &&
            initial.occasionProfileFontSize >= 12 &&
            initial.occasionCtaFontSize >= 12),
        photoUsesContainedSizing: initial.occasionImageObjectFit === "contain",
        photoHasNoRectangleDropShadow: initial.occasionImageFilter === "none",
        photoStageClipsOverflow: initial.occasionMediaOverflowY === "hidden",
        duplicateIntroRemoved: !initial.duplicateOccasionIntroVisible,
        hasFragranceCTA: initial.dailyHasFragranceCta,
        mobileAdvisorContrast: initial.viewportWidth > 650 ||
          (initial.advisorInputBackground === "rgb(23, 20, 23)" &&
            initial.advisorInputTextColor === "rgb(243, 238, 233)"),
        mobileAdvisorFabCompact: initial.viewportWidth > 650 ||
          (initial.advisorFabWidth <= 124 && initial.advisorFabHeight <= 44),
      };
      if (viewport.name === "mobile-390") {
        const heroNext = page.locator('#inicio .maison-immersive-arrow[aria-label="Siguiente fragancia"]');
        const firstHeroSlug = initial.activeHeroSlug;
        await heroNext.click();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#inicio [data-hero-carousel]")?.dataset.activeProduct !== previousSlug;
        }, firstHeroSlug, { timeout: 3000 });
        checks.heroNextControlChangesFragrance = true;
        const secondHeroSlug = await page.locator("#inicio [data-hero-carousel]").getAttribute("data-active-product");
        await page.locator("#inicio .maison-immersive-selector__item").first().click();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#inicio [data-hero-carousel]")?.dataset.activeProduct !== previousSlug;
        }, secondHeroSlug, { timeout: 3000 });
        checks.heroSelectorChangesFragrance = (await page.locator("#inicio [data-hero-carousel]").getAttribute("data-active-product")) === firstHeroSlug;
        const heroRect = await page.locator("#inicio [data-hero-carousel]").boundingBox();
        await page.mouse.move(heroRect.x + heroRect.width * 0.78, heroRect.y + heroRect.height * 0.42);
        await page.mouse.down();
        await page.mouse.move(heroRect.x + heroRect.width * 0.42, heroRect.y + heroRect.height * 0.42, { steps: 5 });
        await page.mouse.up();
        await page.waitForFunction(previousSlug => {
          return document.querySelector("#inicio [data-hero-carousel]")?.dataset.activeProduct !== previousSlug;
        }, firstHeroSlug, { timeout: 3000 });
        checks.heroSwipeChangesFragrance = true;
        await page.locator('#occasion-discovery-sections .maison-occasion-carousel__arrow[aria-label="Siguiente fragancia"]').click();
        await page.waitForFunction(previousImage => {
          const active = document.querySelector("#occasion-discovery-sections .maison-occasion-slide:not([hidden]) .maison-occasion-slide__image");
          return Boolean(active && active.currentSrc !== previousImage);
        }, initial.activeDailyImageSource, { timeout: 3000 });
        checks.dailyCarouselNextControlChangesFragrance = true;
        const slideStates = await page.locator("#occasion-discovery-sections .maison-occasion-slide").evaluateAll(slides =>
          slides.map(slide => ({ hidden: slide.hidden, inert: slide.inert, ariaHidden: slide.getAttribute("aria-hidden") }))
        );
        checks.inactiveSlidesAreInert = slideStates.filter(slide => slide.hidden).length >= 1 &&
          slideStates.filter(slide => slide.hidden).every(slide => slide.inert && slide.ariaHidden === "true") &&
          slideStates.filter(slide => !slide.hidden).every(slide => !slide.inert && slide.ariaHidden === "false");
        const nextControl = page.locator('#occasion-discovery-sections .maison-occasion-carousel__arrow[aria-label="Siguiente fragancia"]');
        await nextControl.focus();
        await page.keyboard.press("ArrowLeft");
        await page.waitForFunction(previousImage => {
          const active = document.querySelector("#occasion-discovery-sections .maison-occasion-slide:not([hidden]) .maison-occasion-slide__image");
          return Boolean(active && active.currentSrc === previousImage);
        }, initial.activeDailyImageSource, { timeout: 3000 });
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction(previousImage => {
          const active = document.querySelector("#occasion-discovery-sections .maison-occasion-slide:not([hidden]) .maison-occasion-slide__image");
          return Boolean(active && active.currentSrc !== previousImage);
        }, initial.activeDailyImageSource, { timeout: 3000 });
        checks.dailyCarouselKeyboardArrowNavigation = true;
        // Let the outgoing-slide fallback expire. The active CTA must remain
        // present after a fast next/previous/next sequence, not be hidden by an
        // obsolete timeout from the first transition.
        await page.waitForTimeout(620);
        await page.waitForFunction(() => {
          const section = document.querySelector("#occasion-discovery-sections");
          const activeSlides = Array.from(section?.querySelectorAll(".maison-occasion-slide") || [])
            .filter(slide => !slide.hidden);
          const cta = activeSlides[0]?.querySelector(".maison-occasion-slide__cta");
          return activeSlides.length === 1 && cta?.textContent?.trim() === "VER FRAGANCIA";
        }, null, { timeout: 3000 });
        const cta = page.locator("#occasion-discovery-sections .maison-occasion-slide:not([hidden]) .maison-occasion-slide__cta");
        checks.dailyCarouselCTAIsVisible = await cta.isVisible() && await cta.textContent() === "VER FRAGANCIA";
      }
      const failedChecks = Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name);
      if (failedChecks.length) throw new Error("Static brand hero state failed: " + failedChecks.join(", ") + "; obstructionGeometry=" + JSON.stringify({
        fab: initial.advisorFabBounds,
        fabDataObstructed: initial.advisorFabDataObstructed,
        fabVisibility: initial.advisorFabVisibility,
        fabTabIndex: initial.advisorFabTabIndex,
        actualOverlapCount: initial.advisorFabCarouselOverlapCount,
        clearanceOverlapCount: initial.advisorFabCarouselClearanceOverlapCount,
        actions: initial.occasionActionBounds,
        media: initial.occasionMediaBounds,
        image: initial.occasionImageBounds,
      }));
      if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));

      await page.screenshot({ path: resolve(screenshotRoot, viewport.name + "-static-cover.png"), fullPage: false });
      results.push({ viewport, checks, initial });
    } catch (error) {
      failures.push({
        viewport: viewport.name,
        error: String(error?.message || error).slice(0, 1200),
        pageErrors,
        catalogFilterControls: initial?.catalogFilterControls || [],
        availabilitySelectedLabel: initial?.availabilitySelectedLabel || "",
        availabilitySelectedValue: initial?.availabilitySelectedValue ?? "missing",
        availabilitySelectWidth: initial?.availabilitySelectWidth || 0,
        availabilitySelectColor: initial?.availabilitySelectColor || "",
        availabilitySelectOpacity: initial?.availabilitySelectOpacity ?? 0,
      });
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

const report = {
  audit: "MAISON JB immersive fragrance explorer responsive and visual QA",
  mode: "isolated synthetic GET-only preview with interactive fragrance hero",
  target: targetUrl.origin,
  viewportCount: viewports.length,
  passed: failures.length === 0 && results.length === viewports.length,
  results,
  failures,
};
await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ output: outputPath, passed: report.passed, viewportCount: report.viewportCount, results: results.length, failures }, null, 2));
if (!report.passed) process.exitCode = 1;