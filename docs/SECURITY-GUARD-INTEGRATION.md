# Integración de JB Security Guard en Perfumería JB

## Alcance

Perfumería JB usa un Cloudflare Worker para su API. Por eso integra el adaptador nativo de Workers de JB Security Guard, no el adaptador de Pages Functions ni el middleware Node.js de la entrada principal.

La integración protege únicamente los endpoints públicos de autenticación inicial del propietario:

- `POST /api/auth/login`
- `POST /api/auth/setup`

El límite es de **10 solicitudes por minuto y por IP** en cada ubicación de Cloudflare. Login y setup usan scopes separados. El bloqueo que ya existe en Neon (6 fallos por usuario y 15 minutos) se conserva como defensa complementaria.

El control se ejecuta en el Worker antes de crear la conexión a Neon. Las solicitudes rechazadas reciben HTTP 429; si el binding, la clave secreta o la IP confiable no están disponibles, se rechazan con HTTP 503 (fail-closed).

## Selección de rutas y exclusión de archivos estáticos

El binding `AUTH_RATE_LIMIT` no es un contador de todas las peticiones HTTP del sitio. El Worker lo consulta exclusivamente antes de `POST /api/auth/login` y `POST /api/auth/setup`, es decir, antes de ejecutar la autenticación o el registro inicial del propietario.

Por diseño, no consume ese contador al servir:

- Archivos estáticos del frontend a través de `ASSETS.fetch`, incluidos `.css`, `.js`, `.jpg`, `.jpeg`, `.png`, `.webp` y `.avif`.
- Fotografías de productos entregadas desde R2 por rutas `/media/`.

Las pruebas de regresión verifican que esas solicitudes entregan su contenido sin llamar al binding `AUTH_RATE_LIMIT`.

**Alcance importante:** el limitador actual es específicamente una defensa contra fuerza bruta en login/setup. Las rutas dinámicas públicas como `GET /api/catalog`, `GET /api/catalog/:slug` y `POST /api/advisor/fragrance` sí ejecutan lógica y/o consultas a Neon, pero no consumen este binding de autenticación. Para limitar tráfico general de esas API sin falsos positivos se debe definir una política independiente por tipo de ruta y un umbral apropiado; no se reutiliza el límite de 10 solicitudes/minuto del login porque podría perjudicar filtros, navegación y consultas legítimas.

## Umbrales y duración de los bloqueos

Son dos controles distintos y no una lista negra permanente de IP:

- **Por IP + ruta:** `POST /api/auth/login` y `POST /api/auth/setup` tienen contadores separados. Cada IP confiable dispone de 10 solicitudes por ventana de 60 segundos en cada ruta. Al superar el umbral, el Worker responde HTTP 429 con `Retry-After: 60`. La IP se toma de `CF-Connecting-IP` y se transforma en una clave HMAC; la IP sin procesar no se envía al binding.
- **Por usuario:** seis contraseñas incorrectas para un mismo nombre de usuario provocan un bloqueo persistente de 15 minutos en Neon. Mientras siga vigente, incluso la contraseña correcta recibe HTTP 429. Al expirar, el acceso vuelve a evaluarse; un login correcto elimina el registro de fallos.
- **Fallo del control:** si el binding, el secreto o la IP confiable no están disponibles, el Worker devuelve HTTP 503 y no procesa el login/setup (fail-closed).

El 429 por IP es una limitación de frecuencia con ventana de 60 segundos, no una sanción escalonada o una prohibición IP persistente. El bloqueo de 15 minutos es por nombre de usuario, no por IP. El adaptador Cloudflare usa contadores aproximados y locales por ubicación, por lo que no representa un contador global exacto.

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

El adaptador directo y el contrato compartido se mantienen como una copia vendorizada del repositorio JB Expert QA en el commit:

`b13034868bb50eb4cc4c024212713936406a7ce6`

Archivos fuente:
- `packages/security-guard/src/cloudflare-worker-rate-limit.js`
- `packages/security-guard/src/rate-limit-contract.js`

La revisión del upstream `main` en el commit `5e3f78420e7afb904ada528ba0ce59bcf3f1eb26` añadió soporte opcional para contratos Core V1 y eventos estructurados en el servicio HTTP/Service Binding del rate limiter. Perfumería JB no expone ese servicio: usa directamente `createCloudflareWorkerRateLimit().check()`. La ruta directa y el contrato que consume siguen siendo compatibles; por eso no se copia el servicio genérico ni se introduce `core-contract-v1.js` sin un consumidor. Esta exclusión es intencional y evita ampliar el bundle sin mejorar el control que usa la tienda.

No se añadió una dependencia npm porque no se ha verificado una publicación consumible de `@jb/security-guard` para este proyecto. No se debe asumir que un paquete está disponible solo porque exista un flujo de publicación en el repositorio fuente.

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

La defensa de origen ya existe en el Worker para métodos mutantes: validación exacta de `Origin`, CORS limitado a la allowlist y exigencia de JSON en operaciones JSON. La cookie de sesión continúa `HttpOnly; Secure; SameSite=Strict`. La auditoría de CSRF/origen confirmó que las mutaciones ya requieren un `Origin` exacto permitido y que la sesión admite Bearer o cookie. No se añade otro middleware Node porque no es compatible directamente con Workers y duplicaría el control actual; la matriz final de cobertura aparece al cierre de este documento.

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

