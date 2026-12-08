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

> **Estado de esta sección:** evolución en curso. El Bloque 1 está en re-certificación sobre la rama `feature/tienda-jb-block-1-identity`; los bloques siguientes permanecen pendientes hasta que se cierre la certificación de sus dependencias. Esta sección registra decisiones y avances de la evolución comercial. No sustituye la documentación técnica histórica anterior, que describe el estado existente de Perfumería JB.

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
| 1 | Identidad configurable y desacoplamiento de la marca especializada en perfumería | En re-certificación; QA run 48127202066 en curso |
| 2 | Categorías, plantillas y atributos de producto generalizados | Pendiente |
| 3 | Catálogo público, búsqueda, filtros y fichas multicategoría | Pendiente |
| 4 | Modelo de pedidos públicos, ítems, eventos y estados | Pendiente |
| 5 | Reservas de inventario, expiración y concurrencia | Pendiente |
| 6 | Integración del carrito, persistencia de solicitudes y WhatsApp | Pendiente |
| 7 | Bandeja administrativa y gestión del ciclo de pedidos | Pendiente |
| 8 | Entregas, zonas, costos configurables y seguimiento | Pendiente |
| 9 | Registro de pagos, conciliación y comprobantes | Pendiente |
| 10 | Analítica del embudo, atención y políticas posventa | Pendiente |
| 11 | Roles, permisos y auditoría de personal | Pendiente |
| 12 | Evaluación de cuentas de clientes, reseñas, favoritos y promociones avanzadas | Pendiente |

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


#### Incidencia QA-003 y reparación — 2026-12-08 (CI run 48127202066, attempt 3)

**Resultado de la ejecución:** NO CERTIFICADO. La auditoría principal completó 29 de 36 pasos antes de detenerse en la matriz visual de plantillas y campañas. Las etapas previas —incluyendo medición real del catálogo, comparativa Chromium, accesibilidad responsive, matriz de siete módulos Admin, PWA, prueba funcional de configuración del storefront y recorrido funcional móvil del Admin— finalizaron correctamente. La auditoría independiente de dependencias y el test de encuadre de imagen/PDF también pasaron.

**Incidencia QA-003 — botón flotante Asesor JB sobre el filtro de disponibilidad:**
- En una combinación de prueba `classic / sin campaña / escritorio / tema claro`, el FAB quedó en `(left 1213.5, top 830, right 1347, bottom 882)` y el filtro `#availability-filter-wrap` en `(left 995.8, top 795, right 1255.8, bottom 845)`. La intersección fue real y la matriz informó `advisor-overlaps-filter`.
- El control previo solo actualizaba `aria-hidden` y `tabIndex`; eso no impedía que el FAB siguiera visible sobre el filtro. Además, la comprobación dependía únicamente de eventos scroll/resize y no seguía todos los cambios de tamaño/DOM que pueden alterar la geometría.

**Reparación aplicada en la rama:**
- Cuando detecta obstrucción, el FAB pasa a `visibility:hidden` y `pointer-events:none`, además de `aria-hidden=true` y `tabIndex=-1`. Se usa `visibility` (no `display:none`) para conservar el rectángulo geométrico y poder volver a mostrar el botón cuando deja de solaparse.
- Se incorporaron observadores `ResizeObserver` y `MutationObserver` para recalcular después de cambios de tamaño, filtros visibles, productos renderizados y cambios de plantilla/campaña; también se vuelve a comprobar tras carga y fuentes.
- El asesor no se elimina: solo se oculta mientras cubra un control o un objetivo de producto y vuelve al quedar libre.
- Se agregó una prueba de regresión en `tests/live-storefront-detail-audit.test.mjs` para el ocultamiento visual y la actualización reactiva.
- Commit del fix: `518c94001e6499cedc8c6f43d8fda25aafe7e483`.
- Commit de la prueba: `e73a15ef6670acbe2cdaa079bbd195b8a0827e6d`.

**Re-certificación pendiente:** ejecutar la matriz completa con el commit más reciente y verificar cero `advisor-overlaps-filter` en las 240 combinaciones de plantilla, campaña, viewport y tema. El Bloque 1 continúa **NO CERTIFICADO**; el Bloque 2 no se inicia hasta que todos los pasos requeridos finalicen correctamente.


#### Seguimiento de certificación — run #2560 (2026-12-08)

**HEAD evaluado:** `4b87cdf0ed8ade4a6abaebeb87723e6a9e23be5a`  
**PR:** [#228](https://github.com/JASBH121101/Perfumer-a-JB/pull/228), rama `feature/tienda-jb-block-1-identity`, permanece abierto y sin merge.

**Resultado observado:** workflow [JB Expert QA run 48128498429 (#2560)](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48128498429) terminó `success`. El job de auditoría estática/visual y el job independiente de dependencias terminaron correctamente. La ejecución auxiliar [Product Image Framing Tests run 48128498263 (#637)](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48128498263) también terminó `success`.

**Pruebas visuales y funcionales requeridas observadas como completadas y exitosas en el job principal:**
- Chromium, previews aisladas y comparación de rendimiento/accesibilidad.
- Catálogo público: auditoría responsive/accesibilidad.
- Admin simulado: auditoría responsive/accesibilidad.
- Matriz responsive de los siete módulos Admin.
- Navegación fija y PWA/fallback offline del Admin.
- Prueba funcional de configuración de tienda desde Admin.
- Auditoría funcional móvil Admin: navegación, formularios, exportaciones y sesión.
- Matriz visual de plantillas/campañas; auditorías funcionales del catálogo, navegación/historial y flujo comercial WhatsApp/PDF.
- Reporte de variantes: 0 casos de overflow horizontal, recorte de título, solapamiento del asesor, fallos de contraste o errores runtime; 78 solapamientos del FAB fueron suprimidos correctamente.
- Auditoría de configuración Admin: 20 comprobaciones, 0 fallos. Navegación de producto: 16 comprobaciones, 0 fallos. Flujo comercial público: 45 comprobaciones, 0 fallos.

**Pasos condicionales no ejecutados:** el step genérico “Ejecutar auditoría responsive y accesibilidad” (#30) y la galería visual completa bajo demanda (#34) figuran `skipped`; las auditorías específicas de catálogo/Admin y sus evidencias sí aparecen completadas. No se interpreta la galería opcional como criterio funcional pendiente.

**Artefactos publicados por CI:**
- `perfumeria-jb-qa-reports`, artifact ID `16199591847`, SHA-256 `1d89d5ae06826abbcd795fc1de9df8d7c28a6d4e9fca11f35b99b4fb762b8a53`.
- `product-image-pdf-a4-evidence`, artifact ID `16198497699`, SHA-256 `a01742ccf012095b024a55f02edf8a766673b4ba0de1788cef4f482225661a6d`.

**Estado del Bloque 1 tras esta ejecución:** las comprobaciones requeridas de la ejecución #2560 aparecen aprobadas, sin fallos; no obstante, esta anotación modifica el HEAD. Por disciplina de certificación, el bloque queda **PENDIENTE DE REVALIDACIÓN DEL HEAD DOCUMENTADO** hasta que una nueva ejecución integral sobre el commit que incorpora este checkpoint concluya con éxito. No iniciar Bloque 2 antes de esa revalidación.

**Límites respetados:** sin merge, sin despliegue, sin cambios en Neon/DB, R2, secretos, bindings ni servicios de pago.
