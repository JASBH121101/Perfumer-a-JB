import { analyzeProductImage, calculateProductImageFrame } from "./product-image-framing.js";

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

function getAnalysis(source, fetcher, analyze) {
  if (analysisCache.has(source)) return analysisCache.get(source);
  const pending = (async () => {
    const response = await fetcher(source, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      cache: "force-cache",
    });
    if (!response?.ok) throw new Error("No se pudo leer la fotografía para encuadrarla.");
    const blob = await response.blob();
    if (!blob || !String(blob.type || "").startsWith("image/")) {
      throw new TypeError("La respuesta no contiene una imagen.");
    }
    return analyze(blob);
  })();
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
  safeMargin = 0.08,
  maxZoom,
} = {}) {
  if (!image?.style || !frameElement || typeof fetcher !== "function" || !source) {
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

    const analysis = await getAnalysis(source, fetcher, analyze);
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

/** Keep the existing image URL/cache request as the only image transfer.
 * The former framing pass fetched every displayed image again as a Blob,
 * doubling bandwidth on mobile. Product cards now use native object-fit:contain.
 */
export function frameProductImages(root) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll("img[data-product-image-frame]").forEach(image => {
    const apply = () => {
      image.style.objectFit = "contain";
      image.style.objectPosition = "center";
    };
    if (image.complete && image.naturalWidth > 0) apply();
    else {
      image.addEventListener("load", apply, { once: true });
      image.addEventListener("error", () => clearImageFramingStyles(image), { once: true });
    }
  });
}
