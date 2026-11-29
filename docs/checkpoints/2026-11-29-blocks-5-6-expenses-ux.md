# Checkpoint — Blocks 5 & 6

- Repository: JASBH121101/Perfumer-a-JB
- Base: main @ 017d31d8487ac4ed0200142fdbd89088b1a8f271
- Branch: feature/blocks-5-6-expenses-ux
- Pull request: #121 (ready for review) — https://github.com/JASBH121101/Perfumer-a-JB/pull/121
- Scope: Block 5 — operating expenses and true profitability; Block 6 — compact responsive UX and final QA.
- Guardrails: no production DB writes or Worker/Pages deploys until implementation and QA are certified; no fake production data; preserve existing bindings/secrets/rate limits.

## Implementation now present on the branch

### Block 5
- Independent operating-expense ledger with validated category, currency, amount, date and notes.
- Authenticated API endpoints for listing, creating and deleting operating expenses.
- Monthly and all-time finance summaries by currency.
- Explicit distinction between sale-linked expenses and general operating expenses to prevent double counting.
- New migration: `migrations/0010_operating_expenses.sql` (not applied to production).
- Integrity migration: `migrations/0011_inventory_movement_integrity.sql` enables the `purchase` movement type and resets legacy opening-stock timestamps to the moment movement tracking is corrected (not applied to production).

### Block 6
- New Admin section "Gastos" with monthly filter, financial summary, create form and expense history.
- Seven-module navigation, compact responsive styles, touch targets and updated PWA shell/cache version `v42`.
- Tablet rotation table converts to compact labelled cards from 701–900 px; Admin secondary text is kept at 12 px or above in that range.
- CSS query version: `20261129-inventory-rotation-tablet-v3`; PWA shell cache: `v42`.
- Dashboard and sales summaries expose gross profit, sale-linked expenses, operating expenses and net profit.

## QA status
- New unit tests for validation, persistence and date ranges.
- Local QA preview extended with an in-memory synthetic expense ledger.
- Responsive, fixed-navigation and mobile functional audit scripts updated to test seven modules and expense create/list/delete.
- Initial JB Expert QA identified tablet Admin overflow and sub-12 px labels; the responsive/table typography defect was corrected and additional assertions were added.
- Follow-up JB Expert QA workflow run `#1457` remained pending without an allocated job; the visual findings have been corrected and regression tests added. API CORS/Access smoke test `#646` passed. A fresh full QA run is required on the latest head after the integrity migration and regression-test updates.

## Pending before certification
- Full test suite and Worker dry-run green on the final head SHA.
- JB Expert QA and browser responsive/visual matrix green on the final head SHA.
- Review all CI failures and report artifacts; the previous tablet audit failure must be confirmed fixed.
- Migrations 0010 and 0011 require manual review and explicit approval before applying to Neon.
- Only merge after QA is green. Do not deploy to Cloudflare or apply production migrations from this checkpoint.
