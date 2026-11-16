# Integración de JB Security Guard en Perfumería JB

## Alcance

Perfumería JB usa un Cloudflare Worker para su API. Por eso integra el adaptador nativo de Workers de JB Security Guard, no el adaptador de Pages Functions ni el middleware Node.js de la entrada principal.

La integración protege únicamente los endpoints públicos de autenticación inicial del propietario:

- `POST /api/auth/login`
- `POST /api/auth/setup`

El límite es de **10 solicitudes por minuto y por IP** en cada ubicación de Cloudflare. Login y setup usan scopes separados. El bloqueo que ya existe en Neon (6 fallos por usuario y 15 minutos) se conserva como defensa complementaria.

El control se ejecuta en el Worker antes de crear la conexión a Neon. Las solicitudes rechazadas reciben HTTP 429; si el binding, la clave secreta o la IP confiable no están disponibles, se rechazan con HTTP 503 (fail-closed).

## Identidad y privacidad

La identidad de contador sale únicamente de `CF-Connecting-IP`, que Cloudflare entrega al Worker. No se utiliza `X-Forwarded-For`, el cuerpo JSON, el nombre de usuario, las cookies ni valores enviados por el navegador.

Security Guard transforma la IP con HMAC-SHA-256 usando el secreto `JB_RATE_LIMIT_IDENTITY_SECRET`. La clave enviada al binding es un hash opaco; la IP original no se incluye en la clave ni en los eventos de Security Guard.

El secreto debe tener al menos 32 bytes y **no se guarda en Git, Wrangler vars ni en el frontend**. El Worker falla cerrado si está activado el modo requerido y el secreto o el binding faltan.

## Recursos Cloudflare

La configuración declara un único binding nativo `AUTH_RATE_LIMIT`:

- Namespace: `2026111601` (reservado para este binding).
- Ventana: 60 segundos.
- Límite: 10 llamadas por IP y scope.

El `namespace_id` debe ser un entero positivo único en la cuenta Cloudflare. Si se reutiliza en otro Worker, sus contadores pueden compartirse; verifica el inventario de bindings antes de crear otros namespaces.

No se crea un Worker adicional, Durable Object, base de datos, KV, cola ni servicio intermedio. La API de Rate Limiting se ejecuta desde el Worker existente. Las solicitudes siguen sujetas a los límites de consumo del plan Workers.

## Configuración de secretos

Antes de desplegar el Worker de stage, genera un secreto aleatorio de al menos 32 bytes fuera del repositorio y configúralo de forma interactiva:

```bash
npx wrangler secret put JB_RATE_LIMIT_IDENTITY_SECRET --config wrangler.api.toml
```

Wrangler solicitará el valor sin incluirlo en el comando. No lo compartas en el chat ni lo guardes en el repositorio. **La operación `secret put` crea y despliega una nueva versión del Worker**, así que debe ejecutarse solo después de revisar y fusionar el cambio en la rama principal y cuando se autorice el despliegue de stage.

Para desarrollo local, utiliza un archivo `.dev.vars` ignorado por Git, con el mismo nombre de secreto. No reutilices un valor de prueba en producción.

## Fuente y mantenimiento

Los dos módulos Worker-native se incluyen como una copia vendorizada del repositorio JB Expert QA en el commit:

`b13034868bb50eb4cc4c024212713936406a7ce6`

Archivos fuente:
- `packages/security-guard/src/cloudflare-worker-rate-limit.js`
- `packages/security-guard/src/rate-limit-contract.js`

No se añadió una dependencia npm porque no se pudo confirmar que `@jb/security-guard@0.1.0` esté disponible públicamente en el registro; el repositorio tiene su flujo de publicación preparado, pero no se encontró un tag o release que lo haya ejecutado. Cuando el paquete se publique y se confirme, se podrá reemplazar esta copia por `@jb/security-guard/cloudflare-worker-rate-limit`.

## Limitaciones

El Rate Limiting API de Workers usa contadores aproximados, locales por ubicación de Cloudflare y con sincronización eventual. Una ráfaga distribuida puede superar temporalmente el umbral. Este control reduce intentos repetidos por IP, pero una red móvil, empresa o NAT puede compartir una IP entre varias personas; por eso se limita a las rutas de autenticación y conserva un margen de 10 solicitudes por minuto. No es una cuota global exacta ni sustituye WAF, DDoS Protection, autorización, validación de origen o el bloqueo de intentos que ya persiste en Neon.

