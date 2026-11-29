# Checkpoint — Blocks 5 & 6

- Repository: JASBH121101/Perfumer-a-JB
- Base: main @ 017d31d8487ac4ed0200142fdbd89088b1a8f271
- Branch: feature/blocks-5-6-expenses-ux
- Pull request: #121 (draft) — https://github.com/JASBH121101/Perfumer-a-JB/pull/121
- Scope: Block 5 — operating expenses and true profitability; Block 6 — compact responsive UX and final QA.
- Guardrails: no production DB writes or Worker/Pages deploys until implementation and QA are certified; no fake production data; preserve existing bindings/secrets/rate limits.

## Implementation now present on the branch

### Block 5
- Independent operating-expense ledger with validated category, currency, amount, date and notes.
- Authenticated API endpoints for listing, creating and deleting operating expenses.
- Monthly and all-time finance summaries by currency.
- Explicit distinction between sale-linked expenses and general operating expenses to prevent double counting.
- New migration: `migrations/0010_operating_expenses.sql` (not applied to production).

### Block 6
- New Admin section "Gastos" with monthly filter, financial summary, create form and expense history.
- Seven-module navigation, compact responsive styles, touch targets and updated PWA shell/cache version.
- Dashboard and sales summaries expose gross profit, sale-linked expenses, operating expenses and net profit.

## QA status
- New unit tests for validation, persistence and date ranges.
- Local QA preview extended with an in-memory synthetic expense ledger.
- Responsive, fixed-navigation and mobile functional audit scripts updated to test seven modules and expense create/list/delete.
- Draft PR #121 opened to execute CI/JB Expert QA and make any corrections from its reports.

## Pending before certification
- Full test suite and Worker dry-run green.
- JB Expert QA and browser responsive/visual matrix green.
- Review all CI failures and report artifacts.
- Only then consider moving PR out of draft. Do not merge or deploy from this checkpoint.
