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
  // White and warm-cream studio backdrops can coexist in one product photo.
  // A tighter matte distance prevents pale yellow glass and cream caps from
  // being absorbed into the background flood fill.
  backgroundTolerance: 32,
  // Four-neighbour flood fill avoids diagonal leaks through fine reflective
  // structures such as crown filigree and bright glass edges.
  // Refine up to two pixels from the matte. The second ring uses stricter
  // color-direction and opacity checks so only genuine matte mixtures change.
  edgeMatteRadius: 2,
  edgeMatteSecondaryMinimumCosine: 0.84,
  edgeMatteSecondaryMaximumAlpha: 0.92,
  edgeMatteMinimumReferenceContrastRatio: 1.25,
  edgeMatteReferenceRadius: 4,
  edgeMatteMinimumForegroundDistance: 72,
  edgeMatteMinimumCosine: 0.72,
  minimumPerimeterMatch: 0.9,
  maximumPerimeterSpread: 42,
  minimumBackgroundCoverage: 0.08,
  // Tall catalog photos often contain generous white/cream negative space.
  // Keep at least 8% of the frame as foreground, then validate its geometry.
  maximumBackgroundCoverage: 0.92,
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
    // Do not use diagonal connectivity here. A bright reflection in an
    // ornate cap can touch the outside matte diagonally while remaining
    // separated from it by real foreground pixels on all four sides.
    const neighbours = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neighbours) {
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      enqueue(ny * width + nx);
    }
  }
  return { mask, coverage: tail / Math.max(1, length) };
}


/**
 * Checks that the foreground left after background removal is one coherent
 * interior subject. A light cap or reflective detail can be connected to a
 * white matte and partially erased; the resulting detached fragments are not
 * safe to composite into a studio image.
 *
 * This is intentionally conservative: multiple substantial foreground
 * components are rejected and the original photo remains usable.
 */
export function analyzeForegroundComponents(imageData, width, height, backgroundMask, {
  minimumComponentPixels,
} = {}) {
  const data = imageData?.data;
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 3 || height < 3 || data.length !== width * height * 4 ||
      !(backgroundMask instanceof Uint8Array) || backgroundMask.length !== width * height) {
    return { safe: false, reason: "invalid-image-data", componentCount: 0, componentSizes: [] };
  }

  const pixelCount = width * height;
  const minimumPixels = Number.isInteger(minimumComponentPixels) && minimumComponentPixels > 0
    ? minimumComponentPixels
    : Math.max(4, Math.ceil(pixelCount * 0.0005));
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const components = [];

  const enqueue = (index, tail) => {
    if (visited[index] || backgroundMask[index] || data[index * 4 + 3] <= 12) return tail;
    visited[index] = 1;
    queue[tail] = index;
    return tail + 1;
  };

  for (let start = 0; start < pixelCount; start += 1) {
    if (visited[start] || backgroundMask[start] || data[start * 4 + 3] <= 12) continue;
    let head = 0;
    let tail = 0;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    tail = enqueue(start, tail);
    let touchesBorder = false;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesBorder = true;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          tail = enqueue(ny * width + nx, tail);
        }
      }
    }
    if (!touchesBorder && tail >= minimumPixels) {
      components.push({
        size: tail,
        left: minX,
        top: minY,
        right: maxX,
        bottom: maxY,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
      });
    }
  }

  const ordered = [...components].sort((a, b) => b.size - a.size);
  const main = ordered[0];
  const companions = ordered.slice(1);
  const maximumAttachedGap = Math.max(3, Math.ceil(height * 0.006));
  const coherentBottleFragments = Boolean(main) &&
    companions.length > 0 &&
    companions.length <= 3 &&
    companions.every(fragment => {
      const overlapWidth = Math.max(0,
        Math.min(main.right, fragment.right) - Math.max(main.left, fragment.left) + 1);
      const horizontalOverlap = overlapWidth / Math.max(1, Math.min(main.width, fragment.width));
      const mainCenter = (main.left + main.right) / 2;
      const fragmentCenter = (fragment.left + fragment.right) / 2;
      const verticalOverlap = Math.max(0,
        Math.min(main.bottom, fragment.bottom) - Math.max(main.top, fragment.top) + 1);
      const verticalGap = fragment.bottom < main.top
        ? main.top - fragment.bottom - 1
        : fragment.top > main.bottom
          ? fragment.top - main.bottom - 1
          : verticalOverlap <= maximumAttachedGap
            ? 0 : Number.POSITIVE_INFINITY;
      return verticalGap >= 0 &&
        verticalGap <= maximumAttachedGap &&
        horizontalOverlap >= 0.72 &&
        Math.abs(fragmentCenter - mainCenter) <= main.width * 0.22 &&
        fragment.width <= main.width * 1.12 &&
        fragment.height <= main.height * 0.55 &&
        fragment.size <= main.size * 0.3;
    }) &&
    companions.reduce((total, fragment) => total + fragment.size, 0) <= main.size * 0.35;

  const componentSizes = components.map(component => component.size);
  const safe = componentSizes.length === 1 || coherentBottleFragments;
  return {
    safe,
    reason: componentSizes.length === 1
      ? "single-connected-subject"
      : coherentBottleFragments
        ? "coherent-bottle-with-attached-detail"
        : componentSizes.length > 1
          ? "foreground-fragmented" : "foreground-not-isolated",
    componentCount: componentSizes.length,
    componentSizes,
    attachedDetails: coherentBottleFragments ? companions.length : 0,
  };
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


