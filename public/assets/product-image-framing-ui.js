import { analyzeProductImage, calculateProductImageFrame } from "./product-image-framing.js?v=20261213-centered-subject-normalization-v1";

const analysisCache = new Map();
const MAX_CACHED_ANALYSES = 240;

function clearImageFramingStyles(image) {
  image.classList?.remove("is-subject-framed");
  for (const property of ["position","left","top","right","bottom","width","height",
    "padding","objectFit","objectPosition","transform","transformOrigin"]) {
    image.style[property] = "";
  }
  if (image.dataset) delete image.dataset.imageFrame;
}

function getAnalysis(source, image, analyze) {
  if (analysisCache.has(source)) return analysisCache.get(source);
  // Reuse the decoded HTMLImageElement. Fetching its URL again duplicated
  // every product-photo transfer just for the framing analysis.
  const pending = Promise.resolve().then(() => analyze(image));
  analysisCache.set(source, pending);
  if (analysisCache.size > MAX_CACHED_ANALYSES) {
    const oldest = analysisCache.keys().next().value;
    if (oldest !== undefined) analysisCache.delete(oldest);
  }
  pending.catch(() => {
    if (analysisCache.get(source) === pending) analysisCache.delete(source);
  });
  return pending;
}

/**
 * Frames an already-rendered product image without ever modifying its source.
 * White/transparent backgrounds may be enlarged safely; uncertain photos
 * always retain the full original image (contain).
 */
export async function applyProductImageFraming(image, {
  frameElement = image?.parentElement,
  source = image?.currentSrc || image?.src || "",
  fetcher = globalThis.fetch,
  analyze = analyzeProductImage,
  frameCalculator = calculateProductImageFrame,
  safeMargin = 0.025,
  maxZoom,
} = {}) {
  if (!image?.style || !frameElement || !source) {
    if (image?.style) clearImageFramingStyles(image);
    return { mode: "contain", reason: "image-framing-unavailable" };
  }

  clearImageFramingStyles(image);
  try {
    if (typeof image.decode === "function") await image.decode();
    else if (!image.complete || !image.naturalWidth) {
      await new Promise((resolve, reject) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", reject, { once: true });
      });
    }
    const sourceWidth = Number(image.naturalWidth);
    const sourceHeight = Number(image.naturalHeight);
    if (!sourceWidth || !sourceHeight) {
      return { mode: "contain", reason: "image-dimensions-unavailable" };
    }

    const analysis = await getAnalysis(source, image, analyze);
    const rect = frameElement.getBoundingClientRect?.() || {};
    const frameWidth = Number(rect.width) || Number(frameElement.clientWidth) || 1;
    const frameHeight = Number(rect.height) || Number(frameElement.clientHeight) || 1;
    const frame = frameCalculator({
      analysis,
      sourceWidth,
      sourceHeight,
      frameAspectRatio: frameWidth / frameHeight,
      safeMargin,
      ...(Number.isFinite(Number(maxZoom)) ? { maxZoom: Number(maxZoom) } : {}),
    });

    if (frame.mode !== "subject") {
      return { ...frame, analysis };
    }

    frameElement.style.position = frameElement.style.position || "relative";
    frameElement.style.overflow = "hidden";
    image.style.position = "absolute";
    image.style.left = frame.leftPercent + "%";
    image.style.top = frame.topPercent + "%";
    image.style.right = "auto";
    image.style.bottom = "auto";
    image.style.width = "100%";
    image.style.height = "100%";
    image.style.padding = "0";
    image.style.objectFit = "contain";
    image.style.objectPosition = "center";
    image.style.transform = "scale(" + frame.zoom + ")";
    image.style.transformOrigin = "top left";
    image.classList?.add("is-subject-framed");
    if (image.dataset) image.dataset.imageFrame = frame.reason;
    return { ...frame, analysis };
  } catch {
    clearImageFramingStyles(image);
    return { mode: "contain", reason: "image-framing-fallback" };
  }
}

/**
 * Frames every marked image and resolves when all of them have completed.
 * Callers that only need fire-and-forget rendering can continue to ignore the
 * returned promise; print/export flows can await it before capturing the page.
 */
export function frameProductImages(root, options = {}) {
  if (!root?.querySelectorAll) return Promise.resolve([]);
  const images = [...root.querySelectorAll("img[data-product-image-frame]")];
  return Promise.all(images.map(image => {
    // The image is nested inside a <picture> and an accessible preview button.
    // Framing must use the visible card media box, not the zero-sized inline
    // <picture>; otherwise percentage dimensions collapse the image on desktop.
    const frameElement = image.closest?.(".product-visual") || image.parentElement;
    const apply = () => applyProductImageFraming(image, { ...options, frameElement });
    if (image.complete && image.naturalWidth > 0) return apply();
    if (image.complete) {
      clearImageFramingStyles(image);
      return Promise.resolve({ mode: "contain", reason: "image-load-failed" });
    }
    return new Promise(resolve => {
      let settled = false;
      const cleanup = () => {
        image.removeEventListener?.("load", onLoad);
        image.removeEventListener?.("error", onError);
      };
      const onLoad = () => {
        if (settled) return;
        settled = true;
        cleanup();
        void apply().then(resolve);
      };
      const onError = () => {
        if (settled) return;
        settled = true;
        cleanup();
        clearImageFramingStyles(image);
        resolve({ mode: "contain", reason: "image-load-failed" });
      };
      image.addEventListener("load", onLoad, { once: true });
      image.addEventListener("error", onError, { once: true });
    });
  }));
}
