/**
 * Worker-native upload boundary adapted from JB Security Guard upload-inspector.js.
 * Upstream source commit: b13034868bb50eb4cc4c024212713936406a7ce6
 *
 * This adapter bounds the complete multipart body before parsing, validates one
 * image field, and compares its declared MIME type with file-signature bytes.
 * It does not perform malware scanning or deep image decoding.
 */

export const PHOTO_UPLOAD_LIMITS = Object.freeze({
  maxFileBytes: 5 * 1024 * 1024,
  maxMultipartOverheadBytes: 64 * 1024,
  get maxRequestBytes() {
    return this.maxFileBytes + this.maxMultipartOverheadBytes;
  },
});

const MIME_EXTENSIONS = Object.freeze({
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
});

const MIME_MISMATCH_MESSAGE = "El contenido del archivo no coincide con su tipo de imagen.";
const MULTIPART_MESSAGE = "La solicitud de fotografía no tiene un formato multipart válido.";

export class PhotoUploadError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "PhotoUploadError";
    this.status = status;
    this.code = code;
  }
}

function reject(status, code, message) {
  throw new PhotoUploadError(status, code, message);
}

function matchesAscii(bytes, offset, value) {
  if (offset < 0 || offset + value.length > bytes.length) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (bytes[offset + index] !== value.charCodeAt(index)) return false;
  }
  return true;
}

