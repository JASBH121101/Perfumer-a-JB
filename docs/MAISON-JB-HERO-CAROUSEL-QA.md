# MAISON JB — Hero Carousel Visual Certification

## Contract

The hero carousel belongs inside `#inicio`, ahead of `#catalogo`. When enabled and populated, the first slide, product image, CTA, and navigation controls must render visibly in the initial hero area.

The contract at `scripts/qa/maison-jb-hero-carousel.contract.json` verifies required visible elements, top-of-page placement, and DOM order.

## Browser coverage

`scripts/audit-maison-jb-hero-carousel.mjs` runs against the isolated local preview only. It covers mobile, tablet, desktop, and wide desktop. It verifies:

- carousel and active slide visibility;
- image loading and visible CTA;
- previous/next controls and pagination dots;
- hero placement before the catalog;
- horizontal overflow, browser errors, HTTP errors, and failed requests.

The audit captures viewport screenshots and emits a JSON PASS/FAIL report.

## Synthetic fixture boundary

The local preview server enables the carousel using two fictitious products. It uses in-memory data and a local static asset; it does not connect to Neon, R2, or production and does not change owner data.

The real production setting remains owner-controlled. As inspected on 2026-12-15, the Neon `business_settings` row for `storefront` has `heroCarouselEnabled=false` and an empty `heroProductIds` array. With that configuration, the storefront intentionally renders the static hero. The production setting and product selection must be changed by the owner; QA must not silently choose commercial products.

## Release gate

The carousel is not certified by the presence of its HTML container alone. The browser audit must pass at all four viewport sizes and the JB Expert QA contract must pass across the full viewport/theme matrix.
