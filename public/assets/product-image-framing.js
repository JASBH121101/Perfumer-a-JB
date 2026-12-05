/**
 * Safe, content-aware framing for product photography.
 *
 * This module does not edit or re-encode source images. It detects only
 * transparent cutouts and clean, uniform neutral backgrounds. Textured,
 * dark, colored or uncertain backgrounds fall back to full-image contain.
 */
export const PRODUCT_IMAGE_FRAMING = Object.freeze({
  sampleMaxDimension: 256,
  edgeBandRatio: 0.035,
  edgeUniformityThreshold: 0.84,
  edgeColorTolerance: 34,
  foregroundColorThreshold: 34,
  lightBackgroundLuminance: 190,
  lightBackgroundChroma: 62,
  transparentEdgeThreshold: 0.88,
  safeMargin: 0.025,
  maxZoom: 2.2,
  minimumSourceDimension: 540,
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function colorDistance(pixel, background) {
  const dr = pixel[0] - background[0];
  const dg = pixel[1] - background[1];
  const db = pixel[2] - background[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function luminance([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function collectEdgeSamples(width, height, data, band) {
  const samples = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (x < band || x >= width - band || y < band || y >= height - band) {
        const index = (y * width + x) * 4;
        samples.push([data[index], data[index + 1], data[index + 2], data[index + 3]]);
      }
    }
  }
  return samples;
}

function findForegroundBounds(width, height, data, background, transparent) {
  const rowCounts = new Uint32Array(height);
  const columnCounts = new Uint32Array(width);
  const threshold = PRODUCT_IMAGE_FRAMING.foregroundColorThreshold;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3];
      const visible = alpha > 24;
      const foreground = visible && (
        transparent
          ? true
          : colorDistance([data[index], data[index + 1], data[index + 2]], background) > threshold
      );
      if (foreground) {
        rowCounts[y] += 1;
        columnCounts[x] += 1;
      }
    }
  }

  // Ignore isolated compression noise and a few stray pixels in the backdrop.
  const minRowPixels = Math.max(2, Math.round(width * 0.008));
  const minColumnPixels = Math.max(2, Math.round(height * 0.008));
  let left = width, right = -1, top = height, bottom = -1;

  for (let x = 0; x < width; x += 1) {
    if (columnCounts[x] >= minColumnPixels) {
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  for (let y = 0; y < height; y += 1) {
    if (rowCounts[y] >= minRowPixels) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  if (right < left || bottom < top) return null;
  return {
    left: left / width,
    top: top / height,
    right: (right + 1) / width,
    bottom: (bottom + 1) / height,
  };
}

function expandBounds(bounds, margin) {
  if (!bounds) return null;
  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  return {
    left: clamp(bounds.left - width * margin, 0, 1),
    top: clamp(bounds.top - height * margin, 0, 1),
    right: clamp(bounds.right + width * margin, 0, 1),
    bottom: clamp(bounds.bottom + height * margin, 0, 1),
  };
}

/**
 * Analyze already-downsampled RGBA pixels. Intended for tests and browser canvas data.
 */
export function analyzeProductImagePixels({ width, height, data } = {}) {
  const imageWidth = Number(width);
  const imageHeight = Number(height);
  if (!Number.isInteger(imageWidth) || !Number.isInteger(imageHeight) ||
      imageWidth < 8 || imageHeight < 8 ||
      !data || data.length !== imageWidth * imageHeight * 4) {
    throw new TypeError("Se necesitan píxeles RGBA válidos para analizar la fotografía.");
  }

  const band = Math.max(1, Math.round(Math.min(imageWidth, imageHeight) *
    PRODUCT_IMAGE_FRAMING.edgeBandRatio));
  const edgeSamples = collectEdgeSamples(imageWidth, imageHeight, data, band);
  const transparentRatio = edgeSamples.filter(pixel => pixel[3] <= 24).length /
    Math.max(1, edgeSamples.length);

  let backgroundType = "complex";
  let edgeUniformity = 0;
  let backgroundColor = null;
  let detectedBounds = null;

  if (transparentRatio >= PRODUCT_IMAGE_FRAMING.transparentEdgeThreshold) {
    backgroundType = "transparent";
    detectedBounds = findForegroundBounds(imageWidth, imageHeight, data, null, true);
  } else {
    const opaqueEdges = edgeSamples.filter(pixel => pixel[3] > 24);
    backgroundColor = [0, 1, 2].map(channel =>
      median(opaqueEdges.map(pixel => pixel[channel]))
    );
    edgeUniformity = opaqueEdges.filter(pixel =>
      colorDistance(pixel, backgroundColor) <= PRODUCT_IMAGE_FRAMING.edgeColorTolerance
    ).length / Math.max(1, opaqueEdges.length);

    const chroma = Math.max(...backgroundColor) - Math.min(...backgroundColor);
    const backgroundLuminance = luminance(backgroundColor);
    const isNeutral = chroma <= PRODUCT_IMAGE_FRAMING.lightBackgroundChroma;
    const isLightNeutral = backgroundLuminance >= PRODUCT_IMAGE_FRAMING.lightBackgroundLuminance;
    // Medium/dark grey photo backdrops are common in real product photography.
    // Only accept them when the edge is still clean and neutral; textured or
    // coloured backgrounds continue to use the safe full-image fallback.
    const isMidToneNeutral = backgroundLuminance >= 55 &&
      backgroundLuminance < PRODUCT_IMAGE_FRAMING.lightBackgroundLuminance;

    if (isNeutral && edgeUniformity >= PRODUCT_IMAGE_FRAMING.edgeUniformityThreshold &&
        (isLightNeutral || isMidToneNeutral)) {
      backgroundType = isLightNeutral ? "uniform-light" : "uniform-neutral";
      detectedBounds = findForegroundBounds(imageWidth, imageHeight, data, backgroundColor, false);
    }
  }

  const bounds = expandBounds(detectedBounds, 0.045);
  const boundsWidth = bounds ? bounds.right - bounds.left : 1;
  const boundsHeight = bounds ? bounds.bottom - bounds.top : 1;
  const meaningfulWhitespace = boundsWidth <= 0.94 || boundsHeight <= 0.94;
  const canAutoFrame = Boolean(bounds && meaningfulWhitespace &&
    (backgroundType === "transparent" || backgroundType === "uniform-light" ||
      backgroundType === "uniform-neutral"));

  return Object.freeze({
    backgroundType,
    edgeUniformity: Number(edgeUniformity.toFixed(3)),
    backgroundColor: backgroundColor?.map(value => Math.round(value)) || null,
    contentBounds: bounds,
    canAutoFrame,
    strategy: canAutoFrame ? "subject" : "contain",
    reason: canAutoFrame
      ? (backgroundType === "transparent" ? "transparent-subject-bounds"
        : backgroundType === "uniform-neutral" ? "uniform-neutral-subject-bounds"
          : "uniform-light-subject-bounds")
      : (backgroundType === "complex" ? "background-not-uniform-or-neutral" : "subject-already-fills-frame"),
    sampleWidth: imageWidth,
    sampleHeight: imageHeight,
  });
}

/**
 * Decode and inspect an image/File in browsers. Failure is deliberately safe:
 * callers receive contain rather than an aggressive or guessed crop.
 */
export async function analyzeProductImage(source, {
  createBitmap = globalThis.createImageBitmap,
  canvasFactory = (width, height) => {
    if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  },
} = {}) {
  if (!source || typeof createBitmap !== "function") {
    return { backgroundType: "unknown", contentBounds: null, canAutoFrame: false,
      strategy: "contain", reason: "image-analysis-unavailable" };
  }

  let bitmap;
  try {
    bitmap = await createBitmap(source, { imageOrientation: "from-image" });
    const sourceWidth = Number(bitmap?.width);
    const sourceHeight = Number(bitmap?.height);
    if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) ||
        sourceWidth < 1 || sourceHeight < 1) {
      throw new TypeError("No se pudieron leer las dimensiones de la fotografía.");
    }

    const scale = Math.min(1, PRODUCT_IMAGE_FRAMING.sampleMaxDimension /
      Math.max(sourceWidth, sourceHeight));
    const sampleWidth = Math.max(8, Math.round(sourceWidth * scale));
    const sampleHeight = Math.max(8, Math.round(sourceHeight * scale));
    const canvas = canvasFactory(sampleWidth, sampleHeight);
    const context = canvas?.getContext?.("2d", { alpha: true, willReadFrequently: true });
    if (!context) {
      return { backgroundType: "unknown", contentBounds: null, canAutoFrame: false,
        strategy: "contain", reason: "canvas-unavailable",
        sourceWidth, sourceHeight };
    }

    context.drawImage(bitmap, 0, 0, sampleWidth, sampleHeight);
    const pixels = context.getImageData(0, 0, sampleWidth, sampleHeight);
    const analysis = analyzeProductImagePixels({
      width: sampleWidth, height: sampleHeight, data: pixels.data,
    });
    return { ...analysis, sourceWidth, sourceHeight };
  } catch {
    return { backgroundType: "unknown", contentBounds: null, canAutoFrame: false,
      strategy: "contain", reason: "image-analysis-failed" };
  } finally {
    try { bitmap?.close?.(); } catch { /* Best-effort bitmap cleanup. */ }
  }
}

/**
 * Calculate an object-fit style that enlarges detected content without cropping
 * the detected subject. It caps zoom to protect low-resolution product photos.
 */
export function calculateProductImageFrame({
  analysis,
  sourceWidth,
  sourceHeight,
  frameAspectRatio = 1,
  safeMargin = PRODUCT_IMAGE_FRAMING.safeMargin,
  maxZoom = PRODUCT_IMAGE_FRAMING.maxZoom,
} = {}) {
  const width = Number(sourceWidth);
  const height = Number(sourceHeight);
  const aspect = Number(frameAspectRatio);
  const bounds = analysis?.contentBounds;

  if (!analysis?.canAutoFrame || !bounds || !Number.isFinite(width) ||
      !Number.isFinite(height) || width < 1 || height < 1 ||
      !Number.isFinite(aspect) || aspect <= 0 ||
      Math.min(width, height) < PRODUCT_IMAGE_FRAMING.minimumSourceDimension) {
    return Object.freeze({ mode: "contain", zoom: 1, widthPercent: 100,
      heightPercent: 100, leftPercent: 0, topPercent: 0,
      reason: Math.min(width || 0, height || 0) < PRODUCT_IMAGE_FRAMING.minimumSourceDimension
        ? "source-resolution-too-low" : (analysis?.reason || "safe-contain-fallback") });
  }

  const sourceAspect = width / height;
  const baseWidth = sourceAspect >= aspect ? 1 : sourceAspect / aspect;
  const baseHeight = sourceAspect >= aspect ? aspect / sourceAspect : 1;
  const contentWidth = (bounds.right - bounds.left) * baseWidth;
  const contentHeight = (bounds.bottom - bounds.top) * baseHeight;
  const margin = clamp(Number(safeMargin) || 0.08, 0.03, 0.18);
  const zoomLimit = Math.min(
    (1 - 2 * margin) / Math.max(0.001, contentWidth),
    (1 - 2 * margin) / Math.max(0.001, contentHeight),
    Number(maxZoom) > 1 ? Number(maxZoom) : 1,
  );
  const zoom = Math.max(1, zoomLimit);
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  const imageOffsetX = (1 - baseWidth) / 2;
  const imageOffsetY = (1 - baseHeight) / 2;
  const leftPercent = 50 - zoom * (imageOffsetX + centerX * baseWidth) * 100;
  const topPercent = 50 - zoom * (imageOffsetY + centerY * baseHeight) * 100;

  return Object.freeze({
    mode: zoom > 1.02 ? "subject" : "contain",
    zoom: Number(zoom.toFixed(3)),
    widthPercent: Number((zoom * 100).toFixed(2)),
    heightPercent: Number((zoom * 100).toFixed(2)),
    leftPercent: Number(leftPercent.toFixed(2)),
    topPercent: Number(topPercent.toFixed(2)),
    reason: zoom > 1.02 ? "safe-subject-fill" : "subject-already-near-frame",
  });
}
