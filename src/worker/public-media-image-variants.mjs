const IMAGE_VARIANTS = Object.freeze({
  card: Object.freeze({ fit: "scale-down", width: 640, quality: 82 }),
  thumb: Object.freeze({ fit: "scale-down", width: 240, quality: 78 }),
});

function readHeader(headers, name) {
  try {
    return String(headers?.get?.(name) || "");
  } catch {
    return "";
  }
}

/**
 * Fixed, bounded image variants for the public product catalog only.
 * The caller cannot choose dimensions or generate arbitrary transformations.
 */
export function resolvePublicMediaImageTransform(requestUrl, requestHeaders) {
  let url;
  try {
    url = new URL(String(requestUrl));
  } catch {
    return null;
  }

  if (!url.pathname.startsWith("/media/products/") || url.pathname.includes("..")) return null;
  if (/image-resizing/iu.test(readHeader(requestHeaders, "Via"))) return null;
  if (readHeader(requestHeaders, "Range")) return null;

  const variantKey = url.searchParams.get("v");
  if (!Object.hasOwn(IMAGE_VARIANTS, variantKey)) return null;
  const variant = IMAGE_VARIANTS[variantKey];

  const accept = readHeader(requestHeaders, "Accept").toLowerCase();
  const format = accept.includes("image/avif")
    ? "avif"
    : accept.includes("image/webp") ? "webp" : null;

  return Object.freeze({ ...variant, ...(format ? { format } : {}) });
}

/** Remove rendition parameters before re-fetching the original R2-backed URL. */
export function getOriginalPublicMediaUrl(requestUrl) {
  const url = new URL(String(requestUrl));
  url.search = "";
  url.hash = "";
  return url.href;
}
