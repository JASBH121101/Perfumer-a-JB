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

/**
 * Conservative fallback for a single centered product on a smooth, colored
 * studio gradient. It compares each row with its own background median, then
 * accepts only one dominant, compact, centered component. Textured backgrounds,
 * broad scenery, multiple objects and ambiguous masks remain in contain mode.
 */
function findCenteredContrastBounds(width, height, data) {
  if (width < 32 || height < 48) return null;
  const total = width * height;
  const leftStart = Math.max(1, Math.floor(width * 0.06));
  const leftEnd = Math.max(leftStart + 1, Math.floor(width * 0.22));
  const rightStart = Math.min(width - 2, Math.floor(width * 0.78));
  const rightEnd = Math.min(width - 1, Math.ceil(width * 0.94));
  const background = new Float32Array(height * 3);
  const rowNoise = [];

  for (let y = 0; y < height; y += 1) {
    const channels = [[], [], []];
    let noiseSum = 0, noiseCount = 0;
    for (let x = leftStart; x < leftEnd; x += 1) {
      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) channels[channel].push(data[offset + channel]);
      noiseSum += data[offset] ** 2 + data[offset + 1] ** 2 + data[offset + 2] ** 2;
      noiseCount += 3;
    }
    for (let x = rightStart; x < rightEnd; x += 1) {
      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) channels[channel].push(data[offset + channel]);
      noiseSum += data[offset] ** 2 + data[offset + 1] ** 2 + data[offset + 2] ** 2;
      noiseCount += 3;
    }
    const sideMeans = channels.map(values => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length));
    let variance = 0;
    for (const values of channels) {
      const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
      variance += values.reduce((sum, value) => sum + (value - mean) ** 2, 0);
    }
    rowNoise.push(Math.sqrt(variance / Math.max(1, noiseCount)));
    // The full-row median is robust while the centered product occupies less
    // than half the image width and follows smooth radial/linear studio light.
    const rowSamples = [[], [], []];
    const sampleStart = Math.max(0, Math.floor(width * 0.035));
    const sampleEnd = Math.min(width, Math.ceil(width * 0.965));
    for (let x = sampleStart; x < sampleEnd; x += 1) {
      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) rowSamples[channel].push(data[offset + channel]);
    }
    for (let channel = 0; channel < 3; channel += 1) {
      background[y * 3 + channel] = median(rowSamples[channel]);
    }
  }

  if (median(rowNoise) > 16.5) return null;

  const mask = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const xMin = Math.floor(width * 0.12);
  const xMax = Math.ceil(width * 0.88);
  const threshold = 54;
  for (let y = 0; y < height; y += 1) {
    const base = y * width;
    const bg = [background[y * 3], background[y * 3 + 1], background[y * 3 + 2]];
    for (let x = xMin; x < xMax; x += 1) {
      const offset = (base + x) * 4;
      if (data[offset + 3] > 24 &&
          colorDistance([data[offset], data[offset + 1], data[offset + 2]], bg) >= threshold) {
        mask[base + x] = 1;
      }
    }
  }

  const components = [];
  for (let seed = 0; seed < total; seed += 1) {
    if (!mask[seed] || visited[seed]) continue;
    let head = 0, tail = 0;
    queue[tail++] = seed;
    visited[seed] = 1;
    let left = width, right = -1, top = height, bottom = -1;
    let sumX = 0, sumY = 0;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      sumX += x; sumY += y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const nextY = y + dy;
        if (nextY < 0 || nextY >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nextX = x + dx;
          if (nextX < xMin || nextX >= xMax) continue;
          const next = nextY * width + nextX;
          if (mask[next] && !visited[next]) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }
    if (tail < total * 0.035) continue;
    const boxWidth = right - left + 1;
    const boxHeight = bottom - top + 1;
    const widthRatio = boxWidth / width;
    const heightRatio = boxHeight / height;
    const centerX = sumX / tail / width;
    const centerY = sumY / tail / height;
    const fillRatio = tail / (boxWidth * boxHeight);
    components.push({ area: tail, left, right, top, bottom, widthRatio, heightRatio,
      centerX, centerY, fillRatio });
  }

  const candidates = components.filter(component =>
    component.widthRatio >= 0.18 && component.widthRatio <= 0.68 &&
    component.heightRatio >= 0.55 && component.heightRatio <= 0.95 &&
    component.centerX >= 0.38 && component.centerX <= 0.62 &&
    component.centerY >= 0.22 && component.centerY <= 0.78 &&
    component.fillRatio >= 0.30
  ).sort((a, b) => b.area - a.area);
  if (candidates.length !== 1) return null;
  const subject = candidates[0];
  // A second substantial component often means the mask has captured scenery,
  // a second product or a disconnected background panel. Fail closed.
  if (components.some(component => component !== subject && component.area >= subject.area * 0.20)) return null;

  return {
    left: Math.max(0, (subject.left - 0.5) / width),
    top: Math.max(0, (subject.top - 0.5) / height),
    right: Math.min(1, (subject.right + 1.5) / width),
    bottom: Math.min(1, (subject.bottom + 1.5) / height),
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
  const centeredContrastBounds = !canAutoFrame && backgroundType === "complex"
    ? findCenteredContrastBounds(imageWidth, imageHeight, data)
    : null;
  const useCenteredContrast = Boolean(centeredContrastBounds);

  return Object.freeze({
    backgroundType: useCenteredContrast ? "complex-centered-subject" : backgroundType,
    edgeUniformity: Number(edgeUniformity.toFixed(3)),
    backgroundColor: backgroundColor?.map(value => Math.round(value)) || null,
    contentBounds: useCenteredContrast ? centeredContrastBounds : bounds,
    canAutoFrame: canAutoFrame || useCenteredContrast,
    strategy: canAutoFrame || useCenteredContrast ? "subject" : "contain",
    reason: useCenteredContrast ? "centered-subject-contrast"
      : canAutoFrame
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
