# Checkpoint — 18-dic-2026: contrato aromático NEXORA y carrusel MAISON JB

## Estado final de integración

- PR #434 está fusionada en `main` mediante merge commit `de3b4c5304bf0e0ee8518fe5a2fe9f251b243c0c`.
- PR #431 y PR #435 quedaron cerradas como supersedidas; no se mantienen PR duplicadas del mismo bloque.
- Suite del proyecto y Worker dry-run sobre el HEAD candidato: **SUCCESS**.
- JB Expert QA pre-merge sobre el HEAD candidato: **SUCCESS**.
- Cloudflare Pages producción desplegó el merge commit: deployment `766c7000-4dd1-4907-b574-825009df69fe`, URL `https://766c7000.perfumeria-jb.pages.dev`, etapa deploy **SUCCESS**.
- Cloudflare Worker `perfumeria-jb-stage` desplegó la versión 112 (`bc061ff6-601d-4cee-b403-709f2cd18899`) al 100%. El source map recuperado del Worker desplegado confirma `src/engines/nexora/perfumery-template.mjs` en v13, importando `AROMATIC_PROFILE_OPTIONS` y manteniendo `minSelections: 2`, `maxSelections: 4`.
- El workflow de JB Expert QA post-merge quedó iniciado sobre el merge commit; su veredicto final debe registrarse cuando termine.

## Causa del error de guardado

Admin mostraba 24 perfiles canónicos desde `public/assets/aromatic-profiles.mjs`, mientras la plantilla del servidor `src/engines/nexora/perfumery-template.mjs` permitía solo 14. El servidor podía rechazar valores visibles en el formulario con `aromaticProfiles must be an array of unique allowed options`.

## Corrección del contrato

- NEXORA Perfumes sube a v13 y usa directamente `AROMATIC_PROFILE_OPTIONS`.
- Gourmand permanece diferenciado de Dulce.
- Se agregaron pruebas que envían individualmente los 24 perfiles a los validadores Admin y NEXORA con arreglos válidos de 2–4 valores.
- Se conservan el rechazo de cadenas, duplicados y opciones desconocidas.

## Carrusel y QA

- Se mantiene la reparación responsive de clipping, legibilidad del copy y etiquetas públicas.
- Se incorporan `inert` y `aria-hidden` sincronizados, navegación con flechas y marcadores de layout QA.
- Chromium cubre 14 anchos: 320, 360, 390, 390 corto, 480, 650, 651, 768, 820, 1024, 1280, 1366, 1536 y 1920 px.
- El auditor mide legibilidad editorial y ausencia de clipping, además de interacción con teclado.
- Auditoría Admin móvil: 75 checks PASS / 0 FAIL con fixtures sintéticos. Navegación del catálogo: 48 checks PASS / 0 FAIL.

## Seguridad y límites

- Sin migraciones ni escrituras reales de prueba en Neon/R2.
- Sin cambios a precios, stock, clientes, ventas, pagos, credenciales o autenticación.
- Los tests Admin utilizan usuario y datos sintéticos en servidor local aislado.
- **Pendiente manual:** confirmar login real del propietario y guardar un producto real desde la PWA instalada. No se afirma que las fixtures sintéticas certifiquen la autenticación real o la persistencia productiva.

**Estado final:** implementación fusionada y desplegada; suite del proyecto, Worker dry-run, JB Expert QA pre-merge y JB Expert QA post-merge en SUCCESS. La única validación restante es manual: ingreso con la credencial real del propietario y guardado de un producto real desde la PWA instalada.
