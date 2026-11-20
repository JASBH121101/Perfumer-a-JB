# Checkpoint — Campaign Templates / PDF design (Block 2)
Updated: 2026-11-20
Branch: feature/campaign-template-system

## Block 2 status
AUDIT + IMPLEMENTATION BASELINE VERIFIED. No source changes were required in this block because the requested PDF chooser and campaign watermark options already exist in the branch. Do not duplicate these controls.

## Verified in source
- PDF generator imports and applies resolvePdfDesign from public/assets/campaign-templates.js.
- PDF template selector: classic, editorial, luxury, modern.
- Campaign selector: none, Valentine's, Mother's Day, Father's Day, Agostinas, Independence, Halloween, Black November, Christmas, custom.
- Automatic watermark: JB logo for normal catalog; campaign lettering for campaigns.
- Modes: auto, brand, campaign, combined, none.
- Watermark options: custom text, opacity (bounded 2–15%), size (bounded 20–80%), position (center/diagonal/tile).
- Custom campaign text is bounded and HTML-escaped by PDF generator.
- Admin opens chooser on both Preview and Generate PDF; selected design is passed to the generator.
- Existing tests/campaign-templates.test.mjs covers registry, campaign list, defaults, watermark modes, bounds, escaping, no watermark, Admin integration and mobile styling.
- Existing tests/catalog-pdf.test.mjs covers filtering, HTML escaping and cache-busted references.

## Testing limitation
The source and tests were inspected, but tests have NOT been executed in a runtime in this chat. No claim of tests passing. CI must execute them.

## Next
Block 3: public storefront template/campaign activation and reversion, keeping standard mode default and ordinary settings simple. Evaluate persistence, safe activation and campaign scheduling. No public changes or deployment yet.

## Safety
No production deployment or database/R2 writes. Main untouched. Documentation checkpoint only in this block.
