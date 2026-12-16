/**
 * High-quality client-side optimization for product photos before upload to R2.
 *
 * - Keeps the entire image and its aspect ratio.
 * - Caps the longest side at 2200 px (enough for detailed product views).
 * - Uses WebP quality 0.90, including WebP alpha for transparent PNG assets.
 * - Keeps the source file when conversion is unavailable or would increase size.
 * - Never re-encodes a small, already web-ready asset.
 */
export const PRODUCT_IMAGE_OPTIMIZATION = Object.freeze({
  maxInputBytes: 12 * 1024 * 1024,
  maxUploadBytes: 5 * 1024 * 1024,
  maxDimension: 2200,
  webpQuality: 0.90,
  oversizeQualities: Object.freeze([0.90, 0.84, 0.78, 0.72, 0.66]),
  oversizeDimensions: Object.freeze([2200, 2000, 1800, 1600]),
  skipWhenUnderBytes: 350 * 1024,
  acceptedTypes: Object.freeze(["image/jpeg", "image/png", "image/webp", "image/avif"]),
});

function makeCanvas(width, height) {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise(resolve => {
    if (!canvas || typeof canvas.toBlob !== "function") {
      resolve(null);
      return;
    }
    try {
      canvas.toBlob(blob => resolve(blob || null), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function withWebpExtension(name) {
  const safeName = String(name || "producto").replace(/\.[^.]+$/u, "");
  return safeName + ".webp";
}

export async function optimizeProductImage(file, {
  createBitmap = globalThis.createImageBitmap,
  canvasFactory = makeCanvas,
  FileConstructor = globalThis.File,
} = {}) {
  if (!file || typeof file !== "object" || typeof file.type !== "string" ||
      !PRODUCT_IMAGE_OPTIMIZATION.acceptedTypes.includes(file.type)) {
    throw new TypeError("Usá una fotografía JPG, PNG, WebP o AVIF.");
  }
  if (!Number.isFinite(file.size) || file.size < 1 ||
      file.size > PRODUCT_IMAGE_OPTIMIZATION.maxInputBytes) {
    throw new RangeError("Cada fotografía debe pesar como máximo 12 MB antes de optimizar.");
  }
  if (typeof createBitmap !== "function") {
    return {
      file, optimized: false, reason: "image-decoder-unavailable",
      width: null, height: null, sourceSize: file.size, outputSize: file.size,
    };
  }

  let bitmap;
  try {
    bitmap = await createBitmap(file, { imageOrientation: "from-image" });
    const sourceWidth = Number(bitmap?.width);
    const sourceHeight = Number(bitmap?.height);
    if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) ||
        sourceWidth < 1 || sourceHeight < 1) {
      throw new TypeError("No se pudieron leer las dimensiones de la fotografía.");
    }

    const scale = Math.min(
      1,
      PRODUCT_IMAGE_OPTIMIZATION.maxDimension / Math.max(sourceWidth, sourceHeight),
    );
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const alreadySmall = scale === 1 &&
      file.size <= PRODUCT_IMAGE_OPTIMIZATION.skipWhenUnderBytes &&
      (file.type === "image/webp" || file.type === "image/avif");

    if (alreadySmall) {
      return {
        file, optimized: false, reason: "already-optimized",
        width: sourceWidth, height: sourceHeight,
        sourceSize: file.size, outputSize: file.size,
      };
    }
    if (typeof FileConstructor !== "function") {
      return {
        file, optimized: false, reason: "file-constructor-unavailable",
        width: sourceWidth, height: sourceHeight,
        sourceSize: file.size, outputSize: file.size,
      };
    }

    if (typeof FileConstructor !== "function") {
      if (file.size > PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes) {
        throw new RangeError("El navegador no puede preparar esta fotografía para dejarla en 5 MB o menos.");
      }
      return {
        file, optimized: false, reason: "file-constructor-unavailable",
        width: sourceWidth, height: sourceHeight,
        sourceSize: file.size, outputSize: file.size,
      };
    }

    const isOversize = file.size > PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes;
    const dimensions = isOversize
      ? PRODUCT_IMAGE_OPTIMIZATION.oversizeDimensions
      : [Math.max(width, height)];
    let bestResult = null;
    let encoderAvailable = false;

    for (const dimension of dimensions) {
      const dimensionScale = Math.min(1, dimension / Math.max(sourceWidth, sourceHeight));
      const outputWidth = Math.max(1, Math.round(sourceWidth * dimensionScale));
      const outputHeight = Math.max(1, Math.round(sourceHeight * dimensionScale));
      const canvas = canvasFactory(outputWidth, outputHeight);
      const context = canvas?.getContext?.("2d", { alpha: true });
      if (!context) {
        if (!isOversize) {
          return {
            file, optimized: false, reason: "canvas-unavailable",
            width: sourceWidth, height: sourceHeight,
            sourceSize: file.size, outputSize: file.size,
          };
        }
        continue;
      }
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);

      const qualities = isOversize
        ? PRODUCT_IMAGE_OPTIMIZATION.oversizeQualities
        : [PRODUCT_IMAGE_OPTIMIZATION.webpQuality];
      for (const quality of qualities) {
        const blob = await canvasToBlob(canvas, "image/webp", quality);
        if (!blob || blob.type !== "image/webp" || blob.size < 1) continue;
        encoderAvailable = true;
        if (blob.size >= file.size) continue;
        const optimizedFile = new FileConstructor(
          [blob],
          withWebpExtension(file.name),
          { type: "image/webp", lastModified: Number(file.lastModified) || Date.now() },
        );
        const result = {
          file: optimizedFile, optimized: true,
          reason: optimizedFile.size <= PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes
            ? (isOversize ? "webp-fits-upload-limit" : "webp-high-quality")
            : "webp-no-upload-fit",
          width: outputWidth, height: outputHeight,
          sourceSize: file.size, outputSize: optimizedFile.size, quality,
        };
        if (!bestResult || optimizedFile.size < bestResult.outputSize) bestResult = result;
        if (!isOversize) {
          return result;
        }
        if (optimizedFile.size <= PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes) return result;
      }
    }

    if (bestResult && bestResult.outputSize <= PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes) return bestResult;
    if (isOversize) {
      throw new RangeError(
        encoderAvailable
          ? "La fotografía sigue superando 5 MB después de optimizarla. Usá una imagen más pequeña."
          : "Este navegador no pudo comprimir la fotografía. Usá una imagen de 5 MB o menos.",
      );
    }
    return {
      file, optimized: false,
      reason: encoderAvailable ? "no-size-benefit" : "webp-encoder-unavailable",
      width: sourceWidth, height: sourceHeight,
      sourceSize: file.size, outputSize: file.size,
    };
  } catch (error) {
    if ((error instanceof TypeError && /JPG, PNG, WebP o AVIF|dimensiones/u.test(error.message)) ||
        (error instanceof RangeError && file.size > PRODUCT_IMAGE_OPTIMIZATION.maxUploadBytes)) throw error;
    return {
      file, optimized: false, reason: "optimization-failed",
      width: null, height: null, sourceSize: file.size, outputSize: file.size,
    };
  } finally {
    try { bitmap?.close?.(); } catch { /* Bitmap cleanup is best-effort. */ }
  }
}
