# JB Expert QA file-size baseline

The `fileSizeBaseline` map in `jb-expert-qa.config.json` is a delta baseline, not a new size allowance.

- **Reference branch:** `main`
- **Reference commit:** `d8e0a8f85334f956b6c2be48422effa784e9a527`
- **Captured:** 2026-12-23
- **Rule:** `maxFileLines = 700` (unchanged)
- **PR gate:** `minimumScore = 80` (unchanged)

Each recorded value is the exact line count on that reference commit. Existing files already above 700 lines remain visible as inherited debt when the branch does not grow beyond the reference. Any new growth beyond the recorded count remains a medium finding; a new source file above 700 lines is also reported. This preserves the size limit and makes the PR score measure regressions against its actual base.

Refresh this map only when intentionally moving the reference point to a new, identified `main` commit. Never use it to hide growth introduced by the feature branch.

## Reference line counts

| File | Lines on reference commit |
|---|---:|
| `public/admin/index.html` | 1667 |
| `public/assets/admin-mobile-pwa.css` | 4183 |
| `public/assets/admin-public-orders.js` | 947 |
| `public/assets/admin-v2.js` | 5931 |
| `public/assets/maison-jb-phase4-mobile-storefront.css` | 1153 |
| `public/assets/product-image-studio.js` | 1094 |
| `public/assets/store.js` | 1835 |
| `public/assets/styles.css` | 1960 |
| `scripts/audit-admin-mobile-functional.mjs` | 2128 |
| `scripts/audit-catalog-product-navigation.mjs` | 1137 |
| `scripts/audit-public-commercial-flow.mjs` | 972 |
| `scripts/performance-preview-server.mjs` | 2417 |
| `src/application/catalog-application.mjs` | 1355 |
| `src/worker/index.mjs` | 2288 |
| `public/assets/admin-fragrance-assistant.mjs` | 826 |
| `public/assets/admin-mobile-ux.css` | 738 |
| `public/assets/catalog-filter-ergonomics.css` | 462 |
| `public/assets/maison-jb-clean-fragrance-carousel.css` | 957 |
| `scripts/select-qa-scope.mjs` | 799 |
| `src/engines/admin-engine.mjs` | 689 |
| `public/assets/catalog-global-theme.css` | 1390 |
| `scripts/compare-browser-performance.mjs` | 705 |