**Decisión del proyecto:** JB Malware Engine no se integra en Perfumería JB. No se añade su paquete, runtime, dependencia ni flujo de escaneo. La inspección de fotografías descrita arriba es validación de archivo y no debe presentarse como detección antivirus.

## Auditoría de cobertura del paquete completo

Esta matriz distingue las adaptaciones Worker-native, los controles que ya existían en Perfumería JB y las piezas que no pueden activarse sin infraestructura o funciones adicionales. La integración **no equivale a copiar todos los módulos Node del paquete**.

| Módulo upstream | Estado en Perfumería JB | Motivo / alcance |
|---|---|---|
| `cloudflare-worker-rate-limit.js` | Integrado | Protege setup/login por IP y scope con HMAC y modo fail-closed |
| `rate-limit-contract.js` | Integrado | Contrato de entrada y normalización de claves para el adaptador Worker |
| `security-headers.js` | Adaptado | Cabeceras de seguridad en todas las respuestas del Worker; CSP meta en las dos páginas GitHub Pages |
| `upload-inspector.js` | Adaptado parcialmente | Límite de cuerpo/archivo y firma binaria antes de R2; sin cuarentena ni detección de malware |
| `auth-protection.js` | Cubierto parcialmente por controles existentes | El Worker limita solicitudes por IP y Neon persiste fallos por usuario (6 fallos, bloqueo de 15 minutos). No se incorpora el mapa local en memoria del middleware Node porque no es fiable entre isolates |
| `distributed-auth-protection.js` | No se copia | Requiere un store compartido y atómico. La protección por IP y el bloqueo persistente por usuario ya cubren las dos dimensiones principales; no se añade una tabla/servicio adicional para duplicar esos contadores. No hay equivalencia exacta con la política account+IP del módulo original |
| `distributed-rate-limit.js` | Función relevante cubierta por el adaptador Worker | La variante original es middleware Node. El binding Cloudflare usado aquí aplica límites por IP/scope, pero sus contadores son aproximados y locales por ubicación, no un contador global estricto |
| `origin-protection.js` | Cubierto por el Worker actual | Rechaza mutaciones sin un `Origin` exacto permitido; CORS usa allowlist, sin comodines, y las operaciones JSON exigen `application/json` |
| `csrf-protection.js` | No se duplica | La sesión combina cookie `HttpOnly; Secure; SameSite=Strict`, token Bearer y validación de `Origin` para mutaciones. No se añadió un segundo token CSRF independiente porque no se usa una cookie cross-site como único mecanismo de autenticación |
| `account-recovery.js` | Pendiente / no activable | No existe ruta ni interfaz de recuperación, challenge store productivo ni proveedor de email/SMS configurado |
| `security-bridge.js` | Pendiente / sin consumidor | No hay un flujo de evaluaciones firmado entre dos servicios que consuma este protocolo. No se modifica JB Expert QA ni se añade un servicio puente sin un caso de uso y despliegue independiente |
| `node-server-hardening.js` | No aplicable | La API corre en Cloudflare Workers Fetch API; no se administra un servidor HTTP de Node |
| `cloudflare-pages-rate-limit.js` | No aplicable | GitHub Pages sirve archivos estáticos; la API está en un Worker independiente, no en Pages Functions |
| `index.js` / middleware Node principal | No aplicable directamente | Depende del pipeline de middleware Node y no debe importarse al runtime Worker |

### Riesgos/pendientes expresos

1. **Escaneo antivirus real:** la firma JPEG/PNG/WebP/AVIF y el tamaño acotan entradas, pero no detectan payloads maliciosos dentro de una imagen. Para completar quarantine/scan/promote hace falta un scanner compatible y un almacenamiento privado de cuarentena; no se añadió proveedor, bucket o coste.
2. **Límite global exacto:** el binding Cloudflare es aproximado por ubicación. No se promete consistencia global ni protección DDoS/WAF.
3. **Recuperación de propietario:** antes de integrarla hay que definir verificación de identidad, expiración y uso único de challenges, proveedor de entrega y soporte operativo.
4. **Security Bridge:** requiere definir qué proceso emite la evaluación, quién consume la decisión y cómo se revocan/rotan secretos. No basta con copiar el cliente Node.
5. **CSP de GitHub Pages:** la política actual se entrega como meta CSP; no reemplaza cabeceras HTTP y no ofrece `frame-ancestors`, `sandbox` ni reportes. El host de API permitido debe cambiar junto a `runtime-config.js`.

No se crea infraestructura adicional y no se habilitan recursos o servicios de pago en esta integración.


## Límites públicos del catálogo y medios

