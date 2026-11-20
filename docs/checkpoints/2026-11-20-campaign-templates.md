# Checkpoint — Campaign Templates / Public Storefront

Updated: 2026-11-20
Branch: `feature/campaign-template-system`
Pull request: #77 (draft; not merged)
Validated head before this documentation update: `7cfa9c9dd42c91a73e41fe51332526ae34e7332d`

## Block 1 — Baseline and isolation

- Repository inspected before implementation.
- Work isolated in `feature/campaign-template-system`.
- `main` was not modified directly.

## Block 2 — PDF templates, campaigns and watermarks

STATUS: EXISTING IMPLEMENTATION VERIFIED.

No duplicate source implementation was added in this block because the PDF functionality was already present in the branch.

Verified:
- PDF templates: classic, editorial, luxury and modern.
- Campaign options: none, Valentine's Day, Mother's Day, Father's Day, Agostinas, Independence, Halloween, Black November, Christmas and custom.
- The design selector is opened before both Preview and Generate PDF.
- Watermark modes: automatic, JB brand, campaign, combined and none.
- Watermark options include custom text, bounded opacity and size, and center/diagonal/tile positioning.
- Campaign copy is bounded and escaped by the PDF generator.
- PDF design selection remains independent from storefront settings.

## Block 3 — Public storefront templates and campaign scheduling

STATUS: IMPLEMENTED AND AUTOMATED QA PASSED.

### Implemented
- Added `src/domain/storefront-settings.mjs` with validated template/campaign identifiers, bounded custom campaign names, schedule normalization and effective public campaign resolution.
- Public storefront options: classic (default), editorial, luxury and modern.
- Seasonal campaign options: San Valentín, Día de la Madre, Día del Padre, Fiestas Agostinas, Independencia, Halloween, Black November, Navidad and custom.
- Admin controls allow choosing the storefront template, selecting a campaign, enabling/disabling it, and setting optional local start/end date-times.
- Custom campaigns require a name of up to 60 characters.
- Settings persist under the `storefront` key in the existing `business_settings` table, using an upsert; no migration was introduced.
- The Worker exposes `PUT /api/admin/storefront-settings`, protected by the existing admin session and same-origin validation, with input validation.
- Public catalog responses include the effective theme and campaign.
- Campaign activation is start-inclusive and end-exclusive. When disabled, before the start, or at/after the end, the public campaign automatically resolves to `none`; saved configuration is retained for the Admin.
- The catalog applies the campaign name via `textContent`, not an HTML sink.
- The normal initial state remains classic with no campaign.
- Public storefront styles and cache-busted CSS/JS references were updated.
- PDF settings remain independent.

### Validation on the last code commit

Commit: `7cfa9c9dd42c91a73e41fe51332526ae34e7332d`

- GitHub Actions — JB Expert QA run #839: SUCCESS.
- Node test suite: 276 tests, 276 passed, 0 failed.
- `npm audit --audit-level=high`: success; 0 vulnerabilities found.
- Wrangler Worker deploy dry-run/bundle: success; no deployment performed.
- JB Expert QA project audit: success.
- Chromium baseline/candidate performance and accessibility comparison: success.
- Public storefront live measurement using GET-only requests: success.
- Staging API CORS + Access smoke test: success.
- Temporary previews were stopped and QA reports were uploaded as workflow artifacts.

The separate responsive/accessibility visual steps for the storefront and authenticated Admin were skipped by the PR workflow configuration. No claim is made that those two dedicated visual audits were run.

## Scope and safety
- No merge to `main`.
- No production deployment.
- No production Neon setting write was performed during implementation or QA.
- No schema migration, R2 modification, or Cloudflare Access change.
- No paid services or features were introduced.

## Next
- Block 3 implementation is complete and automated QA passed.
- Before merge/deploy, conduct an authenticated manual review of the Admin campaign form and verify a saved setting through the intended staging environment.
- Keep PR #77 as draft until that review is complete.
- Combo Builder remains a separate future block; it is not part of this checkpoint.
