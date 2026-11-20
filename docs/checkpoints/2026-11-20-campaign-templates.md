# Checkpoint — Perfumería JB Campaign & Template System
Date: 2026-11-20
Branch: feature/campaign-template-system
Base: main

## User-approved scope
- Keep ordinary catalog configuration simple and unchanged by default.
- Optional campaigns/templates for Valentine's Day, Mother's Day, Father's Day, Fiestas Agostinas, September Independence, Halloween, Black November, Christmas, and custom campaigns.
- PDF: template and watermark chooser presented during each PDF generation; preview before output.
- Public catalog: normal default template, campaign activation optional and reversible; scheduling is planned.
- Watermarks: JB default, campaign-themed options, custom/no watermark; opacity, size, position controls envisioned.
- Future combo builder and campaign integration; prioritize profitability controls and avoid negative margins.

## Baseline audit (main, read-only)
- Existing PDF generation and filtering module: public/assets/catalog-pdf.js.
- Existing PDF Admin panel: public/admin/index.html.
- PDF generation handler: public/assets/admin-v2.js, generateCatalogPdf().
- Existing PDF supports preview/print, cover image, JB logo, fixed low-opacity watermark.
- Existing catalog storefront structure: public/index.html + public/assets/store.js.
- Existing shared styling: public/assets/styles.css.
- Existing tests: tests/catalog-pdf.test.mjs and related catalog/store tests.
- Existing production was not changed during baseline audit.

## Branch created
feature/campaign-template-system

## Proposed blocks
1. Baseline audit & branch setup — COMPLETE.
2. PDF template/watermark selector and campaign theme model.
3. PDF preview integration, watermark customization, regression tests.
4. Public catalog template selector + campaign activation/reversion (keep standard default).
5. Campaign library/calendar and configurable custom campaigns.
6. Combo builder, cost/profit/inventory handling (separate implementation phase).
7. End-to-end QA, tests, security/visual checks, certification, PR/merge/deployment only after validation.

## Safety/workflow
- Work in isolated branch.
- No direct production changes until blocks tested, reviewed, certified, and merged.
- No database/R2 writes or paid services without explicit approval.
- Send checkpoint after every block with status, changes, test results, remaining work, and next block.
