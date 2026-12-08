# Integración de motores — Perfumería JB

## Arquitectura efectiva

Perfumería JB es una tienda pública con administración privada; no es el ERP ni una plataforma multiempresa.

- **Frontend:** Cloudflare Pages `perfumeria-jb`, con los archivos estáticos de `public/`.
- **API:** Cloudflare Worker desde `src/worker/index.mjs`, configurado mediante `wrangler.api.toml`.
- **Persistencia:** Neon PostgreSQL mediante `@neondatabase/serverless`.
- **Fotografías:** Cloudflare R2, binding `PHOTOS`.
- **QA:** Node.js 24, pruebas nativas de Node y JB Expert QA.
- **Seguridad de borde:** CORS/origen permitido, cabeceras del Worker, validación de fotografías y rate limit de autenticación.

Cloudflare Pages no ejecuta el Worker ni se conecta directamente a Neon/R2. El navegador consume la API; el Worker valida la solicitud y accede a los recursos vinculados.

## Motores integrados

### JB Expert QA

- Workflow: `.github/workflows/jb-expert-qa.yml`.
- Commit upstream fijado en el workflow: `dc4ab8906588cd0e93193040049522c97e3404ef` (rama `main` de `JASBH121101/JB-Expert-QA`, verificado el 8 de diciembre de 2026).
- La versión anterior fijada era `e1cb24531e9d99d0c6e420b3c9ebb0972a689f7f` (19 de noviembre de 2026). La comparación directa de ambos commits confirmó que el recolector antiguo de `src/adapters/playwright/context.js` solo medía espacios entre hijos directos de `document.body`; la versión nueva conserva ese análisis y agrega inspección de contenedores verticales anidados `flex-column` y grids de una columna.
- La evidencia de los nuevos hallazgos incluye `parentSelector`, `previousSelector`, `layoutMode` y `controlPair`. El especialista UI/UX aplica un umbral específico de 96 px a pares de controles adyacentes, separado del umbral general de espacios vacíos.
- Compatibilidad de la integración: `src/project-cli.js` (auditoría estática de proyecto) y `src/cli.js` (auditoría visual con Playwright) mantienen sus puntos de entrada y argumentos entre ambos commits. Los adaptadores visuales sí contienen mejoras en la nueva versión. La versión del motor declara Node.js `>=22`; Perfumería JB ejecuta Node.js 24.
- La suite visual comparte una única instalación de Playwright/Chromium dentro del job `project-audit`; la auditoría de catálogo/Admin y la auditoría visual A4 del PDF reutilizan ese runtime y navegador.
- La rama `main` fijada incluye pruebas de integración de espacios anidados en `tests/integration/nested-layout-gap.test.js`. La PR #313 del motor añade cobertura de regresión adicional; permanece independiente de esta actualización y no se fusiona desde este repositorio.
- La auditoría A4 genera JSON, capturas y PDF sintético en `.jb-expert-qa/reports/pdf-catalog-layout-evidence/`; sus evidencias se publican en el paquete consolidado de JB Expert QA y en `product-image-pdf-a4-evidence`.
- El workflow `product-image-framing-tests.yml` conserva las pruebas unitarias de encuadre, Admin y PDF. No instala Playwright ni Chromium; la validación visual pertenece al job compartido de JB Expert QA.
- El workflow descarga el motor por SHA inmutable, verifica que el checkout coincida exactamente y no instala una dependencia npm adicional dentro de la aplicación.

### JB Security Guard

Integración selectiva de módulos compatibles con Cloudflare Workers:

- Rate limit Worker-native para `POST /api/auth/login` y `POST /api/auth/setup`.
- Identidad basada únicamente en `CF-Connecting-IP`, transformada por HMAC-SHA-256.
- Modo enforce y fail-closed cuando el binding, secreto o IP confiable no están disponibles.
- Protección de cabeceras en respuestas del Worker.
- Inspección de tamaño y firma binaria de fotografías antes de escribir en R2.

