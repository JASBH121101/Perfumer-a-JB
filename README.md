# Perfumería JB

Aplicación de catálogo público y administración privada para Perfumería JB. Este repositorio es independiente de `ERP-Perfume`: no contiene módulos de ventas, compras, contabilidad, nómina ni funciones de ERP.

## Arquitectura actual

- **Frontend de producción:** Cloudflare Pages `perfumeria-jb`, publicado en `https://perfumeria-jb.pages.dev/`. La rama `main` despliega automáticamente los archivos de `public/`; el despliegue del 22 de noviembre de 2026 terminó correctamente.
- **Administrador:** `/admin/` protegido por la aplicación Cloudflare Access `Perfumería JB — Administrador`, con política `Owner Only`. La sesión configurada actualmente es de 24 horas.
- **API utilizada por el frontend publicado:** Worker `perfumeria-jb-stage` (nombre histórico conservado), con código fuente en `src/worker/index.mjs` y configuración declarativa en `wrangler.api.toml`. La versión desplegada se construyó desde el merge commit de los bloques 1–6 y conserva Neon, R2, secretos y rate limits.
- **Base de datos:** Neon PostgreSQL, proyecto/base `perfumeria-jb` / `perfumeria_jb`, rama `main`.
- **Fotografías:** bucket privado Cloudflare R2 `perfumeria-jb-assets`, enlazado al Worker mediante el binding `PHOTOS`.
- **Configuración del frontend:** `public/assets/runtime-config.js` apunta a la API HTTPS de staging.

Cloudflare Pages publicará únicamente los archivos estáticos de `public/`; la API permanecerá en el Worker independiente para conservar los bindings nativos de JB Security Guard, incluido el rate limiting de Cloudflare. No se usará el proxy experimental de Pages Functions. El navegador llama al Worker por HTTPS; la API controla el acceso a Neon y R2. Las credenciales `DATABASE_URL`, `AUTH_PEPPER` y los secretos de identidad/rate limiting son secretos del Worker y nunca deben escribirse en archivos públicos o commits.

El repositorio GitHub permanecerá público durante la validación. Solo se cambiará a privado después de comprobar que Pages continúa desplegando desde la conexión GitHub y que el catálogo y el administrador funcionan desde el nuevo hostname.

## Funciones

- Catálogo público con búsqueda, filtros, categorías, paginación y fichas.
- Panel privado para el propietario, con alta inicial, inicio/cierre de sesión y bloqueo temporal tras intentos fallidos.
- Administración de productos y categorías, borradores, publicaciones y productos destacados.
- Plantillas de Perfumes, Body mist, Sets y Decants, con atributos específicos.
- Varias fotografías por producto y galería.
- Precios por producto en USD o NIO, sin conversión automática entre monedas.
- Hasta cinco contactos de WhatsApp, con contacto principal y visibilidad pública configurable.
- Respaldo JSON y exportación CSV del catálogo.

## Autenticación y seguridad

La contraseña se deriva con PBKDF2-SHA-256 y salt aleatorio; la implementación del Worker usa `AUTH_PEPPER` como secreto independiente. La política vigente es de 8 a 128 caracteres. No reutilices ni publiques contraseñas o tokens.

Las sesiones se almacenan en Neon como hashes. Desde el frontend, el token de sesión se envía como Bearer token por HTTPS y se conserva en `sessionStorage`. El Worker limita los orígenes autorizados y requiere autenticación para las rutas administrativas.

### Estado verificado de staging (15 de noviembre de 2026)

- El Worker de staging responde y `GET /api/health` confirmó `database: connected`.
- `GET /api/auth/setup-status` devolvió `setupRequired: false`: el propietario ya está registrado; para acceder se debe usar el formulario de inicio de sesión, no volver a ejecutar el alta inicial.
- El smoke test confirmó CORS desde GitHub Pages y que `/api/auth/me`, `/api/admin/bootstrap-data` y `/api/admin/contacts` devuelven `401` JSON cuando no hay sesión.
- El catálogo público respondió correctamente, pero en esa comprobación no había productos, categorías ni contactos cargados.
- El bucket R2 existe y está enlazado al Worker. En la inspección de esa fecha todavía no había objetos fotográficos; por eso el flujo real de subida/lectura con una fotografía de producto debe completarse desde una sesión autenticada.

El estado anterior es una fotografía de la verificación de esa fecha y puede cambiar al registrar datos. No compartas credenciales por chat ni agregues datos de prueba a producción.

## Optimización de fotografías

El frontend optimiza las imágenes en el navegador antes de subirlas:

- Acepta JPEG, PNG, WebP y AVIF; máximo 5 MB por archivo.
- Genera WebP con calidad 0.90 y limita el lado mayor a 2200 px, manteniendo proporciones y sin recortar.
- Mantiene el original cuando WebP no está disponible, el resultado no reduce el tamaño o falla la optimización.
- Evita una nueva compresión con pérdida para archivos WebP/AVIF pequeños ya optimizados.
- Se permiten hasta seis imágenes por producto.

Las pruebas automatizadas cubren la transformación, dimensiones, calidad, transparencia y rutas de fallback. La prueba de extremo a extremo de subir una imagen real y volver a leerla desde R2 requiere una sesión válida y debe hacerse con una fotografía real del catálogo.

## Neon y migraciones

La migración inicial `migrations/0001_initial_schema.sql` ya está aplicada en Neon `main`. **No vuelvas a ejecutar la migración 0001** sobre esa base. Antes de agregar migraciones, revisa el historial y valida primero en una rama/base de desarrollo.

## Cloudflare Pages y Worker

- Cloudflare Pages sirve los archivos estáticos desde `public/`, con `main` como rama de producción y `/admin/` protegido por Cloudflare Access.
- `public/assets/runtime-config.js` apunta a `https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/`; aunque el Worker conserva el sufijo `stage` en su nombre, es el endpoint consumido por el frontend publicado.
- La API Worker mantiene sus bindings de Neon PostgreSQL, R2 privado y JB Security Guard (rate limits y secretos). No se deben sobrescribir ni eliminar durante una publicación de código.
- El Worker se puede compilar y validar sin desplegar con `npx wrangler deploy --dry-run --outdir .worker-build --config wrangler.api.toml`.
- El workflow `.github/workflows/build-worker-bundle.yml` ejecuta las pruebas, crea el bundle y lo publica en la rama `worker-bundle-dist`. La publicación del bundle en el Worker es un paso controlado e independiente del despliegue de Pages.
- El workflow `.github/workflows/api-smoke-diagnostics.yml` verifica conexión a Neon, CORS, rutas públicas y rechazo JSON de accesos administrativos no autenticados.
- JB Expert QA ejecuta `node --test tests/*.test.mjs`, auditoría estática y, en los pushes a `main`, revisión visual/responsive de Chromium del catálogo y del Admin publicados.
- GitHub Pages ya no es el destino de publicación; Cloudflare Pages es el hosting oficial de este proyecto.

Las credenciales `DATABASE_URL`, `AUTH_PEPPER` y `JB_RATE_LIMIT_IDENTITY_SECRET` deben seguir siendo secretos de Cloudflare Worker. Nunca deben escribirse en archivos públicos o commits.

## Desarrollo local

Requiere Node.js 24 o superior.

```bash
npm install
npm test
```

Para levantar la vista local:

```bash
npm run dev
```

Para levantar el Worker con Wrangler:

```bash
npm run dev:api
```

Las credenciales locales deben residir en un archivo `.dev.vars` ignorado por Git; nunca las agregues al repositorio. Usa una URL de base de datos de desarrollo y el secreto de autenticación correspondiente.

## Alcance

Perfumería JB se mantiene como una tienda pública y un administrador de catálogo. El proyecto ERP continúa por separado en `JASBH121101/ERP-Perfume`.


## Asesor de fragancias JB

Integración aislada del dominio Fragrance de JB Advisor Engine. Interpreta mensajes en español y consulta únicamente productos publicados desde el repositorio existente conectado a Neon.

- Interfaz pública: sección “Asesor de fragancias JB”.
- API de solo lectura: `POST /api/advisor/fragrance`.
- No usa modelos externos ni APIs de IA de pago.
- No requiere migraciones, nuevas tablas, secretos ni bindings.
- Filtra por clasificación comercial y presupuesto explícito cuando se indican.
- No convierte USD/NIO automáticamente ni compara formatos de fragancia diferentes.
- No genera afirmaciones de duración/proyección sin evidencia registrada.

Ver `docs/fragrance-advisor.md` para arquitectura y limitaciones.


---

## Evolución planificada: Tienda JB (multicategoría)

> **Estado de esta sección:** evolución en curso. Los Bloques 1–7 están certificados en sus ramas correspondientes; las PR siguen abiertas y sin fusionar. El Bloque 8 está planificado y se inicia en una rama apilada sobre el HEAD certificado del Bloque 7. No se ha fusionado ni desplegado ningún bloque de esta evolución. Los siguientes bloques se ejecutarán en secuencia y respetando dependencias. Esta sección registra decisiones y avances de la evolución comercial. No sustituye la documentación técnica histórica anterior, que describe el estado existente de Perfumería JB.

### Objetivo general

Evolucionar gradualmente el storefront especializado en perfumería hacia una tienda de múltiples categorías y marcas. JB se conserva como emblema provisional; el nombre comercial definitivo todavía no ha sido elegido.

**Dirección visual aprobada:** lujo oscuro, con carbón/negro, dorado champaña, blanco cálido y grises cálidos. El lujo debe lograrse mediante tipografía, fotografía, jerarquía y espacios; evitar efectos dorados excesivos.

**Mensaje comercial aprobado como propuesta de identidad:** “Calidad, elegancia y selección”.

### Reglas comerciales y operativas v1.0 — aprobadas

- Catálogo con productos disponibles y productos bajo pedido.
- Carrito y solicitud inicial mediante WhatsApp; enviar una solicitud no equivale a una venta ni reserva inventario.
- Revisión manual de disponibilidad, destino y costo de entrega antes de confirmar el total.
- Métodos iniciales de pago: efectivo y transferencia. No incorporar pasarela de pago en esta primera etapa.
- Granada y envíos nacionales; tarifas y plazos se configuran/confirmarán según destino y transportista, sin inventar tarifas fijas.
- No descontar inventario al agregar al carrito ni al crear una solicitud pendiente.
- El descuento definitivo del inventario ocurre al confirmar la venta.
- Se propone una reserva temporal de 12 horas después de que el cliente acepte el total; la política de vencimiento y extensión debe quedar configurable.
- Pago contra entrega requiere flujo propio: reservar durante preparación/transporte y confirmar venta/pago al completar la entrega y recibir el dinero. Si la entrega falla, registrar incidencia y liberar stock solo después de verificar el retorno del producto.
- Productos bajo pedido requieren confirmación del proveedor antes de prometer disponibilidad o fecha.
- Emitir comprobante digital de venta; no denominarlo factura fiscal hasta verificar requisitos aplicables.
- Atención general para todas las categorías, con asesoría especializada cuando sea necesaria.
- La web puede recibir solicitudes 24/7; horarios de atención personal serán configurables.
- Reseñas propuestas para compradores verificados y sujetas a moderación.
- Consulta del estado de pedidos mediante mecanismo seguro, sin exponer datos personales.

### Decisiones que siguen pendientes de parametrización

- Nombre comercial definitivo y datos legales.
- Horarios de atención personal.
- Zonas y tarifas de entrega, operadores y tiempos de tránsito.
- Detalles de vencimiento/extensión de reservas y tratamiento de excepciones.
- Política específica de cambios/devoluciones por categoría, conforme a la normativa aplicable en Nicaragua.
- Procedimiento detallado de verificación de compradores para reseñas.
- Reglas finales de anticipos para productos bajo pedido.

### Protocolo obligatorio de continuidad y documentación

El README es la fuente principal de continuidad del proyecto. Cada bloque debe documentarse aquí antes de comenzar a implementar y actualizarse durante el trabajo.

Para cada bloque mantener:
1. Objetivo, alcance y fuera de alcance.
2. Requisitos y decisiones aprobadas.
3. Archivos/componentes previstos y dependencias.
4. Criterios de aceptación y plan de pruebas.
5. Estado de implementación con cambios reales (no marcar como hecho lo planificado).
6. Registro de fallos: síntoma, prueba que lo detectó, causa confirmada o aún desconocida, corrección y resultado de revalidación.
7. Evidencia de certificación: comandos/pruebas ejecutadas y resultados.
8. Pendientes, riesgos y siguiente paso.
9. Referencias a rama, PR y commits cuando existan.

Actualizar este documento al iniciar un bloque, después de avances sustanciales, al registrar fallos/correcciones y al cerrar/certificar el bloque. El checkpoint conversacional será un resumen complementario; el README debe permitir que otro chat o colaborador retome el trabajo sin depender del historial de conversación.

### Plan de bloques propuesto

