# Checkpoint — Blocks 5 & 6

- Repository: JASBH121101/Perfumer-a-JB
- Base: main @ 017d31d8487ac4ed0200142fdbd89088b1a8f271
- Branch: feature/blocks-5-6-expenses-ux
- Scope: Block 5 — operating expenses and true profitability; Block 6 — compact responsive UX and final QA.
- Guardrails: no production DB writes or Worker/Pages deploys until implementation and QA are certified; no fake production data; preserve existing bindings/secrets/rate limits.
- Block 5 target: separate operating expense records (category, amount, currency, date, memo), monthly summaries, gross/net profit reporting, dashboard integration, avoid double-counting sale-level extra expenses.
- Block 6 target: compact admin layout, mobile interaction/navigation/forms/tables, accessibility, empty/error/loading states, visual consistency, PWA cache bump.
- Certification target: full test suite, JB Expert QA, responsive matrix, visual audits, API smoke checks. Merge only after all pass.
- Current state: branch created; repository architecture review underway. No implementation changes or production changes yet.
