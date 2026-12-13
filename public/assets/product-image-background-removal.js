/**
 * Conservative, local-only background removal for product photos.
 *
 * This is not an AI segmentation model. It only proposes a cutout when the
 * image has a bright, nearly uniform background connected to its outer edge.
 * The Admin requires explicit preview/acceptance before uploading this variant.
 */
export const PRODUCT_BACKGROUND_REMOVAL = Object.freeze({
  maxDimension: 2400,
  maxPixels: 5_000_000,
  maxInputBytes: 5 * 1024 * 1024,
  maxOutputBytes: 5 * 1024 * 1024,
  backgroundTolerance: 52,
  edgeFeatherTolerance: 82,
  minimumPerimeterMatch: 0.9,
  maximumPerimeterSpread: 42,
  minimumBackgroundCoverage: 0.08,
  maximumBackgroundCoverage: 0.88,
});

function rgbDistance(data, offset, color) {
  const red = data[offset] - color[0];
  const green = data[offset + 1] - color[1];
  const blue = data[offset + 2] - color[2];
  return Math.sqrt(red * red + green * green + blue * blue);
}

function isBrightPixel(data, offset) {
  return (data[offset] * 0.2126 + data[offset + 1] * 0.7152 + data[offset + 2] * 0.0722) >= 190;
}

export function analyzeLightBackground(imageData, width, height) {
  const data = imageData?.data;
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 3 || height < 3 || data.length !== width * height * 4) {
    return { eligible: false, reason: "invalid-image-data" };
  }

  const stride = Math.max(1, Math.floor(Math.min(width, height) / 240));
  const samples = [];
  for (let x = 0; x < width; x += stride) {
    samples.push(x * 4);
    samples.push(((height - 1) * width + x) * 4);
  }
  for (let y = stride; y < height - 1; y += stride) {
    samples.push((y * width) * 4);
    samples.push((y * width + width - 1) * 4);
  }

  const mean = [0, 0, 0];
  for (const offset of samples) {
    mean[0] += data[offset];
    mean[1] += data[offset + 1];
    mean[2] += data[offset + 2];
  }
  for (let channel = 0; channel < 3; channel += 1) mean[channel] /= samples.length;

  const spread = Math.max(...mean) - Math.min(...mean);
  const averageBrightness = mean[0] * 0.2126 + mean[1] * 0.7152 + mean[2] * 0.0722;
  let matching = 0;
  let variance = 0;
  for (const offset of samples) {
    const distance = rgbDistance(data, offset, mean);
    if (distance <= PRODUCT_BACKGROUND_REMOVAL.backgroundTolerance) matching += 1;
    variance += distance * distance;
  }
  const uniformity = samples.length ? matching / samples.length : 0;
  const standardDeviation = Math.sqrt(variance / Math.max(1, samples.length));

  if (averageBrightness < 216 || spread > PRODUCT_BACKGROUND_REMOVAL.maximumPerimeterSpread ||
      standardDeviation > 24 || uniformity < PRODUCT_BACKGROUND_REMOVAL.minimumPerimeterMatch) {
    return {
      eligible: false, reason: "background-not-uniform-light",
      backgroundColor: mean.map(Math.round), uniformity, standardDeviation,
    };
  }
  return {
    eligible: true, reason: "uniform-light-background",
    backgroundColor: mean.map(Math.round), uniformity, standardDeviation,
  };
}

export function buildConnectedBackgroundMask(imageData, width, height, backgroundColor, tolerance = PRODUCT_BACKGROUND_REMOVAL.backgroundTolerance) {
  const data = imageData?.data;
  if (!data || data.length !== width * height * 4 ||
      !Array.isArray(backgroundColor) || backgroundColor.length !== 3) {
    throw new TypeError("A valid RGBA image and RGB background color are required");
  }
  const length = width * height;
  const mask = new Uint8Array(length);
  const queue = new Int32Array(length);
  let head = 0;
  let tail = 0;

  const enqueue = index => {
    if (mask[index]) return;
    const offset = index * 4;
    if (!isBrightPixel(data, offset) || rgbDistance(data, offset, backgroundColor) > tolerance) return;
    mask[index] = 1;
    queue[tail++] = index;
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = Math.floor(index / width);
    for (let dy = -1; dy <= 1; dy += 1) {
      const nextY = y + dy;
      if (nextY < 0 || nextY >= height) continue;
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nextX = x + dx;
        if (nextX < 0 || nextX >= width) continue;
        enqueue(nextY * width + nextX);
      }
    }
  }
  return { mask, coverage: tail / Math.max(1, length) };
}