| Bloque | Alcance | Estado |
|---|---|---|
| 1 | Identidad configurable y desacoplamiento de la marca especializada en perfumería | **CERTIFICADO** — QA run #2560, SHA `4b87cdf0ed8ade4a6abaebeb87723e6a9e23be5a` |
| 2 | Categorías, plantillas y atributos de producto generalizados | **CERTIFICADO** — QA run `48143558589`, SHA `eb7052a92d0537063c825236a2fe41350439706f`; cierre README `bfa2e9c4cacc65e731d9f78c958483d7b6f0f205` |
| 3 | Catálogo público, búsqueda, filtros y fichas multicategoría | **CERTIFICADO** — QA run `48148147187`, suite imagen/PDF `48148146998`, SHA de código `13dcf1e4646fbb2b9de5391a60015b35be4c6945`; cierre documental `78e04083fb8471895b14abe54c63539ab121af81` |
| 4 | Modelo de pedidos públicos, ítems, eventos y estados | **CERTIFICADO** — PR #232, rama `feature/tienda-jb-block-4-order-domain`, SHA `0f9696dc39cf61dc7bf7caec33454bfbf8ac7cee`; JB Expert QA run `48154215816` SUCCESS (todos los pasos visuales/funcionales y de dependencias) |
| 5 | Reservas de inventario, expiración y concurrencia | **CERTIFICADO** — PR #234, rama `feature/tienda-jb-block-5-inventory-reservations`, HEAD de código certificado `92b98a0faf0bd3ff3aa1c5c00202dbafe1797412`; JB Expert QA run `48158375804` SUCCESS y smoke API `48158375858` SUCCESS |
| 6 | Integración del carrito, persistencia de solicitudes y WhatsApp | **CERTIFICADO** — [PR #236](https://github.com/JASBH121101/Perfumer-a-JB/pull/236), HEAD vigente `542e599044a8392ba68891d7ef895fa684c35272`; JB Expert QA run `48169907252`, smoke API run `48169907371` y Product Image Framing run `48169907181`: SUCCESS |
| 7 | Bandeja administrativa y gestión del ciclo de pedidos | **CERTIFICADO** — [PR #237](https://github.com/JASBH121101/Perfumer-a-JB/pull/237), HEAD `fc15ddc61fea713b5fdce7f46582e16588e6dd85`; JB Expert QA push `48184153953` y PR `48184169102`, API smoke `48184169105` y Product Image Framing `48184169143`: SUCCESS |
| 8 | Entregas, zonas, costos configurables y seguimiento | **CERTIFICADO** — PR #239, código `a06e3fbd6154649133f76a18ce5d0ce7d57b5d60`; JB Expert QA push run `48198180096`, Product Image Framing `48198190621` y Production API smoke `48198190614`: SUCCESS |
| 9 | Registro de pagos, conciliación y comprobantes | **CERTIFICADO** — PR #240 (draft, sin merge); código `1ef45c5b4a32ae09ec580847f31090fea4de2abd`; JB Expert QA `48202797026` SUCCESS; Product Image Framing `48202215598` SUCCESS y Production API smoke `48202215663` SUCCESS sobre el mismo código funcional (el SHA posterior solo amplió la allowlist CI) |
| 10 | Analítica del embudo, atención y políticas posventa | Pendiente |
| 11 | Roles, permisos y auditoría de personal | Pendiente |
| 12 | Evaluación de cuentas de clientes, reseñas, favoritos y promociones avanzadas | Pendiente |
| 13 | Alcance por definir en la planificación vigente de 14 bloques | Pendiente de documentar |
| 14 | Alcance por definir en la planificación vigente de 14 bloques | Pendiente de documentar |

La secuencia y el alcance se pueden ajustar únicamente mediante una decisión documentada; no se deben saltar dependencias de inventario, pedidos, seguridad o finanzas.

### Bloque 1 — ficha de trabajo

**Título:** Identidad configurable y desacoplamiento de Perfumería JB.

**Objetivo:** preparar la capa pública para una marca y tienda multicategoría sin romper el catálogo actual, sus enlaces, sus ajustes ni la integración existente.

**Alcance previsto:**
- Inspeccionar todas las dependencias de marca en el storefront: encabezado, pie, hero, títulos, metadatos, textos de compartir y mensajes de WhatsApp.
- Identificar cuáles valores deben centralizarse en la configuración del storefront.
- Mantener JB como emblema provisional y dejar el nombre comercial configurable/vacío hasta que se elija.
- Preparar el mensaje “Calidad, elegancia y selección” como contenido configurable.
- Adaptar la presentación al estilo lujo oscuro aprobado, respetando la estructura actual y la accesibilidad.
- Mantener compatibilidad con los temas y ajustes actuales o documentar cualquier incompatibilidad antes de cambiarla.

**Archivos candidatos a inspección (no significa que todos deban modificarse):**
- `public/index.html`
- `public/assets/store.js`
- `src/domain/storefront-settings.mjs`
- hojas de estilo y pruebas relacionadas con el storefront.
- Otros archivos solo si la búsqueda de referencias demuestra que forman parte del mismo flujo.

**Fuera de alcance del Bloque 1:**
- Generalización del modelo de categorías/productos (Bloque 2).
- Carrito persistente, pedidos públicos, reservas, pagos o entregas.
- Cambios de esquema/migraciones Neon.
- Cambios de datos comerciales reales.
- Despliegue en producción, publicación de Worker o cambios de secretos/bindings.

**Criterios de aceptación:**
1. El storefront no requiere el texto “Perfumería JB” como identidad fija.
2. Nombre, emblema y mensaje de marca se pueden controlar desde una fuente de configuración coherente.
3. No se inventa ni fija un nombre comercial definitivo.
4. Se conservan catálogo, rutas/enlaces de producto, contactos y configuración existente.
5. La presentación responde correctamente en móvil y escritorio y conserva accesibilidad básica.
6. Las pruebas existentes relevantes pasan y se agregan pruebas para la configuración/identidad nueva.
7. Las pruebas visuales comprueban encabezado, hero y pie en los tamaños soportados.
8. Se documentan regresiones, fallos y limitaciones; no se declara certificado si queda un fallo bloqueante.

**Estado inicial:** planificado; no se ha inspeccionado ni modificado código para este bloque en esta rama.

**Registro de fallos del Bloque 1:** todavía no hay pruebas ejecutadas; por tanto, no hay fallos confirmados. Los riesgos detectados a nivel de planificación son las referencias de marca dispersas y la compatibilidad con los temas/configuraciones actuales. Deben verificarse durante la inspección, no darse por confirmados.

**Cierre y certificación:** pendiente. Registrar aquí rama de trabajo, PR, commit, pruebas ejecutadas, resultados, incidencias y autorización de merge cuando corresponda.

### Controles de cambios y seguridad

- Trabajar en ramas aisladas por bloque; no desarrollar directamente en `main`.
- No fusionar PR sin autorización expresa del propietario.
- No desplegar Pages/Worker ni cambiar producción sin autorización expresa.
- No ejecutar migraciones ni modificar datos Neon sin autorización expresa.
- No cambiar secretos, bindings, rate limits, configuración de pagos ni servicios con costo sin aprobación.
- Validar primero en entorno de prueba y conservar la separación entre frontend Pages y API Worker.
- No registrar credenciales, tokens, datos personales de clientes ni secretos en este README o en commits.


### Protocolo obligatorio de implementación, QA, reparación y certificación

Ningún bloque se considera terminado por el simple hecho de que el código compile o de que una prueba aislada pase. El ciclo obligatorio es:

1. **Preparación:** documentar primero en este README qué se hará, qué se modificará, qué queda fuera de alcance, dependencias, riesgos y criterios de aceptación. Inspeccionar el estado real del repositorio antes de editar.
2. **Implementación aislada:** implementar únicamente el alcance aprobado en la rama del bloque. No tocar `main`, producción, datos reales ni servicios con costo sin autorización.
3. **Certificación inicial:** ejecutar las pruebas unitarias/integración pertinentes, `npm test` (o el comando oficial vigente), validaciones estáticas/lint/build y verificaciones de seguridad aplicables. Registrar los comandos exactos y sus resultados.
4. **QA visual y funcional con Playwright + Chromium:** usar Playwright como herramienta de automatización y Chromium como navegador/engine real para recorrer los flujos afectados. Cubrir, según aplique, escritorio y móvil, navegación, formularios, estados vacíos/carga/error, interacciones, accesibilidad básica, consola, errores de red y regresiones visuales. No basta con que la página abra: hay que verificar los componentes y recorridos del bloque.
5. **Registro de cada fallo:** anotar cada incidencia con identificador, síntoma, pasos para reproducir, entorno/tamaño de pantalla, evidencia disponible, prueba que falló, causa (confirmada o pendiente) y severidad. No ocultar fallos ni rebajar criterios para declarar éxito.
6. **Reparación:** corregir los fallos dentro del alcance aprobado. Si la causa está fuera de alcance o requiere cambiar arquitectura, datos, secretos, permisos o servicios, detener ese cambio y solicitar autorización cuando corresponda.
7. **Re-certificación completa:** después de cada reparación, repetir la prueba que detectó el fallo y las pruebas de regresión relacionadas. Antes de certificar el bloque, volver a ejecutar la suite completa pertinente y los recorridos Playwright sobre Chromium; no reutilizar resultados anteriores como evidencia de código ya modificado.
8. **Cierre de certificación:** declarar el bloque **CERTIFICADO** únicamente si todos los criterios obligatorios pasan, no quedan fallos bloqueantes/altos sin resolver y las evidencias están registradas. Si hay fallos pendientes, el estado debe ser **NO CERTIFICADO** o **BLOQUEADO**, explicando por qué.
9. **Revisión y entrega:** actualizar este README con archivos cambiados, pruebas ejecutadas, resultados, fallos y reparaciones, limitaciones, rama, commit y PR. Solicitar revisión/autorización para fusionar; la certificación técnica no equivale a permiso de merge o despliegue.
10. **Después de integrar (solo con autorización):** verificar el commit integrado y ejecutar las comprobaciones post-merge autorizadas. El despliegue de Pages/Worker y las pruebas contra producción requieren autorización separada.

#### Uso de Playwright y Chromium

- Playwright es el framework de automatización; Chromium es uno de los navegadores que Playwright puede controlar. En este proyecto se exige ejecutar los recorridos automatizados con el proyecto/navegador Chromium configurado, no solo pruebas simuladas de DOM.
- Cuando sea viable, realizar además una comprobación manual en Chromium para confirmar presentación, interacción y errores visibles.
- Registrar versión de Playwright, versión de Chromium, comando, viewport, entorno y resultado. Adjuntar capturas/trazas/video cuando la configuración disponible lo permita.
- Si Chromium no está instalado, no inicia o falla por dependencias/CI, registrar el problema como fallo de infraestructura de pruebas. No declarar aprobada la QA visual ni sustituirla silenciosamente por una prueba distinta.
- Probar otros motores (Firefox/WebKit) cuando el alcance, la compatibilidad o la infraestructura lo justifiquen; no sustituye la certificación obligatoria con Chromium.

#### Estados normalizados

- **PLANIFICADO:** alcance y criterios documentados; sin implementación.
- **EN IMPLEMENTACIÓN:** cambios en curso en rama aislada.
- **EN CERTIFICACIÓN:** implementación lista; pruebas en ejecución.
- **REPARANDO:** se encontraron fallos que deben corregirse.
- **RE-CERTIFICANDO:** se repiten pruebas tras las reparaciones.
- **CERTIFICADO:** todos los criterios obligatorios pasan y existe evidencia.
- **BLOQUEADO / NO CERTIFICADO:** hay fallos, dependencias o infraestructura pendiente.
- **LISTO PARA REVISIÓN:** certificado y preparado para PR/revisión; todavía no implica merge.
- **INTEGRADO:** merge autorizado y verificado.
- **DESPLEGADO:** despliegue autorizado y validado por separado.

**Regla de oro:** implementar → probar/certificar → reparar cada fallo → volver a probar y certificar → documentar. Repetir el ciclo hasta cumplir los criterios. Solo entonces presentar el bloque como certificado y solicitar autorización para integrarlo. Nunca afirmar que algo fue implementado, probado, reparado o certificado sin evidencia verificable.


#### Registro de ejecución — 2026-12-08

**Estado:** EN IMPLEMENTACIÓN (rama `feature/tienda-jb-block-1-identity`).

**Inicio documentado antes de modificar código:**
- Se creó la rama del Bloque 1 basada en la rama documental `docs/tienda-jb-block-1-plan`; `main` permanece intacta.
- Se inspeccionaron `public/index.html`, `public/assets/store.js`, `src/domain/storefront-settings.mjs`, `public/assets/styles.css`, `public/assets/product-detail-page.mjs`, `public/assets/catalog-pdf.js` y `package.json`.
- Se confirmó que el HTML público contiene identidad fija en metadatos, hero, sección de catálogo, sección institucional, detalle, pie y diálogo de pedido.
- `store.js` aplica actualmente configuración de plantilla/campaña, pero los textos de marca y WhatsApp están escritos directamente en el frontend.
- `storefront-settings.mjs` valida plantilla y campañas; todavía no modela identidad comercial.
- La hoja principal de estilos es `public/assets/styles.css`; no existe `public/assets/storefront.css` en la rama inspeccionada.
- El PDF del catálogo también contiene textos de marca especializados. Su desacoplamiento se revisará como parte de las salidas públicas relacionadas, sin cambiar el diseño/plantilla PDF más allá de lo necesario para quitar identidad fija.
- Se encontró que la configuración actual de storefront se persiste mediante la ruta administrativa existente. La ampliación de su esquema debe evitar migraciones si no son necesarias y preservar compatibilidad con datos antiguos.

**Decisión técnica de implementación:** centralizar la identidad pública en una configuración de marca reutilizable con valores predeterminados seguros y sanitización en el cliente. No fijar nombre comercial definitivo. No realizar migraciones de Neon ni alterar el flujo de autenticación. Antes de ampliar la persistencia administrativa, comprobar compatibilidad de lectura/escritura y evitar que las validaciones actuales descarten campos desconocidos.

**QA prevista:** suite Node existente, pruebas específicas nuevas de identidad/configuración y recorridos Playwright sobre Chromium en viewports móvil/escritorio. Si el entorno disponible no permite ejecutar Chromium, dejar el bloque sin certificar y registrar el bloqueo.

**Fallos confirmados hasta este punto:** ninguno; todavía no se han ejecutado pruebas. Los textos de marca fija descritos arriba son hallazgos de inspección, no fallos de ejecución.

**Cambios de código:** pendientes en el momento de esta anotación.


#### Avance de implementación — 2026-12-08

**Estado actual del Bloque 1:** EN IMPLEMENTACIÓN; todavía NO CERTIFICADO.

**Cambios realizados en la rama `feature/tienda-jb-block-1-identity`:**
- Se creó `public/assets/storefront-brand.mjs` para centralizar identidad configurable: nombre comercial opcional, marca corta JB, tagline, descripción, título del catálogo, textos institucionales, mensaje de contacto y logotipo.
- Se añadieron límites de longitud y normalización de textos, y validación de ruta local del logotipo para rechazar esquemas inseguros.
- Se conectó la configuración de marca al frontend público para actualizar título del documento, metadatos Open Graph/Twitter, textos marcados con atributos `data-brand-*`, año y logotipo.
- Se sustituyó el hero especializado en fragancias por una pieza visual general de Tienda JB: `public/assets/hero-tienda-jb.svg`.
- Se añadió el emblema independiente del nombre comercial: `public/assets/logo-jb-mark.svg`.
- Se generalizaron textos visibles de catálogo, búsqueda, carrito, sección institucional, pie, detalle de producto y mensaje de contacto.
- Se incorporó `tests/storefront-brand.test.mjs` con pruebas de valores predeterminados, normalización, límites, rutas de logo y uso sin DOM.
- Se conservó la configuración de campañas/plantillas existente y no se ejecutaron migraciones ni escrituras de datos.

**Incidencias detectadas y correcciones durante la implementación:**
1. La primera ubicación del módulo de identidad quedó bajo `src/domain`, inaccesible desde el frontend estático servido por Pages. Se corrigió publicando el módulo en `public/assets/storefront-brand.mjs` y ajustando la prueba para importar el archivo realmente servido.
2. Algunas sustituciones iniciales generaron secuencias literales de salto de línea en los archivos. Se normalizaron a saltos de línea reales y se volvió a guardar el HTML, JS y módulo.
3. Una aserción inicial esperaba excepción por longitud excesiva, mientras el normalizador aplica truncamiento seguro. Se corrigió la prueba para validar el límite efectivo de 60 caracteres.

**Pruebas:** se añadieron pruebas unitarias específicas, pero todavía no se ha ejecutado la suite Node ni Playwright/Chromium sobre esta rama. No declarar éxito hasta ejecutar las pruebas reales.

**Pendientes para completar el bloque:**
- Ejecutar `npm test` en CI y corregir cualquier fallo.
- Ejecutar Playwright con Chromium en escritorio y móvil; verificar hero, metadatos, catálogo, detalle, pie y carrito.
- Revisar visualmente contraste, encuadre y comportamiento responsive del nuevo hero.
- Comprobar el mensaje de WhatsApp y que no se rompan los enlaces ni navegación de producto.
- Revisar salidas públicas auxiliares (en particular PDF) y registrar explícitamente cualquier parte especializada que deba permanecer para el siguiente bloque.
- Actualizar este README con evidencias y re-certificar después de cada reparación.

**Fallos de pruebas confirmados:** ninguno todavía; las pruebas aún no se han ejecutado. **Certificación:** pendiente.


**Entrega parcial de implementación / revisión — 2026-12-08**
- PR draft #228: https://github.com/JASBH121101/Perfumer-a-JB/pull/228
- Rama: `feature/tienda-jb-block-1-identity`.
- Commit de documentación/avance: `3676583657ec27c5339764c14f3e37e1c942225e`.
- PR abierto como borrador para revisión y ejecución de validaciones; no está fusionado.
- Consulta de ejecuciones asociadas al commit no devolvió workflow runs para eventos `pull_request` ni `push` al momento de esta actualización. Por ello, no existe todavía evidencia de suite CI, Playwright o Chromium en esta rama.
- No se debe interpretar la apertura del PR como certificación. El estado permanece **EN CERTIFICACIÓN / BLOQUEADO POR EVIDENCIA DE QA PENDIENTE** hasta disponer de resultados verificables.


#### Certificación y reparación — 2026-12-08 (CI run 48123817079)

**Estado vigente del Bloque 1:** RE-CERTIFICANDO; todavía NO CERTIFICADO.

**Evidencia de la ejecución CI asociada al PR #228:**
- `JB Expert QA — Perfumería JB`: ejecución 48123817079, resultado global **failure**.
- `Product Image Framing Tests`: ejecución 48123817065, **success**.
- Auditoría independiente de dependencias: **success**.
- Suite `node --test tests/*.test.mjs`: **770 aprobadas, 0 fallidas, 0 omitidas**.
- Pruebas de contrato/migración y validación del bundle/configuración del Worker: **success**.
- Chromium se instaló y las comprobaciones locales de comparación del navegador concluyeron; la ejecución falló después en la medición de la tienda real.

**Incidencia QA-001 — espera prematura del catálogo (causa identificada en el script de medición):**
- El script `scripts/measure-live-storefront.mjs` esperaba a que `#catalog-count` coincidiera con `/productos|no disponible/`. El texto inicial `Cargando productos…` ya contiene “productos”, por lo que la espera podía terminar antes de que concluyera la primera lectura de catálogo.
- En la captura de la rama candidata, el conteo seguía en `Cargando productos…` y no había tarjetas cuando se tomaron las métricas. La respuesta GET inicial llegó posteriormente con HTTP 200, `success: true` y 4 productos; la búsqueda también respondió HTTP 200. Las imágenes quedaron todavía pendientes en el instante de la captura.
- Esto demuestra que la comprobación tomó una muestra prematura; no demuestra por sí solo un fallo del Worker/API ni autoriza a declarar que toda la interfaz ya pasó.

**Reparación aplicada en la rama del Bloque 1:**
- `scripts/measure-live-storefront.mjs` ahora espera explícitamente la respuesta GET inicial del catálogo y verifica HTTP 200 + `success: true` antes de tomar métricas.
- La espera del DOM ahora excluye el estado `Cargando`, en lugar de aceptar cualquier texto que contenga “productos”.
- La captura de imágenes espera a que los elementos terminen de cargar (con límite de tiempo) antes de calcular el resultado.
- Commit de reparación: `25b470c5aba51bee5b552b22833a9cc97dd278b9`.

**Re-certificación pendiente tras la reparación:**
- Repetir el workflow `JB Expert QA — Perfumería JB` sobre el nuevo commit.
- Confirmar catálogo inicial disponible, tarjetas renderizadas, imágenes resueltas, detalle de producto y búsqueda en ambos viewports.
- Confirmar que la suite Node y el test de encuadre PDF/imagen siguen aprobados en el nuevo commit.
- Revisar las evidencias generadas por Chromium.

**Regla de avance:** no iniciar el Bloque 2 hasta que el workflow del commit reparado finalice con éxito y la QA del Bloque 1 no conserve incidencias bloqueantes. El PR #228 permanece en borrador; `main` no se modifica y no se ejecutan migraciones ni despliegues.


**Actualización de re-certificación — 2026-12-08**
- Se agregó una prueba de regresión en `tests/live-storefront-detail-audit.test.mjs` para exigir espera de la primera respuesta de catálogo, estado DOM ya cargado y resolución de imágenes antes de medir.
- Commit de la prueba de regresión: `b7071149b9a795565e7563ac8bcc1a7ab6031e11`.
- La reparación y esta prueba ya están en la rama del PR #228. La re-ejecución completa debe usar el último commit de la rama, no la ejecución fallida anterior.
- El análisis estático JB Expert QA de la ejecución anterior puntuó **83/100** (mínimo 80), con 35 reglas ejecutadas, cero reglas con errores y sin bloqueo por hallazgos críticos ni errores de ejecución. Se registraron 40 hallazgos, principalmente avisos de tamaño y revisión estática; no sustituyen la verificación visual/funcional que quedó omitida tras el fallo anterior.
- Hasta disponer de una nueva ejecución exitosa de JB Expert QA, el Bloque 1 permanece **NO CERTIFICADO / RE-CERTIFICACIÓN PENDIENTE**. No se abre el Bloque 2.


#### Incidencia QA-002 y reparación — 2026-12-08 (CI run 48125583615)

**Resultado de la re-certificación en el commit `afd3560103b847c12dd9dfe0ad64afebd0152a55`: NO CERTIFICADO.**

El segundo workflow confirmó que QA-001 quedó corregida: la medición del catálogo real pasó, con catálogo API disponible, imágenes cargadas (8/8 en ambos viewports de la rama candidata), búsqueda y detalle funcionando. También pasaron el análisis del proyecto, la suite Node (**771/771**), el dry-run del Worker, la comparación Chromium, las auditorías responsive/accesibilidad del catálogo y Admin, matriz responsive de módulos, navegación fija y PWA Admin. El test de encuadre también pasó.

**Incidencia QA-002 — espera prematura en el test funcional de configuración del storefront:**
- La prueba `scripts/test-admin-storefront-settings.mjs` guardaba la plantilla `editorial`; el guardado y la persistencia tras recargar el Admin sí fueron correctos.
- La comprobación del catálogo público esperaba que `#catalog-count` contuviera `productos`. El marcador inicial `Cargando productos…` también cumplía esa condición, por lo que se evaluaba el atributo de plantilla antes de recibir/aplicar el GET `/api/catalog`.
- El fallo fue del sincronizador del test, no evidencia de que el Admin hubiera perdido la configuración. El workflow se detuvo en ese paso y las pruebas siguientes quedaron omitidas; por tanto, el bloque no se certificó.

**Reparación aplicada en la rama:**
- Se agregó `navigateCatalogAndWait(page, navigate)` al test funcional. La función espera el GET inicial `/api/catalog`, valida HTTP 200 y `success: true`, y después espera que el estado visible abandone `Cargando` antes de verificar tema/campaña.
- Se sustituyeron las tres esperas prematuras: navegación inicial y dos recargas del storefront.
- Se agregó una prueba de regresión que exige esperar el GET del catálogo, validar éxito y rechazar la antigua condición `includes("productos")`.
- Commit del test funcional reparado: `305e3f587e447f6e52e624edaf3a451919d2441b`.
- Commit de la prueba de regresión: `36f673721121ed088c17c5e8e518dd9f9f2f3bac`.

**Re-certificación siguiente:** repetir el workflow completo con el último SHA de la rama. El Bloque 1 permanece **RE-CERTIFICANDO / NO CERTIFICADO** hasta que el test Admin→catálogo y todos los pasos visuales/funcionales posteriores finalicen en éxito. No iniciar Bloque 2 antes de ese resultado.


#### CHECKPOINT — Re-certificación del Bloque 1 — 2026-12-08

**Código bajo prueba:** `4169b28eeb1756ea8d6d9d75311d17e75911f9ac`  
**Rama:** `feature/tienda-jb-block-1-identity`  
**PR:** [#228](https://github.com/JASBH121101/Perfumer-a-JB/pull/228)  
**Workflow principal:** [JB Expert QA run 48127202066](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48127202066) — ejecución #2557.  
**Workflow auxiliar:** [Product Image Framing Tests run 48127202027](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48127202027) — ejecución #634, **SUCCESS**.

**Evidencia verificada al registrar este checkpoint:**
- Auditoría independiente de dependencias: **SUCCESS**.
- Suite Node `node --test tests/*.test.mjs`: paso completado correctamente.
- Pruebas de contrato y migración: **SUCCESS**.
- Validación de configuración y bundle del Worker mediante dry-run: **SUCCESS**; no hubo despliegue.
- Auditoría estática del proyecto con JB Expert QA: **SUCCESS**.
- Instalación de Chromium: **SUCCESS**.
- Comparación de rendimiento y accesibilidad con Chromium: **SUCCESS**.
- Medición de la tienda pública con API real, solo GET: **SUCCESS**.
- Auditoría responsive/accesibilidad del catálogo público: **SUCCESS**.
- Auditoría responsive/accesibilidad del Admin simulado: **SUCCESS**.
- Matriz responsive de los siete módulos del Admin: **SUCCESS**.
- Auditoría funcional de navegación fija del Admin: **SUCCESS**.
- Auditoría de instalación PWA y fallback offline: **SUCCESS**.
- Prueba funcional Admin → configuración de tienda → catálogo público (regresión QA-002): **SUCCESS**.
- Auditoría funcional móvil del Admin: **EN EJECUCIÓN** al registrar este checkpoint.
- No se habían registrado pasos fallidos en el workflow vigente.

**Incidencias previas y tratamiento:**
- QA-001: espera prematura del catálogo en la medición real; reparada y cubierta por prueba de regresión.
- QA-002: espera prematura del catálogo al validar la plantilla desde el Admin; reparada con espera explícita del GET inicial y prueba de regresión. La prueba funcional corregida pasó en la ejecución #2557.
- Los workflows anteriores cancelados no se consideran certificación. Solo cuenta la ejecución completa del SHA indicado arriba.

**Estado del bloque:** **RE-CERTIFICANDO / NO CERTIFICADO** mientras falten las pruebas funcionales restantes, revisión de evidencias y conclusión exitosa del workflow principal. No iniciar Bloque 2 hasta cerrar este control.

**Seguridad y alcance conservados:** `main` sin cambios; PR sin fusionar; sin migraciones, escrituras en Neon, publicaciones Pages/Worker, cambios de secretos ni despliegues.


#### Checkpoint de re-certificación — 2026-12-08 18:13 UTC

**Estado:** RE-CERTIFICANDO; Bloque 1 NO CERTIFICADO.

- Rama: `feature/tienda-jb-block-1-identity`.
- PR: [#228](https://github.com/JASBH121101/Perfumer-a-JB/pull/228), abierto como draft; sin merge.
- Commit de código/documentación más reciente al registrar este checkpoint: `1035008bb397ee5bcfed9550780acc5526e18a8b`.
- Workflow JB Expert QA #2557, run `48127202066`, ejecutado sobre el commit previo `4169b28eeb1756ea8d6d9d75311d17e75911f9ac`: terminó `cancelled`. No constituye certificación.
- Auditoría independiente de dependencias: `success`.
- Auditoría estática/visual: pasos de auditoría, Chromium y varios módulos completados; matriz visual de plantillas cancelada y recorridos posteriores omitidos. Evidencia incompleta.
- Se solicitó reejecutar el job cancelado de auditoría visual (job `147693362408`); solicitud aceptada por GitHub. Resultado final todavía pendiente.
- No se modificó `main`, Neon, R2, secretos, bindings ni producción. No se fusionó ni desplegó.

**Criterio de salida:** repetir la certificación completa en el HEAD vigente, incluyendo Node, auditoría estática/contratos, bundle Worker sin despliegue, Playwright + Chromium en móvil/escritorio y recorridos afectados. Registrar resultados de cada job. Si el reintento aislado no reactiva los recorridos omitidos o no cubre el HEAD vigente, iniciar una ejecución integral nueva antes de certificar.

**Siguiente paso:** revisar el resultado del job reintentado; reparar cualquier fallo reproducible, actualizar este README y volver a certificar. El Bloque 2 permanece pendiente hasta que el Bloque 1 quede certificado.


#### Checkpoint de ejecución integral — 2026-12-08 18:18 UTC

**Estado:** EN CERTIFICACIÓN; Bloque 1 NO CERTIFICADO.

- HEAD de la rama y del PR #228: `868a33bd420bd6e9e6241bbabe6e19757f021408`.
- Se inició una ejecución integral nueva de JB Expert QA: run `48128380777` (#2559), sobre el HEAD actual. Al registrar este checkpoint continúa `in_progress`.
- Auditoría independiente de dependencias: en ejecución; instalación Node.js 24 iniciada.
- Auditoría estática/visual: en ejecución; instalación de dependencias del motor iniciada.
- Workflow Product Image Framing Tests: run `48128380716` (#636), sobre el mismo HEAD, terminó `success`; pasos de checkout, Node y pruebas de encuadre/Admin/PDF completados.
- El reintento de la ejecución antigua (#2557) no se usa como evidencia: quedó cancelado al iniciar su segundo intento. La ejecución integral nueva (#2559) es la referencia vigente.
- No hay autorización ni operación de merge o despliegue. `main`, Neon, R2, secretos y bindings permanecen fuera de alcance.

**Pendiente de certificación:** esperar ambos jobs de JB Expert QA, revisar cada step y sus resultados, confirmar que la matriz Chromium/Playwright de catálogo y Admin móvil/escritorio se ejecutó completa y sin omisiones. Cualquier fallo se registra, corrige y vuelve a probar en una nueva ejecución sobre el HEAD corregido.

**Regla de avance:** Bloque 2 no inicia hasta que el Bloque 1 quede CERTIFICADO. Tras certificación, preparar su checkpoint y PR aislado sin fusionar a `main` sin autorización expresa.


#### CHECKPOINT — Bloque 1 certificado / inicio Bloque 2 — 2026-12-08 18:28 UTC

**Bloque 1: CERTIFICADO.**

- Rama certificada: `feature/tienda-jb-block-1-identity`.
- PR #228: [abierto como draft](https://github.com/JASBH121101/Perfumer-a-JB/pull/228); **no fusionado**.
- SHA certificado: `4b87cdf0ed8ade4a6abaebeb87723e6a9e23be5a`.
- JB Expert QA — ejecución #2560: [48128498429](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48128498429), conclusión **SUCCESS**.
- Auditoría independiente de dependencias: **SUCCESS**.
- Product Image Framing Tests — ejecución #637 / run `48128498263`: **SUCCESS**.
- Evidencias publicadas por el workflow: `perfumeria-jb-qa-reports` y `product-image-pdf-a4-evidence`.

**Pruebas críticas aprobadas:**
- Contratos/migraciones y validación del bundle Worker en dry-run.
- Auditoría JB Expert QA, comparación Chromium y medición de tienda pública con API real (solo GET).
- Catálogo público responsive/accesibilidad.
- Admin simulado responsive/accesibilidad y matriz responsive de los siete módulos.
- Navegación fija, PWA/offline y configuración de tienda sintética.
- Auditoría funcional móvil del Admin: navegación, formularios, exportaciones y sesión.
- Plantillas/campañas, catálogo, contactos, navegación/historial y flujo comercial WhatsApp/PDF.
- Auditoría visual del catálogo PDF A4.

**Pasos condicionales no ejecutados:** el paso genérico final de auditoría responsive está condicionado en el workflow a `workflow_dispatch` con URL o a un push a `main`; no aplica a esta ejecución `pull_request`. La galería visual completa está condicionada a `workflow_dispatch`. No se consideran fallos ni bloqueos de esta certificación. Los recorridos responsive y móviles específicos del PR sí se ejecutaron y terminaron en éxito.

**Resultado:** Bloque 1 queda certificado sobre el SHA indicado. No se detectó fallo pendiente que requiriera reparación en esta ejecución. No se realizó merge ni despliegue.

#### Bloque 2 — ficha de trabajo / inicio

**Título:** Categorías, plantillas y atributos de producto generalizados.

**Objetivo:** desacoplar el modelo de producto de la perfumería y permitir categorías multicategoría mediante categorías configurables, plantillas y atributos tipados, preservando la compatibilidad con los productos y flujos existentes.

**Alcance inicial:**
- Auditar el modelo de datos y dominio actual de productos, categorías, tipos/plantillas y validaciones.
- Identificar dependencias rígidas de perfumes, body mist, sets y decants.
- Diseñar una taxonomía extensible sin introducir categorías comerciales ficticias ni alterar datos existentes.
- Definir atributos configurables/tipados por plantilla, con validación explícita y compatibilidad hacia atrás.
- Mantener lectura y edición de productos existentes; documentar cualquier transformación necesaria antes de aplicarla.
- Añadir pruebas unitarias/contratos para categorías, plantillas, atributos y compatibilidad de registros actuales.

**Fuera de alcance:**
- Rediseño del catálogo público y sus filtros/fichas (Bloque 3).
- Pedidos, carrito, reservas, inventario, pagos y entregas (Bloques 4–9).
- Migraciones o escrituras en Neon, cambios de R2/bindings/secrets y despliegues; requieren evaluación separada y autorización expresa.

**Criterios de aceptación:**
1. Las categorías y plantillas no dependen de una lista rígida exclusiva de perfumería.
2. Cada plantilla declara atributos y reglas de validación verificables.
3. Los productos actuales se pueden leer y editar sin pérdida ni cambios involuntarios.
4. Las pruebas cubren categorías nuevas, atributos opcionales/requeridos, valores inválidos y compatibilidad histórica.
5. JB Expert QA y auditoría de dependencias pasan sobre el HEAD final; fallos corregidos y re-certificados.
6. README registra decisiones, cambios, resultados y evidencias en cada checkpoint.

**Rama de trabajo:** `feature/tienda-jb-block-2-product-model`, creada desde el SHA certificado del Bloque 1 `4b87cdf0ed8ade4a6abaebeb87723e6a9e23be5a`.

**Estado inicial:** rama creada y ficha de trabajo registrada. Auditoría de código y diseño técnico pendientes. No se ha cambiado código de aplicación ni se han ejecutado migraciones. PR #228 continúa abierto y sin merge; `main` permanece intacta.


#### CHECKPOINT — Bloque 2 / primera integración de plantillas — 2026-12-08

**Estado:** IMPLEMENTACIÓN EN CURSO / NO CERTIFICADO. No se ha solicitado ni ejecutado una certificación integral todavía.

- Rama: `feature/tienda-jb-block-2-product-model`.
- Base: SHA certificado del Bloque 1 `4b87cdf0ed8ade4a6abaebeb87723e6a9e23be5a`.
- Commit de aplicación más reciente antes de este checkpoint: `f6260381f604aa36c1ef27b1fe51be5205eb01ee`.
- PR #228 del Bloque 1 continúa abierto como draft, sin fusionar.
- No se modificó `main`, no se desplegó y no se aplicó ninguna migración a Neon.

**Cambios implementados en esta etapa:**
1. Nuevo registro de plantillas en `src/domain/product-template-registry.mjs`: normalización de IDs, tipos de dato, opciones, campos requeridos/condicionales, rangos numéricos y proyección pública por allowlist.
2. Plantilla general `general-products` para productos físicos, ropa, cosméticos, accesorios, electrónica, hogar y calzado; con campos comunes como marca, modelo, condición, talla, color, material, dimensiones, peso, garantía y detalles.
3. Integración inicial con Admin Engine para seleccionar la plantilla que valida el producto, sin retirar la validación específica de perfumes, body mist, sets y decants.
4. Las categorías pueden conservar un `templateId`; el Admin incluye selector de plantilla al crear una categoría y genera campos desde las definiciones recibidas en el bootstrap.
5. El repositorio PostgreSQL incorpora lectura/escritura de definiciones de plantilla y conserva los vínculos de categoría.
6. Endpoint administrativo protegido `POST /api/admin/product-templates` para registrar definiciones validadas. Las plantillas de sistema se mantienen protegidas contra sobrescritura.
7. Site Engine y Catalog Application reciben definiciones registradas y proyectan atributos públicos de plantillas generales/custom sin exponer campos privados.
8. Migración propuesta `migrations/0020_product_templates.sql`: crea el catálogo de plantillas, conserva las cuatro plantillas históricas, agrega el vínculo de plantilla a categorías y amplía el ID de plantilla de producto. **Archivo añadido al repositorio, no ejecutado en Neon.**

**Pruebas añadidas o ampliadas (pendientes de ejecución):**
- Registro de plantillas: normalización, tipos, opciones, requeridos/condicionales, rangos, campos privados y plantilla general.
- Admin Engine: creación de productos genéricos/custom, mapeo de categorías a plantillas y rechazo de plantillas inexistentes.
- Site Engine / Catalog Application: publicación y detalle de productos genéricos con allowlist pública.
- Repositorio PostgreSQL: lectura y escritura de plantillas custom y protección de plantillas de sistema.
- Admin UI: selector de plantilla, campos dinámicos y serialización de números, booleanos y listas.

**Riesgos y dependencias por cerrar:**
- Ejecutar la suite Node y auditar fallos antes de crear la PR de certificación.
- Revisar contratos de búsqueda SQL, importación/exportación y compatibilidad histórica de productos.
- Validar la migración en revisión estática y pruebas de contrato; no se debe aplicar sin autorización separada.
- Crear PR aislada del Bloque 2 después de cerrar la integración y revisión local/estática; la certificación visual/funcional se exigirá en el workflow de PR.

**Siguiente paso:** revisar los cambios integrados del Site Engine y Admin, completar pruebas de regresión y ejecutar JB Expert QA sobre el HEAD resultante. Corregir fallos comprobados, actualizar este README y repetir la certificación. El Bloque 2 sigue abierto y no certificado.


#### CHECKPOINT — Bloque 2 / revisión de contratos y compatibilidad — 2026-12-08

**Estado:** IMPLEMENTACIÓN EN CURSO / NO CERTIFICADO.

- Rama: `feature/tienda-jb-block-2-product-model`.
- HEAD de aplicación revisado para este checkpoint: `81ff41cf0f18c48a42df02ac5ee032ee93780662`.
- PR del Bloque 1 #228 continúa abierto y sin merge.
- No se realizaron despliegues, escrituras en Neon/R2 ni cambios en `main`.

**Ajustes adicionales cerrados en esta ronda:**
- El Site Engine publica productos genéricos/custom mediante su plantilla registrada y aplica el allowlist de campos públicos.
- Los campos declarados privados por una plantilla siguen privados aunque exista una definición de campo duplicada que pretenda marcarlos como públicos o buscables.
- La búsqueda del catálogo recibe claves de búsqueda de plantillas generales y custom, además de los cuatro tipos históricos de perfumería.
- El formulario dinámico del Admin serializa números, booleanos, fechas y multiselección con el tipo esperado por el servidor.
- Se preservaron explícitamente los controles estáticos de disponibilidad `availabilityMode` y `availability` que viven fuera del editor dinámico.
- El Admin valida que el `templateId` de la categoría coincida con la plantilla seleccionada al registrar el producto.
- El registro de plantillas rechaza fechas ISO imposibles y claves duplicadas en campos de extensión.
- La caché PWA del Admin se elevó a `perfumeria-jb-admin-shell-v72`; los módulos Admin, storefront y PDF que consumen opciones de catálogo tienen URL de versión actualizada. Se agregó `/assets/catalog-options.js` a la precaché de la PWA.

**Pruebas añadidas/extendidas (todavía pendientes de ejecutar en CI):**
- `tests/product-template-registry.test.mjs`: esquema, opciones, campos requeridos, fechas, rangos y allowlist pública.
- `tests/admin-engine.test.mjs`: productos generales y custom, asignación y coherencia de plantillas.
- `tests/site-engine.test.mjs`: proyección pública general/custom y exclusión de campos privados en DTO y búsqueda.
- `tests/catalog-application.test.mjs`: recorrido de producto multicategoría en catálogo, detalle y bootstrap Admin.
- `tests/postgres-catalog-repository.test.mjs`: persistencia, lectura y protección de plantillas de sistema.
- `tests/catalog-options.test.mjs` y `tests/admin-form.test.mjs`: selector de plantilla, mapeo de categorías y serialización dinámica.
- Se actualizaron las expectativas de versiones de activos y caché PWA en las pruebas relacionadas.

**Pendiente antes de certificar:**
1. Ejecutar la suite completa y resolver los fallos reproducibles.
2. Confirmar contratos del Worker y repositorio con la migración propuesta, sin aplicarla a Neon.
3. Ejecutar JB Expert QA y sus auditorías responsive/visuales en una PR de trabajo aislada.
4. Registrar los resultados, SHA y evidencias finales en este README.

**Alcance de seguridad:** la migración `0020_product_templates.sql` solo está versionada en la rama; no se ha aplicado. No hubo cambios en `main`, producción, Neon, R2, secretos o bindings. El Bloque 2 permanece **NO CERTIFICADO**.


#### CHECKPOINT — Bloque 2 / primer ciclo CI y reparación de pruebas — 2026-12-08

**Estado:** RE-CERTIFICANDO / NO CERTIFICADO.

- Primer SHA verificado por CI: `1b1780744c07d51e17597d7a0e3c42492b6f289f`.
- JB Expert QA run `48136319106`: dependencia independiente completada **SUCCESS**; el job integral seguía ejecutándose al revisar.
- Product Image Framing and PDF unit tests run `48136319209`: **FAILURE** en `tests/admin-form.test.mjs`.
- Smoke-test de API run `48136319141`: **SUCCESS**.
- El log identificó dos aserciones desactualizadas del test Admin: una esperaba la antigua firma de `getTemplateCategories` sin las plantillas recibidas en el bootstrap; otra exigía el literal `type==="date"`, aunque el renderer admite fecha mediante la lista de tipos de input permitidos.
- Corrección aplicada solo en `tests/admin-form.test.mjs`: las aserciones ahora verifican la firma dinámica que acepta `data.productTemplates` y la expresión real `inputType=["text","number","date"].includes(type)`. No se cambió la funcionalidad para satisfacer una expectativa de test incorrecta.
- Commit de reparación: `4f5f72655d79f92ef82f685eefa9bb0285fa9fde`.
- HEAD al redactar este checkpoint: `4f5f72655d79f92ef82f685eefa9bb0285fa9fde`.

**Siguiente control:** verificar nueva ejecución automática sobre el HEAD reparado; revisar el resultado completo de Product Image Framing/PDF y del job integral JB Expert QA. Si aparece un defecto reproducible de aplicación, corregirlo y volver a certificar. No marcar el Bloque 2 como aprobado mientras falte un job obligatorio o existan pruebas fallidas/omitidas.

**Protección de alcance:** PR #229 y PR auxiliar #230 siguen abiertos en draft; sin merge. La migración `0020_product_templates.sql` sigue sin ejecutarse. Sin escrituras en Neon/R2, sin despliegue y sin modificaciones a `main`.


#### CHECKPOINT — Bloque 2 / reparación de superposición del asesor — 2026-12-08

**Estado:** REPARACIÓN APLICADA / CERTIFICACIÓN PENDIENTE.

- Ejecución integral revisada: JB Expert QA run `48136652949`, PR auxiliar #230, HEAD de merge evaluado `77dffb59c7c6985e2c48d1743bf73b19c91c4963` (incluye el HEAD de aplicación `aaa9174635150700c52e145d4fe86bb62acdd293`).
- La suite principal terminó **FAILURE** en `scripts/audit-storefront-variants.mjs`: una superposición del botón flotante Asesor JB con `#availability-filter-wrap`, plantilla `classic`, campaña `none`, viewport desktop, tema light.
- Comprobaciones previas satisfactorias: auditoría estática, contratos/migración, Worker dry-run, Chromium, rendimiento/accesibilidad, medición API solo GET, catálogo responsive, Admin responsive, matriz de siete módulos, navegación fija, PWA, configuración sintética y auditoría funcional móvil del Admin (59 checks, 0 fallos).
- Las pruebas posteriores al fallo visual quedaron omitidas; por tanto, la ejecución no certifica el Bloque 2.
- Causa técnica abordada: el control de obstrucción del botón Asesor se ejecutaba al cargar, al hacer scroll y al redimensionar, pero no observaba las mutaciones/reflujos asíncronos del catálogo que pueden mover los filtros después de la comprobación inicial.
- Reparación: se añadió un `MutationObserver` limitado a `#catalogo` para volver a programar la comprobación cuando cambian nodos, visibilidad, clases o estilos de controles del catálogo. La lógica existente sigue ocultando el botón cuando invade un control o acción de producto; no se desactiva la auditoría ni se modifica su criterio.
- Se versionó la URL de `styles.css` en `public/index.html` para evitar reutilizar una caché anterior.
- Esta reparación está en la rama del Bloque 2; requiere una nueva ejecución integral de QA sobre el nuevo HEAD.
- Sin cambios en `main`, sin merge, sin despliegue, sin escrituras en Neon/R2 y sin aplicación de migraciones.


#### CHECKPOINT — Bloque 2 / reparación de expectativas de caché en pruebas — 2026-12-08

**Estado:** REPARACIÓN DE PRUEBAS APLICADA / CERTIFICACIÓN PENDIENTE.

- Segunda ejecución integral: JB Expert QA run `48138980696` — **FAILURE** en el paso 8 (pruebas de contrato/migración). Auditoría de dependencias: **SUCCESS**.
- Pruebas de imagen/PDF run `48138981079`: **FAILURE**. Smoke test API run `48138980704`: **SUCCESS**.
- Los dos fallos reportaron las mismas cuatro aserciones obsoletas en `tests/admin-form.test.mjs`, `tests/catalog-pdf.test.mjs` y `tests/public-storefront-experience.test.mjs`: esperaban la versión anterior `20261207-catalog-heading-availability-v1` de `styles.css`, aunque la URL se actualizó intencionalmente a `20261208-advisor-obstruction-observer-v1` para invalidar la caché tras la reparación del botón flotante.
- Se actualizaron únicamente esas cuatro expectativas para validar la versión vigente del activo. No se alteró el comportamiento de la aplicación ni se relajaron criterios de QA.
- La suite unitaria reportó 157 aprobadas y 4 fallidas; las cuatro correspondían a esas referencias de versión.
- La auditoría visual completa quedó omitida al detenerse el workflow en el paso 8. La reparación del observador aún no tiene certificación visual confirmada.
- Próximo paso: ejecutar nuevamente las suites y JB Expert QA sobre el nuevo HEAD; comprobar explícitamente que la matriz visual de plantillas/campañas y las auditorías responsive/funcionales/PDF se completen sin fallos ni omisiones.
- PR #229/#230 permanecen sin fusionar. Sin cambios a `main`, sin despliegue, sin escrituras en Neon/R2 y sin aplicar `0020_product_templates.sql`.

#### CHECKPOINT — Bloque 2 / reparación de superposición Asesor JB en escritorio — 2026-12-08

**Estado:** REPARACIÓN APLICADA / NUEVA CERTIFICACIÓN PENDIENTE.

- JB Expert QA run `48139644273` sobre SHA `2c4280c8ac2bbc710d060013a1f7d4aef28f4b06`: falló en la matriz visual de plantillas/campañas.
- Fallo reproducible: el botón flotante Asesor JB se superponía a `#availability-filter-wrap` en plantilla `classic`, campaña `none`, escritorio, tema oscuro. Las auditorías funcionales previas, incluida la auditoría móvil Admin (59/59), pasaron.
- La comprobación de obstrucción ya ocultaba el botón en la mayoría de escenarios, pero esta combinación de escritorio dejó el botón visible en el borde inferior derecho, coincidiendo con el filtro de disponibilidad.
- Corrección aplicada en `public/assets/styles.css`: en viewports de escritorio (ancho mínimo 901px), el botón Asesor JB se ubica en el borde inferior izquierdo para despejar la fila de filtros alineada a la derecha. No se deshabilitó ni relajó la auditoría visual.
- Se actualizó el identificador de caché del CSS en `public/index.html` a `20261208-advisor-desktop-clearance-v1`.
- Commit CSS: `9285466aa558594a42e9b4c3a74edb8108abbb6e`.
- Commit de versión de activo y checkpoint: se registrará al completar esta actualización.
- Siguiente paso: ejecutar nuevamente JB Expert QA y la suite de imagen/PDF sobre el HEAD actualizado; confirmar que la matriz visual completa y las pruebas posteriores terminen sin fallos ni omisiones.

**Protección de alcance:** PR #229/#230 continúan abiertas en draft y sin fusionar. Sin despliegue, sin cambios a `main`, sin escrituras en Neon/R2 y sin aplicar la migración `0020_product_templates.sql`.

#### CHECKPOINT — Bloque 2 / actualización de expectativas tras el cambio de caché — 2026-12-08

**Estado:** REPARACIÓN DE PRUEBAS APLICADA / CERTIFICACIÓN PENDIENTE.

- El workflow integral iniciado tras la reparación visual evaluó el HEAD `bec8f06fa22f8277bcc947c2de9afe1c571fca8c`; la auditoría JB Expert QA seguía en curso al revisar.
- Product Image Framing Tests run `48141073206`: **FAILURE**, 157/161 pruebas aprobadas y 4 fallidas. Las cuatro fallas eran expectativas obsoletas de la URL de caché CSS anterior, no fallos funcionales: una en `tests/admin-form.test.mjs`, una en `tests/catalog-pdf.test.mjs` y dos en `tests/public-storefront-experience.test.mjs`.
- Se actualizaron las cuatro expectativas para validar `styles.css?v=20261208-advisor-desktop-clearance-v1`, que corresponde al activo actual. No se relajaron criterios de producto ni QA.
- Commits de actualización: `3e8041cf55800efe0ae32b78b5604e809c3cac28`, `05d35c4bb66c13bae862b25199d734f560b04b23`, `3d2ce996c8b8eccbcdddaabe7f498c7821cc48b1`.
- Próximo paso: volver a ejecutar la suite de imagen/PDF y la certificación JB Expert QA sobre el HEAD con las cuatro expectativas actualizadas. La matriz visual debe confirmar que el asesor ya no se superpone a los filtros en escritorio y tema oscuro.

**Protección de alcance:** PR #229/#230 siguen abiertas en draft y sin fusionar. Sin despliegue, sin cambios a `main`, sin escrituras en Neon/R2 y sin aplicar `0020_product_templates.sql`.

#### CHECKPOINT — Bloque 2 / alineación de auditoría de creación de categorías — 2026-12-08

**Estado:** ASSERTION DE QA CORREGIDA / RECERTIFICACIÓN PENDIENTE.

- JB Expert QA run `48141225315` terminó **FAILURE** en `scripts/audit-admin-catalog-settings.mjs`, después de completar las pruebas de contrato, Worker, JB Expert QA, Chromium, rendimiento/accesibilidad, auditoría responsive, matriz de módulos Admin, PWA y matriz visual de catálogo.
- El flujo real de Admin ya crea categorías enviando `{ name, templateId }` y confirma con el mensaje `Categoría creada con su plantilla de producto.`; el formulario `public/admin/index.html` incluye el selector `#category-template`.
- La auditoría estaba esperando el texto antiguo `Categoría creada.`, que ya no coincide con el mensaje vigente. Los logs confirman que la operación POST de categoría se realizó y que el fallo ocurrió únicamente al esperar el texto obsoleto.
- Se actualizó la aserción de Playwright para esperar el mensaje real del flujo actual. No se modificó el comportamiento de producción ni se relajó el criterio funcional.
- Commit de reparación de QA: `d40c540b9f0c9205f5762af4001131ac595761be`.
- Siguiente paso: ejecutar de nuevo la certificación sobre este HEAD y exigir que continúen las pruebas de navegación/historial, pedido WhatsApp/PDF, responsive/accesibilidad y PDF A4. Bloque 2 no se declara certificado hasta completar todo con éxito.

**Protección de alcance:** PR #229/#230 permanecen abiertas en draft y sin merge. Sin despliegue, sin cambios a `main`, sin escrituras en Neon/R2 y sin aplicar `0020_product_templates.sql`.


#### CHECKPOINT — Política de recertificación selectiva — 2026-12-08

**Estado:** POLÍTICA DE TRABAJO DOCUMENTADA / BLOQUE 2 EN CERTIFICACIÓN.

- A partir de este checkpoint, cuando una certificación falle, se debe identificar el job, step o suite exacta que falló, recuperar sus logs y corregir la causa raíz.
- Después de la reparación, ejecutar únicamente el job, parte o workflow afectado, siempre que sus dependencias y el alcance de la corrección permitan una validación aislada. No repetir automáticamente todo el trabajo ni la certificación completa del bloque por un fallo localizado.
- Si la corrección afecta componentes compartidos, contratos, migraciones, configuración global o invalida resultados previos, ejecutar además las pruebas de regresión estrictamente relacionadas. La certificación integral completa se reserva para cambios que realmente la requieran o para el cierre final del bloque.
- Reutilizar resultados exitosos que sigan siendo válidos para el mismo HEAD y el mismo contexto de prueba; no volver a ejecutar suites aprobadas sin una razón técnica concreta.
- Actualizar este README con el fallo, causa, reparación, job/suite reejecutada y evidencia del resultado. Evitar commits de documentación innecesarios que disparen pipelines repetidos.
- No marcar un bloque como certificado hasta que todos sus criterios obligatorios estén cubiertos por resultados vigentes y satisfactorios.

**Ejecución vigente al registrar este checkpoint:** JB Expert QA run `48143558589`, SHA `eb7052a92d0537063c825236a2fe41350439706f`. Dependencias, contratos/migraciones, Worker dry-run, auditoría estática, rendimiento/accesibilidad, medición de tienda API GET-only, auditorías responsive/funcionales Admin y catálogo, matriz visual y flujo comercial finalizaron en **SUCCESS**. La auditoría visual A4 del catálogo PDF seguía en ejecución al último sondeo. Product Image Framing Tests run `48143558709` y Production API smoke run `48143558561`: **SUCCESS**.

**Protección de alcance:** no fusionar PR #229/#230, no desplegar, no modificar `main`, no ejecutar migraciones en Neon ni escribir en Neon/R2 sin autorización explícita.


#### CIERRE DE CERTIFICACIÓN — Bloque 2 — 2026-12-08

**Estado:** CERTIFICACIÓN INTEGRAL APROBADA.

- JB Expert QA run `48143558589`, SHA evaluado `eb7052a92d0537063c825236a2fe41350439706f`: **SUCCESS**. Los dos jobs terminaron correctamente; incluida la auditoría visual A4 PDF que estaba pendiente en el checkpoint anterior.
- Product Image Framing Tests run `48143558709`: **SUCCESS**.
- Production API smoke test run `48143558561`: **SUCCESS**.
- Las auditorías obligatorias de contratos/migraciones, Worker dry-run, QA estático, dependencias, rendimiento/accesibilidad, responsive, Admin, catálogo, matriz de plantillas/campañas, navegación, flujo comercial WhatsApp/PDF y PDF A4 finalizaron sin fallos.
- Política de recertificación selectiva documentada en este README. Commit de documentación: `8402fc74ccb8e8ca39bb9e75144330279566aecb`.

**Bloque 2 certificado.** Esto no autoriza fusión ni despliegue: PR #229/#230 siguen sin fusionar; no se modifica `main`; migración `0020_product_templates.sql` no aplicada; sin escrituras en Neon/R2.


### Bloque 3 — ficha de trabajo / inicio

**Título:** Catálogo público, búsqueda, filtros y fichas multicategoría.

**Objetivo:** adaptar la experiencia pública para que productos de distintas categorías y plantillas definidas en el Bloque 2 puedan descubrirse, filtrarse y consultarse mediante fichas coherentes, sin depender de una presentación exclusiva de perfumes.

**Alcance aprobado por el plan existente:**
- Auditar el catálogo público actual, sus rutas, búsqueda, filtros, tarjetas, fichas de producto y navegación/historial.
- Conectar la presentación con categorías y atributos tipados/plantillas del Bloque 2.
- Generalizar búsqueda y filtros para atributos públicos permitidos por plantilla, respetando la allowlist del Site Engine y sin exponer campos privados.
- Diseñar fichas de producto multicategoría que presenten atributos relevantes según plantilla, con fallback seguro para productos históricos y campos ausentes.
- Mantener compatibilidad con disponibilidad, precios/monedas, imágenes, contactos comerciales, WhatsApp, PDF, enlaces compartibles y navegación existente.
- Mantener diseño responsive, accesibilidad, rendimiento y protección contra contenido HTML no confiable.

**Fuera de alcance:**
- Modelo/creación de pedidos públicos, ítems, eventos o estados (Bloque 4).
- Reservas, expiración o concurrencia de inventario (Bloque 5).
- Carrito persistente, solicitudes de compra y automatización WhatsApp (Bloque 6).
- Cambios de esquema o datos en Neon, R2, secrets/bindings o despliegues. Requieren revisión y autorización separada.

**Criterios de aceptación:**
1. El catálogo muestra correctamente productos de plantillas de perfumería y generales/custom.
2. Búsqueda y filtros solo consultan atributos declarados como públicos/buscables; los privados nunca se filtran ni se exponen.
3. Las fichas muestran atributos pertinentes por plantilla y mantienen fallback para registros históricos.
4. Las rutas directas, enlaces compartidos, back/forward e historial/scroll continúan funcionando.
5. Precios, moneda, disponibilidad, imágenes, contactos, WhatsApp y exportación PDF no sufren regresiones.
6. Responsive y accesibilidad se validan en móvil y escritorio; se revisan estados vacíos, carga, error y resultados sin coincidencias.
7. Pruebas unitarias/contrato cubren plantillas mixtas, filtros, búsqueda, ficha, privacidad y compatibilidad histórica.
8. JB Expert QA y suites específicas pasan sobre el HEAD final. Los fallos se reparan y se reejecuta únicamente el job/suite afectado cuando sea técnicamente válido.
9. README conserva checkpoints, evidencias, fallos, reparaciones y resultados.

**Rama:** `feature/tienda-jb-block-3-public-catalog`, ya existente y verificada sobre el SHA certificado/documentado del Bloque 2 `bfa2e9c4cacc65e731d9f78c958483d7b6f0f205`.

**Estado inicial:** alcance localizado en el plan de este README; rama verificada. Auditoría técnica y cambios de aplicación pendientes. No se ha creado PR, modificado `main`, fusionado, desplegado ni escrito en Neon/R2.

**Nota de planificación:** el README anterior enumeraba 12 bloques. Se conserva esa secuencia documentada y se añaden las posiciones 13–14 como pendientes de definición, sin inventar su alcance. La secuencia vigente de 14 debe quedar formalmente completada cuando estén disponibles sus títulos/alcances aprobados.

#### CHECKPOINT — Bloque 3 / inicio y protocolo de trabajo — 2026-12-08

- Bloque 2 confirmado como certificado: JB Expert QA run `48143558589` y suites complementarias `48143558709` / `48143558561`, todas en SUCCESS.
- Se documenta la regla de recertificación selectiva: ante fallo localizado, reparar causa raíz y ejecutar solo el job/parte/workflow afectado; ampliar regresión únicamente cuando la dependencia técnica lo exija. No repetir el bloque completo por defecto.
- Sin merge, despliegue, cambios a `main`, migraciones ni escrituras en Neon/R2.


#### CHECKPOINT — Bloque 3 / primera implementación multicategoría — 2026-12-08

**Estado:** IMPLEMENTACIÓN INICIAL APLICADA / CERTIFICACIÓN PENDIENTE.

- Se revisaron Site Engine, catálogo público, filtros actuales, rutas compartibles, navegación/historial, fichas de producto, contratos API y suites existentes.
- La búsqueda ya utilizaba los atributos públicos marcados como buscables por plantilla y existían filtros por categoría, segmento comercial y disponibilidad. Se conserva ese contrato y no se exponen campos privados.
- Se generalizó la presentación de tarjetas para usar el fallback neutral `Producto` en lugar de `Fragancia` cuando no exista categoría/tipo reconocible.
- Se generalizó la ficha de producto: atributos multiselección se presentan como lista legible y atributos booleanos como Sí/No; se reemplazó el fallback visual especializado de perfumería por “Imagen no disponible”.
- Se sustituyó la recomendación relacionada exclusiva por familia olfativa por una clasificación multicategoría basada en categoría, tipo de producto, marca, público cuando exista y etiquetas compartidas. El título pasó a “Productos relacionados”.
- Se versionaron los bundles públicos para invalidar caché: `store.js?v=20261208-multicategory-catalog-v1` y `product-detail-page.mjs?v=20261208-multicategory-details-v1`.
- Se actualizaron expectativas de caché en las suites afectadas y se añadieron aserciones de regresión para tarjetas/fichas multicategoría y recomendaciones generales.
- Se amplió el filtro de ramas base del workflow JB Expert QA para incluir `feature/tienda-jb-block-2-product-model`, de modo que la PR apilada del Bloque 3 pueda ejecutar la certificación integral.

**Commits de implementación relevantes:**
- `8cae6e6a3c458f328c0d19a36be88ccc065614a5` — ficha y recomendaciones multicategoría.
- `d50ea8a5d9bb35e1d9a4df8e0fe9726bddfd092b` — fallback neutral de tarjetas.
- `f84c8811015a72527bf88bf25a1fd3011fdfd586` / `e293badb3e586c355cbdf11758fc08e44329bda9` — versionado de módulos públicos.
- `690da9ab399a5d8d83d101571658e218323d6eda` / `2ac0b744c0ac47135edefe534eb8282acc95436f` — pruebas de regresión.
- `4a12a9720a0cab30e9e8206cc495b75b8d206652` — activación del workflow JB Expert QA para la base apilada del Bloque 2.

**Pendiente:** ejecución Node/Playwright/JB Expert QA en PR, revisión de evidencia visual móvil/escritorio y reparación de cualquier fallo. No declarar certificado hasta completar criterios obligatorios.

**Protección de alcance:** rama apilada sobre el Bloque 2; no merge, no despliegue, no cambios a `main`, sin migraciones ni escrituras en Neon/R2.


#### CHECKPOINT — Bloque 3 / corrección de aserciones de regresión — 2026-12-08

**Estado:** IMPLEMENTACIÓN APLICADA / CERTIFICACIÓN ACTUAL EN CURSO.

- Primera ejecución Product Image Framing Tests `48147097382` falló en las nuevas aserciones del test `tests/public-storefront-experience.test.mjs`; no reportó un defecto de ejecución de la ficha ni de la aplicación. Las aserciones estaban sobreescapadas y buscaban una forma literal distinta a la fuente.
- Se corrigieron las aserciones para comparar fragmentos exactos del código, evitando regex innecesarias. Las correcciones quedaron en commits `b443c7271a5ced87a8e98073f3332810d9c67643`, `f0662e169359592b64d512a96e048bc61f2a5bbb` y `c178b3425fd73c8bed78d89e36ee57f15b7efdb0`.
- Product Image Framing Tests run `48147333785` sobre SHA `f0662e169359592b64d512a96e048bc61f2a5bbb` terminó **SUCCESS**.
- JB Expert QA sobre ese SHA estaba en curso cuando se registró la última actualización; el nuevo HEAD `c178b3425fd73c8bed78d89e36ee57f15b7efdb0` disparó la ejecución vigente JB Expert QA run `48147366699` y Product Image Framing Tests run `48147366748`. La suite de imagen/PDF del SHA vigente terminó **SUCCESS**; JB Expert QA está en cola/pendiente de ejecución.
- No se cambia la aplicación como respuesta a estos fallos: eran expectativas de test nuevas, ya corregidas. Si vuelve a fallar un job, se inspeccionará el log y se aislará la reejecución al job afectado siempre que el SHA y el contexto permitan una validación correcta.

**Protección de alcance:** PR #231 permanece draft y sin merge. Sin despliegue, sin cambios a `main`, sin migraciones ni escrituras en Neon/R2.


#### CHECKPOINT — Bloque 3 / reparación de certificación integral — 2026-12-08

**Resultado de la ejecución integral anterior:** JB Expert QA run `48147462067` — FAILURE en pruebas de contrato/migración. No fue un fallo de infraestructura: se identificaron dos regresiones/expectativas concretas en pruebas de catálogo público.

1. `tests/catalog-availability-audience-regression.test.mjs`: la tarjeta relacionada había dejado de mostrar la audiencia normalizada y el atributo `data-audience`, además de perder la prioridad visual esperada para productos de la misma audiencia. Se restauró el distintivo de audiencia (`Mujer`, `Hombre`, `Unisex`) y se conserva la categoría como dato adicional separado. El ordenamiento por audiencia coincidente permanece activo.
2. `tests/final-audit-certification.test.mjs`: la auditoría final todavía exigía el cache-buster antiguo `store.js?v=20261207-availability-filter-v1`. Se actualizó a `store.js?v=20261208-multicategory-catalog-v1`, que es el asset real de la tienda.

**Commits de reparación:** `99f34219aa2aea7a6adc5ec02dbf2e8cf023f59c` (audiencia y categoría relacionadas) y `a1cb65e8d22236ad8a473aa22b930c25d240bac6` (expectativa de versión).

**Siguiente paso obligatorio:** ejecutar certificación integral en el HEAD con ambas reparaciones. No declarar Bloque 3 certificado hasta que JB Expert QA, las suites de imagen/PDF y las auditorías responsive/funcionales/visuales terminen satisfactoriamente. Los fallos nuevos se aislarán por log y se corregirán antes de reejecutar.

**No se ha fusionado ni desplegado.** No se modifica `main`, Neon, R2 ni migraciones.


#### CERTIFICACIÓN FINAL — Bloque 3 — 2026-12-08

<badge color="success">CERTIFICADO</badge>

**HEAD certificado:** `13dcf1e4646fbb2b9de5391a60015b35be4c6945`

**Ejecuciones oficiales sobre el mismo SHA:**
- JB Expert QA — run [48148147187](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48148147187): **SUCCESS**. Jobs completados: auditoría estática/visual opcional y auditoría independiente de dependencias; ambos SUCCESS.
- Product Image Framing Tests — run [48148146998](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48148146998): **SUCCESS**.
- Suite de contratos y migraciones: SUCCESS.
- Validación de configuración y bundle del Worker en modo dry-run: SUCCESS.
- Comparación de rendimiento/accesibilidad con Chromium: SUCCESS.
- Medición del storefront publicado mediante solicitudes GET: SUCCESS; no se realizaron escrituras.
- Auditoría responsive y accesibilidad del catálogo público: SUCCESS.
- Auditoría responsive y accesibilidad del Admin simulado: SUCCESS.
- Matriz responsive de los siete módulos Admin: SUCCESS.
- Navegación fija Admin: SUCCESS.
- PWA instalable y fallback offline: SUCCESS.
- Configuración de tienda sintética: SUCCESS.
- Auditoría funcional móvil Admin (navegación, formularios, exportaciones y sesión): SUCCESS.
- Matriz visual de plantillas/campañas del catálogo: SUCCESS.
- Auditoría funcional del catálogo, configuraciones y contactos: SUCCESS.
- Auditoría de navegación e historial público: SUCCESS.
- Auditoría comercial del catálogo (pedido WhatsApp y PDF): SUCCESS.
- Auditoría visual A4 del PDF con datos sintéticos: SUCCESS.
- Suite de imágenes/PDF: SUCCESS.

**Evidencias conservadas como artefactos de Actions:**
- `perfumeria-jb-qa-reports` — artifact ID `16208932249` (reportes y evidencias visuales).
- `product-image-pdf-a4-evidence` — artifact ID `16208847354` (evidencia PDF A4).
- Retención según GitHub Actions; descargar/conservar antes de su expiración.

**Reparaciones que quedaron cubiertas por esta certificación:** preservación de audiencia normalizada y orden de productos relacionados; expectativa del cache-buster del storefront; aserciones de regresión multicategoría.

**Estado de entrega:** Bloque 3 certificado en su rama y PR #231. PR permanece abierta en draft; no se ha fusionado. No hay despliegue ni cambios a `main`. La migración `0020_product_templates.sql` continúa sin aplicar y no se han realizado escrituras en Neon/R2.

**Siguiente paso:** Bloque 4 autorizado para iniciar en una rama apilada sobre el Bloque 3 certificado. No se autoriza merge ni despliegue; requieren permiso independiente. El Bloque 5 solo comenzará después de certificar el Bloque 4.

### Bloque 4 — ficha de trabajo / inicio autorizado

**Título:** Modelo de pedidos públicos, ítems, eventos y estados.

**Objetivo:** definir e implementar un dominio de pedidos consistente y auditable que registre solicitudes sin confundirlas con ventas confirmadas ni descontar inventario antes de la confirmación correspondiente.

**Alcance:** auditar contratos actuales de catálogo, disponibilidad, Worker, Site Engine, Admin Engine y persistencia; definir entidades y contratos de pedido, ítems, eventos e historial; establecer transiciones válidas, invariantes y timestamps; preservar snapshots de producto/precio/moneda en los ítems; separar solicitud recibida, revisión, aceptación del total, confirmación, preparación, entrega, finalización y cancelación; incorporar idempotencia y validación; mantener compatibilidad multicategoría; actualizar contratos, pruebas y documentación.

**Fuera de alcance:** reservas y expiración de inventario (Bloque 5), carrito persistente e integración WhatsApp (Bloque 6), pagos y comprobantes (Bloque 9), despliegues, escrituras reales o aplicación de migraciones.

**Criterios de aceptación:** contratos estrictos; transiciones inválidas rechazadas; eventos auditables sin exponer datos sensibles; snapshots inmutables de producto/cantidad/precio/moneda; idempotencia y prevención de duplicados; solicitudes pendientes no descuentan inventario; compatibilidad multicategoría; suites unitarias, contratos, seguridad y JB Expert QA en SUCCESS; fallos reparados y revalidados.

**Estado inicial:** autorizado para implementación. Auditoría y diseño técnico pendientes.

### Bloque 5 — ficha de trabajo / dependencia

**Título:** Reservas de inventario, expiración y concurrencia.

**Objetivo:** evitar sobreventa mediante reservas temporales seguras, atómicas y auditables.

**Alcance previsto:** reservas ligadas a pedidos/ítems con cantidad, estado y vencimiento; 12 horas como valor propuesto configurable; atomicidad y control de concurrencia; expiración, liberación y extensión autorizada; conversión de reserva a descuento definitivo sin doble descuento; flujo de pago contra entrega con liberación solo tras verificar retorno ante entrega fallida; idempotencia, recuperación y auditoría.

**Dependencia obligatoria:** Bloque 4 certificado. No iniciar antes de cerrar sus contratos de pedidos, ítems, eventos y estados.

**Fuera de alcance:** despliegue, migraciones en Neon, escrituras reales, secretos/bindings o cambios no aprobados a políticas comerciales.

**Criterios de aceptación:** invariantes de stock demostradas; pruebas deterministas de concurrencia y expiración; ausencia de sobreventa, liberación doble y descuento doble; tareas idempotentes; auditoría suficiente; suites pertinentes y JB Expert QA en SUCCESS.

#### CHECKPOINT — Bloques 4 y 5 / continuidad y autorización — 2026-12-08

- Se verificó el cierre del Bloque 3 en el README: JB Expert QA `48148147187`, suite imagen/PDF `48148146998`, SHA de código `13dcf1e4646fbb2b9de5391a60015b35be4c6945` y commit documental `78e04083fb8471895b14abe54c63539ab121af81`.
- Se corrigió la tabla general, que todavía mostraba el Bloque 3 como en implementación, y el estado general de la evolución.
- Se documentaron los alcances, exclusiones, criterios y dependencia de los Bloques 4 y 5.
- Bloque 4 autorizado para iniciar en rama aislada apilada sobre la rama certificada del Bloque 3. Bloque 5 queda bloqueado hasta la certificación del Bloque 4.
- No se autoriza merge, despliegue, cambios a `main`, aplicación de migraciones ni escrituras en Neon/R2.


#### HISTÓRICO — Bloque 4 antes de su certificación final — 2026-12-08

- Línea activa consolidada: PR #232, rama `feature/tienda-jb-block-4-order-domain`, base `feature/tienda-jb-block-3-public-catalog`.
- Código sometido a QA: `b7d080a3d1e3dd7f7f2ae2d5ef4e067edcdc9888`.
- JB Expert QA run `48152652904`: suite de contratos/migración y validación de Worker dry-run finalizaron SUCCESS; auditoría visual y responsive continúa en curso.
- Se identificó una PR duplicada (#233) con una segunda propuesta de migración `0021_public_orders.sql`; se cerró sin merge para evitar dos diseños en paralelo. La PR #232 es la única línea activa del Bloque 4.
- Bloque 5 continúa bloqueado hasta completar y certificar Bloque 4.
- No se fusiona PR #232, no se despliega, no se toca `main`, no se aplica la migración ni se escriben datos en Neon/R2.

#### HISTÓRICO — Bloque 4 / seguimiento previo al cierre — 2026-12-08 20:28 UTC

- PR #232 es la única línea activa del Bloque 4: https://github.com/JASBH121101/Perfumer-a-JB/pull/232. La PR #233 (`feature/tienda-jb-block-4-public-orders`) se verificó cerrada y sin merge; no debe retomarse.
- Run integral vigente: [JB Expert QA #48152652904](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48152652904), sobre el SHA `b7d080a3d1e3dd7f7f2ae2d5ef4e067edcdc9888`.
- Ya terminaron SUCCESS: instalación/ejecución de contratos y migraciones, validación del Worker en dry-run, comparación Chromium de rendimiento/accesibilidad, medición del storefront publicado usando GET, y auditoría independiente de dependencias. No se realizaron escrituras en los servicios.
- A las 20:28 UTC el job principal estaba ejecutando **Auditoría responsive + accesibilidad — catálogo público (PR)**; no había fallos registrados. La suite continúa en curso: no marcar Bloque 4 como certificado hasta que el job global termine SUCCESS y se revisen todos los pasos.
- La ejecución integral tarda porque incluye auditoría de rendimiento Chromium, lectura real del storefront y múltiples matrices responsive/funcionales/visuales del Admin y catálogo, aunque el cambio de este bloque sea principalmente de dominio y persistencia. Una etapa en curso no significa que haya fallado.
- Próximo paso: esperar el resultado del run vigente. Si falla, inspeccionar el paso/log concreto, reparar y volver a certificar el SHA actualizado. No iniciar Bloque 5 antes de cerrar Bloque 4.
- Sin merge, despliegue, cambios a `main`, aplicación de `0021_public_orders.sql` ni escrituras en Neon/R2.


#### CERTIFICACIÓN FINAL — Bloque 4 — 2026-12-08

**Estado:** CERTIFICADO.

- PR: #232 — rama feature/tienda-jb-block-4-order-domain.
- HEAD certificado: 0f9696dc39cf61dc7bf7caec33454bfbf8ac7cee.
- JB Expert QA run [48154215816](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48154215816): **SUCCESS**.
- Auditoría estática, contratos/migración, Worker dry-run, Chromium, medición del storefront (solo GET), catálogo y Admin responsive, navegación fija, PWA, configuración sintética, formularios/sesión móvil, matrices de plantillas, catálogo/contactos, historial público, flujo comercial WhatsApp/PDF y auditoría visual A4: **SUCCESS**.
- Auditoría independiente de dependencias: **SUCCESS**.
- La lectura de pasos del job confirmó el cierre satisfactorio, incluidos los pasos de publicación de evidencias PDF A4 y reportes QA.
- PR #232 permanece abierta en draft y sin merge. No hay despliegue ni cambios a main.
- La migración 0021_public_orders.sql está versionada; no se ha aplicado a Neon. Sin escrituras en Neon/R2.

#### CERTIFICACIÓN FINAL — Bloque 5 — 2026-12-08

**Título:** Reservas de inventario, expiración y concurrencia.

**Dependencia satisfecha:** Bloque 4 certificado sobre el SHA 0f9696dc39cf61dc7bf7caec33454bfbf8ac7cee.

**Rama/PR:** feature/tienda-jb-block-5-inventory-reservations / [PR #234](https://github.com/JASBH121101/Perfumer-a-JB/pull/234), draft, base feature/tienda-jb-block-4-order-domain.

**Implementación incorporada:**
- src/domain/inventory-reservations.mjs: TTL predeterminado de 12 horas, validación de claves de idempotencia, extensión única, límites y transiciones active → committed/released/expired, committed → return_pending, return_pending → restocked.
- migrations/0022_inventory_reservations.sql: persistencia de reservas por pedido, snapshots de ítems, eventos secuenciados e índices; amplía el ledger para reservation_commit y order_return.
- src/platform/postgres-inventory-reservation-repository.mjs: creación idempotente para pedidos aceptados; bloqueos transaccionales ordenados de pedido/productos; cálculo de disponible descontando reservas activas no vencidas; extensión, liberación, expiración y operaciones de compromiso/devolución con transacciones y ledger.
- src/worker/index.mjs: API administrativa autenticada para listar/ver detalle, crear reserva, extender, liberar, comprometer, expirar reservas vencidas y registrar devolución pendiente/reposición verificada.
- tests/inventory-reservations.test.mjs: pruebas del TTL, disponibilidad, estados, esquema, contrato de concurrencia, ledger y rutas protegidas.

**Invariantes del bloque:**
- Crear una reserva no reduce products.stock_quantity; las reservas activas reducen únicamente la disponibilidad calculada.
- Solo pedidos accepted pueden reservar inventario.
- El compromiso reduce stock físico y crea movimientos reservation_commit en la misma transacción; si alguna línea no puede descontarse, se revierte toda la operación.
- Solo se permite una extensión y debe ocurrir antes del vencimiento.
- La expiración libera disponibilidad inmediatamente por cálculo de vencimiento y el estado/evento se materializa en lecturas de reservas o nuevos intentos de reserva. No se añade cron ni conexión recurrente a Neon. La liberación manual no altera stock físico.
- Un pedido contra entrega fallido pasa a return_pending; no se repone stock hasta registrar una referencia de verificación física. La reposición y el movimiento order_return son atómicos.
- Las solicitudes administrativas pasan por la sesión del propietario y validación de origen.

**Certificación final:** <badge color="success">SUCCESS</badge>

- HEAD de código certificado: `92b98a0faf0bd3ff3aa1c5c00202dbafe1797412`.
- JB Expert QA integral [run 48158375804](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48158375804): **SUCCESS**.
- Auditoría independiente de dependencias: **SUCCESS**.
- Suite Node/contratos/migraciones: **SUCCESS**.
- Validación del bundle Worker con Wrangler `--dry-run`: **SUCCESS**.
- Auditoría JB Expert QA del proyecto: **SUCCESS**.
- Chromium: comparación de rendimiento y accesibilidad: **SUCCESS**.
- Medición del storefront real con solicitudes GET: **SUCCESS**; no se hicieron escrituras.
- Catálogo responsive/accesibilidad, Admin simulado, matriz responsive de siete módulos, navegación fija, PWA/offline, configuración sintética y QA funcional móvil: **SUCCESS**.
- Matriz visual de plantillas/campañas, auditoría funcional de catálogo/configuración/contactos, historial público y flujo comercial WhatsApp/PDF: **SUCCESS**.
- Auditoría visual PDF A4 y publicación de evidencias: **SUCCESS**.
- Smoke de API/CORS/Cloudflare Access [run 48158375858](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48158375858): **SUCCESS**.

**Artefactos de certificación:**
- `perfumeria-jb-qa-reports` — artifact ID `16214157654`, expira el 9 de diciembre de 2026 a las 20:57 UTC.
- `product-image-pdf-a4-evidence` — artifact ID `16213522819`, expira el 15 de diciembre de 2026 a las 20:57 UTC.

**Protección de alcance:** `0022_inventory_reservations.sql` está versionada y **no aplicada a Neon**. No hubo escrituras en Neon/R2, cambios a `main`, despliegues de Pages/Worker ni fusiones. PR #232 (Bloque 4) y PR #234 (Bloque 5) permanecen abiertas en draft. El commit documental posterior no cambia el código cubierto por el SHA certificado.


#### CHECKPOINT — Bloque 6 en implementación — 2026-12-08

**Título:** Integración del carrito, persistencia de solicitudes y WhatsApp.

**Dependencia:** Bloque 5 certificado (código base `92b98a0faf0bd3ff3aa1c5c00202dbafe1797412`). Rama apilada sobre `feature/tienda-jb-block-5-inventory-reservations`.

**Rama/PR:** `feature/tienda-jb-block-6-cart-persisted-requests` / [PR #236](https://github.com/JASBH121101/Perfumer-a-JB/pull/236), draft, base `feature/tienda-jb-block-5-inventory-reservations`.

**HEAD de código certificado:** `69fcf2839f7d5040e112cc4f4b9ae89d9f5060ad` (los commits documentales posteriores no modifican el código).

**Implementación en curso:**
- Carrito público persistente en el dispositivo, con validación de existencias/cantidades y recuperación tras recarga.
- Formulario de contacto de la solicitud: nombre y WhatsApp obligatorios; correo, dirección e indicaciones opcionales.
- Endpoint público `POST /api/public/orders` con validación de origen, límite de frecuencia, clave de idempotencia y protección contra manipulación de precios.
- Persistencia transaccional de pedido, snapshots de productos/ítems y evento inicial; el precio y la publicación se verifican contra Neon, nunca se aceptan precios enviados por el navegador.
- Migración `0023_public_order_customer_details.sql` para los datos de contacto de solicitudes.
- WhatsApp se abre solo después de registrar la solicitud; el mensaje incluye referencia JB y aclara que todavía no es compra confirmada ni pago.
- Solicitudes bajo pedido pueden registrarse como solicitudes; el pedido no reserva ni descuenta inventario en esta etapa.
- Suite de repositorio, dominio, API y auditoría Chromium con fixture sintético del flujo persistir → WhatsApp.

**Invariantes:**
- La solicitud no crea una venta, no cobra, no reserva inventario y no modifica stock.
- Precios, nombres y categoría son snapshots leídos desde el catálogo publicado en el servidor.
- Los reintentos con la misma clave de idempotencia devuelven la solicitud existente.
- No se registra un clic como mensaje enviado: el usuario debe confirmar el envío en WhatsApp.

**Certificación final:** <badge color="success">SUCCESS</badge>

- HEAD de código certificado: `69fcf2839f7d5040e112cc4f4b9ae89d9f5060ad`.
- JB Expert QA integral [run 48168012312](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48168012312): **SUCCESS**.
- Smoke API/CORS/Cloudflare Access [run 48168012175](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48168012175): **SUCCESS**.
- Suite Node/contratos/migraciones: **819 pruebas SUCCESS**.
- Wrangler Worker `--dry-run`, auditoría estática y auditoría independiente de dependencias: **SUCCESS**.
- Chromium rendimiento/accesibilidad y medición storefront GET: **SUCCESS**.
- Catálogo y Admin responsive/accesibilidad, matriz de siete módulos, navegación fija, PWA/offline, configuración sintética y auditoría funcional móvil: **SUCCESS**.
- Matriz visual de plantillas/campañas, catálogo/configuración/contactos, navegación/historial y flujo comercial carrito → persistencia → WhatsApp/PDF: **SUCCESS**.
- Auditoría visual A4 PDF y publicación de evidencias: **SUCCESS**.

**Artefactos de certificación:**
- `perfumeria-jb-qa-reports` — artifact ID `16222560061`, expira el 9 de diciembre de 2026 a las 21:46 UTC.
- `product-image-pdf-a4-evidence` — artifact ID `16221647414`, expira el 15 de diciembre de 2026 a las 21:46 UTC.

**Protección:** `0023_public_order_customer_details.sql` está versionada y **no aplicada a Neon**. No hubo escrituras en Neon/R2 ni despliegues. Sin cambios a `main` y sin merge. PR #236 permanece abierta en draft. El Bloque 7 puede iniciar apilado sobre este HEAD certificado.

#### CHECKPOINT — consolidación de continuidad del Bloque 6 — 2026-12-08 21:50 UTC

**Estado:** LÍNEA CANÓNICA IDENTIFICADA / PR DUPLICADA CERRADA / CERTIFICACIÓN DEL HEAD VIGENTE EN CURSO.

**Auditoría de duplicidad:**
- Se compararon las PR #235 y #236, ambas propuestas para el Bloque 6 y ambas apiladas sobre `feature/tienda-jb-block-5-inventory-reservations`.
- Se conserva como línea canónica la PR #236: `feature/tienda-jb-block-6-cart-persisted-requests`. Es la línea que contiene el carrito persistente del storefront, el historial acumulado de checkpoints de los Bloques 1–6 y la certificación previa registrada para el Bloque 6.
- La PR #235 (`feature/tienda-jb-block-6-order-submission`) implementaba una alternativa paralela con una ruta API y una propuesta de migración `0023` diferentes. Mantener ambas abiertas habría dejado dos diseños incompatibles para el mismo bloque.
- La PR #235 se cerró como duplicada/sustituida y se dejó un comentario explicando la decisión. **No se eliminó su rama ni se fusionó código.** Puede consultarse como referencia histórica, pero no debe retomarse como línea de implementación activa.
- La PR #236 permanece abierta en draft y es la única línea activa del Bloque 6.

**Estado de certificación y HEAD:**
- La certificación previa del Bloque 6 sigue siendo válida únicamente para el SHA `69fcf2839f7d5040e112cc4f4b9ae89d9f5060ad`, cubierta por JB Expert QA run `48168012312`.
- La rama canónica avanzó posteriormente hasta el HEAD `28d3f2ad657d8761219324fc08cfa097a39a865b`. Por tanto, no se debe extender automáticamente la certificación anterior a este nuevo HEAD.
- JB Expert QA run [`48169143650`](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169143650), sobre el SHA `28d3f2ad657d8761219324fc08cfa097a39a865b`, estaba **IN_PROGRESS** en la última comprobación de este checkpoint. La auditoría independiente de dependencias terminó SUCCESS; dentro del job principal, contratos/migraciones, Worker dry-run, auditoría estática, Chromium de rendimiento/accesibilidad y medición GET del storefront habían terminado SUCCESS. La matriz responsive de los siete módulos Admin era el paso en ejecución; las auditorías posteriores seguían pendientes.
- Product Image Framing Tests [run `48169143673`](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169143673): **SUCCESS** en el mismo SHA.
- Production API smoke test [run `48169143666`](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169143666): **SUCCESS** en el mismo SHA.
- **Bloque 6 no se declara nuevamente certificado sobre `28d3f2a` hasta que JB Expert QA termine SUCCESS y se confirme que no quedan pasos obligatorios fallidos, cancelados ni pendientes.** Si falla, aislar el fallo por job/paso, corregir su causa y revalidar únicamente el alcance afectado más las regresiones necesarias.

**Continuidad:**
- No iniciar el Bloque 7 sobre el HEAD nuevo mientras su certificación siga en curso. Una vez completada, documentar el SHA final y apilar el Bloque 7 sobre la rama canónica certificada.
- El cierre de la PR duplicada no autoriza merge de #236 ni de los bloques anteriores. Se mantiene el orden de certificación y autorización independiente para cualquier fusión.

**Protección de alcance confirmada:** no se modificó `main`; no hubo merge ni despliegues; las migraciones del Bloque 6 siguen versionadas y no aplicadas a Neon; no hubo escrituras en Neon/R2 ni cambios de secretos, bindings o configuración de producción. La rama de #235 se conserva sin borrar.



#### CERTIFICACIÓN FINAL ACTUALIZADA — Bloque 6 / HEAD de código certificado — 2026-12-08 21:58 UTC

**Estado:** CERTIFICADO sobre el HEAD de código `542e599044a8392ba68891d7ef895fa684c35272`. El HEAD actual de la rama es `54e9bfad5109c5188d08ac58a21658dfcf39e3a2`, un commit exclusivamente documental que actualiza este README.

- PR: [#236](https://github.com/JASBH121101/Perfumer-a-JB/pull/236), rama `feature/tienda-jb-block-6-cart-persisted-requests`, permanece abierta en draft y sin merge.
- HEAD certificado: `542e599044a8392ba68891d7ef895fa684c35272`.
- JB Expert QA integral [run 48169907252](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169907252): **SUCCESS**. Los dos jobs terminaron SUCCESS; se completaron contratos/migraciones, Worker dry-run, auditoría estática, Chromium de rendimiento/accesibilidad, medición del storefront con GET, auditorías responsive/funcionales de catálogo y Admin, navegación, PWA, flujo comercial y PDF A4. Los pasos opcionales de auditoría responsive duplicada y galería bajo demanda quedaron SKIPPED por condición del workflow, no como fallos.
- Auditoría independiente de dependencias, dentro del run JB Expert QA: **SUCCESS**.
- Production API smoke test (CORS + Cloudflare Access) [run 48169907371](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169907371): **SUCCESS**.
- Product Image Framing Tests [run 48169907181](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48169907181): **SUCCESS**.
- El commit documental `54e9bfad5109c5188d08ac58a21658dfcf39e3a2` modifica únicamente `README.md`; el código de aplicación es idéntico al HEAD `542e599044a8392ba68891d7ef895fa684c35272` sometido a todos los workflows SUCCESS. La certificación de código corresponde a ese SHA exacto.

**Protección de alcance:** la migración `0023_public_order_customer_details.sql` permanece versionada y no aplicada a Neon. No hubo escrituras en Neon/R2, despliegues ni cambios a `main`. No se realizó merge; PR #236 continúa abierta en draft. El Bloque 7 podrá prepararse apilado sobre la rama canónica actual, tomando como base el código certificado `542e599044a8392ba68891d7ef895fa684c35272` y conservando el commit documental posterior, respetando autorización y secuencia.

#### CHECKPOINT — Bloque 7 en implementación — 2026-12-08

**Título:** Bandeja administrativa y gestión del ciclo de pedidos.

**Dependencia satisfecha:** Bloque 6 certificado sobre el SHA de código `542e599044a8392ba68891d7ef895fa684c35272`. La rama de Bloque 6 incluye commits documentales posteriores, sin cambios de código.

**Rama/PR:** `feature/tienda-jb-block-7-admin-order-inbox` / [PR #237](https://github.com/JASBH121101/Perfumer-a-JB/pull/237), draft, base `feature/tienda-jb-block-6-cart-persisted-requests`.

**Implementación en curso:**
- Bandeja Admin de pedidos públicos con filtros por estado, lista, detalle de cliente/productos, totales y línea de eventos.
- Repositorio de pedidos: `listOrders` y `transitionOrder`, con actualización condicional de estado y evento auditado en el mismo batch.
- Aceptación atómica: `acceptOrderWithReservation` actualiza el pedido a `accepted`, crea la reserva, snapshot de ítems y evento de inventario dentro de una única transacción validada.
- Reglas de seguridad del ciclo: un pedido no pasa a `delivered` hasta comprometer inventario; no se cancela con reserva activa o comprometida sin liberar o registrar devolución pendiente.
- Panel de reserva: comprometer, liberar, marcar devolución pendiente y reponer solo tras referencia de verificación física.
- Navegación Admin incorpora Pedidos; el panel carga al completar la sesión y se adapta a móvil/tablet/desktop.
- Auditoría funcional móvil ampliada para sembrar un pedido sintético y ejecutar el ciclo recibido → revisión → confirmación → aceptado/reservado → comprometido → devolución pendiente → reposición verificada → cancelado.

**Invariantes:**
- Aceptar y reservar es atómico; si falta stock o falla una validación, el estado del pedido y la reserva se revierten juntos.
- El movimiento de inventario ocurre al comprometer la reserva, no al aceptar.
- Una devolución no repone stock hasta completar la verificación física.
- Toda transición requiere motivo y se registra con actor y secuencia.
- La bandeja exige sesión administrativa; las mutaciones validan same-origin y sesión.

**Certificación:** pendiente. Ejecutar JB Expert QA integral, smoke API, Chromium y auditoría funcional móvil. Reparar cada fallo y volver a certificar el HEAD actualizado. No declarar Bloque 7 certificado hasta que todos los runs terminen SUCCESS y se revisen sus pasos.

**Protección:** sin cambios a `main`, sin merge ni despliegues. No aplicar migraciones ni realizar escrituras en Neon/R2 productivos. El QA usa datos sintéticos en el entorno aislado. Bloque 8 queda bloqueado hasta certificar Bloque 7.


#### Registro de reparación QA — Bloque 7 — 2026-12-08

- La ejecución JB Expert QA [run 48173240229](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48173240229) y su ejecución paralela de push [run 48173231319](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48173231319) detectaron dos aserciones de contrato desactualizadas tras ampliar la navegación Admin a ocho módulos.
- `scripts/audit-admin-fixed-navigation.mjs` y `scripts/audit-admin-responsive-modules.mjs` ya recorren los ocho módulos, incluido Pedidos; el fallo estaba en las pruebas de contrato, que aún exigían la lista de siete módulos y el antiguo nombre del paso del workflow.
- Se alinean `tests/admin-fixed-navigation-audit.test.mjs` y `tests/main-branch-qa-completeness.test.mjs` con la matriz de ocho módulos y el nombre vigente del paso. La certificación integral continúa pendiente de revalidación sobre el nuevo HEAD.
- En el SHA anterior, API smoke [run 48173240195](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48173240195) y Product Image Framing [run 48173240325](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48173240325) terminaron SUCCESS.


#### Registro de reparación QA — navegación fija móvil — 2026-12-08

- En JB Expert QA [run 48173571269](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48173571269), los contratos Node, el Worker dry-run, la auditoría del proyecto, Chromium de rendimiento/accesibilidad, la medición GET del storefront, la auditoría responsive del catálogo/Admin y la matriz responsive de los ocho módulos terminaron SUCCESS.
- Falló únicamente el paso de navegación fija: en el viewport `small-mobile` de 320 px, la cuadrícula de ocho columnas redujo el botón Inicio a 39,25 px, por debajo del objetivo táctil de 44 px.
- Se corrige la navegación móvil para mantener una única fila fija desplazable horizontalmente cuando los ocho destinos no caben; cada botón mantiene un mínimo de 44 px, con scroll snapping y sin barra visual permanente. Se agrega una prueba de contrato CSS para evitar regresiones.
- Los demás checks externos de ese SHA ya pasaron: API smoke y Product Image Framing SUCCESS. Se debe revalidar el job integral sobre el nuevo HEAD antes de declarar certificado el Bloque 7.


#### Registro de reparación QA — auditoría funcional móvil — 2026-12-08

- En JB Expert QA [run 48174615734](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48174615734), todos los pasos hasta la matriz responsive de ocho módulos y la navegación fija terminaron SUCCESS.
- Falló únicamente la auditoría funcional móvil porque aún esperaba exactamente 7 botones y recorría una lista fija de 7 secciones. El Admin ya expone 8 módulos, incluido Pedidos; el flujo funcional de la propia auditoría ya contiene el ciclo integral de la bandeja de pedidos y reservas.
- Se actualizan el contador, la lista de navegación y la etiqueta de resultado a los ocho módulos, y se añade una prueba de contrato para impedir que la auditoría móvil vuelva a omitir Pedidos.
- Smoke API y Product Image Framing en el SHA anterior terminaron SUCCESS; la nueva certificación debe cubrir el HEAD posterior.


#### Registro de reparación QA — bandeja de pedidos en preview sintético — 2026-12-08

- En JB Expert QA [run 48175690725](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48175690725), la matriz responsive de ocho módulos, navegación fija y PWA terminaron SUCCESS. La auditoría móvil avanzó hasta el flujo de Pedidos y falló por una brecha del laboratorio QA: el preview local no tenía endpoints sintéticos para `POST /api/public/orders`, `GET /api/admin/public-orders`, detalle, transiciones ni acciones de reserva; generaba un 404 al abrir Pedidos. El mismo tramo reabría Catálogo sin volver a abrir su subvista Productos después de recargar, por lo que no encontraba el producto sintético.
- Se agregan handlers aislados en memoria para solicitudes públicas, bandeja/detalle Admin, transiciones y ciclo de reservas (activar, comprometer, devolución pendiente y reposición verificada). Los handlers requieren la sesión sintética para las acciones Admin y no usan Neon, R2 ni servicios de producción. Crear una solicitud no descuenta stock; el stock solo cambia al comprometer o reponer una reserva, conforme al escenario QA.
- La auditoría vuelve a abrir explícitamente la subvista Productos tras recargar y antes de publicar la solicitud de prueba. Se añaden pruebas de contrato para que los endpoints sintéticos y el aislamiento local permanezcan cubiertos.
- Esta reparación corrige el entorno QA y el escenario funcional automatizado; no altera rutas del Worker de producción, esquema ni datos reales. Debe volver a certificarse sobre el nuevo HEAD.


#### Registro de reparación QA — fixture de producto del ciclo de pedidos — 2026-12-08

- JB Expert QA [run 48177395056](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48177395056), sobre `b84e9270a15dbf5ec48989791c9d3c443ccf5a0f`, confirmó SUCCESS en auditoría independiente de dependencias y en los pasos de auditoría estática, contratos, Worker dry-run, Chromium, storefront GET, catálogo/Admin responsive, ocho módulos, navegación fija y PWA. Falló únicamente la auditoría funcional móvil en el cierre del ciclo Pedidos.
- El log aisló la causa: el escenario CRUD previo elimina correctamente `qa-product-1`; el escenario de pedidos intentaba reutilizar ese producto deliberadamente eliminado. No era una regresión del módulo Pedidos, sino una dependencia rota entre dos fixtures del mismo guion.
- Se cambia el escenario final para crear un producto sintético independiente `QA Admin Inbox Product`, recuperar su ID real desde el bootstrap Admin aislado, publicarlo y usar ese ID dinámico en la solicitud pública. Se añade una aserción de contrato para evitar reutilizar productos eliminados.
- No se cambian rutas ni lógica de producción, esquema, datos reales o servicios externos. Se vuelve a certificar el job funcional sobre el nuevo HEAD.


#### Ajuste de consistencia del fixture de pedidos — 2026-12-08

- El escenario de pedidos ahora crea y persiste `QA Admin Inbox Product` como producto nuevo; la aserción de snapshot del detalle debe validar ese nombre, no el producto CRUD eliminado/editado de una fase anterior. Se alinea la aserción y se refuerza el contrato estático.


#### Registro de reparación QA — payload de reposición verificada — 2026-12-08

- En JB Expert QA [run 48178595703](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48178595703), el flujo móvil llegó hasta el cierre de reserva: solicitud creada, tres transiciones de pedido, compromiso de inventario y devolución pendiente terminaron correctamente. Falló la acción de reposición porque el UI real envía `verificationReference` sin `reason` (el Worker acepta un motivo por defecto), mientras el mock sintético exigía `reason` para todas las acciones.
- Se alinea el preview local con el contrato del repositorio/Worker: para `restock`, un motivo opcional usa el valor predeterminado `Devolución física verificada y repuesta`; la referencia física sigue siendo obligatoria. Se añade prueba de contrato.
- La auditoría registró 54 comprobaciones previas sin errores de consola ni solicitudes externas; el único error runtime fue el HTTP 400 de reposición sintética. Esta corrección afecta solo al mock en memoria y no modifica el Worker ni los datos reales.


#### Registro de reparación QA — navegación previa al cierre de sesión — 2026-12-08

- En JB Expert QA [run 48179721089](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48179721089), el flujo funcional móvil completó 56 comprobaciones; se creó la solicitud pública, se revisó, aceptó y reservó, se comprometió el inventario, se registró devolución pendiente, se repuso con referencia física verificada y se canceló el pedido. No hubo errores runtime ni solicitudes externas. Falló únicamente la aserción de cierre porque el botón `#logout-button` permanece oculto fuera de la subvista Cuenta.
- Se ajusta el guion de auditoría para navegar explícitamente a Configuración → Cuenta después de completar/cancelar el pedido y antes de comprobar el botón de cerrar sesión. Se refuerza el test de contrato para mantener esa secuencia.
- No se modifica lógica de producto ni datos; el arreglo es exclusivamente de navegación en el escenario de QA.

#### CERTIFICACIÓN FINAL — Bloque 7 — 2026-12-08

**Estado:** CERTIFICADO sobre el HEAD exacto de código `fc15ddc61fea713b5fdce7f46582e16588e6dd85`.

- PR: [#237](https://github.com/JASBH121101/Perfumer-a-JB/pull/237), rama `feature/tienda-jb-block-7-admin-order-inbox`, permanece abierta en draft y sin merge.
- JB Expert QA por push [run 48184153953](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48184153953): **SUCCESS**. Los jobs de auditoría estática/visual y dependencias terminaron SUCCESS; 35 pasos completados, cero fallos.
- JB Expert QA de la PR [run 48184169102](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48184169102): **SUCCESS**. Ambos jobs terminaron SUCCESS; 35 pasos completados, cero fallos.
- Production API smoke test [run 48184169105](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48184169105): **SUCCESS**.
- Product Image Framing Tests [run 48184169143](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48184169143): **SUCCESS**.
- La auditoría funcional móvil pasó el ciclo sintético completo: solicitud, revisión, aceptación/reserva, compromiso, devolución pendiente, reposición con referencia física verificada y cancelación. No se reportaron errores de runtime ni solicitudes externas inesperadas.
- La matriz visual de plantillas/campañas completó 240 combinaciones (4 plantillas × 10 campañas × 3 viewports × 2 temas); catálogo, Admin, navegación, PWA, PDF A4 y publicación de evidencias terminaron correctamente.

**Protección:** no se modificó `main`; PR #237 sigue sin merge. No hubo despliegues ni escrituras en Neon/R2 productivos; el QA utilizó previews y fixtures sintéticos. No se cambiaron secretos, bindings, servicios con costo ni configuración de producción.


### Bloque 8 — ficha de trabajo

**Título:** Entregas, zonas, costos configurables y seguimiento.

**Dependencia:** Bloque 7 certificado sobre `fc15ddc61fea713b5fdce7f46582e16588e6dd85`. La rama del Bloque 8 se apila sobre ese HEAD; no modifica ni fusiona las ramas anteriores.

**Objetivo:** permitir configurar cobertura y tarifas reales de entrega, cotizar el costo para una solicitud y registrar su ejecución/seguimiento, sin inventar precios o plazos ni exponer información privada del cliente.

**Alcance previsto:**
- Modelo de zonas de entrega configurable: nombre, cobertura/municipios o referencias de cobertura, estado activo/inactivo y notas operativas.
- Tarifas por zona y moneda admitida por la tienda, sin conversión automática entre NIO y USD. Las tarifas se introducen desde Admin; no se codifican precios supuestos.
- Configuración de operadores/transportistas y ventanas o rangos estimados de servicio, siempre introducidos por el administrador. No presentar un plazo cuando no exista configuración verificable.
- Cotización de entrega antes de confirmar el total. Si el destino no está cubierto o no tiene tarifa configurada, la solicitud puede quedar marcada como cotización manual pendiente; no se inventa un costo.
- Snapshot de zona, modalidad/operador, moneda, costo y rango comunicado en la solicitud/pedido para que cambios posteriores de configuración no alteren pedidos históricos.
- Panel Admin para asignar zona/operador, confirmar el costo, preparar y registrar movimientos de entrega con fecha, actor y motivo.
- Seguimiento con referencia aleatoria no enumerable y eventos ordenados. La consulta pública devuelve solo referencia, estado, fechas y mensajes operativos seguros; no debe exponer teléfono, dirección completa, notas privadas, datos de pago ni identificadores internos.
- Separar el estado logístico del estado comercial del pedido. La entrega final debe respetar las invariantes del Bloque 7: inventario comprometido antes de completar la entrega y retorno físico verificado antes de reponer stock.
- Manejo de incidencias, intento fallido y retorno; liberar/reponer inventario solo mediante las acciones seguras del ciclo de reservas existente, sin atajos.
- Diseño responsive y accesible para cliente y Admin, con pruebas sobre direcciones de Granada y envíos nacionales mediante datos sintéticos, no clientes reales.

**Fuera de alcance:**
- Pasarelas, cobros, conciliación, anticipos y comprobantes financieros (Bloque 9).
- Integración en tiempo real con APIs externas de transportistas, GPS o rastreo por geolocalización.
- Tarifas, cobertura o tiempos preconfigurados que no hayan sido proporcionados y aprobados por el propietario.
- Despliegue, escritura en Neon/R2 productivos, cambios de secretos/bindings o activación de servicios con costo.

**Criterios de aceptación:**
1. Admin puede crear, editar, activar/desactivar zonas y mantener tarifas por moneda sin conversiones implícitas.
2. La cotización aplica únicamente tarifas activas configuradas; un destino sin cobertura/tarifa pasa a cotización manual sin inventar importes.
3. Pedido conserva snapshot de tarifa, zona, operador y rango ofrecido aunque cambie después la configuración.
4. Los estados/eventos logísticos son auditables y no se confunden con los estados comerciales definidos en Bloques 4 y 7.
5. La referencia pública de seguimiento es no enumerable y la respuesta no filtra datos personales ni campos internos.
6. Las transiciones de despacho, entrega fallida, retorno y entrega completada respetan reserva/inventario; no se entrega sin inventario comprometido ni se repone sin verificación física.
7. API Admin requiere sesión y same-origin; consulta pública limita campos y aplica controles contra enumeración/abuso.
8. Catálogo/seguimiento/Admin funcionan en móvil, tablet y escritorio con estados vacíos, errores y solicitudes pendientes claramente comunicados.
9. Pruebas Node cubren dominio, cotización, snapshot, permisos, privacidad y transiciones; Chromium cubre flujo funcional, responsive, accesibilidad y tracking.
10. QA usa previews aisladas y datos sintéticos; ningún test escribe en Neon/R2 productivos.

**Archivos candidatos a inspección (no implica que todos deban modificarse):**
- `src/domain/` y `src/platform/` para dominio/repositorios de entrega.
- `src/worker/index.mjs` para rutas Admin y consulta pública protegida.
- `public/assets/admin-public-orders.js`, el módulo de pedidos y las vistas del storefront para integrar cotización/seguimiento.
- `public/admin/index.html`, `public/index.html`, estilos y navegación si la inspección confirma que hacen falta.
- `migrations/` solo si el modelo requiere persistencia nueva; toda migración se versiona, se valida con tests y no se aplica a Neon productivo.
- `tests/` y `scripts/` para contratos y auditorías sintéticas.

**Plan QA y protección:** ejecutar primero pruebas de dominio/contratos y Worker dry-run; después JB Expert QA completo, API smoke solo si se justifica por cambios API, y auditoría visual/funcional con Chromium. Ante un fallo, aislarlo por job/paso, reparar y repetir únicamente el alcance afectado más las regresiones necesarias. No declarar certificado hasta SUCCESS completo. No modificar `main`, fusionar PR, desplegar, aplicar migraciones, escribir en Neon/R2 ni cambiar secretos/bindings sin autorización expresa.

**Estado inicial:** ficha documentada; inspección e implementación todavía no iniciadas.


#### CHECKPOINT — auditoría de estado y control de certificación selectiva — 2026-12-08

**Estado real del Bloque 8 al auditar:** IMPLEMENTACIÓN NO INICIADA; NO HAY CERTIFICACIÓN EN EJECUCIÓN.

- PR #239: abierta en draft, sin merge; rama `feature/tienda-jb-block-8-delivery-zones-tracking`, base `feature/tienda-jb-block-7-admin-order-inbox`.
- HEAD auditado: `7ad037f2fcebb4736a7b64d01aa98523e1da4182`; commit `docs: certify block 7 and plan block 8 delivery`.
- La PR tiene 1 commit y 1 archivo modificado: `README.md` (68 adiciones, 3 eliminaciones). No hay cambios de aplicación del Bloque 8.
- Consultas de workflow para ese SHA: eventos `pull_request` y `push` sin ejecuciones asociadas. Estado combinado del commit: sin checks registrados.
- Conclusión: la ficha del Bloque 8 está documentada, pero GitHub no está certificando el Bloque 8; no se debe presentar como implementación ni certificación en curso.
- Dependencia confirmada: Bloque 7 certificado en `fc15ddc61fea713b5fdce7f46582e16588e6dd85`. PR #237 permanece abierta en draft, sin merge.

**Regla obligatoria de certificación selectiva — aplica al Bloque 8 y a todos los bloques siguientes:**
1. Antes de ejecutar QA, registrar en este README el alcance, HEAD, criterios de aceptación y workflows esperados.
2. Revisar el resultado de cada workflow y cada job. Un bloque no se declara certificado mientras quede una comprobación obligatoria ejecutándose, fallida, cancelada o sin evidencia válida.
3. Ante un fallo, abrir los logs del job fallido, localizar el step y la causa raíz; registrar síntoma, causa, reparación y SHA afectado en este README.
4. Después de reparar, reejecutar solamente el job fallido mediante la acción de re-run de ese job. Si fallaron varios jobs independientes, reejecutar solo esos jobs. No relanzar el workflow completo por defecto.
5. Si el fallo está dentro de una suite ejecutada como un step indivisible, corregirlo y ejecutar esa suite/comando de forma aislada cuando el workflow lo permita; repetir además únicamente las regresiones directamente afectadas.
6. Conservar como evidencia los jobs que ya pasaron cuando correspondan al mismo HEAD de código y al mismo contexto. Una modificación de código invalida las evidencias que dependan del área modificada; no invalida automáticamente jobs independientes.
7. Repetir una certificación integral solo cuando cambie una dependencia compartida/global, cambie el contrato de integración, la reparación afecte varias áreas, se invalide materialmente la evidencia previa o lo exija un criterio obligatorio explícito.
8. Mantener el README actualizado en cada checkpoint sustancial: inicio, avance de implementación, fallo detectado, reparación aplicada, revalidación y cierre certificado. Cuando sea posible, incluir la actualización documental en el mismo commit funcional para evitar ejecuciones redundantes; no ocultar ni declarar aprobado un resultado pendiente.
9. No hacer merge, despliegue, migraciones en producción, escrituras en Neon/R2, cambios de secretos/bindings ni activar servicios con costo sin autorización expresa.

**Siguiente acción:** inspeccionar los contratos de pedidos, reservas e inventario del Bloque 7; implementar el dominio de entregas sobre esta rama y preparar sus pruebas aisladas. La certificación del Bloque 8 comenzará únicamente cuando exista un HEAD de implementación listo para QA.



#### CHECKPOINT — Bloque 8 / dominio, persistencia inicial y API — 2026-12-08

**Estado:** IMPLEMENTACIÓN PARCIAL; NO CERTIFICADO.

**Avances incorporados en la rama del Bloque 8:**
- `src/domain/order-deliveries.mjs`: estados/transiciones logísticas, normalización de zonas y cobertura, tarifas por moneda, operadores y rangos de entrega; cotización configurada/manual/recogida; eventos con actor, motivo y mensaje público opcional.
- `src/platform/postgres-order-delivery-repository.mjs`: persistencia de zonas y tarifas, operadores, snapshots por pedido, referencia de tracking aleatoria y eventos; lectura administrativa y proyección pública limitada.
- `migrations/0024_order_deliveries.sql`: esquema versionado para zonas, tarifas, operadores, entregas y eventos. **No aplicado a Neon.**
- `tests/order-deliveries.test.mjs`: pruebas iniciales de normalización, moneda, cotización, ETA, transiciones y contrato de migración.
- `src/worker/index.mjs`: rutas administrativas autenticadas para zonas, transportistas, cotización y cambios de estado; endpoint público GET de seguimiento con respuesta sin PII y rate limit.
- Se amplió `.github/workflows/jb-expert-qa.yml` para incluir la rama del Bloque 8 tanto en pushes como en la matriz de PR apiladas.

**Revisiones y reparaciones durante la implementación:**
- Una aserción inicial esperaba que USD no tuviera tarifa, aunque el fixture sí define una tarifa USD. Se corrigió para validar USD=200 unidades menores y exigir cotización manual para EUR no configurado.
- El primer guard del endpoint de transición buscaba la reserva mediante un `orderId` no definido por el contrato de esa ruta. Se reparó para resolver el pedido desde `order_deliveries` usando el ID de entrega antes de comprobar el estado de la reserva.
- El evento inicial de cotización ahora registra como tipo el estado real (`quoted` o `assigned`) y no fuerza `quoted` cuando ya se asignó operador.

**Commits de referencia hasta este checkpoint:**
- Dominio: `edc9e96d6dcc6d8cd64b4cefd6d1fd7df2aa2d93`.
- Repositorio inicial: `dc2ba11b11998bb80b86ac0ade8a93db0a6c2da4`; corrección del evento: `5cb10d1b3a2b8817e6c3c98478d9cdb40ab61484`.
- Migración: `697b12c08cf51ccc3372d49c167701ccc4c4043c`.
- Pruebas: `417e3267012a882053bd490ce75bfcbb2de6468f`; corrección de moneda: `17cfdd50ae1f28ac0e0519278b5bb048ac3fd521`.
- API Worker: `dc17de47388bbb478e766808e451c1e968b6d2e2`; corrección del guard de reserva: `6cdfa47aad4ea1081bbb86bb7a2c640845a2e1dd`.
- Workflow QA: `d6aef49e5b7528249734c1ec03e6c3c44c1dcb4f`.

**Pendiente antes de certificar:** integrar la UI Admin y flujo de seguimiento; añadir pruebas de repositorio/API y cobertura de seguridad; comprobar ejecución de Node, Worker dry-run, JB Expert QA y smoke aplicable en previews. La consulta de Actions hasta el HEAD previo a la ampliación del workflow no devolvió runs ni checks, por lo que no se atribuye ningún resultado SUCCESS a este bloque.

**Protecciones:** PR #239 permanece draft y sin merge; no se modifica `main`; no se despliega Pages/Worker; migración 0024 no aplicada; sin escrituras Neon/R2 ni cambios de secretos/bindings.

**Protección de alcance:** no se modificó `main`, no hubo merge ni despliegue, ni escrituras en Neon/R2, ni cambios en secretos/bindings.


#### CHECKPOINT — Bloque 8 / fallo del Project Auditor y reparaciones — 2026-12-08

**Estado:** IMPLEMENTACIÓN AVANZADA / RECERTIFICACIÓN SELECTIVA EN CURSO; NO CERTIFICADO.

**Primera ejecución integral y causa confirmada:**
- JB Expert QA push run `48190209886`, job `147915772266` (`Auditoría estática y visual opcional`) terminó **FAILURE** en el step `Ejecutar JB Expert QA — auditoría del proyecto`. Los steps previos de contratos/migración (840 tests), Worker dry-run, dependencia independiente y smoke de API habían terminado **SUCCESS**.
- Project Auditor: 35 reglas ejecutadas, 0 errores de ejecución; score **78/100**, mínimo requerido **80/100**. Especialistas: Code Quality 45, Security 95, Dependencies 100, Database 60, Language 100.
- Hallazgos de severidad media: índices de soporte ausentes para algunas referencias FK y módulo `public/assets/admin-public-orders.js` de 724 líneas. El workflow detuvo el job tras el fallo del auditor; los steps posteriores de Chromium, responsive, navegación, Admin y PDF quedaron **SKIPPED**, no aprobados.
- Run adicional: Product Image Framing Tests `48190218094` SUCCESS; Production API smoke `48190218114` SUCCESS.

**Reparaciones aplicadas en la rama (sin relajar reglas ni reducir el umbral):**
- `migrations/0024_order_deliveries.sql`: índices para `delivery_zone_rates(currency_code)`, `order_deliveries(zone_id)`, `order_deliveries(carrier_id)`, `order_deliveries(currency_code)`, más índices de soporte para `public_orders(currency_code)` y `public_order_items(currency_code)`. Se conserva la restricción UNIQUE de `order_deliveries(order_id)` y no se agrega un índice duplicado para esa clave.
- Módulo de pedidos reducido de 724 a **626 líneas** al extraer configuración de zonas/operadores a `public/assets/admin-delivery-settings.js`. El módulo separado implementa alta/edición/activación y desactivación de zonas y operadores, conserva el estado activo/inactivo al editar y carga tarifas por moneda.
- Se renovó la clave de caché del módulo separado a `delivery-settings-v2`.
- `src/domain/order-deliveries.mjs`: validación explícita del método `delivery/pickup`, bandera manual booleana y bloqueo de teléfono/correo en mensajes públicos.
- `tests/order-deliveries.test.mjs`: pruebas para método inválido, flags no booleanos, PII en mensajes públicos y contratos del módulo CRUD del Admin. Se eliminó un import no usado detectado por auditoría.
- La migración `0024` permanece versionada y **no aplicada** a Neon.

**Historial de revalidación:**
- HEAD actual de trabajo: `f21b78ea6c492c8a7d7e0927d15804c6e30a28f8`.
- JB Expert QA push run `48191013493` (run #2700): registrado como **pendiente** en este checkpoint. Falta leer su conclusión/jobs/steps; no atribuir SUCCESS todavía.
- Los resultados exitosos del HEAD anterior no certifican los cambios posteriores. Se conservan como evidencia histórica, no como aprobación del HEAD actual.

**Pendiente:** revisar el resultado de run `48191013493`; si falla, abrir logs del job/step exacto, registrar causa y reparar; volver a lanzar solo ese job o suite y las regresiones directamente relacionadas. Completar después los steps de Chromium/responsive/funcionales que aún no tengan evidencia vigente. Mantener PR #239 en draft, sin merge ni despliegue.

**Protección:** no se modificó `main`, no se desplegó Pages/Worker, no se aplicó `0024` a Neon, no hubo escrituras en Neon/R2 ni cambios de secretos/bindings.


#### CHECKPOINT — Bloque 8 / fallo de contratos, corrección de regex e integración con el ciclo comercial — 2026-12-08

**Estado:** IMPLEMENTACIÓN AVANZADA / QA DEL HEAD ACTUAL EN CURSO; NO CERTIFICADO.

**Fallo localizado en la segunda ejecución:**
- JB Expert QA push run `48191013493` (run #2700), job `147918562223`, step `Ejecutar pruebas de contrato y migración`: **FAILURE**.
- Resultado Node: **842/843 PASS**, 1 FAIL. Único fallo: `tests/order-deliveries.test.mjs`, prueba `public delivery event messages reject phone numbers and email addresses`.
- Causa raíz confirmada: los patrones de teléfono/correo en `src/domain/order-deliveries.mjs` quedaron doblemente escapados en el literal regex y no detectaban los datos de prueba. El control existía, pero su expresión no coincidía con los valores.
- Reparación: se corrigieron los escapes para detectar direcciones de correo y secuencias telefónicas. Commit: `a57a0f9f13dc379232a477ab0327f575c332f89b`.
- Auditoría de dependencias en el run #2700: **SUCCESS**. El job de QA se detuvo en Node, de modo que los steps posteriores quedaron sin resultado; no se presume éxito para Chromium, responsive o PDF en esa corrida.

**Integración funcional adicional cerrada antes del siguiente QA:**
- `src/worker/index.mjs`: el pedido comercial no puede pasar a `awaiting_customer_acceptance` ni a `accepted` sin una cotización logística persistida; no puede pasar a `in_transit` sin que la entrega esté `dispatched`; no puede pasar a `delivered` hasta que la entrega logística esté `delivered`. Se mantienen además las protecciones de reserva/compromiso/reposición del Bloque 7. Commit: `48242ee58f7a8ae7c740922ced619f379d8046be`.
- `public/assets/admin-public-orders.js`: el Admin oculta las transiciones comerciales hasta que se cumplan esos prerrequisitos; el mensaje WhatsApp de cotización incluye subtotal de productos, costo de entrega, total estimado y una aclaración de que el pedido aún requiere confirmación y no constituye venta ni pago. El subtotal persistido de productos no se altera. Commit: `40e013074d4ab870ea9506707890fc27fd7aebbd`; ajuste de gating UI: `15ba56ff621d0d01de58563841da66dccca91321`.
- `tests/order-deliveries.test.mjs`: contratos para requisitos de cotización/despacho/entrega y desglose comercial enviado por WhatsApp. Commits: `4e2772039c114b1b662cdb1b0f5590b06ce456e1`, `e89985e407cd657044671817d8d6ba84e1c0626e`, `c9a3565d272df3b150ff768dd2144c34b5c7977b`.

**Revalidación vigente:**
- HEAD de código: `c9a3565d272df3b150ff768dd2144c34b5c7977b`.
- JB Expert QA push run `48191491208` (run #2715): **IN_PROGRESS**; contratos (843 tests), Worker dry-run, Project Auditor y dependencias ya están SUCCESS; Chromium y auditorías de navegador continúan.
- Las corridas intermedias `48191303387` (push) y `48191312334` (PR) fueron canceladas por la regla de concurrencia al recibirse nuevos commits. No se cuentan como certificaciones. En SHA anterior `a57a0f9`, el smoke API y Product Image/PDF figuraron SUCCESS, pero no se transfieren automáticamente al HEAD actual porque después se modificó el Worker y el Admin.
- Verificar todos los jobs del run #2715 y registrar sus resultados exactos. Ante un fallo, reparar causa raíz y validar únicamente el job/suite afectado y las regresiones relacionadas.

**Estado de fusión y datos:** PR #239 continúa draft y sin merge. No despliegues; migración `0024` no aplicada a Neon. Sin escrituras en Neon/R2 ni cambios de secretos/bindings.


#### CHECKPOINT — Bloque 8 / revalidación progresiva del run #2715 — 2026-12-08

- Run JB Expert QA: `48191491208`, HEAD de código `c9a3565d272df3b150ff768dd2144c34b5c7977b`.
- Job independiente de dependencias `147920186931`: **SUCCESS**.
- Job de auditoría estática/visual `147920187387`: sigue **IN_PROGRESS** al guardar este checkpoint.
- Steps ya terminados en SUCCESS: Node contracts/migrations; Worker Wrangler dry-run; Project Auditor; baseline de comparación; instalación de Chromium; previews aisladas.
- La suite de contratos incluye la reparación del patrón de detección de PII, los guards de ciclo logístico/comercial, los contratos de Admin y el desglose WhatsApp.
- El step activo al actualizar: `Auditoría responsive + accesibilidad — catálogo público (PR)`, posterior a la comparación de rendimiento/accesibilidad Chromium. Aún faltan la matriz visual y las auditorías funcionales/navegación/PDF siguientes del mismo job.
- Este checkpoint es documental y no cambia código. No se atribuye certificación final hasta que el job termine y se revisen todos los steps.



#### CHECKPOINT — Bloque 8 / smoke y suite de imágenes sobre el HEAD de código — 2026-12-08

HEAD probado: `c9a3565d272df3b150ff768dd2144c34b5c7977b`.

- Product Image Framing Tests, run `48191498038` (#725): **SUCCESS**.
- Production API smoke test (CORS + Cloudflare Access), run `48191498202` (#1389): **SUCCESS**.
- JB Expert QA asociado al evento `pull_request`, run `48191498191` (#2716): **CANCELLED**. Se mantiene como ejecución duplicada no válida para certificación; la ejecución push #2715 es la que está siguiendo la matriz completa.
- JB Expert QA push run `48191491208` (#2715): job de dependencias SUCCESS; job principal IN_PROGRESS. Node contracts, Worker dry-run, Project Auditor y Chromium de rendimiento/accesibilidad SUCCESS; auditoría responsive catálogo todavía activa al momento de este checkpoint.
- Los resultados de smoke e imagen/PDF corresponden al mismo SHA de código c9; el commit README posterior no altera el código probado.



#### CHECKPOINT — Bloque 8 / responsive y accesibilidad — 2026-12-08

Sobre el HEAD de código `c9a3565d272df3b150ff768dd2144c34b5c7977b`, JB Expert QA run `48191491208` (#2715):

- Comparación Chromium de rendimiento/accesibilidad: **SUCCESS**.
- Auditoría responsive + accesibilidad del catálogo público: **SUCCESS**.
- Auditoría responsive + accesibilidad del Admin simulado: **SUCCESS**.
- Matriz responsive de los ocho módulos Admin: **IN_PROGRESS** al guardar este checkpoint; incluye el nuevo módulo Pedidos.
- La medición storefront contra API real permanece `SKIPPED` por condición del workflow para esta rama; no fue una ejecución fallida.
- Sin defectos nuevos reportados hasta este punto. La certificación continúa abierta mientras corren matriz de módulos, matriz visual, catálogo funcional, navegación y auditoría PDF.



#### CHECKPOINT — Bloque 8 / carga de zonas antes de cotizar — 2026-12-09

- Run PR anterior `48192662416` (#2726): falló únicamente el step `Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión`; **56 checks pasaron y 0 aserciones de los checks auxiliares fallaron**, pero el escenario nuevo no encontró la zona guardada en el selector de cotización.
- Causa raíz: `loadOrder()` renderizaba el detalle y el formulario de cotización **antes** de ejecutar `deliverySettings.load()`. El formulario leía las listas de zonas/operadores vacías; la carga posterior no volvía a renderizarlo.
- Reparación: `public/assets/admin-public-orders.js` ahora carga zonas y operadores antes de `renderDetail()`. Commit `75b5be98519e9ae1ce47f7bfa2a7eccc10397c53`.
- Regresión cubierta en `tests/order-deliveries.test.mjs`: exige que `deliverySettings.load()` preceda al render del detalle. Commit `c10cb877fa78f9d930369ca80eb19d52f7198b65`.
- El resto del run #2726: auditoría de dependencias, auditoría de código, responsive de catálogo/Admin, matriz de ocho módulos, navegación fija, PWA y configuración de tienda: **SUCCESS**. El test móvil llegó hasta crear zona y operador; falló al poblar el selector de zona.
- **Estado:** reparación subida; certificación del Bloque 8 sigue abierta hasta repetir y aprobar el step móvil y los pasos de catálogo/PDF que dependen de él. No repetir los jobs que ya pasaron.
- Sin merge, deploy, escrituras a Neon/R2 ni cambios en producción.



#### CHECKPOINT — Bloque 8 / auditoría móvil de cotización — 2026-12-09

**Estado:** IMPLEMENTACIÓN AVANZADA; RECERTIFICACIÓN ABIERTA. No declarar certificado hasta cerrar las ejecuciones del HEAD actual.

**Resultado del HEAD anterior f9d4237fb6fa614082f0de8aceb20d36d17ddb3f:**
- JB Expert QA push run 48196261279 (#2744) y PR run 48196269991 (#2745): ambos terminaron **FAILURE** en un único step: `Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión`.
- Auditoría de dependencias en ambas ejecuciones: **SUCCESS**.
- Antes del fallo pasaron contratos/migración, Worker dry-run, Project Auditor, comparación Chromium de rendimiento/accesibilidad, responsive del catálogo y Admin, matriz responsive de ocho módulos Admin, navegación fija, PWA/offline y configuración sintética de tienda.
- La auditoría móvil registró 56 comprobaciones aprobadas y 0 fallos en su contador auxiliar; la aserción final falló por validez del formulario de cotización: `destinationArea` estaba vacío (`Please fill out this field`). La ejecución confirmó que los registros sintéticos de zona y operador se habían creado. Los pasos posteriores quedaron SKIPPED y no se cuentan como aprobados.
- Product Image Framing run 48196270107 y Production API smoke run 48196270034: **SUCCESS** sobre el SHA anterior. Estos resultados no certifican el nuevo HEAD.

**Ajuste de auditoría aplicado:**
- En `scripts/audit-admin-mobile-functional.mjs`, el flujo ahora selecciona primero zona y operador, luego rellena `destinationArea` y comprueba explícitamente que el valor permanezca `Granada QA` antes de validar el formulario y enviar la cotización.
- Commit de ajuste: `d0aa76f806079b91f28e100e5e72ea933d5c6f74` (`test: stabilize delivery quote mobile audit input`).
- La nueva aserción distingue un fallo de persistencia del destino antes de llegar al envío.

**Nueva revalidación para el HEAD d0aa76f806079b91f28e100e5e72ea933d5c6f74:**
- JB Expert QA push run 48197383639: **IN_PROGRESS** al guardar este checkpoint.
- JB Expert QA PR run 48197393415: **IN_PROGRESS** al guardar este checkpoint.
- Revisar el step móvil; si vuelve a fallar, diagnosticar su nueva aserción/log y corregir la causa concreta.
- La modificación de este README no altera código y queda fuera de los filtros `paths` del workflow principal.

**Protecciones:** PR #239 sigue abierta en draft. Sin merge, despliegue, aplicación de migración 0024, escrituras en Neon/R2, cambios de secretos/bindings ni activación de servicios con costo.


#### CHECKPOINT — Bloque 8 / contrato de cobertura en preview sintético — 2026-12-09

**Resultado de la nueva ejecución sobre d0aa76f806079b91f28e100e5e72ea933d5c6f74:**
- Se corrigió el llenado de `destinationArea`, y la validación HTML del formulario pasó. La solicitud autenticada de cotización alcanzó el endpoint de preview, pero este respondió HTTP 409: `Seleccioná una zona activa que cubra el destino.`
- El fallo ocurre en el servidor local de preview, que mantiene zonas/carriers en memoria sintética y compara el destino con los elementos de `zone.coverage`; no es una escritura ni una lectura en Neon/R2 productivos.
- El problema no queda atribuido todavía a la lógica de producción: el step anterior no registró el contenido de la zona ni el cuerpo exacto de la solicitud, por lo que la causa inmediata del desacuerdo de cobertura requiere evidencia adicional.

**Reparación de la auditoría aplicada:**
- El test ahora consulta las zonas y operadores guardados en el API sintético, exige zona activa, cobertura no vacía y tarifa NIO; selecciona los IDs devueltos por ese API y usa el primer elemento de `coverage` como destino de la cotización.
- También compara los IDs seleccionados en el formulario y, si el endpoint vuelve a fallar, adjunta al mensaje de aserción el payload real enviado y la zona persistida para identificar qué dato no coincide.
- Commit: `a06e3fbd6154649133f76a18ce5d0ce7d57b5d60` (`test: bind delivery quote audit to persisted zone coverage`).

**Revalidación:** el cambio toca `scripts/`, por lo que inicia una nueva ejecución completa del workflow principal según sus filtros configurados. Los jobs y pasos que ya pasaron en ejecuciones anteriores se conservan como evidencia histórica, pero esta nueva ejecución debe cerrar el step móvil y los pasos posteriores para certificar el HEAD actual.

**Protecciones:** PR #239 sigue en draft. Sin merge, deploy, migraciones aplicadas, escrituras en Neon/R2 ni cambios de secretos/bindings.


#### CIERRE — Bloque 8 / entregas, zonas y seguimiento — 2026-12-09

**Estado final: CERTIFICADO en rama; PR #239 permanece abierta en draft y sin merge.**

**Código validado:** `a06e3fbd6154649133f76a18ce5d0ce7d57b5d60`.
**HEAD actual de la rama:** `4827750a7cc0a2c2e2f134d1060a216783f109cf`; este último commit añade únicamente el checkpoint documental de cierre. No cambia el código incluido en el SHA certificado.

**Evidencia obligatoria, toda sobre el mismo SHA de código `a06e3fb`:**
- JB Expert QA push run `48198180096`: **SUCCESS**. Job de auditoría estática/visual `147943339220`: **SUCCESS**. Job independiente de dependencias `147943339668`: **SUCCESS**.
- Product Image Framing Tests run `48198190621`: **SUCCESS**.
- Production API smoke test (CORS + Cloudflare Access) run `48198190614`: **SUCCESS**.
- Steps de Chromium de rendimiento/accesibilidad, responsive de catálogo y Admin, matriz de los ocho módulos Admin, navegación fija, PWA/offline, configuración de tienda sintética, auditoría funcional móvil, matriz visual del catálogo, catálogo funcional, navegación/historial, flujo comercial WhatsApp/PDF y auditoría visual A4: **SUCCESS**.
- En la prueba móvil se validó la creación de zona y operador, consulta de los datos guardados, selección de sus IDs, coincidencia del destino con una cobertura persistida, creación de la cotización, transiciones comerciales/logísticas, despacho, intento fallido, retorno y reposición física verificada; exportaciones PDF/JSON/CSV y sesión también quedaron dentro del flujo aprobado.
- Los pasos condicionales marcados como SKIPPED no se contabilizan como aprobados; no alteraron la conclusión SUCCESS del job ni dejaron jobs obligatorios fallidos o pendientes.

**Incidencias cerradas durante la certificación:**
- Regresión de la carga de zonas/operadores antes de renderizar la cotización; corregida y cubierta por test.
- Auditoría móvil que enviaba el destino vacío tras seleccionar los controles; orden de interacción corregido y valor comprobado explícitamente.
- Cotización sintética con destino no alineado a la cobertura devuelta por API; la auditoría ahora deriva el destino desde la zona persistida y registra payload/zona en caso de error.

**Protecciones y cierre:**
- PR #239 continúa abierta en draft, base `feature/tienda-jb-block-7-admin-order-inbox`; no se fusionó ni se desplegó.
- Migración `0024_order_deliveries.sql` permanece versionada y no aplicada a Neon. Sin escrituras en Neon/R2, modificaciones de `main`, cambios de secretos/bindings ni servicios de pago activados.
- Bloque 8 queda cerrado como certificado en su rama. El siguiente bloque debe comenzar siguiendo el orden planificado y su propio checkpoint.

#### CHECKPOINT — Bloque 9 / ledger de pagos, abonos, comprobantes y conciliación — 2026-12-09

**Estado:** IMPLEMENTACIÓN EN CURSO; NO CERTIFICADO. Este checkpoint conserva el avance para reanudar sin reconstruir el contexto.

**Rama de trabajo:** `feature/tienda-jb-block-9-payments-reconciliation-receipts`, creada desde el HEAD documentado de la rama del Bloque 8 `90e1cdafa3980f9fa8fcf73a3d17b08cef1895a7`. No se modifica `main` ni se fusiona PR #239.

**Alcance implementado hasta este checkpoint:**
- `src/domain/public-order-payments.mjs`: normalización estricta de importes en unidades menores, moneda ISO de tres letras, métodos permitidos, referencia y nota con límites, fecha recibida y referencia única de comprobante.
- `migrations/0025_public_order_payments.sql`: ledger independiente de pagos, eventos de auditoría, estados recibido/anulado, referencias únicas, claves foráneas e índices de consulta. Migración solo versionada; NO aplicada a Neon.
- `src/platform/postgres-public-order-payment-repository.mjs`: lectura de historial/saldo, registro atómico condicionado al estado confirmado del pedido, moneda exacta, saldo pendiente (incluye tarifa de entrega), conciliación por fecha/moneda/método y prevención de sobrepagos.
- `src/worker/index.mjs`: endpoints Admin autenticados para historial/registro de pagos y conciliación; validación same-origin en escrituras y respuestas 400/404/409 diferenciadas.
- `public/assets/admin-public-orders.js` y `public/admin/index.html`: UI para registrar abonos, ver saldo/historial, imprimir comprobantes y consultar conciliación por rango de fechas.
- `public/assets/styles.css`: estilos responsive de los nuevos controles.
- `tests/public-order-payments.test.mjs`: contratos iniciales para validación, importes, moneda, métodos, fechas y referencias de comprobante.

**Commits de implementación registrados:** `cca482e`, `2019c28`, `41c8b29`, `33d0ba9`, `0a6eda9`, `5d81e42`, `63ee12a`, `433cc2a`, `40fbbb2`, `73fd829`, `97ae177`.

**Pendiente obligatorio antes de certificar:** ejecutar la suite Node completa y los workflows de JB Expert QA, revisar jobs/steps del HEAD exacto; corregir únicamente el job/step fallido y repetirlo junto con regresiones relacionadas. Verificar además que el adaptador PostgreSQL y el contrato de migración coincidan con el esquema actual; completar pruebas de persistencia/transacción y visuales responsive. No declarar certificado por el mero hecho de tener código o commits.

**Protecciones:** PR #239 permanece abierta en draft y sin merge; este bloque tampoco se fusiona ni despliega. Migración `0025` NO aplicada a Neon; no se realizaron escrituras en Neon/R2, cambios en `main`, secretos ni bindings. No se activaron proveedores de pago ni servicios con costo.

#### CHECKPOINT — Bloque 9 / primer QA, causa raíz y reparación de fechas — 2026-12-09

- JB Expert QA PR run `48200934968`, sobre HEAD `b62fe5550e3d2c65d9904514030089e46bb139dc`: job independiente de dependencias **SUCCESS**; job estático/visual **FAILURE** en el step `Ejecutar pruebas de contrato y migración`.
- Resultado de Node: **850 PASS / 1 FAIL**. El único fallo fue `tests/admin-date-format.test.mjs`: el test exige que todos los controles de fecha Admin usen el formato explícito DD/MM/AAAA y prohíbe `type="date"`. La causa fue que los dos filtros nuevos de conciliación se añadieron con controles HTML nativos `type="date"`, rompiendo la convención existente.
- Reparación aplicada: ambos filtros usan `data-date-format="dmy"`, el módulo Admin comparte `setDayFirstDateInputValue` y `readDayFirstDateInputValue`, y el contrato de fechas ahora cuenta los diez controles y valida los dos nuevos filtros. Commits: `e461ffd`, `8cd4619`, `aeaff58`.
- Product Image Framing run asociado al SHA anterior: **SUCCESS**. Production API smoke run asociado al SHA anterior: **SUCCESS**. Esos checks se conservan como evidencia de ese SHA; falta repetirlos sobre el HEAD reparado.
- La suite no se declara aprobada todavía. Esperar la nueva ejecución del job principal y comprobar que Node contracts, Worker dry-run y los pasos visuales/funcionales restantes terminan. Si aparece otro fallo, corregir solo su causa y repetir la suite afectada.

**Protecciones:** PR #240 sigue en draft, sin merge. Migración `0025` no aplicada a Neon; sin despliegue, escrituras en Neon/R2, cambios de `main`, secretos ni bindings.

- **Revisión del segundo intento:** el run `48201046306` volvió a fallar en la misma prueba de convención de fechas, aunque el formulario propio del Bloque 9 ya usaba DD/MM/AAAA. La inspección del HTML completo encontró un panel de conciliación duplicado con IDs distintos y dos controles `type="date"` sin integración; ese bloque duplicado era el que mantenía viva la regresión.
- **Reparación adicional:** se eliminó el panel duplicado y se conservó una única conciliación conectada al endpoint, usando los controles Admin segmentados y compartidos. Commit: `7f02594`. La nueva ejecución debe confirmar que no quedan controles nativos de fecha ni listeners huérfanos.

#### CERTIFICACIÓN — Bloque 9 / pagos, abonos, comprobantes y conciliación — 2026-12-09

**CERTIFICACIÓN HISTÓRICA DEL BASELINE ORIGINAL; RECERTIFICACIÓN DE POLÍTICA EN CURSO**

- PR #240: `feature/tienda-jb-block-9-payments-reconciliation-receipts` → rama del Bloque 8; permanece abierta en draft y sin fusionar.
- Código funcional certificado: `fae1f45a1f0fe925a39ceb77bda499c8da93eaf0`.
- JB Expert QA integral: run `48202797026`, SHA `1ef45c5b4a32ae09ec580847f31090fea4de2abd`, **SUCCESS**. La diferencia respecto del SHA funcional es únicamente la allowlist del workflow para las ramas 9–12.
- Product Image Framing: run `48202215598`, **SUCCESS**.
- Production API smoke (CORS + Access): run `48202215663`, **SUCCESS**.
- Contratos y migraciones: **855/855 PASS**; Worker dry-run y auditoría del proyecto completados; comparación Chromium, responsive, accesibilidad y pruebas funcionales del workflow integral completadas sin fallos.
- Reparaciones certificadas: formato DD/MM/AAAA en conciliación, IDs estables en controles segmentados y eliminación de un panel de conciliación duplicado. Se registraron fallos iniciales y sus causas en los checkpoints anteriores.
- Migración `0025_public_order_payments.sql` solo versionada; NO aplicada a Neon. Sin escrituras en Neon/R2, sin cambios en `main`, sin despliegue y sin servicios de pago/costo activados.

**Resultado histórico:** el baseline original quedó certificado en su SHA. La actualización de política comercial del Checkpoint Maestro v1.0 requiere una recertificación separada; no considerar cerrada esa recertificación hasta que el nuevo HEAD obtenga SUCCESS.

#### CHECKPOINT — CI para certificación de Bloques 9–12 — 2026-12-09

- Se detectó que `.github/workflows/jb-expert-qa.yml` limitaba los eventos `push` y `pull_request` a ramas base hasta el Bloque 8. Eso impedía que PRs encadenadas desde los Bloques 9+ ejecutaran el motor principal.
- Se amplió la allowlist de ambos eventos para las ramas de Bloques 9, 10, 11 y 12 en el Bloque 8 (commit `087ef6a22241538a492b28e116ff337da2919e1a`) y se conservó la misma allowlist en esta rama (commit `1ef45c5b4a32ae09ec580847f31090fea4de2abd`).
- Este cambio habilita QA; no modifica lógica de tienda, no cambia `main`, no fusiona PRs ni despliega. La configuración deberá extenderse cuando se definan las ramas 13 y 14.


#### CHECKPOINT — Bloque 9 / alineación con el Checkpoint Maestro Tienda JB v1.0 — 2026-12-09

**Estado:** RE-CERTIFICACIÓN DE POLÍTICA EN CURSO. El baseline funcional original conserva su evidencia histórica; este checkpoint no declara certificada la política nueva hasta que finalicen los workflows sobre el HEAD corregido.

**Decisión vinculante aplicada al ledger online:** los cobros de pedidos aceptan únicamente transferencia (`transfer`), efectivo (`cash`) y contraentrega (`cash_on_delivery`). Tarjeta (`card`), “otro” (`other`) y otros métodos no aprobados se rechazan en operaciones nuevas.

**Ajustes incorporados en esta rama:**
- `src/domain/public-order-payments.mjs` y migración `0025_public_order_payments.sql`: allowlist limitada a los tres métodos aprobados.
- `public/assets/admin-public-orders.js`: etiquetas del historial y selector de abonos alineados con transferencia, efectivo y contraentrega; no ofrece tarjeta ni “otro”.
- `public/admin/index.html`: cache-buster del módulo de pedidos actualizado.
- `public/admin/sw.js`: shell PWA Admin v73 y precarga del módulo de pedidos.
- Pruebas de contrato actualizadas para aceptar los tres métodos y rechazar tarjeta, “otro” y valores no permitidos; expectativas de cache actualizadas a v73.

**Migración y seguridad:** `0025_public_order_payments.sql` permanece versionada y NO aplicada a Neon. Sin escrituras en Neon/R2, sin cambios a `main`, sin merge, sin deploy y sin cambios de secretos/bindings.

**Pendiente de certificación:** ejecutar sobre el HEAD resultante Node contracts, Worker dry-run, JB Expert QA con Chromium, responsive, flujos Admin, Product Image Framing y Production API smoke. Si falla un job, corregir su causa y repetir solo ese job más sus regresiones afectadas; no declarar certificado hasta que la evidencia final sea SUCCESS.


#### CHECKPOINT — Bloque 9 / primer QA de recertificación de métodos — 2026-12-09

- HEAD probado: `c9ae1fd31c9a196837bbafa6bd284f8e5ccfccb1`.
- JB Expert QA run `48215486505`: **FAILURE** en el step `Ejecutar pruebas de contrato y migración`. Auditoría de dependencias independiente: **SUCCESS**.
- El workflow se detuvo antes de Worker dry-run, JB Expert QA audit, Chromium, responsive, accesibilidad y recorridos funcionales; esos pasos quedaron SKIPPED y no se consideran aprobados.
- Fallo 1, `tests/public-order-payments.test.mjs`: la regex de la prueba de migración tenía paréntesis sobreescapados y buscaba barras invertidas que no existen en el SQL. La migración sí contenía la allowlist correcta de tres métodos.
- Fallo 2, `tests/suppliers-procurement.test.mjs`: una expectativa histórica todavía exigía el shell PWA v72 después de la renovación deliberada a v73. El recurso y su precarga estaban actualizados.
- Reparación aplicada: se corrigió únicamente la regex del contrato y se actualizó la expectativa de cache a v73. No se relajaron validaciones funcionales.
- **Siguiente paso:** repetir el workflow sobre el nuevo HEAD y continuar corrigiendo exclusivamente las incidencias reales que detecte. La recertificación del Bloque 9 permanece ABIERTA.
- Sin merge, sin deploy, sin aplicación de migraciones a Neon, sin escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Bloque 9 / segunda recertificación — cache PWA heredado — 2026-12-09

- HEAD probado: `e31f8d27366cc25c038fc30b4cc41eb901a85162`.
- JB Expert QA run `48215712041`: **FAILURE** en el step `Ejecutar pruebas de contrato y migración`; auditoría independiente de dependencias: **SUCCESS**.
- Resultado de la suite: **842 PASS / 13 FAIL**. Los trece fallos correspondían a contratos de PWA que aún esperaban el shell v72; el shell real está en v73 e incluye la precarga de `admin-public-orders.js`. No se halló en esta ejecución una regresión funcional de las funciones de pago.
- Suites corregidas exclusivamente en sus expectativas de versión: `admin-compact-organization`, `admin-content-height-compact`, `admin-currency-settings`, `admin-dashboard-compact`, `admin-dashboard-inventory-blocks34`, `admin-operational-compact`, `admin-operations-navigation`, `admin-product-form-ergonomics`, `admin-responsive-consistency-block4`, `admin-text-field-cleanup`, `campaign-templates`, `catalog-qr-sharing` y `finance-date-presentation`.
- No se cambió la lógica, no se borraron aserciones y no se rebajaron los criterios de prueba.
- Worker dry-run, motor JB Expert QA/Chromium, responsive, accesibilidad y recorridos Admin quedaron SKIPPED porque el step de contratos falló primero; todavía no existe certificación visual/funcional del HEAD.
- **Siguiente paso:** ejecutar el workflow integral sobre el HEAD corregido y continuar corrigiendo únicamente las suites que fallen. La recertificación del Bloque 9 sigue ABIERTA.
- Sin merge, sin deploy, sin migraciones aplicadas, sin escrituras Neon/R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 9 / cobertura completa de workflows — 2026-12-09

- JB Expert QA run `48216028456`, HEAD `e45d770d5a2287dd6959c6afd1aaceb9e15e6b4e`: **SUCCESS**. Contratos/migraciones **855/855 PASS**, Worker Wrangler dry-run **SUCCESS**, auditoría del proyecto JB Expert QA **SUCCESS**, auditoría independiente de dependencias **SUCCESS**.
- Los pasos de Chromium, comparaciones, responsive, accesibilidad y recorridos visuales/funcionales quedaron **SKIPPED** porque el push de la rama Block 9 no estaba incluido en las condiciones internas que habilitan esas fases. No se registra como aprobación visual.
- Reparación de CI en curso: el workflow JB Expert QA ahora aplica las fases completas a cualquier rama `feature/tienda-jb-block-*`, no solo a los bloques 7–8; se extiende el filtro de ramas de push y PR para cubrir bloques futuros.
- Los workflows Product Image Framing y API smoke read-only se habilitan también en ramas `feature/tienda-jb-block-*`; el smoke conserva su comprobación GET/CORS/Access, sin escrituras.
- **Pendiente:** repetir QA integral y comprobar Chromium, responsive, accesibilidad, PDF/imagen y smoke API sobre el nuevo HEAD. El Bloque 9 no se considera certificado hasta cerrar esas fases.
- Sin merge, sin deploy, sin escrituras en Neon/R2, sin aplicar migraciones y sin cambios a `main`.


#### CHECKPOINT — Bloque 9 / reparación del preview sintético de pagos — 2026-12-09

- HEAD evaluado: `cceb3f4e90f328e0b375a897c1161578ee615685`.
- JB Expert QA run `48216284703`: **FAILURE** únicamente en `Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión`. El recorrido había completado 53 comprobaciones antes del fallo; `checksFailed` reportó 0, pero el proceso registró dos errores de runtime por HTTP 404 a `GET /api/admin/public-orders/qa-public-order-1/payments`.
- Diagnóstico confirmado: el Worker del proyecto sí implementa el endpoint GET y devuelve `summary` + `payments`; el servidor de preview aislado no permitía esa ruta en su lista de GET sintéticos ni construía su respuesta. No fue un error de Neon ni una llamada a la base real.
- Reparación aplicada en el preview local: se permite únicamente el GET autenticado del historial de pagos de pedidos sintéticos y se responde desde datos en memoria con la estructura del repositorio real (moneda, subtotal, delivery, total, recibido, saldo e historial). No se añade escritura ni persistencia externa.
- Prueba contractual añadida para la allowlist GET y forma del resumen. Prueba PWA ampliada para verificar que `admin-public-orders.js` queda precargado por el shell v73.
- Smoke API read-only run `48216284779`: **SUCCESS** para orígenes configurados, salud/Neon, catálogo, detalle de producto, CORS y protección de rutas administrativas (401 JSON). No realizó escrituras.
- **Pendiente:** repetir JB Expert QA integral sobre el nuevo HEAD y esperar Product Image Framing Tests. La certificación del Bloque 9 permanece ABIERTA hasta que el recorrido móvil vuelva a pasar y todas las suites requeridas terminen SUCCESS.
- Sin merge, sin deploy, sin aplicar migraciones, sin escrituras Neon/R2, sin cambios a secretos/bindings ni a `main`.


#### CHECKPOINT — Bloque 9 / reparación de selectores de cotización delivery en QA móvil — 2026-12-09

- HEAD evaluado: `0a576b17de398373d4e2d6093fa4c4160e490db4`.
- JB Expert QA run `48217232365`: contratos **856/856 PASS**, Worker dry-run SUCCESS, auditoría de JB Expert QA SUCCESS, comparación Chromium SUCCESS, responsive/accesibilidad de catálogo y Admin SUCCESS, matriz de ocho módulos Admin SUCCESS, navegación fija SUCCESS, PWA/offline SUCCESS y configuración sintética SUCCESS. Product Image Framing/PDF run `48217232372`: **SUCCESS**.
- El único fallo fue el recorrido funcional móvil Admin, después de que el endpoint sintético de pagos quedó reparado: 56 comprobaciones completadas, `checksFailed: 0`, `runtimeErrors: []`; el test detectó que el campo `zoneId` del formulario de cotización seguía vacío pese a que la zona y el operador sintéticos se habían guardado.
- Causa raíz confirmada: `loadOrder()` cargaba las zonas antes de invocar `renderDetail()`; `refreshQuoteSelectors()` se ejecutaba sin que existiera todavía el formulario en el DOM. Luego `renderDetail()` creaba el formulario, pero no repoblaba sus selectores.
- Reparación aplicada: se exporta `refreshQuoteSelectors()` desde `admin-delivery-settings.js` y se invoca inmediatamente después de renderizar el detalle del pedido. La importación de este módulo se versiona a `delivery-settings-v4` para invalidar la copia previa del navegador. Se añade prueba contractual del orden render → refresh.
- Esta corrección es de la interfaz/QA local; no altera los cálculos ni el Worker, no escribe en bases reales y no cambia las reglas de delivery.
- **Pendiente:** repetir JB Expert QA integral en el nuevo HEAD y verificar que el recorrido móvil supera tanto pagos como cotización de zona. Bloque 9 sigue ABIERTA hasta que termine el workflow en SUCCESS.
- Sin merge, sin deploy, sin aplicar migraciones a Neon, sin escrituras R2, sin cambios a secretos/bindings ni a `main`.


#### CHECKPOINT — Bloque 9 / contrato de versión delivery-settings — 2026-12-09

- JB Expert QA run `48218177812`, HEAD `2a53f13e9fd470f6efce15063646de6529f4129f`: **FAILURE** en contratos, con **856 PASS / 1 FAIL**. Smoke API read-only run `48218177768`: **SUCCESS**.
- Único fallo: `tests/order-deliveries.test.mjs:228` esperaba el import antiguo `delivery-settings-v3`, mientras que el módulo se versionó a `delivery-settings-v4` para invalidar la copia anterior del navegador tras la reparación de los selectores.
- La prueba contractual que verifica el orden render → refresco se añadió y no reportó un fallo propio; el único fallo corresponde a esta expectativa anterior de cache-busting.
- Corrección: alinear la aserción al import v4, sin alterar la implementación ni eliminar comprobaciones.
- **Pendiente:** repetir el workflow integral sobre el nuevo HEAD; Bloque 9 permanece sin certificar hasta SUCCESS final.
- Sin merge, sin deploy, sin migraciones aplicadas, sin escrituras Neon/R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 9 / diagnóstico reforzado del cambio de estado — 2026-12-09

- HEAD evaluado: `a6621f50aa6ca2b7014e7644f09dcac94acd9a44`.
- JB Expert QA run `48218334518`: **FAILURE** exclusivamente en `Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión`; la suite Node pasó **857/857**. Chromium comparativo, catálogo responsive/accesibilidad, Admin responsive/accesibilidad, matriz de ocho módulos, navegación fija, PWA/offline y configuración sintética terminaron SUCCESS. La medición real de storefront quedó SKIPPED por ser evento push.
- El recorrido móvil registró 53 comprobaciones, `checksFailed: 0`, `runtimeErrors: []` y exportaciones PDF/JSON/CSV válidas, pero agotó 10 segundos esperando que el badge cambiara a “En revisión” en `submitInboxTransition()`.
- El log anterior no imprimía el status/body de la transición PATCH, por lo que todavía no permite distinguir entre rechazo del preview y fallo al refrescar el detalle. No declarar causa raíz sin esa evidencia.
- **Instrumentación aplicada:** el auditor ahora espera la respuesta PATCH de estado, valida HTTP 200 y `order.status`, y, si la API responde correctamente pero la interfaz no refresca, adjunta el badge y el detalle real al error. Se agrega prueba contractual para esa instrumentación.
- **Siguiente paso:** ejecutar de nuevo el workflow integral y reparar el motivo exacto revelado por la respuesta. Bloque 9 sigue ABIERTO / NO CERTIFICADO.
- Sin merge, sin deploy, sin aplicar migraciones a Neon, sin escrituras R2, sin cambios a secretos/bindings ni a `main`.


### CHECKPOINT DE RECERTIFICACIÓN — Bloque 9 — 2026-12-09

- JB Expert QA run `48219488706` (run 3024), HEAD `5cd75b78fb02794e37057fa6f9bbb2d3657600cc`: contratos/migraciones, Worker dry-run, rendimiento/accesibilidad, responsive del catálogo, Admin responsive, navegación fija, PWA y configuración de Admin pasaron. Falló únicamente la auditoría funcional móvil al comprobar que el selector de zona conservaba el ID persistido después de montar el formulario de cotización.
- Causa: el formulario de cotización se montaba después de la lectura inicial de zonas y operadores; la selección del selector podía quedar con opciones desactualizadas durante la carrera de cargas. Se incorpora carga deduplicada, recarga forzada después de guardar zonas/operadores y refresco forzado de selectores después de montar el formulario de cotización.
- Se alinea la aplicación al checkpoint maestro: métodos nuevos de cobro limitados a transferencia, efectivo y contraentrega; contraentrega deshabilitada hasta que la entrega figure completada; card/other se conservan solo para lectura histórica. Se añade migración manual `0027_sales_payment_methods_checkpoint.sql`; NO aplicada a Neon.
- Se elimina el vencimiento automático de reservas: TTL y expiresAt quedan nulos, la disponibilidad descuenta todas las reservas activas hasta liberación/compromiso manual, se retiran rutas de expiración/extensión y la migración `0022_inventory_reservations.sql` permite campos de expiración nulos. No se ha aplicado migración ni escrito en Neon.
- El shell PWA Admin pasa de v73 a v74 para invalidar recursos previos del administrador.
- **Estado al crear este checkpoint:** reparación incorporada; certificación integral del nuevo HEAD pendiente. No declarar el Bloque 9 certificado hasta que el workflow integral del commit reparado termine SUCCESS.
- Sin merge, sin despliegue, sin escrituras en Neon/R2, sin cambios a `main`.


#### CHECKPOINT — Bloque 9 / reparación de selección de zona en cotización — 2026-12-09

- HEAD con fallo: `1c249e4a61e0675a842f50eb1ec4ad1a65dd2619`; JB Expert QA run `48224063897`.
- El job independiente de dependencias terminó **SUCCESS**. En el job estático/visual pasaron contratos/migraciones, Worker dry-run, auditoría del proyecto, Chromium, responsive/accesibilidad de catálogo y Admin, matriz de ocho módulos, navegación fija, PWA/offline y configuración sintética.
- Único fallo: `Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión`. La prueba completó 56 comprobaciones, sin errores de consola/runtime ni errores de API inesperados, pero el selector `zoneId` perdió el ID persistido `qa-delivery-zone-1` antes de enviar la cotización.
- Corrección aplicada en `admin-delivery-settings.js`: los refrescos asíncronos ya no reconstruyen un selector de cotización cuando el administrador ya eligió un valor no vacío. `admin-public-orders.js` marca la selección explícita de zona y operador y actualiza el import a `delivery-settings-v6`.
- Auditoría móvil reforzada: comprueba el ID de zona inmediatamente después de elegirlo y vuelve a comprobarlo tras seleccionar el operador, para detectar exactamente en qué punto se pierde.
- Commits de reparación: `4d5e1aeaec3e4acb02b9f5c3df4a098eadffa929`, `35206ee7e3efe3041d928f65f2806c6c5ed9d841`, `55bfd0da036db6c829335f005c396606c90dfbfa`.
- **Estado:** corrección incorporada; recertificación pendiente sobre el HEAD nuevo. No marcar el Bloque 9 como certificado hasta que la auditoría funcional móvil termine en SUCCESS. Repetir solo la fase que falló y sus regresiones directamente relacionadas; conservar como evidencia los jobs ya aprobados en el run anterior.
- Sin merge, sin deploy, sin aplicación de migraciones a Neon, sin escrituras R2, sin cambios a `main`, secretos ni bindings.


#### CHECKPOINT — Bloque 9 / reparación del contrato visual del emblema PDF — 2026-12-09

- JB Expert QA run `48226504709` (#3056), HEAD evaluado `5b572484195a4154c5f346191c71bee156f92ed7`: contratos/migraciones, Worker dry-run, auditoría del motor, Chromium, responsive y accesibilidad de catálogo/Admin, matriz de ocho módulos, navegación fija, PWA, configuración sintética, auditoría funcional móvil (69 comprobaciones), catálogo funcional, navegación del catálogo y flujo comercial (50 comprobaciones) pasaron. La auditoría independiente de dependencias terminó SUCCESS.
- Único fallo: `Auditoría visual A4 del catálogo PDF — datos sintéticos`, en la precondición del archivo `logo-jb-mark.svg`. El auditor esperaba el título antiguo `Perfumería JB` y un wordmark visible, pero el emblema vigente aprobado es intencionalmente solo el monograma `JB`, en dorado, sin wordmark ni símbolo `®`.
- El fallo ocurrió antes de generar el PDF; no representa un defecto confirmado de composición, paginación o render A4. Se actualiza el contrato para comprobar el título `Emblema JB`, el monograma JB y la ausencia de wordmark/®; no se altera el SVG ni la marca.
- **Estado:** reparación del auditor incorporada; queda pendiente ejecutar de nuevo la auditoría A4 sobre el nuevo HEAD. No declarar Bloque 9 certificado hasta que el job completo termine SUCCESS.
- Run y artefactos anteriores: https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48226504709
- Sin merge, sin deploy, sin migraciones aplicadas a Neon, sin escrituras R2, sin cambios a `main`, secretos o bindings.

#### CHECKPOINT — Bloque 9 certificado y Bloque 10 aislado — 2026-12-09

- **Bloque 9 — CERTIFICADO.** HEAD `f83b4c4c7e9f1b6ad14725d70a6cc63c70f5a5db`; JB Expert QA run #3058 / `48228484158`: conclusión `success`. PR #240 apunta a este mismo HEAD.
- La batería integral aprobó contratos/migraciones, Worker dry-run, auditoría del motor, Chromium, catálogo/Admin responsive y accesibilidad, matriz de ocho módulos, navegación fija, PWA/offline, configuración sintética, recorrido funcional móvil, flujo comercial y catálogo.
- Auditoría A4 PDF focalizada run `48228277846`: `success`; 31 contratos PDF, PDF A4 de una página, fotografías de 40 mm, notas a 7 pt y 50 combinaciones de plantillas/campañas aprobadas.
- Incidencias reparadas y revalidadas: selector de zona en cotización (respuesta obsoleta de `loadOrder` ya no puede reemplazar el pedido activo) y contrato visual del emblema JB (monograma aprobado, sin wordmark ni ®).
- **Bloque 10 — aislado sobre el HEAD certificado del Bloque 9.** Rama temporal `qa/block-10-clean-scope`, commit inicial `14a3bee9d43e4a4d5ad2b5241129f7736ce9751a`. Alcance: embudo de pedidos online, aceptación/finalización, espera y promedio/mediana de primera respuesta; editor privado de políticas posventa; publicación pública solo con activación explícita; persistencia, página pública, caché PWA y pruebas de contrato.
- Las migraciones `0026_storefront_after_sales_policy.sql` y las ya existentes de pagos se conservan como archivos versionados para revisión; **no se ejecutan contra Neon**. Sin deploy, escrituras R2 ni cambios a `main`.
- La antigua rama mezclada se conserva en `archive/tienda-jb-mixed-block-10-14-before-scope-reset`. No se incluyen en el Bloque 10 limpio las cuentas/reseñas/fidelización (11), combos/devoluciones/finanzas (12), sucursales/bodegas/transferencias (13) ni RBAC/auditoría/seguridad (14).
- **Estado del Bloque 10:** implementación limpia preparada; certificación pendiente. Continuar con la rama de PR #241 y corregir solamente los jobs que fallen.

#### CHECKPOINT — Bloque 10 / corrección de contratos PWA — 2026-12-09

- HEAD previo a recertificación: `a8c124c2379b770e450a76060d9a35e69ed23f9a`.
- El primer workflow sobre el alcance limpio detectó pruebas heredadas que esperaban `perfumeria-jb-admin-shell-v74`; el shell del Bloque 10 se versionó correctamente como `v75` para precargar `admin-after-sales-policy.js`.
- Se actualizaron 17 pruebas de contrato/responsive/PWA/campañas para validar `v75`. No se revirtió ni se debilitó el caché ni la lista de recursos.
- Jobs independientes de dependencias y smoke de API pasaron. La recertificación de contratos, Product Image Framing y QA integral queda pendiente en el nuevo HEAD.
- Política de base: Block9 `f83b4c4c7e9f1b6ad14725d70a6cc63c70f5a5db`; B10 scope solo analítica de pedidos y posventa.
- Migración `0026_storefront_after_sales_policy.sql` permanece versionada sin aplicación a Neon. Sin merge/deploy/R2/main.


#### CHECKPOINT — Bloque 10 / corrección aislada de contrato PWA — 2026-12-09

- PR #241 / rama `feature/tienda-jb-block-10-funnel-support-after-sales`.
- La certificación previa sobre HEAD `a5f30e0a46981f675aee71ce21c226244abff79d` falló únicamente en `tests/admin-compact-organization.test.mjs`: una aserción aún esperaba `perfumeria-jb-admin-shell-v74`, mientras que el Service Worker y la precarga del módulo de posventa ya están correctamente en `v75`.
- Auditoría de dependencias: SUCCESS. El job principal registró 870 pruebas aprobadas y 1 fallo, correspondiente exclusivamente a esa aserción obsoleta.
- Corrección aplicada: actualizar esa aserción de `v74` a `v75`, sin cambiar implementación ni relajar cobertura.
- Commit de corrección: `aca6d6bf137a1dc160c1db4e915d8caf32eaf461`.
- **Estado:** recertificación automática pendiente de resultado. No marcar Bloque 10 como certificado hasta que JB Expert QA finalice en SUCCESS.
- El Bloque 9 está certificado en su rama mediante run `48294466375` (HEAD `caf9dd328504874eb237ef7ae88cbbbbf80c5b18`). La PR #241 conserva su base en la rama del Bloque 9; antes de crear el Bloque 11 se debe confirmar que la corrección de ese bloque forma parte de la línea de trabajo.
- Sin merge, sin deploy, sin migraciones ejecutadas en Neon, sin escrituras R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 10 / sincronización del fix certificado del Bloque 9 — 2026-12-09

- Se detectó que la rama del Bloque 10 aún contenía la versión anterior de `public/assets/admin-delivery-settings.js`, mientras la rama del Bloque 9 ya incorporaba y certificaba la persistencia de la zona y el operador seleccionados.
- Comparación del ancestro del Bloque 10 (`f83b4c4c7e9f1b6ad14725d70a6cc63c70f5a5db`) contra el HEAD certificado del Bloque 9 (`caf9dd328504874eb237ef7ae88cbbbbf80c5b18`): un único archivo cambiado, `public/assets/admin-delivery-settings.js` (+37 líneas).
- Se sincronizó ese archivo exacto en la rama del Bloque 10, sin modificar otras rutas ni alterar el comportamiento certificado. El contenido ahora incluye `selectedQuoteZoneId` y `selectedQuoteCarrierId`.
- Commit de sincronización: `7985babd14c1cacd1e9feb108a1217fd0f87863e`.
- La ejecución anterior de QA sobre el HEAD previo no se utilizará como certificación final. Es obligatorio revisar la nueva ejecución sobre el árbol combinado y reparar solo los jobs que fallen.
- Sin merge, deploy, aplicación de migraciones a Neon, escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Bloque 10 / corrección de accesibilidad visual del Admin — 2026-12-09

- Diagnóstico basado en el artefacto real de JB Expert QA run `48211312254`, HEAD evaluado `38b283a907cd0c7a5a6f937c6dcd90ff10535ebc`. Auditoría de dependencias: **SUCCESS**; auditoría responsive/visual del Admin: **FAILURE**.
- El reporte `admin-browser-audit.json` registró 138 hallazgos en seis combinaciones de viewport/tema: contraste insuficiente de texto/iconos y límites de controles, solapamiento móvil con la navegación fija y seis avisos de DOM grande (2038 nodos frente al umbral configurado de 1500). El análisis A11y de axe identificó contraste insuficiente en las cuatro tarjetas de acceso rápido.
- Causa raíz confirmada visualmente: el Admin conserva el fondo oscuro y la paleta de la tienda, pero las tarjetas de acceso rápido y la navegación inferior usan superficies claras; parte del texto/iconografía heredaba colores claros de la paleta oscura. En móvil, la cuadrícula de cuatro accesos en una sola columna dejaba una tarjeta bajo la barra fija.
- Corrección incorporada en `public/assets/admin-mobile-pwa.css`, commit `1e91c2d5310eabc5076d1a345bc77534fe10411f`: contraste explícito para iconos, etiquetas, tarjetas y bordes; accesos rápidos del inicio en dos columnas en móvil para mantenerlos fuera del área de la navegación fija. No se modificó la identidad visual del encabezado ni se ocultaron acciones.
- **Estado:** corrección incorporada; recertificación del nuevo HEAD pendiente. Repetir la auditoría integral y revisar especialmente responsive/axe/overlap en móvil y los estados claro/oscuro. El aviso de DOM grande se conserva como observación de rendimiento, sin bajar el umbral ni excluir nodos artificialmente.
- No certificar el Bloque 10 hasta que el nuevo workflow termine en SUCCESS y todas las fases requeridas hayan corrido. Sin merge, sin deploy, sin migraciones aplicadas a Neon, sin escrituras R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 10 / QA integral y hallazgos de storefront — 2026-12-09

- JB Expert QA run `48326641505`, commit de aplicación evaluado `1e91c2d5310eabc5076d1a345bc77534fe10411f`: workflow **SUCCESS** en los dos jobs. El resultado verde no equivale a cero hallazgos: se revisaron también los JSON del artefacto publicado.
- Evidencia aprobada en ese run: catálogo responsive **6/6 viewports**; Admin responsive **6/6**; matriz Admin **74 checks**; navegación fija **42 checks**; PWA **13 checks**; configuración Admin **11 checks**; recorrido móvil Admin **69 checks**; catálogo/configuraciones **20 checks**; catálogo navegación **16 checks**; flujo comercial **50 checks**; 240 combinaciones de plantillas/campañas; auditoría visual PDF A4 **6 checks**. Las suites de contratos/migraciones, Worker dry-run, auditoría JB Expert QA, comparación Chromium y dependencias también terminaron SUCCESS.
- Hallazgos residuales identificados al revisar `browser-audit.json`: el botón de producto heredaba texto negro del estilo nativo del navegador en la plantilla `luxury` (contraste WCAG insuficiente en nombre/precio), el CTA `#open-order-dialog` no se distinguía suficientemente del fondo oscuro, el botón flotante `#advisor-fab` se superponía al CTA en escritorio y el enlace de posventa medía solo 18.6 px de alto.
- Remediación aplicada: commit CSS `934a81bb7a3a07774f4704fc6ce9cb2e84b2828e`; pruebas contractuales nuevas en `tests/public-storefront-experience.test.mjs`; versiones de caché renovadas en catálogo y Admin. El botón de producto hereda `var(--ink)`, el CTA luxury usa superficie dorada con texto oscuro y borde, el FAB vuelve al extremo derecho en escritorio y el enlace posventa tiene objetivo mínimo de 44 px.
- La auditoría Admin no reportó fallos de contraste ni solapamiento tras la corrección anterior. Conserva una observación media `PERF-004`: **2,038 nodos DOM** frente al umbral configurado de 1,500 en seis viewports. Se registra como deuda de rendimiento; no se bajó el umbral ni se ocultaron nodos para forzar aprobación.
- La auditoría estática de proyecto registró 35 reglas ejecutadas, cero errores del motor y 44 hallazgos (14 medios, 30 informativos); entre ellos, un sink HTML que requiere revisión manual en `public/assets/store.js:139` y un posible índice faltante para FK en `migrations/0024_order_deliveries.sql:42`. No se clasificó ninguno como crítico/alto, pero permanecen documentados para revisión.
- **Estado:** recertificación integral pendiente sobre el HEAD con la remediación de storefront. No certificar ni fusionar el Bloque 10 hasta que responsive, axe/contraste, solapamientos, recorridos y PDF vuelvan a terminar en SUCCESS y el reporte confirme que desaparecieron los hallazgos altos descritos.
- Sin merge, sin deploy, sin migraciones aplicadas a Neon, sin escrituras R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 10 / segunda remediación de auditoría Admin — 2026-12-09

- HEAD de remediación: `14e491d5a36ac5b7661f4133bab4c5f886bcf52a`, rama `feature/tienda-jb-block-10-funnel-support-after-sales`, PR #241.
- Se descargó y revisó el artefacto de QA del run `48211312254`, evaluado sobre `38b283a907cd0c7a5a6f937c6dcd90ff10535ebc`.
- Evidencia del fallo: `admin-browser-audit.json` reportó 138 hallazgos en seis combinaciones de viewport/tema. Los hallazgos bloqueantes se concentraron en contraste WCAG de texto/iconos y límites de tarjetas, más solapamiento de la navegación inferior con los accesos rápidos del inicio en móvil. La auditoría de axe identificó las cuatro tarjetas de acceso rápido con contraste insuficiente. El storefront pasó su auditoría responsive; la fase Admin terminó con exit code 1.
- La primera corrección añadió contraste explícito y actualizó el shell PWA a v76. La inspección visual del artefacto confirmó que la cuadrícula seguía comportándose como columna: el CSS anterior definía `grid-template-columns` sin forzar `display:grid`, por lo que la regla no podía producir dos columnas.
- Segunda corrección: se fuerza `display:grid` y dos columnas en móvil; se aplican colores y borde accesibles con selectores de mayor especificidad; se aumenta el espacio inferior del dashboard para el área segura de navegación. Se versiona la hoja CSS y el shell PWA a v77.
- Commits: CSS/contraste `8faa3d8a3d1bfe1ebd0e7927572c5e069f245aae`; cache CSS `581bbcf019a07d0ee930abfabd6ad98e3820ca6e`; shell v76 `86055b8f798c1c77a648121ab62e070103876141`; grid móvil `f5d0a3d56b0ae7ad7ab32a2593641f5ca9b5fd91`; cache CSS v2 `bd97ab156f26d186012dd59c3e28e68e78aa4263`; shell v77 / HEAD actual `14e491d5a36ac5b7661f4133bab4c5f886bcf52a`.
- **Estado: NO CERTIFICADO.** Las correcciones están comprometidas, pero no se ha obtenido una ejecución nueva de JB Expert QA sobre este HEAD. La consulta de ejecuciones asociadas a este SHA no devolvió runs. No reutilizar el resultado del SHA anterior como certificación.
- Próximo paso: ejecutar QA integral sobre el HEAD actual y revisar el nuevo artefacto; mantener como deuda no bloqueante el umbral de DOM grande si persiste, sin reducir el umbral ni excluir elementos.
- Sin merge, sin deploy, sin aplicación de migraciones a Neon, sin escrituras R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 10 / sincronización de contratos PWA v77 — 2026-12-09

- La ejecución JB Expert QA #3203 / run `48332825811` inició sobre el HEAD de remediación `14e491d5a36ac5b7661f4133bab4c5f886bcf52a`. En paralelo, Product Image Framing run `48332823978` falló en tres contratos heredados que todavía esperaban el shell `v75`; no fue un fallo funcional del nuevo shell.
- Fallos exactos: `tests/admin-operations-navigation.test.mjs`, `tests/campaign-templates.test.mjs` y `tests/catalog-qr-sharing.test.mjs`. Los tres verificaban `perfumeria-jb-admin-shell-v75` aunque el shell actual ya estaba en v77.
- Alineación aplicada: las tres expectativas se actualizaron a `v77`, sin retirar verificaciones de precache ni de rotación del shell. Commits: `55354c18b9590cac06362ee23b4752558ac3496e`, `7f44131b3ad21b66d44fb0b8bd70fe8cd5b44ff7`, `81b2823f7b18ecd489c32e5f23491f1fe2978b64`.
- **Estado:** Bloque 10 sigue NO CERTIFICADO. La ejecución integral #3203 corresponde al HEAD anterior a la alineación de los tres contratos. La recertificación debe ejecutarse sobre el HEAD que contiene esos cambios y confirmar que no quedan otras aserciones v75 obsoletas.
- No merge, deploy, migraciones aplicadas a Neon, escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Bloque 10 / contratos de versión CSS y PWA alineados — 2026-12-09

- JB Expert QA #3227 / run `48333282473` llegó a la suite de contratos y detectó 9 aserciones heredadas que aún exigían la URL CSS `admin-mobile-pwa.css?v=20261208-admin-orders-v1`; el shell y la hoja ya estaban versionados en v77 / `20261209-admin-qa-remediation-v2`.
- Las fallas estaban en: `admin-compact-organization`, `admin-content-height-compact`, `admin-dashboard-inventory-blocks34`, `admin-mobile-responsive`, `admin-product-form-ergonomics`, `admin-pwa`, `admin-text-field-cleanup`, `finance-date-presentation` y `suppliers-procurement`.
- Se actualizaron las expectativas a la URL CSS v2, manteniendo intactas las verificaciones de comportamiento y caché. Últimos commits de alineación: `5e28ac4cf5055296b3dfdc75d4f9407c56df8028`, `8dcacad441a473ea20a9a1ad73e097f6512aff24`, `2a950e0b87bc85860478895fd1dabe73a34a879a`, `42d5dcbc90ecbe2d535eb66a1a111b5626a38547`, `fb5538bc62ec1626175a2784bb057d4e30f0b2ea`, `7723b43c47799666125829c7752b1de48e9fc1fc`, `3ff1acd0f99ccf647676c91abe44cc5975a81a10`, `b795e1d3e97e6eeffd42efe33b685c7eea365357`, `a83596bfd5357b381b402099edff9263a48e68a6`.
- Product Image Framing run `48333282528`: **SUCCESS**. Production API smoke run `48333282577`: **SUCCESS**. JB Expert QA run `48333282473`: **FAILURE** en contratos, antes de Worker dry-run y Chromium; por tanto, todavía no hay una nueva auditoría visual que certifique la reparación de contraste/solapamiento.
- **Estado: NO CERTIFICADO.** HEAD funcional con correcciones CSS/PWA y contratos alineados: `a83596bfd5357b381b402099edff9263a48e68a6`. Se requiere una nueva ejecución integral sobre este HEAD; no reutilizar el resultado fallido anterior.
- Sin merge, deploy, aplicación de migraciones a Neon, escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Bloque 10 / corrección final del FAB en escritorio — 2026-12-09

- Recertificación JB Expert QA run `48333611052` sobre HEAD `eb48e4884ff26567b07f8dc15d0d03951b629860`: contratos/migraciones, Worker dry-run, auditoría del motor, comparación Chromium, API pública GET-only, responsive y accesibilidad del catálogo/Admin, matriz de ocho módulos, navegación fija, PWA/offline, configuración sintética y recorrido funcional móvil terminaron SUCCESS.
- La matriz de 240 variantes de plantillas/campañas encontró **un único defecto real**: plantilla `classic`, sin campaña, escritorio, tema oscuro. El botón flotante de asesoría (`.advisor-fab`) se superponía al filtro de disponibilidad. Las otras 239 combinaciones no presentaron ese defecto; contraste, overflow, títulos, filtros, navegación de colecciones y errores runtime: 0 fallos.
- Causa raíz: una regla CSS anterior colocaba el FAB a la izquierda para despejar la fila de filtros; una regla posterior lo volvió a colocar a la derecha, reintroduciendo la superposición. No se debe ocultar el botón ni relajar el auditor.
- Corrección aplicada en `public/assets/styles.css`: en escritorio, `.advisor-fab` usa `left:8px; right:auto`, evitando la fila de filtros alineada a la derecha. Contrato actualizado para exigir esa ubicación: `tests/public-storefront-experience.test.mjs`.
- Commits: CSS `598cf10e4bff641fb956b69e6e0e0416e2ffe3d9`; prueba `89d03a01da0f58bffb8521e1c7e5f2b877573775`.
- Por el fallo de la matriz visual, las fases posteriores de catálogo/configuración/contactos, navegación/historial, flujo comercial y PDF A4 quedaron SKIPPED en el run anterior; no se consideran aprobadas por inferencia. Ejecutar nueva batería integral sobre el HEAD que contiene esta corrección y confirmar todas las fases.
- **Estado: Bloque 10 NO CERTIFICADO.** Sin merge, deploy, migraciones aplicadas a Neon, escrituras R2 ni cambios a `main`.


#### CERTIFICACIÓN — Bloque 10 / embudo, atención y políticas posventa — 2026-12-09

- **Bloque 10: CERTIFICADO en el HEAD de código `2518511a335f40b6775cace68329d4c0ccea9cc5`.** PR #241 / rama `feature/tienda-jb-block-10-funnel-support-after-sales`.
- JB Expert QA run `48338493336`: **SUCCESS** en ambos jobs. Product Image Framing run `48338493346`: **SUCCESS**. Production API smoke (CORS + Access) run `48338493320`: **SUCCESS**.
- Contratos/migraciones: **873/873 aprobados**; Worker bundle dry-run aprobado; Auditor JB Expert QA: 35 reglas, 0 errores de ejecución, puntuación global **81/100** (mínimo 80), sin bloqueo crítico.
- Chromium y auditorías: storefront/Admin responsive; Admin browser **6/6 viewports aprobados**; ocho módulos Admin **74/74**; navegación fija **42/42**; PWA/offline **13/13**; configuración Admin **11/11**; recorrido funcional móvil **69/69**; navegación/historial de catálogo **16/16**; flujo comercial **50/50**; PDF A4 **6/6**.
- Matriz de variantes storefront: **240/240** combinaciones aprobadas. Cero solapamientos del asesor con filtros, cero fallos de contraste, overflow, títulos recortados, tamaños inconsistentes o errores runtime. La revisión confirma que el defecto de FAB en escritorio quedó corregido en CSS `598cf10e4bff641fb956b69e6e0e0416e2ffe3d9` y cubierto por el contrato `89d03a01da0f58bffb8521e1c7e5f2b877573775`.
- La auditoría Admin aún registra la observación media `PERF-004`: 2,038 nodos DOM frente al umbral vigente de 1,500, presente en seis combinaciones de viewport/tema. No provocó viewports fallidos, no se redujo el umbral y queda como deuda explícita de optimización.
- Los únicos pasos SKIPPED fueron la auditoría responsive duplicada y la galería visual completa bajo demanda; no hubo pasos fallidos.
- Artefactos de evidencia: QA `16302941770`; PDF A4 `16302632043`.
- Migración `0026_storefront_after_sales_policy.sql` permanece versionada sin aplicarse a Neon. **Sin merge, sin despliegue, sin escrituras R2, sin cambios a `main`.** La certificación corresponde al árbol de código indicado; el commit de este checkpoint solo documenta resultados.


#### CHECKPOINT — Estado consolidado de bloques 10–14 — 2026-12-09

- **Bloque 10 — CERTIFICADO.** Código evaluado `2518511a335f40b6775cace68329d4c0ccea9cc5`; checkpoint documental posterior en HEAD `73759ca2dd9578b7fb26ac58cf6f00f778bb2ea2`. JB Expert QA `48338493336`, Product Image Framing `48338493346` y Production API smoke `48338493320`: SUCCESS. La matriz completa de plantillas/campañas reportó 240/240, cero solapamientos del asesor, cero fallos de contraste, cero overflow y cero errores runtime. Auditoría del motor 81/100 (umbral 80), 873/873 contratos/migraciones. La observación media de DOM grande se conserva como deuda; no bloqueó la certificación.
- La corrección final del FAB fue aplicada en CSS `598cf10e4bff641fb956b69e6e0e0416e2ffe3d9`, con contrato `89d03a01da0f58bffb8521e1c7e5f2b877573775`. No se altera ni se oculta el control de asesoría.
- **Bloque 11 — CERTIFICACIÓN DE CÓDIGO EXISTENTE, INTEGRACIÓN PENDIENTE.** PR #244 (`feature/tienda-jb-block-11-customer-accounts-reviews-favorites`) declara JB Expert QA run `48340795141` SUCCESS sobre SHA `497052df289718c6c89f707f15083d8172416763`; 240 variantes storefront y las matrices Admin reportadas aprobadas. Sin embargo, su base es el SHA antiguo `b9784ae955213da7de29b05bc5b53937e2b5677c`, no el HEAD certificado actual de B10. Antes de integrarlo debe reconciliarse con B10 y volver a ejecutar QA sobre el árbol combinado.
- **Duplicados/solapamientos de B11:** PR #243 implementa alcance parecido con más archivos y promociones públicas; PR #242 se titula erróneamente Bloque 11 pero implementa roles/permisos/personal (alcance que corresponde a B14). PR #244 es la candidata de B11 por su alcance acotado y QA reportado. No cerrar PRs automáticamente; comparar diferencias y preservar cualquier funcionalidad exclusiva antes de consolidar.
- **Bloque 12 — NO COMPLETO / NO CERTIFICADO.** PR #245 solo declara fundación de combos, casos posventa y reembolsos; su propio cuerpo indica que faltan persistencia y UI operativa. Base SHA `380ab589a213cba32afc383f0d97184ae3004b4e`, nueve commits detrás del HEAD de PR #244; requiere sincronización y completar alcance antes de QA.
- **Bloque 13 — NO COMPLETO / NO CERTIFICADO.** PR #246 declara fundación de sucursales, bodegas y transferencias; faltan persistencia y UI operativa. Depende de #245.
- **Bloque 14 — NO COMPLETO / NO CERTIFICADO.** PR #247 declara fundación RBAC/auditoría; faltan integración con sesiones, autorización de endpoints, UI y privacidad/backups. Depende de #246. Revisar solapamiento con PR #242 antes de consolidar.
- Secuencia de integración: B10 certificado → reconciliar/certificar B11 → completar/certificar B12 → B13 → B14. No retargetear ramas ni fusionar PRs con ancestros divergentes sin revisar conflictos y repetir QA integral.
- Guardrails: ninguna PR se fusionó; sin deploy, sin aplicación de migraciones a Neon, sin escrituras R2 ni cambios a `main`. Todas las migraciones permanecen versionadas para revisión y aplicación posterior autorizada.


#### CHECKPOINT — Bloque 11 / implementación aislada — 2026-12-09

- Base: Bloque 10 certificado en commit `7985babd14c1cacd1e9feb108a1217fd0f87863e` (JB Expert QA run `48310425892`, dependencias SUCCESS, auditoría integral SUCCESS; smoke API y pruebas PDF/encuadre también SUCCESS).
- Rama: `feature/tienda-jb-block-11-customer-accounts-reviews-favorites`, basada en `feature/tienda-jb-block-10-funnel-support-after-sales`.
- Implementación trasladada de forma selectiva, sin incorporar las bases de Bloques 12–14: cuentas opcionales con sesiones seguras, historial y direcciones guardadas, favoritos, reseñas ligadas a compras verificadas, moderación administrativa y consulta pública de reseñas aprobadas.
- Archivos añadidos: dominio/repositorio de customer engagement, UI de cuenta, CSS, módulo de moderación, migraciones versionadas `0028_customer_engagement.sql` y `0032_customer_addresses.sql`, pruebas unitarias.
- Integración del Worker: rutas de registro/login/logout/sesión, historial, direcciones, favoritos, reseñas verificadas y moderación; el acceso a cuenta sigue siendo opcional.
- PR creado como draft para certificación aislada; no se ha aplicado ninguna migración a Neon.
- **Estado:** implementación subida; certificación JB Expert QA pendiente. No marcar Bloque 11 como certificado hasta SUCCESS integral.
- Sin merge, deploy, escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Bloque 11 / corrección de regresión del shell Admin — 2026-12-09

- La primera certificación del Bloque 11 falló únicamente en `tests/admin-compact-organization.test.mjs`: al trasladar el HTML completo de la rama de referencia se reintrodujo una versión antigua del enlace `admin-mobile-pwa.css`.
- Corrección aplicada: restaurar el HTML base del Bloque 10 certificado y agregar únicamente el botón/panel de moderación y su módulo JS. Se conserva el contrato `admin-mobile-pwa.css?v=20261208-admin-orders-v1` y el shell PWA v75.
- Commit de reparación: `47e910911af9f9768de185c0d83de8e2871d7a8a`.
- Recertificación sobre el commit reparado: workflows en ejecución; no declarar SUCCESS hasta el cierre integral.
- La misma reparación de HTML se propagó a las ramas encadenadas 12–14 para que no hereden la regresión.


#### CHECKPOINT — Bloque 11 / corrección de plantilla pública — 2026-12-09

- La recertificación del commit `47e910911af9f9768de185c0d83de8e2871d7a8a` detectó otra regresión heredada: `public/index.html` había restaurado la plantilla `luxury` en vez de la plantilla `classic` certificada en el Bloque 10.
- Corrección: restaurar el HTML público del Bloque 10 y añadir únicamente la hoja `customer-account.css`. Se conserva `data-storefront-template="classic"` y el CSS de cuentas.
- Commit de reparación: `bbdbced486daffc51afcc8849bf60688af40c3ad`.
- La reparación de ambas plantillas (Admin y tienda) se propagó a las ramas 12–14.
- La recertificación debe ejecutarse sobre el HEAD posterior a este commit; no se considera certificado con los runs anteriores.


#### CHECKPOINT — Bloque 11 / reparación de accesibilidad y sintaxis del módulo — 2026-12-09

- La auditoría responsive del Bloque 13 expuso dos defectos compartidos con el módulo de reseñas del Bloque 11: una expresión regular mal escapada en `admin-customer-reviews.js` (`Invalid regular expression flags`) y paneles Admin con atributo `hidden` que seguían entrando al cálculo de layout/hit-testing.
- Correcciones: normalizar el patrón API a `/^\\/api\\//u` y añadir `.admin-body .admin-module[hidden]{display:none!important;}` para que módulos inactivos no intercepten controles.
- Commits: `4e53db182f95f29e0b6d2081d50ef277110afe87` y `64308fc613fe35ceb1c43cefb614d3797922ff83`.
- Las mismas correcciones se propagaron a las ramas 12–14. Recertificación integral del Bloque 11 en ejecución; no cerrar hasta SUCCESS.


#### CHECKPOINT — Bloques 11–14 / correcciones de contrato en QA — 2026-12-09

- **Bloque 11:** el run `48321138396` falló en la medición live al consultar `GET /api/catalog/:slug/reviews`. La ruta existe en `src/worker/index.mjs` y delega en `listPublicReviews`; el staging Worker compartido no está desplegado desde esta PR sin fusionar. Se aisló únicamente esa nueva lectura en un fixture sintético candidato, registrado en el reporte. Los GET de catálogo, detalle, búsqueda y medios siguen llegando al staging real; no se permiten escrituras.
- Se añadió una prueba de repositorio que verifica que la consulta pública solo entrega reseñas aprobadas de clientes activos y transforma los datos esperados.
- **Bloques 12–14:** el simulador de navegación estaba interpretando `/api/catalog/:slug/reviews` como si `slug/reviews` fuera el identificador de producto y generaba 404 falsos. La fixture ahora responde explícitamente `200 { success: true, reviews: [] }`, registra la llamada GET sintética y mantiene el rechazo de mutaciones de negocio.
- Estas correcciones de QA se propagan por las cuatro ramas encadenadas. La certificación de cada bloque queda pendiente del nuevo run sobre su HEAD actualizado; no se reutiliza un run anterior como SUCCESS.
- Sin merge, deploy, migraciones a Neon, escrituras R2 ni cambios a `main`.


#### CHECKPOINT — Fixtures de reseñas públicas en QA (Bloque 11, 2026-12-09)

- La incorporación de cuentas del Bloque 11 añade la lectura pública `GET /api/catalog/:slug/reviews` al abrir el detalle de producto. La auditoría de navegación usa API sintética local y todavía no reconocía esa ruta, por lo que el fallback devolvía 404 y generaba errores de consola ajenos a la navegación/historial.
- Se agregó una fixture GET-only para los productos sintéticos conocidos: `{ success: true, reviews: [] }` con HTTP 200, además de registrar petición/respuesta y verificar el resultado. Se conserva la respuesta 404 para slugs desconocidos y el resto de los endpoints mantiene sus controles existentes.
- La comparación live también entrega una respuesta vacía sintética únicamente para la ruta pública de reseñas del Worker candidato no desplegado; el catálogo, la búsqueda y el detalle siguen consultando la API real de staging. Las verificaciones de errores críticos, solicitudes de escritura, fallos API e imágenes no se desactivan.\n- Cambio limitado al entorno de certificación; sin deploy, migraciones a Neon, escrituras R2 ni merge a `main`.


#### CHECKPOINT — Reparación de sintaxis y rigor del test live (Bloque 11, 2026-12-09)

- La recertificación detectó una expresión regular con doble escape que impedía cargar `measure-live-storefront.mjs` en Node 24 (`Invalid regular expression flags`). Se eliminó la ruta genérica duplicada y se conserva solo la fixture candidate-only de reseñas, que responde HTTP 200 para `GET /api/catalog/:slug/reviews`.
- Se retiró la excepción que aceptaba el HTTP 400 legacy como resultado tolerado. Desde esta reparación, cualquier error HTTP de tipo documento/script/stylesheet/fetch/xhr vuelve a fallar el control crítico; el endpoint nuevo debe responder desde la fixture, no desde una lista de excepciones.
- Las llamadas reales de catálogo, búsqueda, detalle e imágenes continúan contra staging. Sin deploy, migraciones a Neon, escrituras R2 ni merge a `main`.


#### CHECKPOINT — Normalización de fixture GET de reseñas — Bloque 11 — 2026-12-09

- Se unificó la fixture local `GET /api/catalog/:slug/reviews` para aceptar únicamente los productos sintéticos publicados conocidos; slugs desconocidos conservan HTTP 404.
- La auditoría registra por separado solicitudes y respuestas sintéticas, y exige HTTP 200 en cada lectura de reseñas. Se eliminaron rutas duplicadas y patrones de expresión regular redundantes para evitar errores de sintaxis y respuestas permisivas.
- El resto de la API sintética sigue GET-only, y la auditoría de historial, scroll, errores de consola y escrituras comerciales se mantiene activa. Sin deploy, Neon, R2 ni merge a `main`.


#### CHECKPOINT — Bloque 11 / fixture de reseñas en flujo comercial — 2026-12-09

- JB Expert QA completó las verificaciones anteriores, pero falló la auditoría comercial al abrir productos: el fixture local trataba `/api/catalog/:slug/reviews` como un slug de producto y devolvía 404.
- Se añadió una respuesta GET sintética explícita para reseñas vacías de productos de prueba y registro de petición/respuesta. La prueba exige HTTP 200 y que cada solicitud de reseñas sea GET; las comprobaciones de errores de consola y escritura permanecen activas.
- Corrección limitada al simulador de la auditoría; sin deploy, migraciones, escrituras R2 ni merge.


#### CHECKPOINT — QA reseñas públicas aisladas — Bloque 11 — 2026-12-09

- Se incorporó `GET /api/catalog/:slug/reviews` al conjunto de fixtures sintéticas del flujo comercial, antes del fallback de detalle de producto. Los productos sintéticos conocidos reciben HTTP 200 con lista vacía; slugs no reconocidos conservan HTTP 404.
- Se eliminó, cuando existía, una aserción de navegación antigua que exigía propiedades `method` y `reviews` que el listener nunca capturaba. La aserción activa valida cantidad de peticiones/respuestas y HTTP 200, sin relajar errores de consola ni mutaciones.
- Reparación confinada a pruebas automatizadas; no modifica el Worker del producto, no despliega, no migra Neon, no escribe R2 y no fusiona a `main`.


#### CHECKPOINT QA — Bloque 11 / cuentas opcionales, reseñas verificadas y favoritos — 2026-12-09

- JB Expert QA run `48340795141` sobre HEAD `497052df289718c6c89f707f15083d8172416763`: **SUCCESS** en el job integral y en auditoría de dependencias.
- Se corrigió `normalizeCustomerAddress`: regex de espacios repetidos corregida de `/\\\\s+/gu` a `/\\s+/gu`. Tests de regresión: espacios repetidos en campos opcionales, límites de longitud e identificadores inválidos.
- Evidencias del artefacto `16304027949`: Admin browser 6/6 viewports, cero viewports fallidos; matriz 240/240 variaciones storefront; Admin mobile funcional 69 checks; navegación fija 42 checks; PWA/offline 13; módulos Admin 74; navegación catálogo 16; PDF A4 6. No se encontraron errores críticos/altos en reportes browser.
- JB Expert QA Project Auditor: **83/100** (umbral 80), 35 reglas, cero errores de ejecución; 43 observaciones: 13 medias y 30 informativas, sin críticas ni altas. Seguridad 100, dependencias 100, base de datos 90, lenguaje 100 según especialistas puntuados.
- Alcance parcial declarado por el propio artefacto: consulta de advisories OSV desactivada (0 paquetes consultados); Language QA omitido porque no se encontraron directorios de locales compatibles. El workflow aprobó, pero esto no equivale a análisis CVE en línea ni certificación lingüística.
- Comparación de rendimiento: la comprobación de apertura del asesor en baseline quedó `false`, mientras la carga diferida del asesor en candidato quedó `true`. La comparación registró el resultado, pero el workflow no lo clasificó como fallo; requiere revisar el fixture baseline antes de usarlo como medición de paridad.
- **Estado:** QA integral aprobado para este HEAD en la rama original. La PR #244 conserva una base anterior de Bloque 10; antes de integrar secuencialmente el bloque debe reconciliarse con el HEAD certificado actual de #241 para evitar perder correcciones recientes. No declarar aún la línea 10→11 integrada.
- Sin merge, sin deploy, sin aplicación de migraciones a Neon, sin escrituras R2 y sin cambios a `main`.


#### CHECKPOINT — Bloque 11 / reconciliación secuencial sobre Bloque 10 — 2026-12-09

- Base integrada: HEAD vigente del Bloque 10 `e6e9b3944baa563df56e7b8f370218dee3d682be`, con código certificado en `2518511a335f40b6775cace68329d4c0ccea9cc5` (JB Expert QA `48338493336`, Product Image Framing `48338493346`, API smoke `48338493320`: SUCCESS).
- Alcance B11 tomado de PR #244: cuentas opcionales, historial, direcciones, favoritos y reseñas verificadas/moderadas. El código de origen aprobó JB Expert QA `48340795141` sobre `497052df289718c6c89f707f15083d8172416763`; esa certificación individual no sustituye QA del árbol combinado.
- Se preservan las correcciones recientes de B10 en Admin/PWA/estilos y se integran los módulos de cliente del B11. Se mantiene el historial de checkpoints de ambos bloques.
- PR #243 permanece temporalmente abierta para comparar/promover su funcionalidad exclusiva de promociones al Bloque 12. PR #242 se conserva separada para revisar el alcance de roles/permisos dentro del Bloque 14.
- **Estado: INTEGRACIÓN APLICADA / RECERTIFICACIÓN INTEGRAL DEL ÁRBOL COMBINADO PENDIENTE.**
- Sin merge a `main`, sin deploy, sin aplicación de migraciones `0028`/`0032` a Neon, sin escrituras R2 ni cambios a secretos/bindings.

#### CHECKPOINT — Bloque 11 / commit de reconciliación creado — 2026-12-09

- Commit de integración: `4f37c03613f0bd58d21733d342688baf86135174`.
- Primer padre: HEAD certificado/vigente de B10 `e6e9b3944baa563df56e7b8f370218dee3d682be`. Segundo padre: HEAD de la implementación B11 #244 `6c1f23c3ed466533de390141c0301c603c4a7694`.
- Árbol integrado: `a2e875405ba5ef7b2e69d0be36d935fed2055aae`. Se integraron 20 rutas de B11 sobre el árbol B10; las cuatro rutas compartidas (README, Admin HTML, CSS móvil Admin y HTML público) se reconciliaron conservando las modificaciones de ambos bloques.
- Se preservaron la versión actual de estilos/PWA y el módulo posventa de B10, el acceso de cuentas/reseñas de B11 y la regla de QA que excluye módulos ocultos del hit-testing.
- **La certificación individual anterior de B11 no se transfiere al árbol combinado.** La certificación integral debe ejecutarse sobre este commit y corregirse selectivamente según los resultados.
- Sin merge a `main`, deploy, migraciones aplicadas, escrituras Neon/R2 ni cambios de secretos/bindings.
#### CERTIFICACIÓN FINAL — Bloque 11 / árbol combinado Bloques 10→11 — 2026-12-09

- **Bloque 11: CERTIFICADO** sobre el HEAD `8453a54cf68d97f4ac08c235c78b06759ee59c4a`, integrado secuencialmente sobre el HEAD vigente del Bloque 10. Rama: `feature/tienda-jb-block-11-customer-accounts-reviews-favorites`; PR #244.
- JB Expert QA run [48395246772](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48395246772): **SUCCESS** en ambos jobs (auditoría estática/visual y auditoría independiente de dependencias). Product Image Framing run [48395246809](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48395246809): **SUCCESS**. Production API smoke run [48395246680](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48395246680): **SUCCESS**. Las tres ejecuciones evaluaron el mismo HEAD.
- Contratos y migraciones: **SUCCESS**. Worker bundle/configuración: **dry-run SUCCESS**, sin deploy. Auditoría del motor JB Expert QA: **SUCCESS**. Comparación Chromium y medición GET-only contra staging: **SUCCESS**, sin solicitudes de escritura ni fallos API.
- Visual Actions: catálogo público y Admin responsive/accesibilidad: **SUCCESS**; matriz de los ocho módulos Admin: **SUCCESS**; navegación fija: **SUCCESS**; PWA/offline: **SUCCESS**. Matriz de catálogo: **240 escenarios**, 0 overflow horizontal, 0 títulos recortados, 0 solapamientos del asesor, 0 fallos de contraste, 0 errores runtime y 0 solicitudes externas bloqueadas.
- Pruebas funcionales: ajustes de tienda **11/11**; recorrido móvil Admin **69/69**; configuración de catálogo/contactos **20/20**; navegación/historial **17/17**; flujo comercial público **51/51**. El recorrido móvil cubrió creación y transición de pedidos, cotización/entrega, reservas/devoluciones simuladas, sesión y exportaciones PDF/JSON/CSV; 0 errores runtime y 0 solicitudes externas.
- Auditoría visual PDF A4 con datos sintéticos: **SUCCESS**. Evidencias publicadas: artefacto QA [16332585603](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48395246772/artifacts/16332585603) y artefacto visual PDF A4 [16331106461](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48395246772/artifacts/16331106461).
- El paso responsive duplicado quedó SKIPPED porque las matrices responsive del catálogo, Admin y ocho módulos ya habían pasado; la galería visual extendida quedó SKIPPED porque solo se publica bajo ejecución manual. No se sustituyeron por aprobaciones inferidas.
- Observación de comparación: el baseline no abrió el asesor (`baselineAdvisorStillOpens:false`), mientras el candidato confirmó carga diferida hasta interacción. La comparación general terminó SUCCESS, pero esa métrica concreta no representa una medición de paridad del asesor y queda documentada como limitación.
- La recertificación incluyó únicamente un cambio de diagnóstico en `scripts/audit-admin-mobile-functional.mjs` para capturar la condición del formulario si volvía a faltar la petición PATCH de estado. La prueba final pasó en **69/69** y registró las transiciones PATCH esperadas; no se relajaron aserciones ni se modificó el comportamiento de producto en esa reparación.
- Migraciones `0028_customer_engagement.sql` y `0032_customer_addresses.sql`: versionadas y **NO aplicadas a Neon**. Sin merge a `main`, sin deploy, sin escrituras R2/Neon ni cambios a secretos/bindings.
- **Estado final: BLOQUE 11 CERRADO Y CERTIFICADO sobre el árbol combinado 10→11.** La siguiente etapa es reconciliar y certificar el Bloque 12 contra este HEAD; no reutilizar la certificación individual de otra base.

#### CHECKPOINT — Bloque 12 / reconciliación sobre el Bloque 11 certificado — 2026-12-09

- Base del árbol: Bloque 11 certificado, README actualizado en `74ff6069675b44ded5a6992d350cc72335a9808b`; código probado en `8453a54cf68d97f4ac08c235c78b06759ee59c4a`.
- Se incorpora el alcance del Bloque 12: combos con cálculo/reserva de existencias por componentes, gestión administrativa de combos, casos de devolución/cambio/reembolso, transiciones posventa y liquidaciones. Se conservan las cuentas, historial, direcciones, favoritos, reseñas y correcciones PWA/visuales del Bloque 11.
- Reconciliación manual de rutas compartidas: Admin HTML, Service Worker/cache y CSS móvil preservan la versión certificada del Bloque 11 y agregan los controles del Bloque 12; Worker incorpora endpoints autenticados de combos/posventa; la auditoría móvil incorpora fixtures GET sintéticas de solo lectura.
- Se incorpora el manejador `submit` directo al formulario de estado de pedido creado dinámicamente, acompañado por una prueba de regresión, para que el cambio de estado no dependa de delegación sobre un panel reemplazado.
- El Service Worker pasa a `perfumeria-jb-admin-shell-v78` e incluye en precache el módulo de moderación de reseñas y el nuevo módulo de combos/posventa.
- Se conserva la migración `0029_combos_after_sales_cases.sql` como archivo versionado y sin aplicación a Neon. Pruebas y repositorios actualizados para disponibilidad de combos e inventario por componentes.
- **Estado: INTEGRACIÓN DEL CÓDIGO APLICADA; JB Expert QA integral del árbol combinado PENDIENTE.** No reutilizar la certificación individual del SHA `c1d15bc57390097b8befa4395208d5f320630202` como certificación del árbol 10→11→12.
- Sin merge a `main`, sin deploy, sin migraciones aplicadas, sin escrituras Neon/R2 ni cambios a secrets/bindings.


#### CHECKPOINT — Bloque 12 / base B11 revalidada y fixtures sincronizadas — 2026-12-09

- Base B11 revalidada: rama `feature/tienda-jb-block-11-customer-accounts-reviews-favorites`, HEAD de código `0dcc8898acfd4fa63cf6f6e6e763b9abeb0eca3e`; actualización documental posterior `7c4c6f1c199589f348bbfba476d1d9163cd5a257`.
- JB Expert QA run [48398141385](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48398141385): **SUCCESS** en auditoría estática/visual y dependencias. El Bloque 11 queda cerrado y revalidado antes de continuar.
- Sincronización del simulador de previews con B11: commit `081d780becd172267502f67024701540db000720`; se retiró únicamente una línea en blanco residual tras la corrección temporal de la fixture duplicada. No se alteraron rutas ni lógica funcional.
- Se conserva el alcance de combos, stock por componentes, devoluciones/cambios, estados posventa y liquidaciones del Bloque 12. La migración `0029_combos_after_sales_cases.sql` permanece versionada y **NO aplicada a Neon**.
- **Estado: base y fixture sincronizadas; la certificación integral del árbol combinado 10→11→12 sigue PENDIENTE** y debe ejecutarse sobre el HEAD resultante de esta rama.
- Sin merge a `main`, sin deploy, sin escrituras Neon/R2 ni cambios de secretos/bindings.


#### CERTIFICACIÓN FINAL — Bloque 12 / árbol secuencial 10→11→12 — 2026-12-09

- **Bloque 12: CERTIFICADO** en la rama `feature/tienda-jb-block-12-combos-returns-finance`, PR #245, commit de integración `41d3d872e37246055704deab8cd8ddd033d8f715`. Este commit conserva el HEAD de código y README de B12 e incorpora como segundo padre la revisión certificada de B11 (`7c4c6f1c199589f348bbfba476d1d9163cd5a257`).
- JB Expert QA run [48399662193](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48399662193): **SUCCESS** en ambos jobs (auditoría estática/visual y auditoría independiente de dependencias), sin pasos fallidos.
- El run evaluó el SHA de código `081d780becd172267502f67024701540db000720`, árbol `7135c64ca307bbe83d1bdd7cab511315ff7a664d`. El commit secuencial final `41d3d87` tiene árbol `bc43fec621fa3a0d796c9fbf8e6aa51d3104704d`; la comparación completa de árboles (297 archivos en ambos) confirmó que **la única diferencia es README.md**. Por tanto, todos los archivos de aplicación, pruebas, contratos y migraciones del árbol final son idénticos al árbol que pasó QA.
- Validaciones SUCCESS: contratos y migraciones; Worker bundle/configuración con dry-run (sin deploy); auditoría del motor; Chromium (rendimiento/accesibilidad); API pública en GET-only; catálogo y Admin responsive; matriz de ocho módulos Admin; navegación fija; PWA/offline; configuración de tienda; flujo funcional móvil Admin; plantillas/campañas; catálogo, configuración/contactos; navegación/historial; WhatsApp/PDF; PDF A4 sintético y publicación de reportes/evidencias.
- Verificaciones complementarias sobre el **commit combinado exacto** `41d3d87`: Product Image Framing Tests run [48400210991](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48400210991): **SUCCESS**. Production API smoke test run [48400210826](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48400210826): **SUCCESS**.
- Evidencias QA publicadas: [reportes compactos](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48399662193/artifacts/16333960625) y [auditoría visual PDF A4](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48399662193/artifacts/16334185421).
- La matriz responsive extendida duplicada se marcó SKIPPED porque las matrices específicas de catálogo y Admin ya habían pasado. La galería visual completa también quedó SKIPPED porque solo se publica bajo ejecución manual. Ninguno de esos pasos se cuenta como aprobación adicional. La ejecución PR adicional [48400211009](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48400211009) sobre el commit combinado quedó en curso y no se usa como evidencia del cierre.
- Migración `0029_combos_after_sales_cases.sql`: versionada, **NO aplicada a Neon**. Sin merge a `main`, sin deploy, sin escrituras Neon/R2 ni cambios a secrets/bindings.
- **Estado final: BLOQUE 12 CERRADO Y CERTIFICADO en el árbol secuencial 10→11→12.** Los checkpoints anteriores que decían “certificación pendiente” quedan supersedidos por este registro final.


#### CHECKPOINT — Bloque 13 integrado secuencialmente sobre Bloque 12 — 2026-12-09 (UTC)

- Árbol combinado creado sobre el HEAD certificado del Bloque 12 `27c1c965bce7cc77f118d48ebad00b2d9b229fe9`; commit de integración `500319b7c10b95beeaa0df5db6bc9af88c3b1849` (padres: B12 y rama previa B13). La comparación Git confirma base común exacta en B12, B13 sin divergencia y solo los archivos exclusivos del Bloque 13 en el diff.
- Se incorporan migración `0030_branches_warehouses_inventory.sql`, dominio y repositorio Postgres de sucursales/bodegas/transferencias, UI en Ajustes, endpoint autenticado, conciliación de recepción con motivos por faltantes y pruebas de dominio/repositorio/UI.
- Se preservan el módulo de combos/posventa/liquidaciones, sus endpoints y repositorio del Bloque 12, las cuentas/reseñas/favoritos del 11 y las correcciones de Admin responsive/accesibilidad. Se sincronizó el shell PWA a v79 con precache del nuevo módulo multiubicación.
- Se amplió la disponibilidad de reservas de pedidos para descontar también las cantidades retenidas por transferencias entre bodegas. La suite de contratos ahora comprueba explícitamente esa exclusión.
- GitHub PR #246 ya apunta al árbol secuencial sobre B12 y reporta `mergeable: true`; se mantiene abierta/draft. **JB Expert QA integral del árbol combinado todavía pendiente**; no reutilizar la certificación individual B13 como certificación de integración.
- Migraciones `0029` y `0030` permanecen versionadas y **NO aplicadas a Neon**. Sin merge a `main`, deploy, escrituras Neon/R2 ni cambios de secrets/bindings.


#### RECERTIFICACIÓN B13 — sincronización final de contratos PWA v79 — 2026-12-09

- En la segunda pasada del árbol integrado, JB Expert QA run [48403287644](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48403287644) encontró expectativas estáticas restantes de `v78` en cinco archivos de prueba; el run no se toma como aprobación.
- Se actualizan las pruebas contractuales heredadas de Admin/PWA para comprobar `perfumeria-jb-admin-shell-v79`. Se preserva la URL de CSS ya versionada `20261209-admin-qa-remediation-v2`; no se altera configuración de moneda ni su endpoint.
- Se conserva además la prueba de concurrencia añadida en `tests/inventory-reservations.test.mjs` que exige excluir cantidades retenidas por transferencias al calcular disponibilidad de combos/componentes.
- **Estado: recertificación integral pendiente de una nueva ejecución sobre el HEAD actualizado.**


#### CHECKPOINT — Recertificación integral secuencial B12→B13 en ejecución — 2026-12-09 (UTC)

- Se confirma por comparación Git que el HEAD de B12 `27c1c965bce7cc77f118d48ebad00b2d9b229fe9` es ancestro directo de la rama B13 actual `669eac21fd77817bc953786a02292998dbe2fe16`; comparación: B13 **93 commits ahead / 0 behind** respecto de B12. PR #246 reporta `mergeable: true`. La integración secuencial ya está presente en la historia de la rama; no requiere copiar archivos a ciegas.
- El código B13 tiene certificación individual histórica, pero esa ejecución no se reutiliza como certificación del árbol combinado actual. Se lanzó JB Expert QA integral sobre el HEAD combinado exacto `669eac21fd77817bc953786a02292998dbe2fe16`: run [48404387861](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48404387861).
- Estado observado del run: contratos/migraciones SUCCESS; Worker bundle/configuración dry-run SUCCESS; auditoría del motor SUCCESS; auditoría independiente de dependencias SUCCESS; Chromium en ejecución. Aún no hay conclusión final ni se marca el Bloque 13 como certificado en el árbol secuencial.
- Migraciones `0029` y `0030` siguen versionadas y **NO aplicadas a Neon**. Sin merge a `main`, deploy, escrituras Neon/R2 ni cambios de secrets/bindings.


#### CERTIFICACIÓN FINAL — Bloque 13 / árbol secuencial 10→11→12→13 — 2026-12-09 (UTC)

- **Bloque 13: CERTIFICADO en el árbol secuencial combinado** sobre SHA `669eac21fd77817bc953786a02292998dbe2fe16`; PR #246, rama `feature/tienda-jb-block-13-branches-warehouses-transfers`, base B12. La comparación Git confirma B12 `27c1c965bce7cc77f118d48ebad00b2d9b229fe9` como ancestro directo (93 commits ahead / 0 behind).
- JB Expert QA integral run [48404387861](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48404387861): **SUCCESS** en ambos jobs: auditoría estática/visual opcional y auditoría independiente de dependencias.
- Pasaron contratos/migraciones, Worker bundle/configuración dry-run, auditoría JB Expert QA, Chromium, auditoría responsive/accesibilidad de catálogo y Admin, matriz responsive de ocho módulos Admin, navegación fija, PWA/offline, configuración sintética, recorrido funcional móvil Admin, matriz de plantillas/campañas, catálogo/configuraciones/contactos, navegación/historial, flujo comercial WhatsApp/PDF y auditoría visual A4.
- SKIPPED explícitos: medición contra API real (el workflow mantiene GET-only), auditoría responsive duplicada y galería visual completa bajo demanda. No se cuentan como aprobaciones.
- El checkpoint documental posterior a la ejecución no cambia código; la certificación aplica al árbol de aplicación del SHA indicado. Migraciones `0029` y `0030` siguen versionadas y **NO aplicadas a Neon**.
- PR #246 permanece abierta/draft, `mergeable: true`; no se fusionó a ninguna rama protegida, no hubo deploy ni escrituras en Neon/R2, y no se modificó `main`.
- **Estado final: BLOQUE 13 CERRADO Y CERTIFICADO en la secuencia 10→11→12→13.**


#### CHECKPOINT — Integración secuencial Bloque 14 sobre B13 certificado — 2026-12-09 (UTC)

- Rama de integración: `feature/tienda-jb-block-14-sequential-integration`, creada desde la secuencia B13 certificada. B13 quedó certificado sobre el árbol 10→11→12→13, SHA de código `669eac21fd77817bc953786a02292998dbe2fe16`, JB Expert QA run `48404387861` SUCCESS.
- Se portaron al árbol secuencial los módulos RBAC y seguridad: dominios `admin-rbac` y `admin-access-control`, repositorios de personal y auditoría, endpoints de colaboradores/roles, auditoría de seguridad y filtros de datos financieros por sesión. Se integraron las vistas de Equipo y permisos y Registro de seguridad, y se añadieron ambos módulos al precache PWA.
- Se conservaron en la rama destino los endpoints y módulos de combos/posventa del B12 y sucursales/bodegas/transferencias del B13. La ruta de RBAC ahora clasifica también combos y posventa; no se deja ese espacio de rutas en el permiso genérico.
- Migración `0027_admin_roles_permissions_audit.sql` reconciliada con los índices adicionales de la rama de personal; migración `0031_admin_rbac_audit.sql` es aditiva y no recrea tablas RBAC.
- **Estado B14: integración en curso, NO CERTIFICADO.** Falta validar el árbol completo con JB Expert QA y completar la matriz negativa de permisos/auditoría. La bitácora de respaldos actual sigue siendo manual; no crea snapshots ni restaura datos. No se afirma respaldo/restauración real.
- Migraciones `0027` y `0031` permanecen versionadas y **NO aplicadas a Neon**. Sin merge a `main`, deploy, escrituras Neon/R2 ni cambios de secrets/bindings.


#### CHECKPOINT — Anclaje secuencial B14 a B13 y validación — 2026-12-09 (UTC)

- La rama B14 se ancló mediante commit de integración `cda11e333574b4124acc1c2853a1b27bdb1ce5fc`, con B13 certificado `ca026900365093768bd0a5d14e7a627fc7f92cee` como primer padre. Comparación Git: B14 **23 commits ahead / 0 behind** respecto de B13.
- El árbol de aplicación combina los endpoints comerciales y multiubicación del 12/13 con la capa RBAC/seguridad portada desde el trabajo del 14. La rama original #247 se conserva sin reescritura.
- Se lanza una ejecución integral nueva sobre el árbol combinado para detectar regresiones y contratos de caché. El estado de esa ejecución determinará si B14 puede certificarse.
- La bitácora de respaldos continúa siendo un registro manual, no un mecanismo de snapshot/restauración. No se marca esa capacidad como implementada.


#### CHECKPOINT — Bloque 14: RBAC, auditoría y motor de respaldos cifrados — 2026-12-09 (UTC)

- Rama secuencial: `feature/tienda-jb-block-14-sequential-integration`; PR #250 contra la rama B13 certificada. Se mantiene abierta/draft; no se fusiona a `main`.
- Se corrigió el arranque de navegación del Admin para esperar el DOM real. El comparador Chromium ahora acepta el módulo inicial válido, normaliza la ruta a Inicio mediante hash (sin pulsar controles ocultos) y registra estado de diagnóstico si no logra iniciar.
- Se incorporó `src/platform/database-backup.mjs`: snapshots de datos de las tablas del esquema `public`, cifrados AES-256-GCM y almacenados bajo `__private_backups/` en el binding R2 ya existente `PHOTOS`. La clave de 32 bytes se lee del secreto Worker `BACKUP_ENCRYPTION_KEY`; **ese secreto aún no se configuró ni se modificó en Cloudflare**.
- El motor limita el snapshot a 10 MiB, 100.000 filas, 200 tablas y 200 columnas por tabla. Comprueba huella estructural de tablas/columnas/claves foráneas; rechaza tablas con RLS y referencias FK fuera de `public`. La restauración exige la misma huella y ejecuta reemplazo de datos dentro de una transacción PostgreSQL con rollback ante error.
- La copia es **de datos**, no de DDL, funciones, extensiones ni configuración del servidor. Requiere que el esquema ya exista y mantenga la misma huella estructural. No promete restauración entre esquemas/versiones distintas. No se implementó programación automática ni política de retención/limpieza.
- La restauración es exclusiva del propietario, requiere confirmación explícita, genera primero un respaldo preventivo cifrado y vuelve al acceso Admin para iniciar sesión con la base restaurada. Los registros manuales siguen identificados separadamente y no son elegibles para restauración automática.
- Se amplió la bitácora para registrar mutaciones Admin exitosas en una escritura posterior independiente; este registro es best-effort y no revierte la operación comercial si falla la escritura de auditoría. Los rechazos de permisos siguen teniendo su evento específico.
- Inspección de solo lectura de configuración R2 el 2026-12-09: el bucket `perfumeria-jb-assets` no tiene dominios personalizados ni dominio administrado `r2.dev` habilitado. No se realizaron escrituras de objetos.
- Pruebas añadidas: cifrado/privacidad del objeto, restauración correcta, clave incorrecta, huella de esquema distinta, rechazo de RLS/FK externo, rollback ante fallo de inserción, transición y registro automatizado. Product Image Framing y API smoke fueron SUCCESS en el SHA previo `21d884a86e9fc5e059a724012312b93267ac06d0`; **la certificación JB Expert QA del HEAD actual sigue pendiente**.
- Migraciones `0027` y `0031` continúan versionadas y **NO aplicadas a Neon**. No hubo merge, deploy, cambios de bindings/secrets ni escrituras en Neon/R2.
- **Estado: Bloque 14 implementado en rama de trabajo; certificación integral pendiente.** Este checkpoint supersede las notas anteriores que describían la bitácora de respaldo como exclusivamente manual, pero no equivale a certificación ni a activación productiva.

#### CERTIFICACIÓN FINAL — Bloque 14 / árbol secuencial 10→11→12→13→14 — 2026-12-09 (UTC)

- **Bloque 14: CERTIFICADO** sobre el SHA de aplicación `6fcd6fc51f0cd7210cb7885bd58868f522ad701e`, rama `feature/tienda-jb-block-14-sequential-integration`, PR #250 sobre la secuencia B13. El árbol probado incluye las correcciones finales de la vista Admin «Equipo y permisos» como operación hermana de «WhatsApp y contactos» y del recorrido móvil.
- JB Expert QA integral run [48416618267](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48416618267): **SUCCESS en ambos jobs**, auditoría estática/visual y auditoría independiente de dependencias; ningún paso fallido.
- La suite automatizada registró **943 pruebas, 943 aprobadas, 0 fallidas**. También pasaron la validación de contratos/migraciones, el bundle/configuración Worker en `wrangler deploy --dry-run`, la auditoría de proyecto JB Expert QA, Chromium (rendimiento/accesibilidad) y la medición pública GET-only.
- Pasaron las auditorías responsive/accesibilidad de catálogo y Admin, la matriz de ocho módulos Admin, navegación fija, PWA/offline, la configuración de tienda sintética (**11/11 checks**) y el recorrido funcional móvil Admin (**69/69 checks**, sin errores de runtime ni solicitudes externas; exportaciones PDF/JSON/CSV verificadas).
- Pasaron la matriz visual de plantillas/campañas, el catálogo/configuración/contactos (**20/20 checks**), la navegación/historial públicos, el recorrido comercial WhatsApp/PDF y la auditoría visual A4 del catálogo PDF.
- Verificaciones complementarias sobre el mismo SHA: Product Image Framing and PDF unit tests run [48416618254](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48416618254): **SUCCESS**; Production API smoke test run [48416618255](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48416618255): **SUCCESS**.
- SKIPPED explícitos: la repetición responsive general (cubierta por las matrices específicas) y la galería visual completa bajo demanda. No se cuentan como aprobaciones. La medición contra API pública fue ejecutada en GET-only y pasó.
- Evidencia publicada por el run integral: [reportes y capturas de QA](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48416618267/artifacts/16340158650) y [evidencia visual A4](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48416618267/artifacts/16341112829).
- Migraciones `0027` y `0031` permanecen versionadas y **NO aplicadas a Neon**. El secreto `BACKUP_ENCRYPTION_KEY` sigue sin configurarse; por tanto, snapshots/restauración permanecen cerrados por diseño en el entorno productivo hasta provisionar ese secreto. No se ejecutaron escrituras R2/Neon, no hubo deploy y no se modificaron secrets/bindings.
- PR #250 permanece abierta/draft y mergeable. **No se fusionó a `main` ni a ninguna rama protegida.** El checkpoint de certificación anterior queda supersedido por este registro final.
- **Estado final: BLOQUE 14 CERRADO Y CERTIFICADO en la secuencia 10→11→12→13→14.**

#### ESTADO CONSOLIDADO — Bloques 10→14 certificados y listos para integración — 2026-12-10 (UTC)

Este registro sustituye el estado operativo anterior de esta sección. Distingue el código certificado de la activación en producción.

**Implementación y certificación**
- **Bloque 10 — CERTIFICADO**, PR [#241](https://github.com/JASBH121101/Perfumer-a-JB/pull/241).
- **Bloque 11 — CERTIFICADO**, PR [#244](https://github.com/JASBH121101/Perfumer-a-JB/pull/244).
- **Bloque 12 — CERTIFICADO**, PR [#245](https://github.com/JASBH121101/Perfumer-a-JB/pull/245).
- **Bloque 13 — CERTIFICADO** en el árbol secuencial, PR [#246](https://github.com/JASBH121101/Perfumer-a-JB/pull/246).
- **Bloque 14 — CERTIFICADO** en el árbol secuencial 10→11→12→13→14, PR [#250](https://github.com/JASBH121101/Perfumer-a-JB/pull/250). El SHA de aplicación certificado es `6fcd6fc51f0cd7210cb7885bd58868f522ad701e`.
- Recertificación más reciente del HEAD de la rama B14 `dbce4124277c1d9739fa11e5a68c94d743aca2cd`: JB Expert QA run [48428082084](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48428082084), ambos jobs SUCCESS; Product Image Framing/PDF run [48428081751](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48428081751), SUCCESS; Production API smoke run [48428081848](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48428081848), SUCCESS.
- En JB Expert QA, los pasos funcionales, contratos/migraciones, Worker dry-run, auditoría de dependencias, Chromium, medición pública GET-only, responsive específico de catálogo/Admin, matriz de ocho módulos, navegación, PWA, configuración, recorrido móvil, campañas, catálogo, historial, WhatsApp/PDF y PDF A4 terminaron SUCCESS. Se mantuvieron SKIPPED únicamente la auditoría responsive general duplicada (cubierta por matrices específicas) y la galería visual completa (manual/bajo demanda); no se contabilizan como aprobaciones.
- El último run de B14 no registra fallos. La validación de producción fue GET-only y no realizó escrituras.

**PR secuenciales**
| Bloque | PR | Estado registrado |
|---|---|---|
| 10 | [#241](https://github.com/JASBH121101/Perfumer-a-JB/pull/241) | Abierta / draft; certificado |
| 11 | [#244](https://github.com/JASBH121101/Perfumer-a-JB/pull/244) | Abierta / draft; certificado |
| 12 | [#245](https://github.com/JASBH121101/Perfumer-a-JB/pull/245) | Abierta / draft; certificado |
| 13 | [#246](https://github.com/JASBH121101/Perfumer-a-JB/pull/246) | Abierta / draft; certificado |
| 14 | [#250](https://github.com/JASBH121101/Perfumer-a-JB/pull/250) | Abierta / draft; certificado |

La cadena de trabajo permanece apilada en el orden **#241 → #244 → #245 → #246 → #250**. Cada PR conserva como base la rama inmediatamente anterior de la secuencia. Después de cada fusión, se debe certificar el HEAD resultante; no se debe reutilizar automáticamente un certificado de un SHA anterior.

**Clave de respaldo**
- El propietario confirma que el secreto Worker `BACKUP_ENCRYPTION_KEY` **ya está configurado**. Por tanto, configurarlo nuevamente **NO es un pendiente**.
- Las notas históricas anteriores que indicaban que faltaba el secreto quedan supersedidas por esta actualización. El valor del secreto no se lee, copia, registra ni modifica en el repositorio.
- El motor implementado genera snapshots cifrados de datos PostgreSQL; no es un backup DDL completo. La ejecución sigue siendo manual y no incluye programación periódica ni política de retención/limpieza.

**Pendiente para activar la evolución en producción**
1. Completar las fusiones de la cadena secuencial en el orden indicado.
2. Revisar y validar las migraciones versionadas `0026` a `0032` en una rama/base Neon aislada, confirmar el orden y el resultado de cada una, y aplicar a producción únicamente con autorización expresa y respaldo previo.
3. Después de preparar la base de datos y fusionar el código, ejecutar la publicación controlada de Pages/Worker.
4. Tras las fusiones, repetir JB Expert QA y los smoke tests sobre los SHA realmente fusionados y desplegados.

**Guardrails:** no se modificó `main`; no se fusionaron PR; no se desplegó Pages/Worker; no se aplicaron migraciones; no se escribieron datos en Neon/R2; no se cambiaron secretos ni bindings.

**Conclusión:** la implementación y certificación de los Bloques 10→14 está cerrada en la secuencia de ramas. No queda otro bloque de código pendiente dentro de ese alcance. Lo que falta es integración secuencial, migraciones controladas y despliegue. La clave `BACKUP_ENCRYPTION_KEY` no queda pendiente.