/**
 * Removes the light-background color baked into anti-aliased edge pixels.
 * The matte is estimated from the nearest opaque product pixels in the same
 * local color direction, then the foreground RGB is reconstructed before the
 * pixel is composited over the studio background.
 */
export function refineConnectedBackgroundEdge(
  imageData,
  width,
  height,
  mask,
  backgroundColor,
  {
    edgeRadius = PRODUCT_BACKGROUND_REMOVAL.edgeMatteRadius,
    referenceRadius = PRODUCT_BACKGROUND_REMOVAL.edgeMatteReferenceRadius,
    minimumForegroundDistance = PRODUCT_BACKGROUND_REMOVAL.edgeMatteMinimumForegroundDistance,
    minimumCosine = PRODUCT_BACKGROUND_REMOVAL.edgeMatteMinimumCosine,
    secondaryMinimumCosine = PRODUCT_BACKGROUND_REMOVAL.edgeMatteSecondaryMinimumCosine,
    secondaryMaximumAlpha = PRODUCT_BACKGROUND_REMOVAL.edgeMatteSecondaryMaximumAlpha,
    minimumReferenceContrastRatio = PRODUCT_BACKGROUND_REMOVAL.edgeMatteMinimumReferenceContrastRatio,
  } = {},
) {
  const data = imageData?.data;
  if (!data || data.length !== width * height * 4 ||
      !(mask instanceof Uint8Array) || mask.length !== width * height ||
      !Array.isArray(backgroundColor) || backgroundColor.length !== 3) {
    throw new TypeError("A valid RGBA image, connected-background mask and RGB matte are required");
  }

  const source = new Uint8ClampedArray(data);
  const [br,bg,bb] = backgroundColor;
  const matte = [br,bg,bb];
  let refinedPixels = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      if (mask[index]) continue;

      let nearMaskDistance = 0;
      for (let radius = 1; radius <= edgeRadius && !nearMaskDistance; radius += 1) {
        for (let dy = -radius; dy <= radius && !nearMaskDistance; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < width && ny < height &&
                mask[ny * width + nx]) {
              nearMaskDistance = radius;
              break;
            }
          }
        }
      }
      if (!nearMaskDistance) continue;

      const offset = index * 4;
      const observed = [source[offset],source[offset + 1],source[offset + 2]];
      const vector = observed.map((value,channel) => value - matte[channel]);
      const vectorLength = Math.hypot(...vector);
      if (vectorLength < 1) continue;

      let best = null;
      const localReferenceRadius = nearMaskDistance === 1
        ? referenceRadius
        : Math.min(referenceRadius, 3);
      const requiredCosine = nearMaskDistance === 1
        ? minimumCosine
        : Math.max(minimumCosine, secondaryMinimumCosine);
      const maximumAlpha = nearMaskDistance === 1 ? 0.985 : secondaryMaximumAlpha;
      for (let radius = 1; radius <= localReferenceRadius; radius += 1) {
        for (let dy = -radius; dy <= radius; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            if (Math.max(Math.abs(dx),Math.abs(dy)) !== radius) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const referenceIndex = ny * width + nx;
            if (mask[referenceIndex]) continue;

            const referenceOffset = referenceIndex * 4;
            const foreground = [
              source[referenceOffset],
              source[referenceOffset + 1],
              source[referenceOffset + 2],
            ];
            const referenceVector = foreground.map((value,channel) => value - matte[channel]);
            const referenceLength = Math.hypot(...referenceVector);
            // A neighboring fringe pixel is not a safe foreground reference.
            // Require a clearly stronger matte-relative signal before using it
            // to recover the edge alpha, preventing one soft pixel from
            // contaminating the reconstruction of the next pixel outward.
            if (referenceLength < Math.max(minimumForegroundDistance, vectorLength * minimumReferenceContrastRatio)) continue;

            const dot = vector.reduce((sum,value,channel) => sum + value * referenceVector[channel],0);
            const cosine = dot / (vectorLength * referenceLength);
            if (cosine < requiredCosine) continue;
            const alpha = dot / (referenceLength * referenceLength);
            if (alpha <= 0.025 || alpha >= maximumAlpha) continue;

            const score = cosine - radius * 0.018;
            if (!best || score > best.score) {
              best = { foreground, alpha, score };
            }
          }
        }
        if (best && best.score > 0.94) break;
      }
      if (!best) continue;

      const alpha = Math.max(0.08,Math.min(0.98,best.alpha));
      for (let channel = 0; channel < 3; channel += 1) {
        const recovered = (observed[channel] - (1 - alpha) * matte[channel]) / alpha;
        // At very low alpha the JPEG quantization noise dominates. Use the
        // nearby opaque product color rather than amplifying that noise.
        data[offset + channel] = alpha < 0.16
          ? best.foreground[channel]
          : Math.max(0,Math.min(255,Math.round(recovered)));
      }
      data[offset + 3] = Math.round(alpha * 255);
      refinedPixels += 1;
    }
  }
  return { refinedPixels };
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

  // PNG is lossless and preferred. If the 5 MiB storage contract forces a
  // WebP fallback, start at maximum encoder quality and only step down enough
  // to fit. The previous 0.95 fallback visibly softened fine crown details.
  for (const quality of [1, 0.995, 0.99]) {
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

    const foregroundIntegrity = analyzeForegroundComponents(imageData, width, height, mask);
    if (!foregroundIntegrity.safe) {
      return {
        eligible: false,
        reason: foregroundIntegrity.reason,
        coverage,
        foregroundComponentCount: foregroundIntegrity.componentCount,
        ...analysis,
      };
    }

    const pixels = imageData.data;
    for (let index = 0; index < mask.length; index += 1) {
      if (mask[index]) pixels[index * 4 + 3] = 0;
    }
    // Decontaminate the white matte on the exterior edge before compositing.
    // This keeps real crown/glass detail intact and prevents pale pixel fringes
    // from appearing against the dark MAISON JB studio background.
    const edgeRefinement = refineConnectedBackgroundEdge(
      imageData, width, height, mask, analysis.backgroundColor,
    );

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
      edgeRefinedPixels: edgeRefinement.refinedPixels,
      outputFormat: exported.extension, outputQuality: exported.quality || null,
      sourceSize: file.size, outputSize: output.size,
    };
  } catch {
    return { eligible: false, reason: "background-removal-failed" };
  } finally {
    try { bitmap?.close?.(); } catch { /* best-effort bitmap cleanup */ }
  }
}
