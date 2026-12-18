# Checkpoint — 18-dic-2026: contrato aromático NEXORA y accesibilidad del carrusel

## Estado de partida verificado

- `main` estaba en el merge `bad3f071930957b9c484f20ce01fd6a221ebe8eb` (PR #432).
- PR #429 (taxonomía de perfiles y separación de familia olfativa) y PR #430 (carrusel de escritorio y cartera) ya estaban fusionadas.
- PR #432 estaba fusionada y sus workflows de suite Node, JB Expert QA y pruebas de imágenes/catálogo terminaron en SUCCESS.
- PR #431 seguía abierta y no fusionable sobre la base actual. No se reutiliza su rama antigua a ciegas.

## Causa raíz del error de guardado

El Admin ya renderizaba la taxonomía canónica de 24 perfiles desde `public/assets/aromatic-profiles.mjs`, pero la plantilla de servidor `src/engines/nexora/perfumery-template.mjs` todavía exponía 14 opciones. `src/engines/admin-engine.mjs` y `src/engines/nexora/catalog-engine.mjs` validan contra esa definición de plantilla. Por eso un perfil visible y seleccionable en el formulario podía rechazarse al guardar con:

`aromaticProfiles must be an array of unique allowed options`

La validación exige un arreglo con valores string permitidos y sin duplicados. El defecto del repositorio era la divergencia entre la lista permitida del navegador y la lista del servidor; no hacía falta retirar Gourmand ni convertirlo en Dulce.

## Corrección incluida en la rama

- NEXORA Perfumes sube a versión 13 y toma su lista permitida directamente de `AROMATIC_PROFILE_OPTIONS` (24 elementos).
- Se agregan regresiones exhaustivas para que Admin y NEXORA acepten individualmente cada uno de los 24 perfiles en arreglos válidos de 2–4 elementos.
- Se preservan el límite de 2–4 selecciones y el rechazo de cadenas, duplicados y opciones desconocidas.
- Se recuperan los comportamientos no conflictivos de la PR #431: `inert` y `aria-hidden` sincronizados, navegación con flechas de teclado y marcadores QA de layout.
- La auditoría Chromium del carrusel se amplía a 14 viewports: 320, 360, 390, 390 corto, 480, 650, 651, 768, 820, 1024, 1280, 1366, 1536 y 1920 px.

## Límites de seguridad y liberación

- No se cambian migraciones, precios, inventario, clientes, ventas, pagos ni credenciales.
- No se escriben registros reales en Neon ni objetos en R2.
- No se despliega el Worker ni Cloudflare Pages desde este cambio.
- La aprobación de CI/QA no sustituye la prueba manual de guardar un producto real desde la PWA después de publicar la versión aprobada.

## Estado de certificación

Los checks automatizados de este cambio deben ejecutarse sobre el HEAD candidato. Hasta disponer de esas ejecuciones, el estado es **PENDING**, no PASS.
