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


## Block 1 — Chromium + Playwright: diagnóstico y preparación

STATUS: COMPLETED — diagnóstico de infraestructura y cobertura. No se hicieron cambios de código de aplicación ni se desplegó.

### Estado del repositorio al iniciar el bloque
- Repositorio: `JASBH121101/Perfumer-a-JB`.
- Rama: `feature/campaign-template-system`.
- PR #77: abierta y en Draft; base `main`.
- HEAD de código antes de este checkpoint: `cc20954ddb8d266d079fbf16b8aa2c47af5cd598`.
- `main` no fue modificado.

### Hallazgos de Chromium + Playwright
- El workflow `.github/workflows/jb-expert-qa.yml` sí instala Playwright y Chromium. El motor JB Expert QA está fijado en `e1cb24531e9d99d0c6e420b3c9ebb0972a689f7f`.
- En eventos `pull_request`, Chromium se ejecuta para la comparación de rendimiento/accesibilidad en la vista previa local de la rama y para la medición pública GET-only.
- El workflow NO ejecuta la matriz visual responsive en eventos `pull_request`: su condición actual solo la habilita en `workflow_dispatch` con URL objetivo o en `push` a `main`.
- La auditoría responsive de Admin está condicionada únicamente a `push` a `main`. No debe dependerse de ese evento para certificar una PR ni debe intentarse eludir Cloudflare Access.
- Los scripts locales de rendimiento ya importan `chromium` desde Playwright. El servidor de preview simula respuestas de catálogo/Admin y rechaza métodos distintos de GET/HEAD para no escribir en datos reales.
- La ejecución #841 terminó SUCCESS, pero sus jobs no prueban por sí solos que se haya ejecutado la matriz visual omitida por las condiciones del workflow.

### Evidencia histórica revisada (19-11-2026)
Se inspeccionó `perfumeria-jb-final-certification.zip`, no se asumió que fuera evidencia de la nueva rama:
- `browser-audit.json`: JB Expert QA 0.8.0; 6 combinaciones (móvil 390×844, tablet 768×1024, desktop 1365×900; light/dark); 6 marcadas passed, 0 hallazgos. El reporte registra 0 comparaciones visuales y 0 comparaciones visuales de interacción. Es evidencia responsive histórica, no una certificación visual de las nuevas plantillas/campañas de esta rama.
- `admin-browser-audit.json`: 6 combinaciones marcadas passed, pero 42 hallazgos en total (7 por viewport), incluyendo objetivos táctiles pequeños, fallo de inyección de axe-core por CSP y solicitudes de Cloudflare Challenge/Dashboard con errores DNS/403/401. Por tanto, el resultado no demuestra una auditoría de accesibilidad/Admin limpia; además, no registra comparaciones visuales de baseline ni de interacción.
- Los screenshots históricos están disponibles dentro del ZIP en `visual-evidence/` y `admin-visual-evidence/`; no se modificaron.

### Decisión técnica del bloque
- Bloque 1 queda cerrado como diagnóstico/preparación.
- No se modifica la política de Cloudflare Access ni se automatiza login de producción.
- Para la siguiente fase, la matriz responsive deberá ejecutarse en una preview aislada de la PR con datos sintéticos y rutas de escritura bloqueadas. Admin debe probarse con un contexto de QA seguro/simulado, no contra producción ni con credenciales reales expuestas.
- Se conserva la dependencia y versión fijada del motor hasta terminar de verificar compatibilidad; no se actualizó JB Expert QA en este bloque.

### Plan de los cinco bloques
1. Diagnosticar y preparar Chromium/Playwright y su entorno aislado. **COMPLETADO.**
2. Habilitar la ejecución real de la matriz visual en la rama/PR, sin producción.
3. Capturar y revisar plantillas/campañas en móvil, tablet y desktop, temas claro/oscuro.
4. Probar los flujos de Admin con datos y sesión de QA simulados, sin modificar datos reales.
5. Corregir hallazgos, repetir regresión, emitir certificación y checkpoint final.

### Seguridad y alcance
- Sin cambios en `main`.
- Sin merge ni despliegue.
- Sin escrituras a Neon/producción, R2, Access ni secretos.
- Sin compras ni servicios de pago.


## Block 5 — Correcciones, regresión y certificación automatizada

STATUS: **CERTIFIED — AUTOMATED QA PASSED**.

Final code commit: `5711846881a9f48bd85f0c14e69259d0d178cb04`  
QA workflow: run #857 — SUCCESS  
Staging API smoke test: run #103 — SUCCESS  
Pull request: #77 — remains Draft and unmerged.

### Corrections verified
- JB Advisor FAB: the mobile obstruction check is recalculated after layout changes. The final Chromium matrix found zero visible collisions with search/category/type filters. Eight cases intentionally suppress the FAB when it would obstruct a filter.
- Custom campaign banner: assigned a fixed high-contrast dark surface and light foreground across all four storefront templates and both system color schemes.
- Visual contrast audit: hidden banner text is excluded when it has no visible layout box, preventing hidden content from being reported as a visible accessibility failure.

### Final regression evidence
- Node test suite: **276 passed, 0 failed**.
- Dependency audit: **0 vulnerabilities** at the configured high severity threshold.
- Worker configuration/bundle dry-run: SUCCESS; no deployment.
- JB Expert QA project audit: SUCCESS.
- Chromium performance/accessibility comparison: SUCCESS.
- Public storefront measurement: SUCCESS; GET-only requests, no API writes.
- Responsive/accessibility audit — public catalog: SUCCESS.
- Responsive/accessibility audit — synthetic Admin: SUCCESS.
- Admin storefront functional suite: **11/11 checks passed**. The permitted settings writes were to ephemeral synthetic in-memory QA state; unrelated POST writes were rejected with 405.
- Storefront visual matrix: **240/240 scenarios completed** (4 templates × 10 campaigns × 3 viewport sizes × 2 color schemes).
  - Horizontal overflow: 0
  - Clipped campaign titles: 0
  - Advisor/filter overlap: 0
  - Text contrast below AA: 0
  - System theme mismatches: 0
  - Browser runtime errors: 0
  - External requests: 0
- Staging CORS + Access smoke test: SUCCESS.

### Evidence artifact
GitHub Actions artifact: `perfumeria-jb-qa-reports`  
Artifact ID: `14676437969`  
URL: https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/44832348013/artifacts/14676437969

### Scope and remaining release gate
- Temporary previews were stopped after each run.
- No production writes to Neon, no R2 changes, no Cloudflare Access changes, no migration, and no deployment.
- `main` remains unchanged.
- PR #77 remains Draft and unmerged. The automated/synthetic validation does not replace the separate authenticated human review of the Admin campaign form and saved setting in the intended staging environment. Keep the PR Draft until that release gate is completed.

### Final decision
Block 5 is complete and the **automated certification is approved** for the tested branch head above. Merge and production release are not included in this certification.
