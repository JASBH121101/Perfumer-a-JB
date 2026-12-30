/**
 * Fetch the global public merchandising selection without inheriting the
 * customer's active search, category, availability or pagination filters.
 *
 * The public catalogue orders isFeatured products first. Continue to the next
 * page only while the current page contains exclusively featured products;
 * once an ordinary product appears, all featured records have been collected.
 */
export async function fetchPublicFeaturedProducts(request, { locale = "es" } = {}) {
  if (typeof request !== "function") {
    throw new TypeError("A public catalogue request function is required");
  }

  const featuredById = new Map();
  let page = 1;
  let pages = 1;
  const maximumScanPages = 8;

  while (page <= pages && page <= maximumScanPages) {
    const params = new URLSearchParams({ page: String(page), locale });
    const result = await request("/api/catalog?" + params.toString());
    if (!result || !Array.isArray(result.products)) {
      throw new TypeError("The public catalogue returned an invalid products list");
    }

    const products = result.products;
    for (const product of products) {
      if (product?.isFeatured !== true) continue;
      const id = String(product.id ?? product.slug ?? "").trim();
      if (id && !featuredById.has(id)) featuredById.set(id, product);
    }

    const reportedPages = Number(result.pages);
    pages = Number.isInteger(reportedPages) && reportedPages > 0 ? reportedPages : page;

    // The SQL catalogue sorts highlighted products before ordinary products.
    // No later page can contain a highlighted item after this boundary.
    const pageContainsOnlyFeatured = products.length > 0 &&
      products.every(product => product?.isFeatured === true);
    if (!pageContainsOnlyFeatured || page >= pages) break;
    page += 1;
  }

  const featured = [...featuredById.values()];
  const previewHostname = String(globalThis.location?.hostname ?? "").trim().toLowerCase();
  // Allow only this branch's explicit Pages preview alias. Deployment-hash URLs
  // can also represent Production deployments, so a generic *.pages.dev check
  // is not a sufficient environment boundary.
  const isApprovedPreviewHost = previewHostname === "feature-maison-jb-featured-p.perfumeria-jb.pages.dev";
  const previewDemoEnabled = isApprovedPreviewHost &&
    new URLSearchParams(globalThis.location?.search || "").get("featuredPreviewDemo") === "1";

  // The fallback is explicitly opt-in and is only a visual fixture. It never
  // changes database records, Admin state, inventory or the production catalog.
  if (!featured.length && previewDemoEnabled) {
    return fetchPreviewFeaturedProducts(request, { locale });
  }

  return featured;
}

/**
 * Explicit, read-only visual fixture for the isolated Cloudflare preview.
 * It borrows real public perfume records and changes isFeatured only on
 * in-memory copies; no API write or product mutation is performed.
 *
 * Enable with ?featuredPreviewDemo=1 on a non-production *.perfumeria-jb.pages.dev preview hostname only.
 */
export async function fetchPreviewFeaturedProducts(request, {
  locale = "es",
  limit = 4,
  maxPages = 4,
} = {}) {
  if (typeof request !== "function") {
    throw new TypeError("A public catalogue request function is required");
  }

  const selected = [];
  const seen = new Set();
  let pages = 1;

  for (let page = 1; page <= pages && page <= maxPages && selected.length < limit; page += 1) {
    const params = new URLSearchParams({ page: String(page), locale });
    const result = await request("/api/catalog?" + params.toString());
    if (!result || !Array.isArray(result.products)) {
      throw new TypeError("The public catalogue returned an invalid products list");
    }
    const reportedPages = Number(result.pages);
    pages = Number.isInteger(reportedPages) && reportedPages > 0 ? reportedPages : page;

    for (const product of result.products) {
      const id = String(product?.id ?? product?.slug ?? "").trim();
      const isPerfume = product?.productType === "perfume" ||
        String(product?.categoryName || "").trim().toLocaleLowerCase(locale) === "perfumes";
      const hasPhoto = Array.isArray(product?.images) && product.images.some(image =>
        typeof image === "string" ? image.trim() : Boolean(image?.path || image?.transparentPath)
      );
      const isPubliclyOrderable = product?.availability !== "out_of_stock";
      if (!id || seen.has(id) || !isPerfume || !hasPhoto || !isPubliclyOrderable) continue;
      seen.add(id);
      selected.push({ ...product, isFeatured: true });
      if (selected.length >= limit) break;
    }
  }

  return selected;
}
