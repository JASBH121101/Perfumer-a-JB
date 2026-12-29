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

  return [...featuredById.values()];
}