| Binding | Rutas | Límite inicial | Alcance |
|---|---|---:|---|
| `AUTH_RATE_LIMIT` | `POST /api/auth/login`, `POST /api/auth/setup` | 10 / 60 s | IP + ruta |
| `CATALOG_RATE_LIMIT` | `GET /api/catalog`, `GET /api/catalog/:slug` | 40 / 60 s | Presupuesto compartido por IP |
| `ADVISOR_RATE_LIMIT` | `POST /api/advisor/fragrance` | 20 / 60 s | IP |
| `MEDIA_RATE_LIMIT` | `GET /media/*` | 120 / 60 s | IP |

El catálogo comparte el contador entre listado y ficha, por lo que alternar endpoints no reinicia el presupuesto. El asesor tiene un contador separado porque consulta y procesa datos del catálogo. El límite de medios es más alto para no penalizar galerías normales; se complementa con la caché de navegador de objetos R2 mediante `Cache-Control: public, max-age=31536000, immutable`.

Los contadores nativos de Cloudflare son aproximados y locales por ubicación, no límites globales exactos. 40/20/120 son valores iniciales que deberán revisarse con métricas reales. Clientes detrás de una misma IP pública comparten el presupuesto.

La rama declara tres namespaces nuevos `2026111701`, `2026111702` y `2026111703`. La inspección de los cuatro Workers visibles en la cuenta confirmó que esos IDs no están usados por otro binding Rate Limiting. Esta modificación es solo de código/configuración versionada: los bindings remotos se incorporarán únicamente con un despliegue autorizado.


## Cloudflare Access — configuración verificada

La aplicación de Access `Perfumería JB — Staging` fue inspeccionada el 19 de noviembre de 2026. Su configuración actual ya incluye la excepción pública exacta `/api/advisor/fragrance`, además de las rutas del catálogo y medios. Por tanto, no hace falta añadir esa excepción en la configuración actual.

La ruta `/api/admin/*` también aparece como excepción pública de Access. Esto solo evita la autenticación de Access en esa capa externa: cada operación administrativa continúa exigiendo una sesión válida mediante `requireAdmin()` en el Worker. No se debe retirar ni ampliar esa excepción sin volver a probar el flujo de autenticación del navegador, el CORS y el acceso administrativo.


## Respaldo cifrado de datos PostgreSQL — Bloque 14

### Alcance funcional

`src/platform/database-backup.mjs` implementa dos operaciones que solo consume el Worker autenticado:

- `createEncryptedDatabaseBackup`: abre una transacción `REPEATABLE READ READ ONLY`, obtiene las filas de las tablas base del esquema `public`, serializa el snapshot, lo cifra con AES-256-GCM y escribe el sobre cifrado en R2 bajo `__private_backups/`.
- `restoreEncryptedDatabaseBackup`: carga solo claves bajo ese prefijo privado, autentica y descifra el sobre, comprueba la huella estructural y restaura los datos en una transacción PostgreSQL. Si falla la validación o cualquier inserción, revierte la transacción.

El sobre incluye algoritmo, IV aleatorio, ciphertext, SHA-256 del contenido, número de filas/tablas y huella estructural. La clave AES debe ser de **32 bytes aleatorios en Base64**, entregada al Worker como secreto `BACKUP_ENCRYPTION_KEY`; nunca debe guardarse en el repositorio, HTML, base de datos ni en la bitácora.

### Límites y condiciones de seguridad

- Límites fail-closed: 10 MiB de contenido sin cifrar, 100.000 filas, 200 tablas y 200 columnas por tabla.
- Se rechazan tablas con Row-Level Security habilitado y claves foráneas que salgan del esquema `public`.
- La huella cubre nombres/orden/tipos/valores de columnas, identidad/default/generación y relaciones FK. **No es una copia DDL completa**: no almacena funciones, triggers, extensiones, políticas, índices, permisos ni configuración del servidor. La restauración solo está soportada cuando el esquema estructural actual coincide; una restauración entre migraciones o versiones de esquema se rechaza.
- El reemplazo de datos se realiza en una transacción con comprobación de esquema dentro de la transacción y rollback automático ante error. No se usa `CASCADE` para no vaciar objetos ajenos.
- La restauración solo la puede ejecutar el propietario, con confirmación textual exacta. Se guarda primero una copia preventiva. Los registros manuales no se restauran desde este mecanismo.
- No hay Cron Trigger ni backup automático periódico, expiración/retención ni garbage collection de objetos. La acción se inicia manualmente desde Admin.
- La bitácora de mutaciones comerciales exitosas se escribe después de la mutación y es best-effort; los controles de permiso denegado conservan su auditoría específica.

### Activación operativa no realizada

El código usa el binding R2 existente `PHOTOS` y la carpeta privada `__private_backups/`. La inspección de solo lectura del 9 de diciembre de 2026 confirmó que `perfumeria-jb-assets` no tiene dominio personalizado ni dominio administrado `r2.dev` habilitado. El endpoint público `/media/` solo admite claves `products/`.

El secreto `BACKUP_ENCRYPTION_KEY` **no está configurado por este cambio**. Hasta que sea provisionado de forma explícita y el Worker se despliegue mediante autorización, las rutas responden sin ejecutar backup ni restore. No se ha escrito ningún objeto R2, aplicado migración Neon, creado binding adicional ni desplegado Worker en esta integración.