export function analyzeExistingProductTransparency(imageData, width, height) {
  const data = imageData?.data;
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 3 || height < 3 || data.length !== width * height * 4) {
    return { transparent: false, reason: "invalid-image-data", transparentRatio: 0, opaqueRatio: 0 };
  }
  let transparentPixels = 0;
  let opaquePixels = 0;
  const pixelCount = width * height;
  for (let index = 0; index < pixelCount; index += 1) {
    const alpha = data[index * 4 + 3];
    if (alpha <= 12) transparentPixels += 1;
    else if (alpha >= 220) opaquePixels += 1;
  }
  const transparentRatio = transparentPixels / Math.max(1, pixelCount);
  const opaqueRatio = opaquePixels / Math.max(1, pixelCount);
  return {
    transparent: transparentRatio >= 0.01 && opaqueRatio >= 0.03,
    reason: transparentRatio >= 0.01 && opaqueRatio >= 0.03 ? "already-transparent" : "opaque-or-empty",
    transparentRatio,
    opaqueRatio,
  };
}

function toBlob(canvas, type, quality) {
  return new Promise(resolve => {
    try {
      canvas.toBlob(blob => resolve(blob || null), type, quality);
    } catch {
      resolve(null);
    }
  });
}

function withImageExtension(name, extension) {
  return String(name || "producto").replace(/\.[^.]+$/u, "") + "-sin-fondo." + extension;
}

async function exportTransparentCanvas(canvas) {
  const png = await toBlob(canvas, "image/png");
  if (png && png.type === "image/png" && png.size > 0 &&
      png.size <= PRODUCT_BACKGROUND_REMOVAL.maxOutputBytes) {
    return { blob: png, extension: "png" };
  }

  // PNG is lossless and preferred. A high-quality WebP fallback keeps the
  // existing 5 MiB storage contract when a photograph's PNG would be too large.
  for (const quality of [0.98, 0.95]) {
    const webp = await toBlob(canvas, "image/webp", quality);
    if (webp && webp.type === "image/webp" && webp.size > 0 &&
        webp.size <= PRODUCT_BACKGROUND_REMOVAL.maxOutputBytes) {
      return { blob: webp, extension: "webp", quality };
    }
  }
  return null;
}