function readUint32BigEndian(bytes, offset) {
  return (
    bytes[offset] * 0x1000000 +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function detectAvif(bytes) {
  if (bytes.length < 16 || !matchesAscii(bytes, 4, "ftyp")) return false;

  const size32 = readUint32BigEndian(bytes, 0);
  let boxSize;
  let majorBrandOffset;
  let compatibleBrandsOffset;

  if (size32 === 1) {
    if (bytes.length < 24 || typeof DataView.prototype.getBigUint64 !== "function") return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const extendedSize = view.getBigUint64(8, false);
    if (extendedSize > BigInt(Number.MAX_SAFE_INTEGER)) return false;
    boxSize = Number(extendedSize);
    majorBrandOffset = 16;
    compatibleBrandsOffset = 24;
  } else {
    boxSize = size32;
    majorBrandOffset = 8;
    compatibleBrandsOffset = 16;
  }

  if (boxSize < compatibleBrandsOffset || boxSize > bytes.length) return false;

  const hasAvifBrand = offset =>
    matchesAscii(bytes, offset, "avif") || matchesAscii(bytes, offset, "avis");

  if (hasAvifBrand(majorBrandOffset)) return true;

  for (let offset = compatibleBrandsOffset; offset + 4 <= boxSize; offset += 4) {
    if (hasAvifBrand(offset)) return true;
  }
  return false;
}

function detectImageMimeType(bytes) {
  if (bytes.length >= 3 &&
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= pngSignature.length &&
      pngSignature.every((byte, index) => bytes[index] === byte)) {
    return "image/png";
  }

  if (bytes.length >= 12 &&
      matchesAscii(bytes, 0, "RIFF") &&
      matchesAscii(bytes, 8, "WEBP")) {
    return "image/webp";
  }

  if (detectAvif(bytes)) return "image/avif";
  return null;
}

async function readBoundedBody(request, maxRequestBytes) {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    if (!/^\d+$/u.test(contentLength.trim())) {
      reject(400, "invalid_photo_request", "La longitud de la solicitud no es válida.");
    }
    if (Number(contentLength) > maxRequestBytes) {
      reject(413, "photo_request_too_large", "La solicitud supera el límite permitido para una fotografía de 5 MB.");
    }
  }

  if (!request.body || typeof request.body.getReader !== "function") {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;

      if (totalBytes > maxRequestBytes) {
        await reader.cancel().catch(() => {});
        reject(413, "photo_request_too_large", "La solicitud supera el límite permitido para una fotografía de 5 MB.");
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof PhotoUploadError) throw error;
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  } finally {
    try { reader.releaseLock(); } catch { /* The stream may already be canceled. */ }
  }

  if (totalBytes < 1) {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function safeOriginalName(value) {
  if (typeof value !== "string") return "Fotografía de producto";
  const cleaned = value
    .replace(/[\\/\u0000-\u001f\u007f]/gu, "_")
    .trim()
    .slice(0, 120);
  return cleaned || "Fotografía de producto";
}

function normalizeLimits(options) {
  const maxFileBytes = options.maxFileBytes ?? PHOTO_UPLOAD_LIMITS.maxFileBytes;
  const maxRequestBytes = options.maxRequestBytes ?? (
    maxFileBytes + (options.maxMultipartOverheadBytes ?? PHOTO_UPLOAD_LIMITS.maxMultipartOverheadBytes)
  );

  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1 ||
      maxFileBytes > PHOTO_UPLOAD_LIMITS.maxFileBytes) {
    throw new TypeError("maxFileBytes must be a positive integer no greater than 5 MiB");
  }
  if (!Number.isSafeInteger(maxRequestBytes) || maxRequestBytes < maxFileBytes ||
      maxRequestBytes > PHOTO_UPLOAD_LIMITS.maxRequestBytes) {
    throw new TypeError("maxRequestBytes must be at least maxFileBytes and no greater than the upload boundary");
  }
  return { maxFileBytes, maxRequestBytes };
}

/**
 * Read and inspect a single multipart image upload before any R2 write.
 *
 * The browser-supplied MIME type is accepted only when its magic bytes agree.
 * The resulting extension and content type are derived from the detected bytes.
 */
export async function inspectProductPhotoUpload(request, options = {}) {
  if (!request || typeof request.url !== "string" ||
      typeof request.method !== "string" || request.method.toUpperCase() !== "POST") {
    reject(400, "invalid_photo_request", MULTIPART_MESSAGE);
  }

  const limits = normalizeLimits(options);
  const contentType = request.headers.get("Content-Type") ?? "";
  if (!/^multipart\/form-data(?:\s*;|$)/iu.test(contentType)) {
    reject(415, "multipart_required", "La fotografía debe enviarse como formulario multipart.");
  }

  const contentEncoding = (request.headers.get("Content-Encoding") ?? "").trim().toLowerCase();
  if (contentEncoding && contentEncoding !== "identity") {
    reject(415, "unsupported_photo_encoding", "No se admiten solicitudes de fotografía comprimidas.");
  }

  const body = await readBoundedBody(request, limits.maxRequestBytes);
  const headers = new Headers(request.headers);
  headers.delete("Content-Length");

  let form;
  try {
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers,
      body,
    });
    form = await boundedRequest.formData();
  } catch {
    reject(400, "invalid_photo_multipart", MULTIPART_MESSAGE);
  }

  const fieldNames = [...form.keys()];
  const allowedFields = new Set(["file", "original", "transparent"]);
  if (fieldNames.some(name => !allowedFields.has(name)) ||
      [...new Set(fieldNames)].length !== fieldNames.length ||
      !fieldNames.includes("file")) {
    reject(400, "invalid_photo_fields", "Enviá el archivo optimizado y, opcionalmente, original y transparente.");
  }

  async function inspectPart(fieldName) {
    const files = form.getAll(fieldName);
    if (!files.length) return null;
    if (files.length !== 1) reject(400, "invalid_photo_fields", "Cada variante debe contener exactamente un archivo.");
    const file = files[0];
    if (!file || typeof file.arrayBuffer !== "function" ||
        typeof file.size !== "number" || typeof file.type !== "string") {
      reject(400, "invalid_photo", "Seleccioná una imagen válida.");
    }
    if (file.size < 1 || file.size > limits.maxFileBytes) {
      reject(413, "photo_too_large", "Cada variante de imagen debe pesar como máximo 5 MB.");
    }
    const declaredMimeType = file.type.trim().toLowerCase();
    if (!Object.hasOwn(MIME_EXTENSIONS, declaredMimeType)) {
      reject(415, "unsupported_photo_type", "Usá JPG, PNG, WebP o AVIF.");
    }
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); }
    catch { reject(400, "invalid_photo", "No se pudo leer el contenido de la fotografía."); }
    if (bytes.byteLength !== file.size || bytes.byteLength < 1 ||
        bytes.byteLength > limits.maxFileBytes) {
      reject(413, "photo_too_large", "Cada variante de imagen debe pesar como máximo 5 MB.");
    }
    const detectedMimeType = detectImageMimeType(bytes);
    if (!detectedMimeType) {
      reject(415, "invalid_photo_content", "El archivo no contiene una firma de imagen JPG, PNG, WebP o AVIF reconocida.");
    }
    if (detectedMimeType !== declaredMimeType) {
      reject(415, "photo_mime_mismatch", MIME_MISMATCH_MESSAGE);
    }
    return {
      bytes,
      size: bytes.byteLength,
      contentType: detectedMimeType,
      extension: MIME_EXTENSIONS[detectedMimeType],
      originalName: safeOriginalName(file.name),
    };
  }

  const photo = await inspectPart("file");
  const original = await inspectPart("original");
  const transparent = await inspectPart("transparent");
  if (original && original.contentType === "image/webp" && transparent &&
      transparent.contentType !== "image/webp") {
    // Transparency is format-agnostic; this branch is intentionally informational only.
  }
  return { ...photo, original, transparent };
}