La integración no se considera activa en el Worker desplegado hasta configurar el secreto y desplegar la versión con el binding.

## Hardening de cabeceras (Worker)

Se añadió una adaptación Worker-native del módulo upstream `security-headers.js` en:

- `src/security/jb-security-guard/cloudflare-worker-security-headers.js`

Se aplica en el borde a todas las respuestas del Worker (API, errores, preflight CORS, rate-limit y recursos estáticos si se enlazan), sin alterar las cabeceras explícitas ya existentes. Incluye `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: same-origin`, una `Permissions-Policy` que deshabilita cámara/micrófono/geolocalización y HSTS de un año solo en HTTPS.

Se aplica CSP desde una etiqueta `meta http-equiv` en ambas páginas de GitHub Pages: catálogo público y panel administrador. La política mantiene `script-src 'self'` sin `unsafe-inline` ni `unsafe-eval`; limita las conexiones a la API de Stage y las fuentes Google; permite imágenes del Worker, vistas previas `blob:`/`data:`, y estilos inline porque el panel genera una hoja imprimible con CSS y el frontend ajusta estilos de progreso de carga.

La política declara `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` y `frame-src 'none'`. La URL de API permitida está sincronizada con `public/assets/runtime-config.js`; si cambia el host de API o se incorpora otro proveedor, CSP debe actualizarse en el mismo cambio.

**Límite de GitHub Pages:** esta CSP se entrega como política meta, no como cabecera HTTP. Por eso no puede sustituir una CSP de respuesta ni aplicar directivas como `frame-ancestors`, `sandbox` o reportes. No se afirma que proteja contra el enmarcado de la página. HSTS y las cabeceras HTTP del Worker siguen actuando solo en respuestas servidas por el Worker. Tampoco se usa `includeSubDomains` ni `preload`.

La defensa de origen ya existe en el Worker para métodos mutantes: validación exacta de `Origin`, CORS limitado a la allowlist y exigencia de JSON en operaciones JSON. La cookie de sesión continúa `HttpOnly; Secure; SameSite=Strict`. Por ahora no se duplica esa protección con el middleware Node de origen/CSRF; se auditará en la siguiente fase junto al flujo real de cookie y frontend.

## Validación de fotografías antes de R2

Se añadió una adaptación Worker-native inspirada en el módulo upstream `upload-inspector.js`, fijado en el commit:

`b13034868bb50eb4cc4c024212713936406a7ce6`

Archivo adaptado:
- `src/security/jb-security-guard/cloudflare-worker-upload-inspector.js`

La ruta autenticada `POST /api/admin/photos` ahora aplica estas barreras antes de escribir en R2:

- Limita el cuerpo multipart completo a 5 MiB más 64 KiB de sobrecarga.
- Rechaza `Content-Length` excesivo antes de leer el cuerpo y vuelve a contar bytes durante la lectura por streaming cuando no hay longitud declarada.
- Rechaza codificaciones HTTP comprimidas en esta ruta.
- Exige exactamente un campo multipart llamado `file`.
- Limita el archivo a 5 MiB.
- Compara la firma binaria con el MIME declarado para JPEG, PNG, WebP y AVIF.
- Deriva extensión y `Content-Type` de la firma validada; no confía en el nombre o MIME enviado por el navegador.
- No escribe nada en R2 cuando falla una de las validaciones.

El flujo mantiene autenticación de administrador y validación exacta de `Origin` antes del análisis del archivo.

**Límite importante:** la comprobación de firmas identifica el tipo de archivo; no demuestra que la imagen esté libre de malware, no realiza decodificación profunda y no reemplaza el escaneo antivirus. El inspector upstream completo usa streams de Node, almacenamiento privado de cuarentena, un adaptador de escáner externo y promoción atómica. Esos componentes no existen hoy en el Worker y no se ha contratado ni añadido ningún servicio de escaneo. Por eso no se presenta esta fase como antivirus completo. La implementación de cuarentena y escaneo queda pendiente hasta disponer de un escáner y almacenamiento privado compatibles, sin introducir cuotas o costes no aprobados.