La política declarada en `wrangler.api.toml` es 10 solicitudes por 60 segundos y por IP/scope. El límite por IP es una defensa adicional al bloqueo por usuario persistido en Neon. El secreto `JB_RATE_LIMIT_IDENTITY_SECRET` debe existir como secreto del Worker; no se versiona y no se puede verificar desde el repositorio.

El adaptador directo se mantiene basado en el commit upstream `b13034868bb50eb4cc4c024212713936406a7ce6`. La revisión de JB Expert QA `5e3f78420e7afb904ada528ba0ce59bcf3f1eb26` mostró extensiones opcionales para contratos Core V1 y eventos del servicio rate-limit. Perfumería JB llama directamente a `createCloudflareWorkerRateLimit().check()` y no expone el servicio HTTP/Service Binding; por eso esas extensiones no se importan ni se añade un módulo Core V1 que no tiene consumidor.

Detalle, límites y matriz de capacidades: [`docs/SECURITY-GUARD-INTEGRATION.md`](../../docs/SECURITY-GUARD-INTEGRATION.md).

### Nexora

Se utilizan adaptaciones ESM locales de los dominios Catalog, Admin y Site. Se conservan las responsabilidades que necesita la tienda, sin importar Laravel, PHP, Composer, D1 ni el instalador multi-rubro del repositorio de origen.

### JB Advisor Engine

Se integra solo el dominio Fragrance, como asesor de fragancias. Consume los productos publicados mediante la aplicación/repositorio existente; no requiere otro proveedor de IA ni una API de pago.

## Motores que no se integran

### JB Resilience Engine

No se conecta al runtime de Perfumería JB en esta etapa. Su capacidad ejecutable de reinicio de servicios de sistema no corresponde al modelo serverless del Worker/Neon/R2. Copiar el orquestador aquí no proporcionaría una acción de recuperación válida. Una posible integración futura tendría que limitarse a supervisión y coordinación de incidentes con permisos acotados, sin simular reinicios de procesos que no administra.

### JB Malware Engine

**No se integra**, por decisión expresa del proyecto. No se instala paquete, no se agregan dependencias ni se ejecuta escaneo con ese motor.

La validación de fotografías que ya realiza Security Guard solo verifica límites y firmas binarias de formatos admitidos. Eso ayuda a rechazar archivos no válidos, pero no detecta malware ni equivale a antivirus. No debe anunciarse como escaneo antivirus.

## Dependencias y reproducibilidad

`package.json` fija las versiones directas de `@neondatabase/serverless` (1.2.1) y Wrangler (4.162.0), pero el repositorio todavía no contiene `package-lock.json`. Mientras falte el lockfile, `npm install` puede resolver versiones transitivas distintas entre ejecuciones. El workflow de QA ahora ejecuta `npm audit --audit-level=high` sobre el árbol instalado; esto no sustituye la necesidad de generar y versionar un lockfile antes de migrar CI a `npm ci`.

No se agrega una dependencia para un motor cuya publicación npm no esté verificada. Tampoco se incorporan APIs de IA, escáneres externos ni servicios adicionales de pago.

## Recursos y límites operativos

- No ejecutar de nuevo `migrations/0001_initial_schema.sql` contra Neon main; ya está aplicada.
- Las pruebas locales/CI deben usar fixtures. No se cargan datos de prueba en producción.
- El flujo real de subida y lectura de una foto en R2 necesita una sesión autenticada y una prueba operacional autorizada; un dry-run del Worker no demuestra esa ruta end-to-end.
- El secreto de rate limit se configura directamente en Cloudflare; nunca en Git, en vars públicas ni en el frontend.
- Esta rama no crea recursos Cloudflare, no modifica secretos, no ejecuta migraciones y no despliega.

## Método de cambio

1. Crear una rama desde el SHA más reciente de `main`.
2. Implementar cambios pequeños y compatibles con el runtime existente.
3. Ejecutar pruebas, auditoría JB Expert QA, análisis de dependencias y dry-run del Worker.
4. Corregir cualquier fallo y repetir la batería completa.
5. Abrir pull request y fusionar solo con checks satisfactorios y revisión del diff.

No reutilizar ramas antiguas divergentes ni editar `main` directamente.
