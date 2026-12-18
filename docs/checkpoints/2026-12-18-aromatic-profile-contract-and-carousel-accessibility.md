# Checkpoint — 18-dic-2026: contrato aromático NEXORA y carrusel MAISON JB

## Estado de partida

- `main` estaba en `bad3f071930957b9c484f20ce01fd6a221ebe8eb` (PR #432).
- PR #429 y #430 estaban fusionadas; la PR #434 ya contenía la corrección de clipping, legibilidad y etiquetas públicas, por lo que se consolida aquí para evitar PR duplicadas.
- De la antigua PR #431 se recuperan únicamente las mejoras compatibles de teclado y accesibilidad; no se reutiliza la rama vieja en bloque.

## Causa del error de guardado

Admin mostraba 24 perfiles canónicos desde `public/assets/aromatic-profiles.mjs`, mientras la plantilla del servidor `src/engines/nexora/perfumery-template.mjs` permitía solo 14. El servidor podía rechazar valores visibles en el formulario con `aromaticProfiles must be an array of unique allowed options`.

## Corrección del contrato

- NEXORA Perfumes sube a v13 y usa directamente `AROMATIC_PROFILE_OPTIONS`.
- Gourmand permanece diferenciado de Dulce.
- Se agregan pruebas que envían individualmente los 24 perfiles a los validadores Admin y NEXORA con arreglos válidos de 2–4 valores.
- Se conservan el rechazo de cadenas, duplicados y opciones desconocidas.

## Carrusel y QA

- Se mantiene la reparación responsive de clipping, legibilidad del copy y etiquetas públicas de la PR #434.
- Se incorporan `inert` y `aria-hidden` sincronizados, navegación con flechas y marcadores de layout QA.
- Chromium cubre 14 anchos: 320, 360, 390, 390 corto, 480, 650, 651, 768, 820, 1024, 1280, 1366, 1536 y 1920 px.
- El auditor mide legibilidad editorial y ausencia de clipping, además de interacción con teclado.

## Seguridad y liberación

- Sin migraciones ni escrituras de producción en Neon/R2.
- Sin cambios a precios, stock, clientes, ventas, pagos, credenciales o autenticación.
- No se despliega Worker ni Cloudflare Pages hasta aprobar CI/JB Expert QA y la revisión final.
- La prueba manual de guardar un producto desde la PWA real sigue pendiente después del despliegue.

**Estado antes de terminar CI:** PENDING; no declarar PASS por anticipado.
