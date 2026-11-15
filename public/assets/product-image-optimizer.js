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
  maxInputBytes: 5 * 1024 * 1024,
  maxDimension: 2200,
  webpQuality: 0.90,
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
  const safeName = String(name || "producto").replace(/\\.[^.]+$/u, "");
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
    throw new RangeError("Cada fotografía debe pesar como máximo 5 MB.");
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

    const canvas = canvasFactory(width, height);
    const context = canvas?.getContext?.("2d", { alpha: true });
    if (!context) {
      return {
        file, optimized: false, reason: "canvas-unavailable",
        width: sourceWidth, height: sourceHeight,
        sourceSize: file.size, outputSize: file.size,
      };
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await canvasToBlob(canvas, "image/webp", PRODUCT_IMAGE_OPTIMIZATION.webpQuality);
    if (!blob || blob.type !== "image/webp" || blob.size < 1 || blob.size >= file.size) {
      return {
        file, optimized: false, reason: blob?.type !== "image/webp" ? "webp-encoder-unavailable" : "no-size-benefit",
        width: sourceWidth, height: sourceHeight,
        sourceSize: file.size, outputSize: file.size,
      };
    }

    const optimizedFile = new FileConstructor(
      [blob],
      withWebpExtension(file.name),
      { type: "image/webp", lastModified: Number(file.lastModified) || Date.now() },
    );
    return {
      file: optimizedFile, optimized: true, reason: "webp-high-quality",
      width, height, sourceSize: file.size, outputSize: optimizedFile.size,
    };
  } catch (error) {
    if (error instanceof TypeError && /JPG, PNG, WebP o AVIF|dimensiones/u.test(error.message)) throw error;
    return {
      file, optimized: false, reason: "optimization-failed",
      width: null, height: null, sourceSize: file.size, outputSize: file.size,
    };
  } finally {
    try { bitmap?.close?.(); } catch { /* Bitmap cleanup is best-effort. */ }
  }
}