export async function removeProductImageBackground(file, {
  createBitmap = globalThis.createImageBitmap,
  canvasFactory = (width, height) => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  },
  FileConstructor = globalThis.File,
} = {}) {
  if (!file || typeof file !== "object" || !/^image\/(?:jpeg|png|webp|avif)$/u.test(String(file.type || "")) ||
      !Number.isFinite(file.size) || file.size < 1 || file.size > PRODUCT_BACKGROUND_REMOVAL.maxInputBytes) {
    return { eligible: false, reason: "unsupported-image" };
  }
  if (typeof createBitmap !== "function" || typeof FileConstructor !== "function") {
    return { eligible: false, reason: "image-processing-unavailable" };
  }

  let bitmap;
  try {
    bitmap = await createBitmap(file, { imageOrientation: "from-image" });
    const sourceWidth = Number(bitmap?.width);
    const sourceHeight = Number(bitmap?.height);
    if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth < 3 || sourceHeight < 3) {
      return { eligible: false, reason: "invalid-image-dimensions" };
    }

    // Keep camera/source dimensions intact for normal product photos. Only
    // reduce unusually large images to stay within mobile canvas memory bounds.
    const dimensionScale = PRODUCT_BACKGROUND_REMOVAL.maxDimension / Math.max(sourceWidth, sourceHeight);
    const pixelScale = Math.sqrt(PRODUCT_BACKGROUND_REMOVAL.maxPixels / (sourceWidth * sourceHeight));
    const scale = Math.min(1, dimensionScale, pixelScale);
    const width = Math.max(3, Math.round(sourceWidth * scale));
    const height = Math.max(3, Math.round(sourceHeight * scale));
    const canvas = canvasFactory(width, height);
    const context = canvas?.getContext?.("2d", { alpha: true, willReadFrequently: true });
    if (!context || typeof context.getImageData !== "function" || typeof context.putImageData !== "function") {
      return { eligible: false, reason: "canvas-unavailable" };
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    const transparency = analyzeExistingProductTransparency(imageData, width, height);
    if (transparency.transparent) {
      return {
        eligible: true, reason: "already-transparent", file,
        width: sourceWidth, height: sourceHeight, processedWidth: width, processedHeight: height,
        sourceWidth, sourceHeight, scaled: width !== sourceWidth || height !== sourceHeight,
        coverage: transparency.transparentRatio, sourceSize: file.size, outputSize: file.size,
      };
    }
    const analysis = analyzeLightBackground(imageData, width, height);
    if (!analysis.eligible) return analysis;

    const { mask, coverage } = buildConnectedBackgroundMask(imageData, width, height, analysis.backgroundColor);
    if (coverage < PRODUCT_BACKGROUND_REMOVAL.minimumBackgroundCoverage ||
        coverage > PRODUCT_BACKGROUND_REMOVAL.maximumBackgroundCoverage) {
      return { eligible: false, reason: "background-coverage-out-of-range", coverage, ...analysis };
    }

    const pixels = imageData.data;
    for (let index = 0; index < mask.length; index += 1) {
      if (mask[index]) pixels[index * 4 + 3] = 0;
    }
    // Feather only the immediate foreground edge that touches the removed area.
    // Interior white labels/glass remain untouched unless connected to the border.
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const index = y * width + x;
        if (mask[index]) continue;
        const offset = index * 4;
        let touchesBackground = false;
        for (let dy = -1; dy <= 1 && !touchesBackground; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if ((dx || dy) && mask[(y + dy) * width + x + dx]) {
              touchesBackground = true;
              break;
            }
          }
        }
        if (!touchesBackground) continue;
        const distance = rgbDistance(pixels, offset, analysis.backgroundColor);
        if (distance < PRODUCT_BACKGROUND_REMOVAL.edgeFeatherTolerance) {
          const alpha = Math.max(24, Math.min(255, Math.round(
            255 * (distance - PRODUCT_BACKGROUND_REMOVAL.backgroundTolerance) /
            (PRODUCT_BACKGROUND_REMOVAL.edgeFeatherTolerance - PRODUCT_BACKGROUND_REMOVAL.backgroundTolerance),
          )));
          pixels[offset + 3] = Math.min(pixels[offset + 3], alpha);
        }
      }
    }

    context.putImageData(imageData, 0, 0);
    const exported = await exportTransparentCanvas(canvas);
    if (!exported) {
      return { eligible: false, reason: "transparent-export-unavailable", coverage, ...analysis };
    }
    const output = new FileConstructor([exported.blob], withImageExtension(file.name, exported.extension), {
      type: exported.blob.type, lastModified: Number(file.lastModified) || Date.now(),
    });
    return {
      eligible: true, reason: "transparent-preview-ready", file: output,
      width, height, sourceWidth, sourceHeight,
      scaled: width !== sourceWidth || height !== sourceHeight,
      coverage, uniformity: analysis.uniformity,
      outputFormat: exported.extension, outputQuality: exported.quality || null,
      sourceSize: file.size, outputSize: output.size,
    };
  } catch {
    return { eligible: false, reason: "background-removal-failed" };
  } finally {
    try { bitmap?.close?.(); } catch { /* best-effort bitmap cleanup */ }
  }
}
