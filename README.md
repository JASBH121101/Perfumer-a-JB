# CHECKPOINT ACTIVO — MAISON JB · ADMIN MÓVIL + CATÁLOGO PÚBLICO
**Actualizado:** 2026-12-15 00:13 UTC  
**Repositorio:** `JASBH121101/Perfumer-a-JB`  
**Producción actual:** https://perfumeria-jb.pages.dev

> Este bloque es el estado operativo vigente. Los checkpoints históricos que siguen debajo se conservan como trazabilidad y no sustituyen los estados descritos aquí.

## 1. Estado ejecutivo

| Frente | Rama / PR | Estado actual | Release |
|---|---|---|---|
| Admin móvil y formulario Nuevo producto | `feat/admin-mobile-focus-wizard-20261214` · [PR #357](https://github.com/JASBH121101/Perfumer-a-JB/pull/357) | Certificación JB Expert QA, imágenes/framing y API smoke en SUCCESS sobre HEAD `abc68e8` | Abierto, sin merge ni deploy |
| Catálogo público — experiencia boutique | `feat/maison-jb-public-catalog-stacked-20261214` · [PR #358](https://github.com/JASBH121101/Perfumer-a-JB/pull/358) | Corregida la expectativa de tema del reporte y restringida la auditoría remota al push de `main` o despacho manual; nueva certificación completa pendiente | Abierto, sin merge ni deploy |
| Producción | `main` | Sin cambios de estos dos frentes publicados | Mantener producción intacta |

**Regla obligatoria:** no fusionar ni desplegar ninguno de estos frentes hasta que su QA correspondiente termine en SUCCESS sobre el HEAD exacto que se va a integrar. Mantener las ramas y PR separadas: el trabajo público del catálogo no debe bloquear ni mezclarse con la certificación del Admin.

## 2. Frente A — simplificación y auditoría del Admin móvil

**PR:** [#357 — Improve MAISON JB Admin mobile focus and product workflow](https://github.com/JASBH121101/Perfumer-a-JB/pull/357)  
**Rama:** `feat/admin-mobile-focus-wizard-20261214`  
**HEAD consultado:** `abc68e8260e2b74cd81dc7db56396ca02cc81d2c`  
**Estado GitHub:** OPEN · mergeable · NOT MERGED.

### Objetivo UX

Reducir la carga cognitiva en pantallas pequeñas: mostrar solo la información y los controles necesarios para la tarea actual. Eliminar instrucciones técnicas repetitivas, textos redundantes, paneles secundarios y controles avanzados que compiten por la atención. No eliminar datos, validaciones ni capacidades de escritorio que sí sean necesarias.

### Cambios incluidos en PR #357

- [x] Retirar el párrafo técnico extenso y repetido de la galería de producto sobre R2, recortes, IA y conservación de originales. Dejar una instrucción breve y útil para fotografía principal/ambiental.
- [x] Reorganizar «Nuevo producto» en tres pasos:
  1. **Producto y fotografías:** datos esenciales e imagen principal.
  2. **Detalles y perfil olfativo:** concentración, volumen, perfil aromático, notas y atributos aplicables.
  3. **Inventario y publicación:** costo, existencias, estado de publicación y destacado.
- [x] Añadir progreso, navegación anterior/continuar y validación que lleva al paso donde se encuentra el primer campo incompleto.
- [x] Mantener el formulario completo en escritorio. En móvil, presentar el flujo a pantalla completa, con acciones fijas y accesibles.
- [x] Agrupar etiquetas, orden de catálogo, destacado y controles secundarios en «Opciones avanzadas», cerradas por defecto en móvil.
- [x] Añadir chips para momento de uso y clima recomendado, conservando la posibilidad de entrada manual y sin reemplazar datos existentes.
- [x] Simplificar Inicio móvil con cuatro accesos directos: Registrar venta, Nuevo producto, Pedidos pendientes e Inventario/Stock. Los resúmenes y herramientas secundarias quedan plegados en móvil.
- [x] Actualizar shell PWA a v99 y precargar los recursos de esta experiencia móvil.

### QA: último resultado observado

- [x] Reparación 1: el helper del wizard evita pulsar controles móviles ocultos en escritorio.
- [x] Reparación 2: corregida la aserción del texto de etiquetas que tenía un escape incorrecto.
- [x] Reparación 3: la auditoría del registro de caja ahora expande «Ver resumen y más herramientas» antes de pulsar «Caja y arqueo». El panel secundario está plegado intencionalmente en móvil; la prueba debe abrirlo antes de interactuar.
- [x] Imágenes/framing y API smoke habían pasado en un HEAD anterior; se deben repetir/confirmar para el HEAD final.
- [x] La ejecución completa anterior [49420904962](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49420904962) llegó hasta las suites móviles; falló en la prueba de caja porque el botón estaba dentro del panel secundario plegado. No fue un fallo de API ni de caja real.
- [x] JB Expert QA sobre HEAD `abc68e8260e2b74cd81dc7db56396ca02cc81d2c`: [run 49425367239](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49425367239) SUCCESS.
- [x] Pruebas de imágenes/framing: [run 49425367234](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49425367234) SUCCESS.
- [x] API smoke (CORS + Access): [run 49425367288](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49425367288) SUCCESS.
- No se ha fusionado ni desplegado.
- No se han realizado escrituras de prueba en Neon/R2 de producción. Las pruebas funcionales usan API aislada/datos sintéticos; la lectura de catálogo público usa GET.

### Criterios de aceptación Admin

- [ ] Completar los tres pasos en viewport móvil sin desbordamiento horizontal ni scroll doble accidental.
- [ ] Continuar, volver y validar campos incompletos; el foco debe llevar al campo correcto.
- [ ] Acciones fijas accesibles y no superpuestas por teclado virtual/safe-area.
- [ ] Chips de perfil aromático, ocasión y clima seleccionables, legibles y persistidos correctamente.
- [ ] Opciones avanzadas plegadas por defecto, expandibles y utilizables.
- [ ] Cuatro accesos rápidos móviles funcionales; navegación lateral accesible.
- [ ] Exportaciones PDF, JSON y CSV válidas; formularios, ventas, pedidos, abonos y sesión sin regresiones.
- [ ] Escritorio conserva el formulario completo y su flujo existente.
- [ ] Matriz visual y accesibilidad en móviles pequeños, móviles grandes, tablet y escritorio.
- [ ] JB Expert QA, pruebas de imagen/framing y API smoke en SUCCESS para el mismo HEAD.

## 3. Frente B — catálogo público boutique

**PR:** [#358 — Improve MAISON JB public catalog discovery and sensory experience](https://github.com/JASBH121101/Perfumer-a-JB/pull/358)  
**Rama:** `feat/maison-jb-public-catalog-stacked-20261214`  
**Base:** `feat/admin-mobile-focus-wizard-20261214` · HEAD `abc68e8260e2b74cd81dc7db56396ca02cc81d2c`.  
**QA anterior del catálogo:** [run 49425392726](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49425392726) — suites locales del preview completadas; falló únicamente el paso remoto que auditó `https://perfumeria-jb.pages.dev/` desde un evento `push` de una rama feature.  
**Diagnóstico:** el `BASE_SHA` de ese push ya no estaba disponible (`bad object`), se activó el fallback de QA completo y el workflow ejecutó por error la auditoría remota de producción. Los hallazgos de esa fase pertenecen al sitio actualmente desplegado, no al preview del PR.  
**Correcciones aplicadas:** (1) el contador `themePreferenceComparisonFailures` ahora usa el mismo criterio de Dark Luxury que la matriz comparativa: los cuatro templates mantienen la misma base oscura con `prefers-color-scheme` claro/oscuro; (2) el chequeo remoto queda limitado a `main` y a ejecuciones manuales con URL explícita.  
**Commits de reparación:** `70d36223cb438126daa5bb3c4ceb132798026db6` (reporte de tema) y `9891d367af130556db92ffdc4e9538f4772e100e` (alcance de auditoría remota). La certificación completa se repetirá sobre el HEAD actualizado. 

### B1. Buscador y filtros compactos

- [ ] Mantener buscador y filtros en una barra unificada y de una sola fila cuando el ancho lo permita.
- [ ] Filtros rápidos acordados: **Todas**, **Línea Árabe**, **Diseñador** y **Edición Limitada**.
- [ ] Disponibilidad en un desplegable separado.
- [ ] En móvil, controles compactos y desplazables horizontalmente cuando sea necesario; no deben tapar el buscador, ocupar media pantalla, recortarse ni generar líneas irregulares.
- [ ] Mantener la búsqueda existente, el estado de filtros, paginación/historial y accesibilidad; no crear un segundo sistema de filtrado ni duplicar consultas.
- [ ] Verificar el origen de datos para cada filtro antes de implementarlo. No inferir clasificación por nombre, marca o imagen, ni inventar etiquetas para productos sin datos.

### B2. Carruseles dinámicos por familia olfativa y ocasión

- [ ] Crear filas/carruseles horizontales en móvil y cuadrículas ordenadas en escritorio.
- [ ] Primeras agrupaciones editoriales propuestas: **Frescos & Uso Diario**, **Dulces & Nocturnos** y **Edición Limitada** (esta última solo si hay productos elegibles).
- [ ] Alimentar las agrupaciones con los datos existentes de perfil aromático y ocasión/momento de uso en Admin. Reutilizar los campos persistidos; no crear categorías nuevas desde cero ni duplicar atributos en la base de datos.
- [ ] Mostrar únicamente secciones con productos publicados elegibles; ocultar secciones vacías.
- [ ] Evitar repeticiones innecesarias del mismo producto entre carruseles y conservar el acceso a la ficha del producto.
- [ ] La familia editorial debe ser una presentación/curación del catálogo, no una nueva clasificación comercial que sustituya línea comercial, familia comercial o departamento.

### B3. Tarjeta de producto sensorial

- [ ] Fotografía del frasco ambientada, sin modificar el envase, tapa, etiqueta, colores ni identidad del producto.
- [ ] Etiqueta compacta de familia olfativa/perfil.
- [ ] Nombre del perfume.
- [ ] Hasta tres notas principales, tomadas de los datos existentes de notas de salida/corazón/fondo.
- [ ] Concentración y botón «Ver detalles».
- [ ] Evitar textos redundantes como «Nombre / Inspirado en Nombre» cuando la referencia ya está clara. No duplicar información visible.
- [ ] El modal/ficha de detalle conserva la descripción completa, notas de salida, corazón y fondo, perfil aromático, concentración, volumen, disponibilidad y demás datos públicos autorizados.
- [ ] Mantener las tarjetas accesibles, legibles y compactas; el detalle completo vive dentro de la ficha, no en la tarjeta.

### B4. «La Casa» + Cómo pedir

- [ ] Crear sección ancla `#la-casa`, vinculada desde la navegación superior.
- [ ] Presentación breve de MAISON JB y lema **«Tu estilo, tu esencia»**.
- [ ] Explicar el proceso de compra por WhatsApp en tres pasos simples.
- [ ] Incluir CTA de contacto/asesoría y enlace de WhatsApp ya configurado; no inventar números ni URLs.
- [ ] Mantener una composición editorial breve, premium y responsive; evitar una historia corporativa larga o una sección excesiva.

### Guardrails del catálogo

- Reutilizar la información de producto existente en Admin/Site Engine y las tres líneas comerciales ya implementadas.
- No confundir línea comercial (ESSENCES PRIVÉES, MAISON JB SIGNATURE, FRAGANCIAS) con familia comercial (Árabes, Diseñadores, Nicho), departamento, colección, perfil aromático u ocasión.
- No duplicar campos ni crear migraciones salvo que una auditoría demuestre una necesidad real y el cambio sea aprobado.
- No inferir familias, ocasiones, notas, disponibilidad ni clasificación a partir del nombre o la imagen.
- Mantener los productos legacy sin clasificación visibles en el catálogo general.
- Respetar los estados de publicación y stock; no mostrar productos inactivos/no publicados como disponibles.
- Mantener identidad Dark Luxury, imágenes originales y encuadre fotográfico aprobado.
- No introducir dependencias ni servicios de pago.
- Preservar búsqueda, filtros, ficha de producto, WhatsApp, PDF, analytics, PWA y navegación existente.
- Probar responsive, accesibilidad, rendimiento, navegación/historial, filtros, tarjetas y ficha en móvil y escritorio.

### Criterios de aceptación catálogo

- [ ] Buscador/filtros utilizables sin ocupar espacio excesivo en móvil.
- [ ] Cada filtro devuelve únicamente productos que cumplen datos reales y permite volver a «Todas».
- [ ] Carruseles dinámicos se alimentan de atributos existentes; sin secciones vacías ni duplicación excesiva.
- [ ] Tarjetas sensoriales muestran información breve, correcta y sin redundancia.
- [ ] Ficha de detalle conserva toda la información autorizada y las acciones actuales.
- [ ] «La Casa» aparece en navegación, el ancla funciona y Cómo pedir dirige al canal WhatsApp configurado.
- [ ] No hay overflow, texto cortado, targets táctiles insuficientes ni errores de consola.
- [ ] Suite de catálogo, imágenes/PDF, API smoke y JB Expert QA pasan sobre el HEAD final.

## 4. Orden de trabajo y release

1. Reparar la auditoría funcional del wizard; corrección aplicada y certificación del Admin en curso.
2. Completar JB Expert QA, pruebas de imagen/framing y API smoke sobre el HEAD exacto de PR #357.
3. Separar B1–B4 del Admin: implementación conservada en `feat/maison-jb-public-catalog-stacked-20261214` y PR independiente #358.
4. Completar QA de catálogo, rendimiento, accesibilidad e interacciones sobre el HEAD final de PR #358.
5. Tras SUCCESS, fusionar primero PR #357; luego retargetear PR #358 a `main` y repetir su QA contra la nueva base.
6. No desplegar hasta que ambos frentes estén certificados y fusionados. Verificar Cloudflare Pages y smoke test post-deploy.
7. Actualizar este README con SHA, runs, PR, merge commit y deployment reales. No anticipar estados.

## 5. Registro de estado y cambios

| Fecha UTC | Frente | Evento |
|---|---|---|
| 2026-12-14 21:38 | Admin | PR #357 abierto para simplificación móvil y wizard de producto. |
| 2026-12-14 23:13 | Admin | HEAD `1beec1e`; QA principal falló al esperar el control Continuar del wizard; imagen/framing y API smoke SUCCESS. |
| 2026-12-14 23:22 | Catálogo | Aprobadas propuestas 2–5; se acuerda mantener el Hero implementado y separar el wizard Admin. |
| 2026-12-14 23:24 | Catálogo | Rama `feat/maison-jb-public-catalog-stacked-20261214` creada desde HEAD de trabajo `1beec1e`; implementación pendiente. |

---

## CHECKPOINT EN CURSO — REPARACIÓN DE ABONOS, PERFIL AROMÁTICO Y RESPONSIVE

**Estado:** IMPLEMENTADO · JB EXPERT QA SUCCESS · PR ABIERTO · NO FUSIONADO NI DESPLEGADO.  
**Fecha:** 2026-12-14.  
**Rama:** `fix/desktop-responsive-catalog-layout-20261214`.  
**Base:** `b5c94fe00c4c0323026cf1f8fade55ff85fc82e3`.

### 1. Abonos de ventas a crédito — error PostgreSQL corregido

- Diagnóstico confirmado con la captura: PostgreSQL devolvía `could not determine data type of parameter $4`.
- La causa era el parámetro de importe contable base usado en `? IS NOT NULL` sin tipo explícito.
- Se cambió la condición en `saveCreditPayment` y `saveCreditPayments` a `?::bigint IS NOT NULL`, coherente con el campo monetario `base_received_minor`.
- Se conserva la operación atómica: actualización del saldo, acumulado contable e inserción del movimiento de pago siguen dentro de la misma sentencia protegida por saldo pendiente.
- Se añadieron aserciones para la ruta de abono único y la ruta de abono dividido. No se alteraron pagos existentes ni se ejecutó ninguna operación sobre datos de producción.

### 2. Perfil aromático — selector táctil del Admin

- El selector se presenta como etiquetas seleccionables, en lugar de la lista múltiple nativa del navegador.
- Vocabulario cerrado: Cítrico, Dulce, Amaderado, Aromático, Fresco, Acuático, Especiado, Floral, Frutal, Avainillado, Ambarado, Atalcado, Cuero y Almizclado.
- El perfil queda opcional; si se usa, admite de 2 a 4 selecciones.
- El contador se actualiza al tocar las etiquetas y las opciones restantes se deshabilitan al alcanzar cuatro.
- Se incorpora una definición de respaldo para perfumes cuando una plantilla persistida antigua no incluya `aromaticProfiles`; los campos ya guardados se conservan.
- La selección se serializa como arreglo `attributes.aromaticProfiles`; el catálogo público mantiene sus chips existentes.
- Se incrementaron las versiones de las URLs de CSS y JavaScript para invalidar los recursos del formulario. Se conserva el identificador de caché del service worker: este usa red primero y actualiza la copia estática cuando hay conexión.

### 3. Adaptación responsive

- Esta rama también contiene el trabajo pendiente de adaptación de storefront para distintos anchos de escritorio, tabletas y móviles, incluidos los ajustes de cuadrícula de productos y cabecera.
- Auditoría responsive y accesibilidad aprobada para catálogo público y Admin; matriz de los ocho módulos Admin aprobada.

### 4. Zoom con rueda del ratón y corrección de anclaje

- Se corrigió el cálculo del zoom del visor de fotografías: ahora se toma el centro de la imagen sin su traslación CSS y se conserva exactamente el punto que queda bajo el cursor.
- El límite de desplazamiento utiliza la escala que está realmente renderizada antes de aplicar el nuevo transform.
- Se añadió una prueba de regresión con dos aumentos consecutivos en puntos distintos del visor; valida que las coordenadas de imagen bajo el cursor no se desplacen.
- Se versionaron el módulo del lightbox y el entrypoint del catálogo para evitar que una copia anterior en caché oculte la corrección.

### 5. Hero de escritorio — corrección del fallo QA

- La auditoría detectó 641.88 px de alto en 1920×1080, superando el umbral compacto de 620.5 px.
- Se redujo el padding vertical fluido a `clamp(18px, 2.2vw, 30px)`, conservando el SVG completo y su eslogan.
- Se añadió una prueba de regresión para la regla responsive del hero.

### 6. Certificación automatizada del HEAD actual

**HEAD:** `2bb8a5df7190422e602fdb0cf5422b6399dcf0c6`.

- [x] JB Expert QA — workflow 4707: SUCCESS. Incluye auditoría estática, bundle del Worker, comparación Chromium de rendimiento/accesibilidad, lectura GET del catálogo real, medición del hero a 1920×1080, matrices responsive del catálogo/Admin, navegación, PWA, ocho módulos, formularios móviles, catálogo, WhatsApp/PDF y accesibilidad final.
- [x] Product Image Cutout, Framing and Catalog Tests — workflow 1861: SUCCESS; 153 pruebas aprobadas y 0 fallidas. Incluye la regresión de zoom anclado al cursor con dos aumentos consecutivos.
- [x] Production API smoke test — workflow 2430: SUCCESS.
- [x] Auditoría de dependencias: SUCCESS.
- [x] Preview local aislada y auditoría visual A4 del catálogo PDF: SUCCESS.
- [x] No se realizaron escrituras de prueba en Neon/R2 ni mutaciones en producción; la medición de la tienda publicada fue GET-only.
- [ ] Revisión manual final con ratón físico y aprobación del responsable antes de fusionar.

**Evidencias CI:**
- [JB Expert QA #4707](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49335960815)
- [Imágenes/PDF #1861](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49335960114)
- [API smoke #2430](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49335960153)

**Release:** PR #351 sigue OPEN, sin merge y sin despliegue. Los cambios de abonos, perfiles aromáticos, responsive, hero y zoom todavía no están publicados en `https://perfumeria-jb.pages.dev`.

---

## CHECKPOINT VIGENTE — PR #350 FUSIONADA Y PUBLICADA

**Estado:** FUSIONADA · CLOUDFLARE PAGES EN PRODUCCIÓN · JB EXPERT QA SUCCESS.  
**Última actualización:** 2026-12-14 15:20 UTC.  
**PR:** [#350 — separar Árabe, Diseñador y Nicho dentro de cada línea](https://github.com/JASBH121101/Perfumer-a-JB/pull/350) — CLOSED / MERGED.  
**Rama integrada:** `fix/catalog-commercial-family-separation-20261214`.  
**HEAD certificado antes del merge:** `4b19094e85d23ee00954a06b7f2db681acd52f60`.  
**Merge commit en main:** `59cce11bc28efd55ced4d57be9c000a2d9ed47dc`.  
**Base main anterior:** `257249d80cc51d95db97cd39436bc81f5908d7ca`.

### Publicación de producción

- **Cloudflare Pages deployment:** `3569cba5-a02a-4e5a-8cf8-11b376e2c792`.
- **Resultado:** build SUCCESS y deploy SUCCESS.
- **URL del deployment:** https://3569cba5.perfumeria-jb.pages.dev
- **Dominio de producción:** https://perfumeria-jb.pages.dev
- **Commit publicado:** `59cce11bc28efd55ced4d57be9c000a2d9ed47dc`, rama `main`.
- El deployment se activó automáticamente por el push del merge commit. No se realizó una carga manual de archivos.

### Corrección integrada

1. Se conserva la jerarquía superior de las tres líneas: ESSENCES PRIVÉES, MAISON JB SIGNATURE y FRAGANCIAS.
2. Dentro de cada línea, los productos se separan en subsecciones por familia comercial: **Árabes**, **Diseñadores** y **Nicho**, en orden estable.
3. La agrupación utiliza exclusivamente el valor persistido en `attributes.commercialFamily`; no clasifica por nombre, marca ni inferencia.
4. Los valores de familia desconocidos se mantienen visibles con su etiqueta guardada. Los productos sin familia quedan visibles en **Sin clasificar**; no se ocultan ni se reasignan.
5. Las subsecciones reutilizan `renderProducts`, conservando tarjetas, navegación a detalle y encuadre fotográfico existentes.
6. Se añadieron estilos Dark Luxury para los encabezados de familia y cache-busting del módulo público.

### Archivos principales

- `public/assets/catalog-commercial-grouping.mjs` — agrupación determinista y orden de familias.
- `public/assets/store.js` — subsecciones familiares dentro de cada línea comercial.
- `public/assets/maison-jb-commercial-lines.css` — estilos de las subsecciones.
- `public/index.html` — versión de caché del módulo público.
- `tests/catalog-commercial-grouping.test.mjs` — orden, normalización y conservación de valores desconocidos/sin clasificar.
- `tests/maison-jb-commercial-lines-ui.test.mjs` y `tests/product-image-framing-ui.test.mjs` — contratos de UI y caché actualizados.

### Evidencia de certificación

- **JB Expert QA pre-merge, HEAD exacto `4b19094`:** [run 49317823621 — SUCCESS](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49317823621).
- **Product Image Cutout, Framing and Catalog Tests:** [run 49317823694 — SUCCESS](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49317823694).
- La auditoría independiente de dependencias, contratos/migraciones, configuración del Worker, Project Auditor, Chromium, comparación de rendimiento, responsive/accesibilidad, funciones del Admin, navegación/catálogo público, WhatsApp/PDF y auditoría PDF A4 terminaron correctamente.
- Los pasos opcionales de auditoría adicional y galería bajo demanda quedaron SKIPPED por condición del workflow; no se registran como pruebas fallidas.
- No se modificaron precios, inventario, productos en Neon ni líneas comerciales; este cambio se limita a la presentación y agrupación por la familia ya persistida.

### Estado de release

- [x] Certificación automatizada del HEAD exacto aprobada.
- [x] Aprobación expresa del usuario para fusionar y desplegar.
- [x] PR #350 fusionada mediante squash.
- [x] Cloudflare Pages build y deploy de producción SUCCESS.
- [x] Deployment vinculado al merge commit exacto.
- [x] Archivos de agrupación, estilos y renderer presentes en el inventario del deployment.
- [x] README actualizado con este checkpoint.

**Regla de release:** PR #350 está publicada. No realizar rollback ni cambiar la clasificación de productos sin una revisión y autorización específica.


---

## CHECKPOINT HISTÓRICO — FASE 4 ANTERIOR / PR #344

La documentación histórica de PR #344 y sus bloques se conserva debajo para trazabilidad. Su estado ya no representa el trabajo vigente del catálogo; el seguimiento activo se realiza en PR #349 y en el checkpoint superior de este README.

---

## Estado general del rediseño

**Estado global: FASE 3 FUSIONADA, DESPLEGADA Y CERTIFICADA POST-MERGE.** Fases 1 y 2 continúan completadas y aceptadas. La Fase 3 (ESSENCES PRIVÉES, MAISON JB SIGNATURE y FRAGANCIAS) quedó fusionada en main mediante PR #343, merge commit c52912acb472f5cd53b6460f3c265bb61ec28c78. Neon 0041/0042 están aplicadas y verificadas; Cloudflare Pages deployment 294661c6 y Worker perfumeria-jb-stage versión 244d9e22 están publicados. API smoke post-deploy y JB Expert QA post-merge #4598: SUCCESS. La Fase 4 será el rediseño visual Luxury Storefront Experience, en rama independiente.

| Fase | Estado | Alcance / evidencia |
|---|---|---|
| Identidad cromática Dark Luxury | INCLUIDA EN PRODUCCIÓN | La paleta aprobada ya está en `public/assets/maison-jb-dark-luxury.css` en `main`. |
| 1 — Cabecera y navegación | COMPLETADA · FUSIONADA · PUBLICADA · QA POST-MERGE SUCCESS | PR [#301](https://github.com/JASBH121101/Perfumer-a-JB/pull/301), merge squash `0140dca9845af9adcb162d0ede633210bccd261f`. Pages deployment inicial `55f44d76` y deployment documental de seguimiento `1fab8760` SUCCESS; el estado del último commit documental se valida en Cloudflare Pages. JB Expert QA post-merge #4269 y Product Image Framing #1484 SUCCESS. |
| 2 — Hero principal + carrusel de productos + tratamiento de fotografías + escenarios de estudio | COMPLETADA · FUSIONADA · PUBLICADA · QA SUCCESS · ACEPTACIÓN VISUAL DEL USUARIO CONFIRMADA 2026-12-13 | PR #304: base del Hero/carrusel y tratamiento de nuevas fotografías; merge `99a6bf32d4a2c01a1e81fcb9c99c872dbca63829`, Pages deployment `918747f2` SUCCESS. PR #306: revisión individual de recortes en fotos históricas; merge `81d870d48d27d3a096d794247c9953b4af14acea`. PR #308: selector local de fondos de estudio; merge `4d146c9a7e2d704fedc22c22d22b1a4088c94a09`. El commit `66f52f4b264a704b8a551ce69cbbfce0abff5fa9` amplió la composición con pedestales de distintas geometrías, superficie visible, sombra de contacto y reflejo sutil; incluye cuatro acabados coordinados (Borgoña, Azul Nocturno, Champagne y Carbón). Checks de dependencias, auditoría estática/visual opcional, framing/PDF, API smoke y Cloudflare Pages: SUCCESS. El usuario confirmó que ya probó los recursos visuales y acepta el acabado actual. No repetir la validación ni reabrir el tratamiento fotográfico sin solicitud expresa. |
| 3 — Estructura comercial, líneas y catálogo | FUSIONADA · DESPLEGADA · QA POST-MERGE SUCCESS | PR #343; merge c52912ac; JB Expert QA #4598 SUCCESS (1,185/1,185); Pages deployment 294661c6; Worker versión 244d9e22; Neon 0041/0042 aplicadas. Los 7 productos legacy permanecen sin clasificar. |
| 4 — Luxury Storefront Experience | EN PROGRESO · PR #344 | Bloques 1–2: header/Hero compacto móvil, cuadrícula de dos columnas, tarjetas verticales e imágenes 4:5 sin recortes/deformación. Bloque 3: tarjetas premium Dark Luxury con jerarquía tipográfica, perfiles, disponibilidad, precio y CTA. Bloque 4: menú, buscador/filtros, navegación, paginación y footer móvil con targets táctiles de 44 px. Ajuste 4.1: escala tipográfica funcional mínima de 12 px (buscador 16 px; título móvil 14 px). La cuadrícula 2-col, tarjetas 4:5 y acabado premium también cubren las tres líneas comerciales (`.commercial-line-section__grid`). QA responsive/visual final pendiente; escritorio conserva su composición amplia. |
| 5 — Familias olfativas | PENDIENTE | El campo `aromaticProfiles` y los chips ya existen. Pendiente mejorar el lenguaje comercial para explicar al cliente cómo se percibe el aroma, sin reemplazar ni confundir perfiles aromáticos con notas de salida/corazón/fondo. |
| 6 — Ficha individual del perfume | PENDIENTE | Evolución de la ficha de producto después del rediseño del catálogo. |
| 7 — Experiencia de marca | PENDIENTE | Contenido editorial y experiencia de marca. |
| 8 — Cierre integral | PENDIENTE | Auditoría global final de navegación, catálogo, ficha, footer, rendimiento y accesibilidad. |

## CHECKPOINT ACTUAL — FASE 3 · ESTRUCTURA COMERCIAL MAISON JB — 2026-12-14

**PR:** [#343 — feat(phase3): establish MAISON JB commercial lines](https://github.com/JASBH121101/Perfumer-a-JB/pull/343) — MERGED  
**Rama integrada:** feature/maison-jb-phase3-commercial-lines-foundation-20261214  
**HEAD de código pre-merge certificado:** 293a1fd7a69de2b333cbe0cbea9e4cbd935f3a3  
**Merge commit en main:** c52912acb472f5cd53b6460f3c265bb61ec28c78  
**JB Expert QA post-merge:** [run #4598 — SUCCESS](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49194947151)

### Nombres comerciales aprobados

| ID | Nombre | Subtítulo |
|---|---|---|
| essences-privees | ESSENCES PRIVÉES | Creaciones originales de la casa |
| maison-jb-signature | MAISON JB SIGNATURE | Fragancias preparadas por la casa |
| fragancias | FRAGANCIAS | Inspiraciones para cada estilo |

### Estado por bloque

| Bloque | Estado | Alcance |
|---|---|---|
| 3.1 Contrato comercial | FUSIONADO · CERTIFICADO | IDs cerrados; normalización estricta; sin inferencia legacy. |
| 3.2 Persistencia PostgreSQL | FUSIONADO · MIGRACIÓN APLICADA | commercial_line_id nullable, CHECK e índice parcial. |
| 3.3 Selector Admin | FUSIONADO · CERTIFICADO | Alta/edición de perfumes; oculto en plantillas no-perfumería. |
| 3.4 Site Engine | FUSIONADO · CERTIFICADO | Proyecta solo ID/nombre/subtítulo/descripción autorizados. |
| 3.5 Contrato e integración | FUSIONADO · CERTIFICADO | Admin → dominio → PostgreSQL → Site Engine → catálogo → ficha para las tres líneas. |
| 3.6 Secciones públicas | FUSIONADO · CERTIFICADO | Orden aprobado; líneas vacías ocultas; legacy NULL sigue en cuadrícula general. |
| 3.7 Perfil aromático | FUSIONADO · CERTIFICADO | Campo aromaticProfiles con vocabulario cerrado y reglas 2–4; legacy sin perfil sigue válido. |
| 3.8 Clasificación manual de legacy | PENDIENTE OPERATIVO | No hay backfill. Los 7 productos existentes siguen sin línea; clasificación manual posterior. |
| 3.9 Fórmulas privadas y lotes | FUERA DE ALCANCE | Requiere diseño de seguridad y almacenamiento privado. |
| 3.10 Futuras categorías boutique | FUERA DE ALCANCE | Modelo genérico para cosméticos, joyería y ropa. |

### Certificación y publicación

- Pre-merge JB Expert QA run #4596: SUCCESS; 1,185 tests passed, 0 failed, 0 skipped.
- Post-merge JB Expert QA run #4598: SUCCESS; 1,185 tests passed, 0 failed, 0 skipped; 40 pasos del job principal y auditoría independiente de dependencias SUCCESS.
- Project Auditor: 82/100 (mínimo 80), 35 reglas ejecutadas, 0 errores, 53 hallazgos; code-quality 40, security 100, dependencies 100, database 100, language 100.
- Product Image Framing/PDF post-merge: SUCCESS.
- API smoke post-merge y repetido después del despliegue: [run #2375, attempt 2 — SUCCESS](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49194946935), CORS + Cloudflare Access.
- Matriz de plantillas/campañas: 240 escenarios; 0 fallos de contraste, overflow, títulos recortados, runtime errors o requests externos bloqueados. Responsive catálogo 6/6 viewports; Admin móvil 69/69; configuración tienda 12/12; catálogo/configuración/contactos 25/25. WhatsApp/PDF, PWA, navegación, PDF A4 y auditoría responsive final: SUCCESS.
- Hallazgo histórico de contraste: una medición previa registró 3.245:1 en p.product-inspiration cuando se muestra inspiración real. La matriz sintética de variantes más reciente no encontró fallos de contraste. La mejora de jerarquía/contraste de las tarjetas se trabajará en Fase 4.

### Migraciones Neon — aplicadas y verificadas

- Proyecto perfumeria-jb, DB perfumeria_jb, rama principal main.
- 0041: columna nullable products.commercial_line_id, CHECK de los tres IDs e índice parcial idx_products_commercial_line_public.
- 0042: índices idx_admin_webauthn_challenges_user_id y idx_bank_transactions_actor_user_id.
- Verificación posterior: columna nullable, CHECK y los tres índices presentes.
- Productos existentes: 7; productos con commercial_line_id IS NULL: 7. No hubo backfill ni cambios de productos, stock o inventario.

### Cloudflare — release confirmado

- Pages: [deployment 294661c6](https://294661c6.perfumeria-jb.pages.dev) — producción SUCCESS; commit c52912acb472f5cd53b6460f3c265bb61ec28c78. Dominio del proyecto: [perfumeria-jb.pages.dev](https://perfumeria-jb.pages.dev).
- Worker perfumeria-jb-stage: workflow [Build API bundle #81](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49194946896) SUCCESS, incluyendo Deploy tested Worker to Cloudflare. Versión 244d9e22-15f7-4ef0-b362-2bb77e872907 activa al 100%; deployment ID ad7b6545-c4f4-45b8-96cb-24158cd20618.
- API smoke se repitió después del despliegue y terminó SUCCESS.
- No se escribieron objetos en R2. Los 7 productos legacy permanecen sin clasificación comercial.

### Siguiente fase

- Fase 3: CERRADA — fusionada, migrada, desplegada y certificada post-merge.
- Fase 4: Luxury Storefront Experience. Iniciar rama independiente desde el main actual. Bloques: Hero compacto; buscador/filtros; cuadrícula móvil de dos columnas y fotos 4:5; tarjetas premium y tipografía; header/footer y navegación; contraste, accesibilidad y QA responsive final.
- No modificar el tratamiento fotográfico aprobado de Fase 2 sin nueva solicitud.


### Reglas de integridad

- No inferir línea comercial desde `classification` (Original/Inspiración/Genérico), marca, nombre, proveedor ni departamento.
- Los productos históricos conservan sus datos y quedan sin línea asignada hasta clasificación manual.
- Las líneas comerciales son independientes de `beauty/fashion/lifestyle`, plantillas y colecciones curadas.
- La marca/proveedor externo no se expone en el catálogo.
- Fórmulas, proporciones, materias primas y costos no deben entrar en la proyección pública ni guardarse como atributos visibles de producto.
- Las secciones públicas deben mostrar productos publicados y activos; categorías vacías no deben aparecer.
- No duplicar `isFeatured`: revisar su semántica ya existente antes de crear otro control de destacado.
- No ejecutar migraciones/escrituras en Neon ni cambios de R2 producción en esta fase sin autorización específica.
- No tocar el tratamiento fotográfico aprobado de Fase 2.

### Archivos añadidos/modificados en la rama

- `src/domain/maison-jb-commercial-lines.mjs` — contrato de líneas.
- `migrations/0041_product_commercial_line.sql` — columna nullable, check e índice.
- `src/engines/admin-engine.mjs` — validación y asignación.
- `src/platform/postgres-catalog-mappers.mjs` — lectura del ID.
- `src/platform/postgres-catalog-operations.mjs` — persistencia.
- `src/engines/site-engine.mjs` — proyección pública explícita.
- `public/index.html`, `public/assets/store.js` y `public/assets/maison-jb-commercial-lines.css` — secciones del catálogo agrupadas por línea.
- `tests/maison-jb-commercial-lines-ui.test.mjs` — pruebas de presentación y agrupación.
- `public/admin/index.html` y `public/assets/admin-v2.js` — selector de Admin.
- `tests/maison-jb-commercial-lines.test.mjs` y `tests/maison-jb-commercial-line-integration.test.mjs`.
- `tests/postgres-catalog-repository.test.mjs` — regresiones de lectura/escritura.
- `docs/checkpoints/2026-12-14-phase3-commercial-lines-foundation.md` — checkpoint detallado.

### Siguiente trabajo

1. Obtener resultado de CI del HEAD actual; corregir cualquier fallo y volver a certificar.
2. Completar pruebas de migración, creación/edición, lectura legacy, persistencia y exposición pública.
3. Implementar las tres secciones del catálogo y conectar el filtro/consulta por línea.
4. Completar perfil aromático y tarjetas/fichas.
5. Actualizar este README tras cada avance importante; mantener estado IMPLEMENTADO EN RAMA separado de FUSIONADO y PUBLICADO.

**No merge / no deploy:** el PR debe permanecer en borrador hasta que los bloques incluidos estén probados y revisados.

---

**PR #301:** [abrir Pull Request](https://github.com/JASBH121101/Perfumer-a-JB/pull/301)  
**Rama:** `feature/maison-jb-luxury-hybrid-phase1-20261212`  
**JB Expert QA:** [run 49023718661](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718661) — SUCCESS sobre el HEAD exacto `af834d9`; ambos jobs SUCCESS, 37 pasos SUCCESS, cero fallos y dos pasos opcionales SKIPPED por condición del workflow.  
**Product Image Framing:** [run 49023718735](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718735) — SUCCESS sobre el mismo HEAD `af834d9`.  
**PR #301:** [fusionado](https://github.com/JASBH121101/Perfumer-a-JB/pull/301) el 2026-12-12 mediante squash; merge commit `0140dca9845af9adcb162d0ede633210bccd261f`.  
**JB Expert QA pre-merge:** [run 49023718661](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718661) — SUCCESS; ambos jobs aprobados, 37 pasos SUCCESS, cero fallos y dos pasos opcionales SKIPPED por condición.  
**Product Image Framing pre-merge:** [run 49023718735](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718735) — SUCCESS.  
**Cloudflare Pages:** deployment de producción [`55f44d76`](https://55f44d76.perfumeria-jb.pages.dev), ID `55f44d76-8b7a-4476-b667-a2f3a3912852`, commit `0140dca9845af9adcb162d0ede633210bccd261f`, etapa `deploy: success`. La distribución confirma la presencia de `/index.html` y `/assets/maison-jb-luxury-hybrid-phase1.css`.  
**QA post-merge:** [run 49026956123](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49026956123) — SUCCESS; ambos jobs aprobados, 37 pasos SUCCESS, cero fallos y dos pasos opcionales SKIPPED por condición (auditoría adicional de preview local y galería completa bajo demanda). **Product Image Framing post-merge:** [run 49026956112](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49026956112) — SUCCESS.  
**Estado de release:** PR fusionado; QA post-merge y Product Image Framing aprobados. Cloudflare Pages confirmó deployment de producción SUCCESS para el merge commit `0140dca` y para el commit de seguimiento documental `26e63e9`; ambos incluyen el HTML y el CSS de Fase 1. La comprobación HTTP directa no fue accesible desde este entorno; la verificación de release se basa en el estado de Pages y el inventario de archivos del deployment.



### Registro de QA — 2026-12-12

- JB Expert QA [run 49019362953](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49019362953), HEAD `0ae96df9ed2ecf57f601b866dea64a53fddf1cb2`: **FAILURE**. El job estático/visual falló en el paso «Ejecutar auditoría responsive y accesibilidad»; la auditoría principal del proyecto y la auditoría independiente de dependencias pasaron.
- Informe `browser-audit.json`: 6 viewports (móvil, tablet, escritorio en claro/oscuro), 4 aprobados y 2 fallidos. Los dos fallos son móvil claro y móvil oscuro, con el mismo patrón. No hubo solicitudes bloqueadas ni errores de red/JavaScript en el reporte.
- Hallazgos móviles: solapamiento del botón «Mi cuenta» con «Mi pedido»; objetivo táctil pequeño en búsqueda; textos de 7–11 px por debajo del umbral configurado; contraste insuficiente en el buscador y límite del filtro de categoría; dos errores axe relativos a atributos ARIA de `.catalog-filter-groups` y al nombre accesible de `.maison-header-brand`.
- La comparación de rendimiento no detectó una regresión material en el Admin; el tiempo medido del storefront subió ligeramente en la preview (móvil 80,1 → 86,5 ms; escritorio 79,2 → 92,8 ms). Revisar después de corregir UI; no tratar estos valores como medición de producción.
- El informe detectó además `--paper:#F6F2E9` en el scope `:root` heredado, aunque el `body` aplica `--paper:#111114`. El marfil sigue excluido como decisión de diseño; retirar el token heredado para evitar ambigüedad y regresiones.
- Product Image Framing [run 49019362912](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49019362912): SUCCESS. La auditoría de centrado del hero también pasó 5/5 viewports.
- Artifact de evidencia: [perfumeria-jb-qa-reports](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49019362953/artifacts/16636306206).
- **Resultado posterior:** los hallazgos atribuibles a la cabecera fueron corregidos y la certificación responsive/funcional final pasó. Las observaciones del catálogo existente indicadas abajo se mantienen como deuda para la Fase 5.

## Paleta oficial — no modificar

Los seis colores siguientes ya están definidos en la capa CSS Dark Luxury que utiliza producción:

| Color | HEX | Estado |
|---|---|---|
| Borgoña | `#5A0D1C` | INCLUIDO |
| Dorado | `#D4AF37` | INCLUIDO |
| Carbón | `#1E1E1E` | INCLUIDO |
| Ciruela oscuro | `#30242A` | INCLUIDO |
| Negro nocturno | `#111114` | INCLUIDO |
| Oro envejecido | `#A8893A` | INCLUIDO |
| Marfil | `#F6F2E9` | EXCLUIDO — no recuperar, especialmente como fondo |

**Regla:** no cambiar la paleta sin una decisión expresa del usuario. Que los tokens estén definidos no sustituye la comprobación visual de su aplicación en los componentes.

## Dirección visual aprobada

- Luxury Hybrid: referencias de inspiración Xerjoff 35 %, Chanel 25 %, Sephora 20 %, Gucci / Dolce & Gabbana 20 %. Inspirarse en criterios visuales; no copiar diseños, recursos ni identidades.
- Diseño editorial premium: títulos serif, cuerpo sans-serif moderno, jerarquía visual cuidada y composición profesional.
- Mobile-first, responsive móvil/tablet/escritorio, controles táctiles, accesibilidad, foco visible, reduced motion y rendimiento.
- Arquitectura pública prevista: cabecera, hero de tres diapositivas, selección destacada, familias olfativas, catálogo, ficha individual, experiencia de marca, guía y footer.

## Alcance y guardrails obligatorios

- Preservar catálogo, búsqueda, filtros, carrito, pedidos, cuenta de cliente, autenticación, sesiones, roles/permisos, inventario, APIs, Workers, Neon y PWA.
- No cambiar lógica comercial, contratos, endpoints ni esquema de datos por razones puramente visuales.
- No ejecutar escrituras ni migraciones en Neon, ni operaciones en R2/producción durante auditorías, salvo autorización expresa y plan aprobado.
- No introducir servicios, dependencias pagadas ni costes sin aprobación.
- No modificar `main` directamente ni hacer merge/deploy sin autorización del usuario.
- Cloudflare Pages tiene deshabilitados los previews; no afirmar que una URL preview existe si no se habilita y verifica.
- Trabajar en ramas y PR. Cada fase debe pasar pruebas, JB Expert QA, comprobaciones responsive/accesibilidad y revisión funcional antes de avanzar.

## Fase 2 — alcance ampliado aprobado (2026-12-12)

### Ampliación aprobada — revisión visual doble de fotografías y productos (2026-12-12)

El usuario aprobó ampliar la Fase 2 con una revisión visual en dos momentos del mismo flujo de producto:

1. **En el editor de fotografías:** cada vez que el análisis local ofrece un recorte, el Admin presenta ORIGINAL y RECORTE PROPUESTO lado a lado. La decisión es individual por foto: «Aprobar recorte» o «Rechazar recorte · usar original». La selección pendiente conserva el original. Se mantiene la advertencia para vidrio, líquidos, reflejos, bordes claros y etiquetas blancas.
2. **En la confirmación integral del producto:** antes de subir fotografías o guardar, el diálogo vuelve a mostrar nombre, descripción, tipo, clasificación, estado, precio, costo, existencias, disponibilidad y demás datos, además de la galería final seleccionada. Cada imagen se rotula como portada/fotografía y como original o recorte aprobado. La previsualización respeta la variante que realmente se enviará; el primer elemento será la portada.
3. **Orden y guardrails:** cancelar esta confirmación no sube imágenes ni cambia el producto. Solo después de confirmar se llama al upload y posteriormente se guarda el producto. La decisión de publicación sigue separada del guardado según el estado que se eligió en la ficha; no cambia precios, stock ni lógica comercial.
4. **Caché:** las referencias del Admin se versionaron a admin-mobile-pwa.css?v=20261212-product-image-review-v1 y admin-v2.js?v=20261212-product-image-review-v1.
5. **Regresión añadida:** tests/product-confirmation-image-review.test.mjs cubre los dos momentos, la variante elegida, el marcado de portada y los estilos responsive.

**Commits de esta ampliación:** 4256813043a59e0843a5a6366d494ae615e8ec42 (Admin JS), bb164d7cb9b3307836c04f8846f84d3cbcc42836 (CSS), c8f7f690ae9307efba245149443e3620923ae98a (pruebas). El cache-busting y documentación se añaden en commits posteriores.

**Estado:** cambios en la rama del PR #304. La certificación del HEAD que incorpora estas pantallas sigue pendiente hasta que termine la nueva ejecución CI. No fusionar/desplegar mientras haya checks pendientes o fallidos. No se han escrito datos de Neon/R2 de producción.
### Hallazgo técnico inicial — fotografías de producto (2026-12-12)

La auditoría inicial detectó que el optimizador local `public/assets/product-image-optimizer.js` solo convertía/optimizaba WebP y que el Worker almacenaba un único archivo. **Ese diagnóstico describe el punto de partida anterior a los cambios de esta Fase 2, no el estado actual de la rama.**

**Situación actual en la rama aislada:**

- La optimización local a WebP conserva proporción, limita el lado mayor a 2200 px y usa calidad 0.90.
- Cuando la optimización produce un archivo distinto, `uploadPhoto()` envía también la fuente original. Si el optimizador conserva el mismo archivo, el objeto principal ya contiene la fuente y no se crea una copia idéntica.
- El Worker valida las firmas MIME del archivo optimizado, original y derivado transparente; puede guardar hasta tres objetos R2 vinculados a un mismo identificador y eliminar las variantes al descartar la carga.
- El recorte local `public/assets/product-image-background-removal.js` es heurístico, no IA: solo propone fondos claros y uniformes conectados al borde. El Admin exige comparación y aprobación explícitas; conserva el original como fallback.
- **Limitación visual relevante:** el algoritmo no puede garantizar la preservación de vidrio transparente, líquido, reflejos, bordes claros ni etiquetas blancas. El Admin ahora advierte estos riesgos y recomienda conservar el original cuando haya duda. No debe presentarse como un eliminador universal ni aprobarse en lote.
- La capa CSS Dark Luxury usa el derivado transparente aprobado en tarjetas y hero, con fallback al archivo principal. No se han procesado imágenes históricas ni escrito objetos en R2 de producción.



La Fase 2 ya no depende de crear tres imágenes editoriales fijas. Se aprueba una experiencia de hero alimentada por productos reales del catálogo y un tratamiento reutilizable de fotografías para el hero y el catálogo:

- [x] Decisión del usuario: reutilizar las fotografías ya integradas en cada producto; no crear productos ni duplicar imágenes.
- [x] Decisión del usuario: añadir/quitar perfumes del carrusel desde Administración; activar/desactivar el carrusel desde Ajustes; conservar la selección al desactivarlo.
- [x] Límite máximo de 8 productos, selección ordenada manualmente y navegación del carrusel sin autoplay.
- [x] Decisión del usuario: incluir en esta fase el tratamiento de fondos blancos como mejora transversal del catálogo web.
- [x] Auditar el optimizador local existente, el flujo uploadPhoto(), el endpoint de Worker y la persistencia de fotografías en R2; se confirmó que la implementación anterior no conservaba la fuente independiente cuando convertía a WebP.
- [x] Elegir una estrategia inicial sin dependencias ni coste externo: análisis local heurístico de fondos claros uniformes y conectados al borde. **No es segmentación IA** y debe rechazar fondos oscuros/irregulares; el recorte requiere aceptación manual.
- [x] Implementar en rama el flujo no destructivo: objeto optimizado, original separado cuando difiere y derivado transparente opcional, con limpieza de variantes vinculadas si se descarta una carga.
- [x] Integrar vista previa, comparación de original/recorte y aprobación/rechazo del recorte en el editor de fotografías del Admin; se añadió una advertencia explícita para vidrio, líquidos, reflejos y etiquetas claras.
- [x] Integrar superficie CSS Dark Luxury reutilizable en tarjetas y hero, con transparentPath como variante preferente y path como fallback.
- [x] Implementar toggle de carrusel, alta/baja de perfumes desde el listado de productos y orden de selección persistente (máximo 8).
- [x] Resolver productos públicos seleccionados con consulta SQL limitada a esos IDs, y renderizar el carrusel manual y accesible en la tienda.
- [x] Añadir pruebas de salida transparente con conservación de detalles claros aislados, carga R2 de las tres variantes, rutas devueltas y limpieza de objetos relacionados; ampliar el contrato visual del aviso de precaución del Admin.
- [x] Ejecutar pruebas de contrato/migración, validación del bundle Worker sin deploy, auditoría base JB Expert QA, comparación de rendimiento/accesibilidad Chromium, medición API pública GET, centrado geométrico hero, responsive catálogo/Admin, matriz de los 8 módulos, navegación fija, PWA offline y configuración sintética; todos esos pasos concluyeron SUCCESS en JB Expert QA #4284.
- [x] Product Image Framing #1499 y smoke test de API #2091 concluyeron SUCCESS.
- [ ] Completar auditoría funcional móvil del Admin y los pasos restantes de variantes, navegación, pruebas comerciales y reporte visual. **La ejecución JB Expert QA #4284 sigue en curso; todavía no hay certificación final.**

**Guardrails añadidos:** ningún procesamiento automático debe sobrescribir el original ni alterar precio, stock, inventario, categoría o disponibilidad. El procesamiento puede fallar de forma segura y conservar la fotografía original. Sin servicios pagados, dependencias con coste, migraciones ni escrituras de datos productivos sin autorización.


### Evidencia CI — 2026-12-12

- Commit de código probado: `589334cfd9409d898bc87e7e64e4fa42f88228ed`.
- JB Expert QA #4284 / run `49034107479`: suite de contratos y migraciones SUCCESS; validación del bundle Worker sin despliegue SUCCESS; auditoría del motor SUCCESS; comparación Chromium de rendimiento/accesibilidad SUCCESS; medición pública GET SUCCESS; centrado geométrico del hero SUCCESS; auditorías responsive del catálogo y Admin SUCCESS; matriz responsive de ocho módulos SUCCESS; navegación fija, PWA offline y configuración sintética SUCCESS. El paso de auditoría funcional móvil del Admin estaba ejecutándose en la última consulta; permanecen varios pasos finales pendientes.
- Product Image Framing #1499 / run `49034107506`: SUCCESS.
- Production API smoke test #2091 / run `49034107493`: SUCCESS.
- El PR #304 permanece en borrador. No se ha fusionado ni desplegado.

### Progreso de implementación de Fase 2 — rama aislada

**Código implementado en rama; aún no certificado, no fusionado y no publicado.**

- Admin: acciones «Añadir al hero» / «Quitar del hero», límite de ocho productos publicados con foto y toggle de activación en Ajustes. La selección se mantiene al desactivar el carrusel.
- Worker/API pública: la respuesta del catálogo incorpora productos públicos del hero en el orden elegido. En PostgreSQL la lectura está limitada a ocho IDs; filtra estados publicables y categorías activas.
- Storefront: carrusel manual, sin autoplay, controles anterior/siguiente e indicadores, slides inactivos ocultos/inertes, H1 único y fallback al hero estático cuando no hay productos con foto.
- Fotografías nuevas: optimización WebP existente reutilizada; el Worker guarda la fuente original en objeto independiente cuando la optimización la transforma. La variante transparente se guarda por separado y solo si el usuario acepta el recorte en el editor.
- Eliminación de fondo: utilidad local heurística para fondo claro uniforme conectado al perímetro; no descarga modelos ni envía imágenes a terceros. No es IA y no se debe presentar como eliminador universal. Los fondos oscuros, irregulares o dudosos conservan la imagen sin recortar. Frascos de vidrio aún requieren revisión visual individual.
- Catálogo: la imagen transparente aceptada se prefiere en el hero y las tarjetas; la imagen principal actúa como fallback. No se procesan en lote las fotos históricas y no hay escrituras productivas de R2/Neon efectuadas durante esta implementación.
- Pruebas añadidas/actualizadas: normalización de settings, consulta pública de IDs, contrato de hero, detección y generación de WebP transparente, alpha de fondo/etiqueta, validación de tres variantes, almacenamiento R2 de optimizada/original/transparente y eliminación de sus objetos relacionados. **La ejecución de contratos/migraciones ya pasó en JB Expert QA #4284; la certificación Chromium/responsive/funcional del workflow sigue en curso.**


## Fase 1 — cabecera y navegación

**Estado:** COMPLETADA, FUSIONADA EN `main`, DESPLEGADA EN CLOUDFLARE PAGES Y CERTIFICADA POST-MERGE.  
**PR:** [#301](https://github.com/JASBH121101/Perfumer-a-JB/pull/301)  
**Rama:** `feature/maison-jb-luxury-hybrid-phase1-20261212`  
**Commit funcional auditado:** `ae4870220ba77a5339faf468432e50ab8eba089c`  
**Snapshot validado por QA:** `af834d9781f2a22675ac68ab0fb7d0e646feafd6`. Las actualizaciones posteriores del seguimiento modifican únicamente `README.md`; no cambian el código sometido a pruebas.

### Implementado

- [x] Nueva capa CSS independiente `public/assets/maison-jb-luxury-hybrid-phase1.css`.
- [x] Cabecera MAISON JB con navegación de escritorio, acciones y menú móvil.
- [x] Reubicación del botón existente «Mi cuenta» según viewport: cabecera de escritorio y menú desplegable en móvil. Se conserva el mismo botón, diálogo y comportamiento de autenticación.
- [x] El enlace de marca limita su caja clicable al ancho visible con `justify-self:start`, `width:max-content` y `max-width:100%`, evitando que invada «Mi pedido».
- [x] El botón existente «Mi pedido» conserva el identificador único `#open-order-dialog` y su manejador comercial.
- [x] Buscador accesible desde «Buscar fragancias» dentro del menú móvil; se oculta el icono de búsqueda separado en pantallas estrechas para evitar comprimir la cabecera.
- [x] Mejoras de tamaño tipográfico y objetivos táctiles en la cabecera.
- [x] Respeto de la paleta oficial, sin recuperar marfil.
- [x] Pruebas de regresión en `tests/maison-jb-luxury-hybrid-phase1.test.mjs`; el workflow ejecuta `node --test tests/*.test.mjs`.
- [x] Cache key CSS actualizado a `20261212-luxury-hybrid-phase1-v2`.

### Certificación y evidencia

- [x] Product Image Framing [run 49023718735](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718735): SUCCESS sobre el HEAD `af834d9`.
- [x] JB Expert QA [run 49023718661](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49023718661): ambos jobs SUCCESS; 37 pasos SUCCESS, cero fallos. Los pasos 32 (auditoría adicional de responsive/accesibilidad condicionada) y 36 (galería completa bajo demanda) quedaron SKIPPED por condiciones del workflow; la auditoría responsive/accesibilidad de preview local del paso 30 sí pasó.
- [x] Integridad de certificación: JB Expert QA #4266 y Product Image Framing #1481 se ejecutaron sobre el snapshot `af834d9781f2a22675ac68ab0fb7d0e646feafd6`. La comparación del commit funcional `ae487...` a ese snapshot muestra cambios únicamente en `README.md`. Las actualizaciones documentales realizadas después tampoco modifican archivos funcionales; el código revisado y probado permanece idéntico.
- [x] La matriz del catálogo pasó en 6/6 configuraciones: 390, 768 y 1365 px, en tema claro y oscuro; cero viewports fallidos y cero solicitudes bloqueadas.
- [x] Las auditorías responsive/accesibilidad del catálogo y del Admin, matriz de ocho módulos, PWA/offline, navegación, funcionalidades móviles, catálogo comercial, historial, WhatsApp/PDF y PDF A4 finalizaron sin fallos.
- [x] Capturas revisadas: la cabecera móvil ya no muestra solapamiento entre la marca, «Mi pedido» y el menú; «Mi cuenta» queda dentro del menú móvil.
- [x] Se corrigió el falso hitbox ancho del enlace de marca, y la última auditoría ya no reporta el hallazgo previo de solapamiento con «Mi pedido».

### Observaciones existentes del catálogo — reservar para la Fase 5

La auditoría global sigue registrando observaciones en controles existentes fuera de la cabecera nueva. No impidieron la certificación del layout de Fase 1, pero deben quedar en el backlog del rediseño del catálogo:

- `span.availability-filter-label`: tamaño 11 px; el motor recomienda mínimo 12 px.
- `#search`: contraste de relleno del componente 1:1 frente al mínimo 3:1.
- `#category-filter`: contraste del límite del componente 1.709:1 frente al mínimo 3:1.
- `.catalog-filter-groups`: `aria-label` sobre un `div` sin rol ARIA válido.
- Variación de altura de botones de tarjetas en tablet/escritorio.

Estos hallazgos también estaban presentes en las auditorías anteriores del catálogo y deben corregirse al trabajar la Fase 5; no atribuirlos a la nueva cabecera.

### Cierre de la Fase 1

- [x] PR #301 fusionado en `main` mediante squash; merge commit `0140dca9845af9adcb162d0ede633210bccd261f`.
- [x] Cloudflare Pages deployment de producción `55f44d76` completado; el deployment documental posterior `1fab8760` también terminó con `deploy: success`.
- [x] JB Expert QA post-merge #4269: ambos jobs SUCCESS, 37 pasos aprobados y cero fallos; dos pasos omitidos por condiciones documentadas del workflow.
- [x] Product Image Framing post-merge #1484: SUCCESS.
- [x] La distribución de Pages contiene `/index.html` y `/assets/maison-jb-luxury-hybrid-phase1.css`.

**Resultado:** Fase 1 cerrada. La Fase 2 puede comenzar en una rama independiente; sin cambios funcionales hasta cerrar el diseño y el plan de recursos visuales.

## Fase 2 — Hero principal de tres diapositivas

**Estado:** auditoría y diseño en curso; sin cambios funcionales ni despliegue de la Fase 2.  
**Rama:** `feature/maison-jb-luxury-hybrid-phase2-hero-20261212`  
**Documento de diseño:** [MAISON-JB-LUXURY-HYBRID-PHASE2-HERO.md](https://github.com/JASBH121101/Perfumer-a-JB/blob/feature/maison-jb-luxury-hybrid-phase2-hero-20261212/docs/MAISON-JB-LUXURY-HYBRID-PHASE2-HERO.md)  
**Base de rama:** `3f20bc7c360dccea7446e62e033bd9021363b0df` (main con Fase 1 certificada y desplegada).  
**Commit de especificación:** `d20f21490ec7e2931024e4423112b9a8b2675a30`.

### Auditoría técnica inicial
- El hero público actual es una única sección `.hero.hero-image.hero-brand#inicio` que muestra el SVG maestro del logotipo.
- Los estilos geométricos del hero residen en `public/assets/styles.css`; la Fase 2 añadirá una capa CSS independiente.
- El banner dinámico `#storefront-campaign-banner` está separado y pertenece al motor de campañas; no se reutilizará como carrusel.
- Se preservan los anchors `#inicio`, `#catalogo` y `#nosotros`, y el botón/diálogo actual de asesoría.
- La auditoría del repositorio no encontró un set de tres fotografías editoriales originales listo para usar. Este es el principal gate de recursos visuales.

### Narrativa de las tres diapositivas
1. **Identidad de la casa:** «Tu estilo, tu esencia.» — CTA «Explorar la colección» hacia `#catalogo`.
2. **Descubrimiento:** «Encontrá la fragancia que habla de vos.» — CTA «Descubrir fragancias» hacia `#catalogo`.
3. **Atención personalizada:** «El aroma indicado cambia cómo se siente cada momento.» — CTA «Conocer la casa» hacia `#nosotros`.

### Criterios ya definidos
- Composición editorial consistente con la paleta oficial, sin marfil, logos de terceros ni texto incrustado en imágenes.
- Tres recursos originales optimizados WebP/AVIF y con recortes mobile-first; no usar placeholders o imágenes genéricas.
- Carrusel manual, sin autoplay, con controles accesibles, foco visible y soporte para `prefers-reduced-motion`.
- Primera diapositiva como fallback progresivo; las demás fuera del árbol de accesibilidad cuando estén inactivas.
- No modificar API, catálogo, cuenta, pedidos, inventario, campañas ni PWA.
- Pruebas para 320–1440 px, teclado, lectores de pantalla, imágenes, anchors, overflow, CLS y consola; JB Expert QA + Product Image Framing antes de PR.

### Próximas tareas
1. Resolver los tres recursos visuales originales.
2. Cerrar textos editoriales y recortes desktop/móvil.
3. Implementar markup, CSS y módulo de navegación independientes.
4. Actualizar contratos y auditoría Chromium, corregir y certificar.
5. Abrir PR solo con diseño y QA listos; no fusionar ni desplegar sin autorización.


## Protocolo para futuros chats

Al retomar MAISON JB, el asistente debe:

1. Leer primero este `README.md`, en especial la sección «MAISON JB — DOCUMENTO MAESTRO DE SEGUIMIENTO LUXURY HYBRID».
2. Consultar el estado actual de la rama, PR, último commit, workflows y producción. Este documento registra la última evidencia y puede quedar desactualizado.
3. Continuar desde la primera tarea pendiente; no repetir fases certificadas ni saltarse gates.
4. Mantener estados diferenciados: **PENDIENTE**, **EN IMPLEMENTACIÓN**, **IMPLEMENTADO EN RAMA**, **QA APROBADO**, **FUSIONADO** y **PUBLICADO Y VERIFICADO**.
5. Tras cada avance importante, actualizar esta sección con commits, PR, workflows, despliegues, pruebas pendientes y hallazgos.
6. Entregar al usuario la ruta completa de ocho fases con estados actualizados cada vez que cierre una fase o avance importante.
7. No afirmar éxito por haber editado archivos: exigir pruebas y verificación funcional.

**Mensaje para iniciar un chat nuevo:**  
“Continuemos MAISON JB. Lee primero la sección ‘MAISON JB — DOCUMENTO MAESTRO DE SEGUIMIENTO LUXURY HYBRID’ del `README.md` en la raíz de https://github.com/JASBH121101/Perfumer-a-JB. Después verifica el estado real del PR, workflows y producción; actualiza el README con los estados comprobados y continúa desde la primera tarea pendiente. Respeta todos los guardrails y no hagas merge ni deploy sin mi autorización.”

---

---

# CHECKPOINT — BLOQUE 2 CUENTAS BANCARIAS PUBLICADO / BLOQUE 3 EN CURSO — 2026-12-12 (UTC)

## Bloque 2 — Cuentas bancarias

**Estado: FUSIONADO, CERTIFICADO Y PUBLICADO.**

- PR [#291 — Add bank accounts and auditable transfer ledger](https://github.com/JASBH121101/Perfumer-a-JB/pull/291), merge commit `545a19f84db4762882d40eb38211adfda3380c98`.
- JB Expert QA post-merge [run 48995992123](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48995992123): SUCCESS; auditoría de dependencias y job estático/visual completos, Chromium, responsive, accesibilidad, Admin, PWA y auditorías funcionales aprobados.
- Product Image Framing [run 48995992108](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48995992108): SUCCESS.
- Production API smoke [run 48995992122](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48995992122): SUCCESS.
- Build Worker [run 48995992097](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48995992097): SUCCESS; bundle y despliegue ejecutados correctamente.
- Cloudflare Worker `perfumeria-jb-stage`: versión 56 (`b21ac613-f594-4b9d-9db9-a4d0aa0b5130)), 100 % del tráfico; deployment `aae22c5b-3c52-44f6-9645-27041dd86579`.
- Cloudflare Pages: deployment de producción `4d1b30aa-9717-4f56-bbc7-4fbfd7f35fb7`, SUCCESS, commit `545a19f`.
- Neon, rama por defecto `main`: verificación de solo lectura confirma `bank_accounts`, `bank_transactions`, triggers de validación/protección del libro y funciones de registro de pagos de ventas/proveedores. Conteo al verificar: 0 cuentas y 0 movimientos; no se agregaron registros comerciales de prueba.
- Integridad: libro bancario append-only; transferencias enlazadas; NIO/USD separados; pagos por transferencia asociados a cuenta y moneda compatible; permisos de finanzas protegidos.

## Auditoría de pagos mixtos

- La venta admite hasta cinco formas de pago iniciales, en NIO y USD, con conversión a moneda de la orden y snapshot contable.
- Cada línea de transferencia requiere cuenta bancaria; el selector filtra por moneda.
- La persistencia guarda cada forma de pago como una fila independiente.
- El trigger de Neon valida cuenta activa, método y moneda, y genera una sola entrada de libro bancario por transferencia.
- Las pruebas existentes de ventas mixtas y crédito/transferencia pasan en JB Expert QA. No se identificó una duplicación de movimientos en este flujo.

## Bloque 3 — Conciliación financiera y snapshots

**Estado: IMPLEMENTACIÓN EN CURSO; NO CERTIFICADO.**

Hallazgo de auditoría: los contadores `unconverted` podían subestimar operaciones excluidas del consolidado cuando el código de moneda coincidía, pero faltaba la tasa, el importe base, el costo base de un artículo o un snapshot de pago. La selección del consolidado y el aviso de exclusiones podían quedar desalineados.

Cambios en rama `feature/finance-reconciliation-block3-20261212`:
- La conciliación exige snapshot completo para incluir ventas y cobros en la moneda base.
- El consolidado de gastos operativos exige moneda base, tasa y monto base.
- Los movimientos sin tasa válida se identifican como no convertidos en el detalle de cobros/pagos.
- Los contadores de exclusión ahora cubren tasa, importe base, costos de artículos y pagos incompletos, además de diferencias de moneda.
- Se amplían pruebas para exigir estas condiciones en la consulta SQL.

**Guardrails:** sin escrituras ni migraciones en Neon, sin datos comerciales de prueba en producción, sin cambios de R2, secretos o bindings. El bloque debe completar pruebas, JB Expert QA, merge, publicación y verificación antes de iniciar Passkeys/sesiones.

---

# CHECKPOINT — BLOQUE 1 MAISON JB DARK LUXURY — 2026-12-11 (UTC)

**Estado:** Implementación terminada en la rama `feat/maison-jb-dark-luxury-block-1-20261211`, PR [#276](https://github.com/JASBH121101/Perfumer-a-JB/pull/276) abierto. Certificación pre-merge aprobada; pendiente merge y publicación de Pages.

- Capa CSS final `public/assets/maison-jb-dark-luxury.css`, cargada después de las hojas anteriores para imponer una sola identidad Dark Luxury en catálogo y detalle.
- Paleta permanente: burgundy `#5A0D1C`, gold `#D4AF37`, charcoal `#1E1E1E`, dark plum `#30242A`, night black `#111114` y aged gold `#A8893A`.
- Superficies corregidas: buscador, disponibilidad, filtros, chips, tarjetas, etiquetas, estados de inventario, acción «Ver detalles», página de producto, galería, notas olfativas, atributos y productos relacionados. El texto de `PERFUME/FRAGANCIA` queda centrado vertical y horizontalmente.
- Texto institucional aprobado: **«Fragancias que dejan huella. Esencias para cada ocasión.»** Metadatos SEO, Open Graph, Twitter y configuración de marca sincronizados.
- **JB Expert QA pre-merge:** [run #3975](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48706777063) — SUCCESS; 37 pasos SUCCESS, 2 SKIPPED por condición (paso 32, auditoría adicional ya cubierta en preview local; paso 36, galería visual completa bajo demanda), cero fallos.
- **Product Image Framing/PDF:** [run #1213](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48706777007) — SUCCESS.
- Guardrails: no se modifican JS de negocio, pedidos, carrito, inventario, datos, APIs, seguridad, manifest, service worker, ni ciclo de vida PWA. Los Bloques 2 y 3 permanecen fuera de este PR.
- **Pendiente:** integrar el checkpoint en el commit final del PR, repetir certificación sobre el HEAD actualizado, fusionar y verificar el deployment de producción.

---

## CHECKPOINT — NAVEGACIÓN ADMIN Y FILTROS DINÁMICOS DEL CATÁLOGO — 2026-12-10 (UTC)

**Estado:** Implementación en rama `feat/admin-drawer-dynamic-catalog-filters-20261210`; certificación pendiente.

- Admin móvil: reemplazo de la barra inferior comprimida por un menú lateral accesible, con nombres completos, foco, cierre por Escape y fondo para descartar. La navegación de escritorio conserva su sidebar.
- Catálogo: filtros de Tipo de producto y Clasificación comercial se ocultan cuando existe cero o una opción real; aparecen automáticamente cuando hay dos o más opciones publicadas/activas.
- Disponibilidad: selector con etiqueta fija «Disponibilidad:» y opciones concisas «Toda», «Disponible», «Bajo pedido» y «Agotado».
- Se habilita el filtrado real de «Agotado» en la ruta, el Site Engine y PostgreSQL; se conserva la normalización existente de inventario.
- Sin migraciones, escrituras en Neon/R2, cambios de secretos o modificaciones de datos productivos.
- **Pendiente:** CI/JB Expert QA, pruebas responsive y revisión visual antes de solicitar merge.

---

# MAISON JB

## CHECKPOINT — PR #268 FUSIONADO Y RECERTIFICADO — 2026-12-10 (UTC)

**Estado:** PR [#268](https://github.com/JASBH121101/Perfumer-a-JB/pull/268) fusionado en `main`; Cloudflare Pages publicó automáticamente el commit y el deployment de producción terminó en SUCCESS.

- **Merge commit:** `10a811466e2b6f927b781b30ae2d1ba9b5acd4af`.
- **Cambios:** invalidación de caché de `styles.css` en catálogo y Admin; hero MAISON JB responsive con altura desktop adaptable de 360 a 620 px, logotipo limitado a 820 px, centrado y sin deformar el SVG; presentación móvil fluida.
- **Certificación pre-merge:** JB Expert QA, Product Image Framing/PDF y API/CORS/Access smoke aprobados. Hero Chromium: 5/5 viewports aprobados. La auditoría funcional móvil del Admin pasó en el reintento.
- **Producción Pages:** deployment `1b92cd83-1a46-4b7c-bbde-fd3c510d859b`, estado SUCCESS, asociado al merge commit. No se realizó despliegue manual.
- **Recertificación post-merge:** workflow JB Expert QA [run 48648756671](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48648756671) finalizado; los dos jobs concluyeron SUCCESS, incluida la auditoría móvil del Admin.
- **Guardrails:** sin cambios en Neon, R2, migraciones, secretos o bindings; sin escrituras productivas.

---

## POLÍTICA DE PUBLICACIÓN — 2026-12-10

- **Cloudflare Pages:** publicación automática de producción habilitada para `main`; `preview_deployment_setting=none` mantiene desactivadas las previews.
- **Cloudflare Worker:** PR #267 incorpora despliegue automático del bundle probado cuando un push a `main` cambia `.github/workflows/build-worker-bundle.yml`, `src/**`, `package.json` o el lockfile. Conserva la opción de publicación manual por `workflow_dispatch`.
- El pipeline no ejecuta migraciones Neon, escrituras en Neon/R2, cambios de secretos ni rotaciones de credenciales por el simple hecho de fusionar.
- Regla de release: tras cada merge certificado, publicar el código afectado en producción y verificar Pages/Worker. Cuando una parte no cambia, no crear una versión innecesaria de ese componente.


## CHECKPOINT — BLOQUE 1 DE LIMPIEZA DE CÓDIGO — POSTGRESQL POR DOMINIO — 2026-12-10 (UTC)

**Estado: COMPLETADO, FUSIONADO Y RECERTIFICADO EN PRODUCCIÓN.** PR [#269](https://github.com/JASBH121101/Perfumer-a-JB/pull/269), merge commit `deed6452ad1bb5fd01fa0984b24d4a80e186ed89`.

### Implementación
- Se conserva `PostgresCatalogRepository` como fachada compatible: **61 miembros contando el constructor y 60 métodos asíncronos**.
- Se delegan 38 operaciones a cinco módulos de dominio: catálogo, ventas/crédito, caja/finanzas, compras/proveedores e inventario.
- Proyecciones SQL y mapeadores puros aislados en `postgres-catalog-mappers.mjs`.
- Las 38 funciones extraídas se compararon con sus cuerpos originales: **38/38 idénticas**; los exports corresponden a sus wrappers.
- `src/platform/postgres-catalog-repository.mjs`: 2.609 → 504 líneas (−2.105; −80,7 %).
- Diff final: **18 archivos**. Sin cambios CSS/HTML, workflows, contratos públicos, esquema ni migraciones.

### Certificación
- **Pre-merge:** JB Expert QA [run #3909](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48665749201), head `c6483c49adc781a380654c0aea9c9e4577b3501c`: **2/2 jobs SUCCESS**, cero pasos fallidos. La auditoría funcional móvil del Admin pasó después de sustituir el disparador implícito de fallo de bootstrap por una inyección sintética explícita; la prueba espera HTTP 503, comprueba el mensaje de recuperación y confirma el producto tras recargar.
- **Post-merge:** JB Expert QA [run #3910](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48667111985), sobre merge commit `deed6452ad1bb5fd01fa0984b24d4a80e186ed89`: **2/2 jobs SUCCESS**, cero pasos fallidos. Auditoría independiente de dependencias 9/9; job principal completado, con 37 pasos SUCCESS y 2 SKIPPED por condición.
- En #3910 pasaron la auditoría de rendimiento Chromium, medición GET-only del catálogo, responsive/accesibilidad de catálogo y Admin, matriz de ocho módulos, navegación, PWA/offline, funcionalidad móvil, plantillas/campañas, catálogo/configuraciones/contactos, historial, WhatsApp/PDF, auditoría responsive/accesibilidad completa (paso 32) y PDF A4.
- Los únicos SKIPPED en #3910 fueron la preview responsive/accesibilidad adicional de JB Expert QA (paso 30, condición de ejecución) y la galería visual completa bajo demanda (paso 36). No son fallos.
- Evidencias #3910: `perfumeria-jb-qa-reports` (ID `16464464446`, vence 2026-12-11 23:01:27 UTC) y `product-image-pdf-a4-evidence` (ID `16465339646`, vence 2026-12-17 23:01:25 UTC).
- La auditoría estática de referencia reportó 84/100 global (umbral 80) y 50/100 en Code Quality. Persisten observaciones en otros módulos/archivos; el gate aprobado no significa ausencia absoluta de deuda técnica ni se afirma una mejora de velocidad no medida.

### Publicación y guardrails
- **Cloudflare Pages:** deployment de producción `180e8602-2a65-4556-863e-b9811ffebc59`, estado SUCCESS, asociado al merge commit. URL: https://perfumeria-jb.pages.dev.
- **Cloudflare Worker:** workflow [Build API bundle #62](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48667111960) SUCCESS. Bundle compilado, pruebas de aplicación aprobadas y paso de despliegue Cloudflare SUCCESS. Worker `perfumeria-jb-stage`, versión **47** (`d6355e70-a016-4369-b851-05a69845254e`), deployment `16f6ed67-e046-4c97-ad2c-7729c67dbb5a`, **100 % del tráfico**.
- Sin migraciones ni escrituras en Neon, ni escrituras de objetos en R2, cambios de secretos/bindings o modificaciones de datos productivos como parte de esta refactorización.
- **Siguiente paso:** continuar con las mejoras propuestas para el catálogo web y el Admin.

---

## CHECKPOINT — CENTRADO DEL HERO EN ESCRITORIO — 2026-12-10 (UTC)

**Estado:** Corrección fusionada en `main` mediante PR [#266](https://github.com/JASBH121101/Perfumer-a-JB/pull/266), merge commit `00a2f37f9b485c55203c331f6f1526c290baa1e7`. Certificación pre-merge y post-merge JB Expert QA: SUCCESS (37/37 pasos en cada pasada); auditoría independiente de dependencias y Product Image Framing/PDF: SUCCESS. El Worker de producción también está publicado; el despliegue Pages se disparará con el merge de la política de release PR #267.

### Hallazgo
El hero MAISON JB heredaba la cuadrícula de dos columnas del layout histórico. La regla específica de marca cambiaba a `display:grid` y centraba el elemento, pero no reemplazaba `grid-template-columns`; por ello la imagen se ubicaba en la primera columna y quedaba desplazada a la izquierda en pantallas de escritorio.

### Corrección
- Se fija una sola columna fluida `minmax(0,1fr)` para el hero de marca en escritorio.
- La imagen queda centrada sobre el ancho completo del contenedor.
- Se conservan el SVG maestro, dimensiones, proporción, paleta, fondo y `object-fit:contain`.
- Se mantiene la regla responsive móvil existente.
- Se añade `tests/maison-jb-hero-centering.test.mjs` para evitar la regresión.

### Integridad del SVG
El archivo maestro no se modificó. Se analizaron sus comandos vectoriales absolutos `M/L/Q/Z` y 2.156 pares de coordenadas: límites del trazado X=121..4450 e Y=121..3212 dentro del `viewBox 0 0 4572 3308`. No se detectó geometría fuera del lienzo.

### Validación y guardrails
- JB Expert QA post-merge: [run 48587949423](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48587949423) — SUCCESS, 37/37 pasos.
- Product Image Framing/PDF post-merge: [run 48587949369](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48587949369) — SUCCESS.
- Sin cambios en inventario, configuración comercial, Neon/R2, secretos ni bindings.
- SVG maestro intacto; el ajuste visual se limita al grid de escritorio.

---

## CHECKPOINT — CORRECCIONES DE NAVEGACIÓN Y FILTROS MAISON JB — 2026-12-10 (UTC)

**Estado:** Workstreams A/B/C implementados, certificados y fusionados en `main` mediante PR [#265](https://github.com/JASBH121101/Perfumer-a-JB/pull/265), merge commit `3fd18b215fa2cef2932e13ee49a4ad1ce8949cbf`. La certificación pre-merge y la recertificación post-merge del 2026-12-10 finalizaron en SUCCESS (JB Expert QA, Chromium, catálogo, Admin, comercial y PDF). El Worker ya está publicado en producción; Pages quedó configurado para publicar desde `main` y su primer despliegue tras esta activación está vinculado al merge de PR #267.

### Objetivo
Corregir la navegación del catálogo público para que los filtros representen correctamente el inventario publicado y no expongan departamentos, tipos o clasificaciones sin productos disponibles.

### Alcance aprobado

#### Workstream A — Lógica de navegación y filtros
1. Ocultar el selector de departamentos cuando solo haya un departamento con productos publicados; mostrarlo cuando existan dos o más departamentos disponibles.
2. Evitar la duplicación del filtro «Todos».
3. Separar dos dimensiones independientes:
   - **Tipo de producto:** Fragancias/Perfumes, Body mist, Sets y Decants.
   - **Clasificación comercial:** Inspiraciones y Originales.
4. Una inspiración continúa siendo una fragancia/perfume; «Inspiraciones» no sustituye ni crea un tipo de producto.
5. Mostrar únicamente tipos y clasificaciones que tengan al menos un producto publicado y visible en el catálogo. Por ejemplo, «Originales» no aparece hasta que se publique un producto original.
6. Permitir combinar filtros sin contradicciones y recalcular las opciones disponibles cuando cambie el conjunto de productos publicados.
7. Mantener fuera de la vista pública departamentos y filtros vacíos; no alterar productos ni datos comerciales existentes como parte de una corrección visual.

#### Workstream B — Interfaz visual y responsive
1. Corregir contraste de botones: seleccionado con borgoña `#5A0D1C` y texto marfil `#F6F2E9`; no seleccionado con fondo claro, borde borgoña y texto carbón.
2. Corregir alineación, separación, dimensiones y espaciado vertical de las filas de filtros.
3. Eliminar fragmentación y duplicaciones de controles.
4. Validar presentación en móvil, tablet y escritorio, manteniendo la identidad oficial MAISON JB: borgoña `#5A0D1C`, dorado `#D4AF37`, marfil `#F6F2E9` y carbón `#1E1E1E`.

#### Workstream C — Certificación
- Probar catálogo con solo inspiraciones; con inspiraciones y originales; con perfumes y body mist; y con varios tipos simultáneos.
- Verificar que los filtros sin productos publicados permanezcan ocultos.
- Verificar selector de departamento con uno y varios departamentos disponibles.
- Probar combinaciones de filtros, estados vacíos y cambios de publicación/despublicación.
- Ejecutar JB Expert QA con Chromium y las pruebas funcionales, responsive, visuales y de accesibilidad pertinentes.
- Guardar evidencias, actualizar este README durante el avance y documentar certificación pre-merge y post-merge.

### Referencia de comportamiento
Se revisará JB Collections, especialmente el catálogo de perfumería en [JB Parfums](https://jb-collections.pages.dev/perfumeria/), como referencia de separación de filtros y comportamiento del catálogo. Se adaptará esa lógica al modelo y a la identidad visual MAISON JB; no se copiará ciegamente su interfaz ni se asumirá que su modelo de datos es idéntico.

### Secuencia de ejecución
- **Bloque A:** lógica de navegación, tipos y clasificación comercial.
- **Bloque B:** presentación visual, contraste y responsive.
- **Bloque C:** certificación integral, evidencias y checkpoint final.

Los tres bloques forman un único alcance correctivo aprobado. No se asigna un número nuevo al historial cerrado de Bloques 1–16 ni se declara un Bloque 17. La numeración definitiva de estos checkpoints correctivos se mantiene como A/B/C.

### Guardrails
- Revisar primero el modelo y los campos existentes para reutilizarlos; no duplicar atributos ni introducir migraciones innecesarias.
- No modificar inventario, precios, productos comerciales ni datos de clientes.
- No aplicar migraciones a Neon, realizar escrituras en Neon/R2 ni cambiar secretos/bindings como efecto colateral de un merge. La publicación del código en Pages/Worker forma parte del release certificado según la política de publicación superior.
- Trabajar en rama aislada; certificar antes de fusionar y repetir certificación después del merge.
- Mantener el README actualizado en cada checkpoint verificable. No declarar un bloque, prueba, merge o publicación como completado antes de comprobarlo.

---

Aplicación de catálogo público y administración privada para MAISON JB. El nombre técnico histórico del repositorio se conserva para evitar romper integraciones existentes. Este repositorio es independiente de `ERP-Perfume`: no contiene módulos de ventas, compras, contabilidad, nómina ni funciones de ERP.

## CHECKPOINT FINAL — BLOQUES 15–16 PUBLICADOS Y VERIFICADOS EN PRODUCCIÓN — 2026-12-10 (UTC)

- **Estado:** Bloques 15 y 16 fusionados, certificados y publicados. La publicación de producción fue ejecutada después de autorización expresa del propietario.
- **Bloque 15:** PR [#256](https://github.com/JASBH121101/Perfumer-a-JB/pull/256), merge commit `cecef8297f156975781809703a51a51a627cb757`.
- **Bloque 16:** PR [#261](https://github.com/JASBH121101/Perfumer-a-JB/pull/261), merge commit `e7daf25017353d410ef540e424376a2748b3dca6`.
- **Migración Neon `0034_catalog_category_departments.sql`:** aplicada el 2026-12-10 a la rama `main` del proyecto `perfumeria-jb`, base `perfumeria_jb`. La validación previa se realizó en una rama aislada. En producción se verificaron la columna `department_id`, la restricción `catalog_categories_department_id_check`, el índice `idx_catalog_categories_department_active_sort` y la asignación de las cinco categorías existentes a `beauty`.
- **Worker de producción:** `perfumeria-jb-stage`, versión **44** (`5db00b94-1bbf-4ce5-9de9-c0b7310904ff`), deployment `2cb8a5d6-b982-4a9d-9004-d95ee4a56fdc`; **100 % del tráfico**. Bundle generado y probado en GitHub Actions [48480663069](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48480663069), desde el commit funcional del Bloque 16 `e7daf25017353d410ef540e424376a2748b3dca6`.
- **Bindings del Worker:** se conservaron los tres bindings `secret_text` existentes sin leer, sobrescribir ni rotar sus valores; se conservaron el bucket R2 `perfumeria-jb-assets`, los cuatro rate limits y las variables públicas existentes.
- **Cloudflare Pages:** deployment de producción `0c2a2927-5c25-44b1-bd2e-c55147c0bdcb`, URL específica [`https://0c2a2927.perfumeria-jb.pages.dev`](https://0c2a2927.perfumeria-jb.pages.dev), estado **SUCCESS**; origen `main` en `c99eb229c3ae21cae3349bd4906d27b100fab6d4`. El dominio principal sigue siendo [`https://perfumeria-jb.pages.dev/`](https://perfumeria-jb.pages.dev/).
- **Smoke test posterior a la publicación:** workflow [48480663059](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48480663059), intento 2 — **SUCCESS**. Verificó CORS/preflight para los dos orígenes configurados, `/health` con Neon conectado, estado de configuración, catálogo con cuatro productos, ficha de producto, y rutas administrativas protegidas con respuestas JSON 401 cuando no existe sesión.
- **Guardrails de publicación:** los despliegues automáticos de Pages siguen desactivados (`deployments_enabled=false`, `production_deployments_enabled=false`, `preview_deployment_setting=none`). Esta fue una publicación ad hoc, de una sola ejecución; no se reactivaron triggers automáticos. No se escribieron datos comerciales ni objetos de R2, y no se modificaron secretos.
- **Rama de comprobación de migración:** `verify-maison-jb-0034-20261210` (`br-blue-grass-bdo4kuw3`) permanece en Neon como copia aislada de validación; no afecta a producción.
- **Siguiente etapa:** no existe un Bloque 17 definido ni autorizado. No se ha iniciado trabajo de ese supuesto bloque.

## CHECKPOINT FINAL — BLOQUE 15 FUSIONADO Y RECERTIFICADO — 2026-12-10 (UTC)

- **Estado:** BLOQUE 15 COMPLETADO, FUSIONADO EN `main` Y RECERTIFICADO POST-MERGE.
- **PR:** [#256 — MAISON JB Block 15: commercial department foundation](https://github.com/JASBH121101/Perfumer-a-JB/pull/256) — CLOSED / MERGED.
- **Merge commit:** `cecef8297f156975781809703a51a51a627cb757`.
- **HEAD de main verificado:** `cecef8297f156975781809703a51a51a627cb757`.
- **Certificación previa al merge:** JB Expert QA [48472621192](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621192), Product Image Framing [48472621194](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621194) y Production API Smoke [48472621212](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621212): SUCCESS.
- **Recertificación post-merge sobre el merge commit:** JB Expert QA [48475271770](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48475271770), Build [48475271694](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48475271694), Product Image Framing [48475271781](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48475271781) y Production API Smoke [48475271782](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48475271782): **SUCCESS**.
- JB Expert QA completó satisfactoriamente contratos/migración, validación Worker dry-run, auditoría estática, Chromium/performance/accesibilidad, medición pública GET-only, responsive y funcionalidad del catálogo/Admin, navegación e historial, plantillas/campañas, flujo WhatsApp/PDF y auditoría visual A4 con evidencias. La auditoría independiente de dependencias también terminó SUCCESS.
- El paso 34 (galería visual completa bajo demanda) quedó SKIPPED por ser opcional; no hubo pasos fallidos.
- **Guardrails:** migración `0034_catalog_category_departments.sql` versionada pero no aplicada a Neon; sin escrituras en Neon/R2; sin cambios de secretos/bindings; sin despliegue de Cloudflare Pages/Worker.
- **Siguiente etapa:** Bloque 16 — navegación pública por BEAUTY/FASHION/LIFESTYLE y colecciones curadas transversales. No se inicia como parte del Bloque 15.

---

## CHECKPOINT DE CONTINUIDAD — AUDITORÍA DE MAIN — 2026-12-10 (UTC)

**Base verificada:** `main` en `e7daf25017353d410ef540e424376a2748b3dca6` (merge commit del Bloque 16).  
**Rama de trabajo abierta:** ninguna; Bloque 16 fusionado y recertificado.
**Este checkpoint es el estado vigente del proyecto; los registros fechados más abajo se conservan como historial y no sustituyen este resumen.**

### Estado real de los bloques

- **Bloque 1 — Identidad configurable:** certificado en el ciclo del 8 de diciembre; su implementación quedó incorporada en la evolución acumulada. El PR #228 se cerró sin merge directo.
- **Bloque 2 — Plantillas y modelo genérico de productos:** certificado en JB Expert QA sobre SHA `bfa2e9c4cacc65e731d9f78c958483d7b6f0f205`; PR #229 fusionado el 9 de diciembre (merge `abb44124747bb0155ea514208caa1ecfe4ccea77`). La rama vieja `feature/tienda-jb-block-2-product-model` está integrada: comparación con `main` = **0 commits adelante / 113 detrás**. No hay trabajo pendiente que deba continuarse en esa rama.
- **Bloques 3–14:** PR acumulada #252 fusionada el 10 de diciembre (merge `1af7b08bbf41771747fa0f407ec2f399b8c372e6`).
- **Corrección del índice de promociones:** PR #253 fusionada (merge `1ede4edae6f85a0c3d349f118139a056c29510cd`).
- **Identidad MAISON JB y protección de ficha de producto:** PR #254 fusionada (merge `fd31c93f4ab19f2f197f4348f09103c8d41deab7`). JB Expert QA post-merge run `48464334472` y build post-merge `48464334531`: **SUCCESS**. La marca nueva todavía no se ha publicado en Pages/Worker; la publicación automática sigue desactivada y requiere autorización separada.

### Auditoría de PR abiertos

En la auditoría se identificaron **10 PR históricos abiertos** (#182, #193, #194, #196, #200, #206, #220, #221, #224 y #226). Sus ramas están divergidas frente al HEAD actual de `main` y registran entre **230 y 261 commits detrás**; GitHub no las reporta como mergeables. Posteriormente se confirmó el PR **#256**, que corresponde al Bloque 15 y es la única PR activa de esta línea. Total observado después de abrir #256: **11 PR abiertos**. **No fusionar los PR históricos directamente ni usar sus ramas como base de un bloque nuevo.**

Revisión selectiva de contenido frente a `main`:
- **Ya representado en main / no duplicar:** #224 (pin de JB Expert QA `dc4ab8906588cd0e93193040049522c97e3404ef`); #200 (estado `inactive` y etiqueta de audiencia en productos relacionados); partes centrales de #220 (filtro de disponibilidad y medición GET-only).
- **Requiere rescate selectivo si se decide retomarlo:** #182 (refresco comercial de tarjetas/CTAs); #206 (encuadre PDF/campañas); #226 (ajustes visuales y accesibilidad móvil).
- **No fusionar como línea acumulativa:** #193 y #194 son propuestas solapadas de Code Quality 1–2; #196 amplía esa línea y su descripción reconoce Code Quality 60/100 frente al umbral 80/100; #221 es una integración draft de gran tamaño que combina líneas antiguas. Cualquier trabajo valioso debe reconstruirse en una rama fresca y certificarse contra `main`.

No se cerraron PR, no se borraron ramas, no se fusionó código ni se cambió configuración de producción durante esta auditoría.

### Siguiente etapa — Bloque 15

**Título:** Base de departamentos comerciales y asignación de categorías.  
**Objetivo:** separar el departamento comercial de la plantilla técnica de producto y permitir asignar cada categoría a **BEAUTY**, **FASHION** o **LIFESTYLE**. **COLLECTIONS** no es un departamento: seguirá como agrupación transversal y tendrá un modelo propio en una etapa posterior.  
**Base ya existente:** categorías planas, plantillas extensibles y proyección pública con allowlist. El bloque conserva los cuatro tipos históricos de fragancia, las fichas, búsquedas y enlaces existentes.

**Criterios de aceptación del Bloque 15:**
1. Existe un registro cerrado de departamentos `beauty`, `fashion` y `lifestyle`; `collections` se rechaza como departamento.
2. Cada categoría puede llevar un `departmentId` independiente de `templateId` y conserva estado/orden/plantilla.
3. La migración asigna a BEAUTY solo las categorías de las cuatro plantillas históricas de fragancias; categorías generales/custom quedan sin clasificar.
4. Admin permite seleccionar el departamento y lista la clasificación actual.
5. La API pública entrega el departamento asociado a cada categoría y la lista de departamentos efectivamente disponibles, sin ampliar los atributos públicos de producto.
6. La medición de lectura pública, contratos, dominio, persistencia simulada, Admin y Chromium cubren las rutas afectadas.
7. La migración se versiona y valida aislada; no se aplica a Neon de producción sin autorización expresa.

**Fuera de este bloque:** navegación visual del storefront agrupada por departamento y un sistema persistente de colecciones curadas/transversales. Se documentarán como la siguiente etapa, después de certificar este contrato.

**Fuera de alcance inicial:** carrito, pedidos, pagos, reservas, logística, cambios en inventario real, publicación de Pages/Worker, cambios de secretos/bindings y servicios con costo.

**Estado del Bloque 15:** COMPLETADO, fusionado en `main` mediante PR #256 y recertificado post-merge. La ejecución vigente y los identificadores de los workflows constan en el checkpoint final al inicio de este README; los registros anteriores de esta sección son históricos.

**Bloque 16:** completado, fusionado y recertificado post-merge. Ver checkpoint final al inicio del README.

---




## CHECKPOINT — MAISON JB + detalle de producto
**Fecha:** 10 de diciembre de 2026  
**Rama de trabajo:** `feature/maison-jb-rebrand-detail-skeleton`  
**Estado:** implementación fusionada en `main` mediante PR #254 el 2026-12-10. Re-certificación post-merge aprobada: JB Expert QA run `48464334472` — **SUCCESS**. No se ha publicado a producción.

### Workstream A — Identidad MAISON JB
- Identidad centralizada actualizada a **MAISON JB** y eslogan **«Tu estilo, tu esencia.»**.
- Configuración descriptiva amplia para belleza, moda y estilo de vida; no se limita la tienda a perfumería.
- Paleta base de la marca aplicada en la interfaz: borgoña `#5A0D1C`, dorado `#D4AF37`, marfil `#F6F2E9` y carbón `#1E1E1E`.
- Metadatos públicos, textos visibles del asistente, acceso de administración y nombre del PDF actualizados.
- PDF: el nombre por defecto pasa a MAISON JB y la portada conserva la proporción de la imagen en vez de recortarla.
- Logotipo principal integrado en `public/assets/maison-jb-logo-principal-borgona.svg`: se utiliza el SVG maestro adjuntado por el propietario de la marca, con dimensiones nativas de 4572 × 3308 px y `viewBox="0 0 4572 3308"`; fondo borgoña `#5A0D1C` y trazos dorados `#D4AF37`. Se conserva el arte vectorial y su proporción, sin sustituirlo por una reconstrucción de menor resolución.
- Validación del recurso: XML/SVG bien formado, dimensiones y `viewBox` verificados, contenido releído desde GitHub. Render en Chromium, responsive y portada PDF quedaron cubiertos por la certificación previa del run `48462995736`; el re-chequeo sobre el merge commit está en curso.
- CI focalizada (10-12-2026): **Product Image Framing Tests — SUCCESS** (run `48462428766`) después de alinear la aserción con las unidades `px` del SVG maestro; esa pasada validó la revisión anterior del recurso.
- Se agregó versionado de caché `?v=20261210-maison-jb-master-svg-v1` a las referencias del SVG en catálogo, metadatos sociales y portada PDF para evitar servir el arte provisional desde caché.
- Las ejecuciones intermedias `48462926757`, `48462926547` y `48462926564` fueron supersedidas por las ejecuciones finales de certificación y smoke test registradas más abajo; no representan el estado actual.
- El catálogo público usa el lockup completo como hero, con su proporción original y `object-fit: contain` para evitar recortes en desktop y móvil; los metadatos sociales apuntan al mismo recurso.
- La exportación PDF del Admin usa el lockup completo como portada A4 con fondo borgoña y sin deformar el arte; el isotipo compacto se mantiene como marca secundaria.

### Workstream B — Skeleton y protección de concurrencia del detalle
- Al abrir otro producto, el contenido anterior se reemplaza inmediatamente por un skeleton accesible antes de esperar la API.
- Cada render incorpora un identificador de generación y recibe `AbortSignal`; una respuesta fuera de orden no puede sobrescribir el producto más reciente.
- Al cerrar el detalle se cancela la petición en curso y se invalida su generación.
- Los errores no relacionados con cancelación muestran un estado accesible y una acción **Volver al catálogo**.
- Se conserva la optimización de navegación Atrás/Adelante para el mismo producto.

### Criterios de certificación
1. Born in Roma → volver al catálogo → Invictus: no debe aparecer información ni imagen del producto anterior.
2. Respuesta lenta de Born in Roma después de Invictus: la respuesta tardía no modifica el detalle visible.
3. Cerrar el detalle durante la petición: la respuesta cancelada no reabre ni repuebla el panel.
4. Error de API: se muestra el estado de error y funciona **Volver al catálogo**.
5. Revisar diseño responsive en móvil/desktop y ejecutar la suite `node --test tests/*.test.mjs` más JB Expert QA.

### Control de cambios
- La implementación se trabajó en rama de feature y fue integrada en `main` mediante PR #254.
- Integraciones, rutas, datos, inventario, precios, Shopify, Treinta, Cloudflare, Neon, R2 y secretos quedan fuera del alcance.
- El merge #254 fue realizado con autorización explícita. El despliegue a producción sigue requiriendo autorización separada.

## Arquitectura actual

- **Frontend de producción:** Cloudflare Pages `perfumeria-jb`, dominio [`https://perfumeria-jb.pages.dev/`](https://perfumeria-jb.pages.dev/). Deployment vigente `0c2a2927-5c25-44b1-bd2e-c55147c0bdcb`, publicado desde `main` en `c99eb229c3ae21cae3349bd4906d27b100fab6d4`. La rama configurada es `main`; los despliegues automáticos de producción y previews siguen desactivados para permitir publicaciones manuales.
- **Administrador:** `/admin/` protegido por la aplicación Cloudflare Access `Perfumería JB — Administrador`, con política `Owner Only`. La sesión configurada actualmente es de 24 horas.
- **API de producción:** Worker `perfumeria-jb-stage` (nombre histórico conservado), versión 44, deployment `2cb8a5d6-b982-4a9d-9004-d95ee4a56fdc`, atendiendo el 100 % del tráfico. El bundle se generó desde el código fuente del commit `e7daf25017353d410ef540e424376a2748b3dca6` y conserva los bindings de Neon, R2, secretos y rate limits.
- **Base de datos:** Neon PostgreSQL, proyecto/base `perfumeria-jb` / `perfumeria_jb`, rama `main`. La migración `0034_catalog_category_departments.sql` ya está aplicada y verificada.
- **Fotografías:** bucket privado Cloudflare R2 `perfumeria-jb-assets`, enlazado al Worker mediante el binding `PHOTOS`.
- **Configuración del frontend:** `public/assets/runtime-config.js` apunta a `https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/`.

Cloudflare Pages sirve los archivos estáticos de `public/`; la API permanece en el Worker independiente para conservar los bindings nativos de JB Security Guard, incluido el rate limiting de Cloudflare. No se usa el proxy experimental de Pages Functions. El navegador llama al Worker por HTTPS; la API controla el acceso a Neon y R2. Las credenciales `DATABASE_URL`, `AUTH_PEPPER` y los secretos de identidad/rate limiting son secretos del Worker y nunca deben escribirse en archivos públicos o commits.

Las publicaciones de Pages y Worker se realizan de forma explícita. No reactivar deployments automáticos, cambiar secretos/bindings ni aplicar nuevas migraciones sin autorización separada.

El repositorio GitHub permanece público durante la validación. Solo se cambiará a privado después de comprobar que Pages continúa desplegando desde la conexión GitHub y que el catálogo y el administrador funcionan desde el nuevo hostname.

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

- Cloudflare Pages sirve los archivos estáticos desde `public/`; `main` sigue configurada como rama de producción, pero la auto-publicación permanece desactivada. `/admin/` está protegido por Cloudflare Access.
- `public/assets/runtime-config.js` apunta a `https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/`; aunque el Worker conserva el sufijo `stage` en su nombre, es el endpoint consumido por el frontend publicado.
- La API Worker mantiene sus bindings de Neon PostgreSQL, R2 privado y JB Security Guard (rate limits y secretos). No se deben sobrescribir ni eliminar durante una publicación de código.
- El Worker se puede compilar y validar sin desplegar con `npx wrangler deploy --dry-run --outdir .worker-build --config wrangler.api.toml`.
- El workflow `.github/workflows/build-worker-bundle.yml` ejecuta pruebas, crea el bundle y lo publica en `worker-bundle-dist`. `wrangler deploy` solo se permite mediante `workflow_dispatch` con `deploy_to_cloudflare=true`; los eventos `push` construyen y prueban, pero no despliegan el Worker.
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

MAISON JB mantiene una tienda pública y un administrador de catálogo con evolución multicategoría. El proyecto ERP continúa por separado en `JASBH121101/ERP-Perfume`.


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

## Evolución multicategoría: MAISON JB

> **Estado de esta sección:** Bloques 1–14 integrados en `main`; ver el checkpoint de continuidad al inicio de este README. El siguiente trabajo se prepara como Bloque 15 en `feature/maison-jb-block-15-category-foundation`. Los registros fechados de los Bloques 1 y 2 que siguen son historial de ejecución, no estados pendientes.

### Objetivo general

Evolucionar el storefront hacia una tienda multicategoría bajo la identidad aprobada MAISON JB, conservando la compatibilidad del catálogo de fragancias ya integrado.

**Identidad visual vigente:** borgoña `#5A0D1C`, dorado `#D4AF37`, marfil `#F6F2E9` y carbón `#1E1E1E`; tipografías Playfair Display y Montserrat. Mantener el sistema visual MAISON JB en las nuevas áreas.

**Marca y eslogan aprobados:** MAISON JB — «Tu estilo, tu esencia.»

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
| 1 | Identidad configurable y desacoplamiento de la marca especializada | **INTEGRADO** — certificado; funcionalidad incorporada en la evolución acumulada. |
| 2 | Categorías, plantillas y atributos de producto generalizados | **INTEGRADO** — PR #229, merge `abb44124747bb0155ea514208caa1ecfe4ccea77`. |
| 3–14 | Evolución funcional acumulada de catálogo, Admin, operaciones y controles | **INTEGRADOS** — PR #252, merge `1af7b08bbf41771747fa0f407ec2f399b8c372e6`; con hotfix #253 posterior. |
| 15 | Base de departamentos comerciales y asignación de categorías | **EN IMPLEMENTACIÓN / NO CERTIFICADO** — rama `feature/maison-jb-block-15-category-foundation`; migración 0034 pendiente de CI y QA. |
| 16 | Navegación pública por departamento y colecciones curadas transversales | Pendiente; requiere el contrato del Bloque 15 certificado. |

La nueva secuencia comienza en el Bloque 15. No reabrir ni repetir los Bloques 1–14. Los cambios de arquitectura, migraciones, seguridad o datos deben conservar los controles de autorización establecidos en este README.

### Registro histórico — ficha de trabajo del Bloque 1 (cerrado; no usar como estado actual)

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


#### CHECKPOINT — Revalidación integral del HEAD de Bloque 2 — 2026-12-08

**Estado:** QA INTEGRAL APROBADO SOBRE HEAD `bfa2e9c4cacc65e731d9f78c958483d7b6f0f205`; checkpoint documental posterior requiere su propia revalidación.

- JB Expert QA run `48144921611` (#2578): **SUCCESS** sobre el HEAD indicado.
- Auditoría independiente de dependencias: **SUCCESS**.
- Contratos/migraciones y Worker dry-run: **SUCCESS**.
- Chromium, rendimiento/accesibilidad y medición de storefront mediante GET: **SUCCESS**.
- Catálogo responsive y Admin responsive: **SUCCESS**.
- Matriz responsive de siete módulos Admin: **SUCCESS**.
- Navegación fija, PWA y auditoría funcional móvil del Admin: **SUCCESS**.
- Matriz visual de plantillas/campañas, auditoría funcional del catálogo, navegación/historial y flujo comercial WhatsApp/PDF: **SUCCESS**.
- Auditoría visual PDF A4, publicación de evidencias PDF A4 y reportes QA: **SUCCESS**.
- Product Image Framing/PDF run `48144921777` (#655): **SUCCESS**.
- Smoke test permitido (API CORS + Access, sin escrituras): run `48144921725` (#1312): **SUCCESS**.
- Artefactos del run integral: `perfumeria-jb-qa-reports` y `product-image-pdf-a4-evidence`, ambos publicados y no expirados.
- Los pasos genéricos `Ejecutar auditoría responsive y accesibilidad` y `Publicar galería visual completa bajo demanda` quedaron `skipped`; son pasos opcionales duplicados. Las verificaciones específicas requeridas de responsive, Admin, móvil, PDF A4 y reportes sí finalizaron en SUCCESS. No hubo pasos requeridos pendientes, omitidos, cancelados o fallidos.
- PR #229 continúa abierta, sin merge. PR auxiliar #230 continúa abierta, sin merge.
- La migración `0020_product_templates.sql` permanece sin aplicar. Sin cambios a `main`, sin despliegues, sin escrituras en Neon/R2 ni cambios a secretos o bindings.

**Control final:** este checkpoint documental crea un nuevo HEAD; por política, no se transfiere automáticamente la certificación de `bfa2e9c`. Debe comprobarse la ejecución integral y las suites independientes sobre el commit documental resultante antes de cerrar #230 o iniciar el siguiente bloque.

---

## CHECKPOINT — Integración acumulada Bloques 1–14 — 2026-12-09

### Estado de integración

- **Bloques 1–2:** integrados en `main` mediante PR #229. Merge commit: `abb44124747bb0155ea514208caa1ecfe4ccea77`.
- **Bloques 3–14:** código acumulado sobre el `main` actual en PR #252: [Integración acumulada — Bloques 3–14](https://github.com/JASBH121101/Perfumer-a-JB/pull/252). Rama: `integration/tienda-jb-blocks-3-14`. HEAD certificado: `0e26fec488cd6e936819f29237191dc01167efd8`.
- PR #252 sigue abierto y no está fusionado. No integrar ramas alternativas de bloques 7 u 11.

### Certificación integrada del HEAD #252

- JB Expert QA PR run [48431052598](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431052598): **SUCCESS**, 35 pasos finalizados; sin pasos fallidos.
- JB Expert QA branch-push run [48431047880](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431047880): **SUCCESS**, 34 pasos finalizados; sin pasos fallidos.
- Auditoría independiente de dependencias: **SUCCESS** en ambas ejecuciones.
- Contratos/migraciones y Worker bundle dry-run: **SUCCESS**.
- Comparación Chromium de rendimiento/accesibilidad: **SUCCESS** en catálogo y Admin, móvil; 3 repeticiones por superficie/variante.
- Auditoría responsive/accesibilidad de catálogo y Admin sintético: **SUCCESS** en claro y oscuro.
- Matriz responsive de ocho módulos Admin, navegación fija, PWA, configuración sintética, recorrido funcional móvil, catálogo/contactos, navegación/historial y flujo comercial WhatsApp/PDF: **SUCCESS**.
- Auditoría funcional móvil Admin: **69/69 checks aprobados**, cero errores runtime y cero solicitudes externas. PDF, JSON y CSV sintéticos válidos.
- Auditoría de configuración/catálogo/contactos: **20/20 checks aprobados**.
- Matriz visual de plantillas: 4 plantillas × 10 campañas × 3 viewports (390×844 móvil, 768×1024 tablet, 1365×900 escritorio) × 2 temas. Resultado: **0 overflow horizontal, 0 títulos de campaña recortados, 0 fallos de contraste, 0 errores runtime, 0 solicitudes externas**; diferencia máxima de altura de tarjetas: 0 px; contraste mínimo de placeholder: 10.45.
- Auditoría visual A4 PDF y artefacto Product Image Framing/PDF: **SUCCESS**.
- Comparación de rendimiento observada (no bloqueante): storefront móvil, carga 52.5 → 51.1 ms y JS transferido 126,026 → 159,222 bytes; Admin móvil, 49.1 → 54.1 ms y JS transferido 308,472 → 432,613 bytes. Mantener bajo observación el mayor peso JS del Admin.
- Artefactos disponibles en la ejecución principal: `perfumeria-jb-qa-reports` (retención hasta 2026-12-10 23:36 UTC) y `product-image-pdf-a4-evidence` (retención hasta 2026-12-16 23:36 UTC).

### Alcance de Visual QA

La certificación ejecutada usó JB Expert QA/Playwright con Chromium en previews locales aisladas, datos sintéticos y bloqueo de solicitudes externas. No se ejecutó un pase independiente en un entorno identificado como “Playground”; no se debe presentar esa parte como certificada hasta disponer de ese runner específico.

### Incidente de API publicado — bloqueante

- El merge del PR #229 disparó automatizaciones de producción que debieron detectarse y bloquearse antes de fusionar; la publicación no fue autorizada.
- Cloudflare Pages confirmó inicialmente `production_branch=main`, `deployments_enabled=true`, `production_deployments_enabled=true` y `path_includes=["*"]`. El merge creó el deployment `b6819ba6-0d01-4b04-9db6-1442622cf23e` desde el commit `abb4412`; finalizó `success` a las 23:18:22 UTC. **Recuperación:** a las 23:45 UTC se establecieron y verificaron `deployments_enabled=false` y `production_deployments_enabled=false`. El deployment `b6819ba6` continúa como producción; no se revirtió Pages porque no se ha demostrado un fallo propio de los archivos estáticos. El deployment anterior `76868251-ced0-4242-bebc-9664558ebedd` se conserva como referencia, no se restauró.
- El workflow `.github/workflows/build-worker-bundle.yml` ejecutó `wrangler deploy` automáticamente en el mismo push y publicó `perfumeria-jb-stage` v41 (`a7f4a4e7-e81f-4423-8739-bf91d6255cfa`) al 100%. **Recuperación aplicada a las 23:45:32 UTC:** deployment `00d796cc-d76a-4548-a6fe-a0ac9b0002a1` volvió a colocar la versión v40 (`52335356-1eef-48c7-a89f-eeb4f3700671`) al 100% del tráfico. La consulta posterior a Cloudflare confirmó ese deployment como activo.
- Aunque el Worker conserva el nombre `stage`, `public/assets/runtime-config.js` lo usa como API del catálogo publicado.
- El smoke test histórico [48431052585](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431052585) detectó `GET /catalog` HTTP 500 bajo v41 en ambos orígenes; `/health` y `/auth/setup-status` respondían HTTP 200. Tras el rollback a v40, el run [48433634876](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48433634876), evento `push` sobre `main`, terminó **SUCCESS**: el paso **Medir tienda pública con API real (solo GET)** superó la comprobación automatizada posterior al rollback. No fue una nueva ejecución del PR #252.
- La medición local del storefront y el smoke test de API publicada son controles distintos. El segundo ya superó su comprobación GET-only posterior al rollback; esto no equivale a validar escrituras ni a autorizar despliegues.
- **Estado de recuperación:** Worker v40 restaurado al 100% y comprobación GET-only de catálogo posterior al rollback en **SUCCESS**. Pages conserva el deployment actual; no se hizo rollback porque no hay evidencia de fallo propio de los archivos estáticos.
- No aplicar migraciones Neon, no escribir Neon/R2 y no modificar secretos/bindings sin autorización expresa.

### Control preventivo de despliegue

- El workflow `.github/workflows/build-worker-bundle.yml` en `main` también quedó protegido mediante el commit `31251428ff23619eb663bd5c3f3eca533fb7959c`: el despliegue solo se ejecuta con `workflow_dispatch` y `deploy_to_cloudflare=true`. El run [48433635023](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48433635023) aprobó pruebas y bundle; el paso de deploy quedó `skipped`. La misma protección permanece en esta rama.
- Cloudflare Pages quedó con los dos controles de auto-publicación desactivados (`deployments_enabled=false` y `production_deployments_enabled=false`), verificados por API. Los merges futuros no publicarán automáticamente Pages. Cualquier publicación posterior requerirá habilitar y autorizar el despliegue por separado.
- La protección del Worker está registrada en `main` mediante `31251428ff23619eb663bd5c3f3eca533fb7959c` y también está presente en esta rama; no modifica retroactivamente el workflow que estaba activo cuando se fusionó #229.

### Pendientes de cierre

1. Completar el pase independiente de Playground/Visual Actions si ese runner separado forma parte de los criterios obligatorios.
2. Validar la numeración y el orden de las migraciones 0021–0033; permanecen sin aplicar en Neon.
3. Ejecutar los controles de regresión y certificación que correspondan al nuevo HEAD sincronizado, sin atribuirle resultados de commits anteriores.
4. Revisar el PR #252 y solicitar autorización expresa para fusionar.
5. Mantener protegidos los despliegues Pages/Worker, las migraciones Neon y las escrituras R2; requieren autorización separada.

**Conclusión:** la certificación previa de JB Expert QA/Chromium y la comprobación GET-only posterior a la recuperación de la API están aprobadas. La rama ya está sincronizada con `main`; el PR sigue sin fusionar mientras se completa la nueva ejecución de QA y el pase independiente Playground/Visual Actions, si es obligatorio.


---

## CIERRE — Revalidación posterior a la recuperación — 2026-12-09

### Resultado de certificación de Bloques 3–14

- La certificación JB Expert QA del PR #252 sobre el código funcional SHA `0e26fec488cd6e936819f29237191dc01167efd8` terminó **SUCCESS** en el PR run [48431052598](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431052598) y en el push run [48431047880](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431047880).
- Product Image Framing/PDF del mismo SHA terminó **SUCCESS** en [48431052615](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48431052615).
- Los commits posteriores de la rama documentan checkpoints y recuperación; no cambian el código funcional certificado.
- La cobertura aprobada incluye contratos/migraciones en modo de prueba, Worker dry-run, JB Expert QA, Chromium, comparación de rendimiento/accesibilidad, responsive de catálogo/Admin, siete módulos Admin, navegación fija, PWA/offline, configuración sintética, recorridos móviles, catálogo/contactos, navegación/historial, WhatsApp/PDF y auditoría visual A4.
- En el recorrido móvil Admin se registraron 69/69 checks aprobados, sin errores runtime ni solicitudes externas. La matriz visual y la auditoría de catálogo/contactos quedaron aprobadas según el reporte de las ejecuciones vinculadas arriba.

### Verificación de recuperación de la API publicada

- El Worker `perfumeria-jb-stage` v40 (`52335356-1eef-48c7-a89f-eeb4f3700671`) sigue siendo la versión restaurada al 100% mediante deployment `00d796cc-d76a-4548-a6fe-a0ac9b0002a1`.
- La revalidación [48433634876](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48433634876) terminó **SUCCESS**. La ejecución fue un evento `push` sobre `main`, SHA `31251428ff23619eb663bd5c3f3eca533fb7959c`; no fue una nueva ejecución del PR #252.
- En esa ejecución, la auditoría independiente de dependencias terminó **SUCCESS** y el job de auditoría estática/visual terminó **SUCCESS**, sin pasos fallidos. El paso **Medir tienda pública con API real (solo GET)** terminó **SUCCESS** después del rollback de v41 a v40. Esto confirma que la comprobación de lectura del catálogo superó el criterio automatizado posterior a la recuperación.
- La protección del Worker sigue requiriendo ejecución manual `workflow_dispatch` con `deploy_to_cloudflare=true`. Cloudflare Pages permanece con `deployments_enabled=false` y `production_deployments_enabled=false`, según la última verificación registrada.
- No se desplegó un Worker nuevo ni se restauró otro deployment de Pages durante esta revalidación. No se aplicaron migraciones Neon, no hubo escrituras en Neon/R2 y no se cambiaron secretos ni bindings.

### Evidencias de esta última ejecución

- `perfumeria-jb-qa-reports`: artefacto publicado en run [48433634876](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48433634876), 30,868,440 bytes; retención indicada hasta 2026-12-10 23:52:50 UTC.
- `product-image-pdf-a4-evidence`: artefacto publicado en el mismo run, 14,068,993 bytes; retención indicada hasta 2026-12-16 23:52:47 UTC.
- La auditoría A4 y la publicación de sus evidencias terminaron **SUCCESS**. Los reportes compactos también se publicaron.
- **Publicar galería visual completa bajo demanda** quedó `skipped` por ser un paso opcional; no se presenta como evidencia generada.

### Límites y pendientes reales

- El pase automatizado con JB Expert QA/Playwright y Chromium en previews locales está aprobado. No se ejecutó una sesión independiente identificada como **Playground/Visual Actions**; si ese runner separado es un criterio obligatorio, esa certificación continúa pendiente y no se debe marcar como completada.
- Sincronización confirmada: merge commit `2f7fd493ab0868d6587fb00d9010d4abca5bbf67`, con padres el HEAD previo de integración `4314886ec99f1883f8736237fe712a175063e6c0` y `main` `7d7dfe4a0a44541e428ea89670ee9dd24528a715`. Incorpora los commits de `main` `31251428ff23619eb663bd5c3f3eca533fb7959c` y `7d7dfe4a0a44541e428ea89670ee9dd24528a715`. Comparación posterior: rama 9 commits adelante, 0 detrás; PR `mergeable=true`. El PR continúa abierto, sin fusionar.
- Las migraciones `0021`–`0033` continúan versionadas, con prefijos únicos y **no están aplicadas** en Neon. El checkpoint de métodos de pago se movió de `0027_sales_payment_methods_checkpoint.sql` a `0033_sales_payment_methods_checkpoint.sql` y se actualizó su prueba. La secuencia estática revisada conserva las dependencias principales. Existe además un duplicado histórico `0016` (`0016_currency_foreign_key_indexes.sql` y `0016_procurement_reservations_payment_kinds.sql`) ya presente en `main`; se conserva sin renumerar porque podría estar ligado al historial de aplicación anterior. Debe reconciliarse con el registro real antes de ejecutar migraciones.
- No se autoriza por este checkpoint merge, despliegue Pages/Worker, aplicación de migraciones ni escrituras en Neon/R2.

**Conclusión:** la certificación automatizada registrada de Bloques 3–14 y la comprobación GET-only de recuperación del catálogo están aprobadas. La sincronización con `main` quedó completada y verificada; el pase independiente Playground/Visual Actions sigue pendiente si es un criterio obligatorio. No se autoriza con ello el merge, despliegues ni aplicación de migraciones.


## CHECKPOINT — Sincronización de main y orden de migraciones — 2026-12-09

- Repositorio: `JASBH121101/Perfumer-a-JB`.
- PR #252: `Integración acumulada — Bloques 3–14 de Tienda JB`.
- Rama: `integration/tienda-jb-blocks-3-14`.
- Merge commit de sincronización: `2f7fd493ab0868d6587fb00d9010d4abca5bbf67`.
- Padres: rama previa `4314886ec99f1883f8736237fe712a175063e6c0` y `main` `7d7dfe4a0a44541e428ea89670ee9dd24528a715`.
- Resultado de GitHub después de sincronizar: estado `ahead`, 9 commits adelante, 0 detrás; PR `mergeable=true`, abierta y sin fusionar.

### Cambios de secuencia

- El archivo `migrations/0027_sales_payment_methods_checkpoint.sql` se renombró a `migrations/0033_sales_payment_methods_checkpoint.sql`.
- Se actualizó la referencia correspondiente en `tests/sales-orders.test.mjs`.
- Se mantuvieron intactos `migrations/0027_admin_roles_permissions_audit.sql` y las migraciones `0028`–`0032`.
- La secuencia nueva `0021`–`0033` tiene prefijos únicos. Las dependencias revisadas estáticamente mantienen pedidos antes de reservas/entregas/pagos, pedidos/clientes antes de engagement, reservas antes de control por ubicación, y el ajuste de métodos de pago al final.
- **Incidencia histórica separada:** el baseline de `main` ya contiene dos archivos con prefijo `0016`: `0016_currency_foreign_key_indexes.sql` y `0016_procurement_reservations_payment_kinds.sql`. No se renumeraron ni modificaron; antes de cualquier ejecución se debe verificar el registro de migraciones aplicado para evitar repetir una operación histórica.

### QA disparada por el nuevo HEAD

- SHA sometido a estas ejecuciones: `2f7fd493ab0868d6587fb00d9010d4abca5bbf67`.
- JB Expert QA PR run [48435624039](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48435624039): dependencias independientes **SUCCESS**; auditoría integral aún en ejecución al momento de este checkpoint.
- JB Expert QA push run [48435616982](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48435616982): dependencias independientes **SUCCESS**; auditoría integral aún en ejecución al momento de este checkpoint.
- Product Image Framing/PDF run [48435623988](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48435623988): **SUCCESS**.
- Production API smoke run [48435624018](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48435624018): **SUCCESS**.
- La nueva certificación Chromium/Playwright no se considera cerrada hasta que ambos jobs JB Expert QA terminen y se revisen sus pasos finales.
- No se encontró una herramienta conectada independiente para ejecutar Playground/Visual Actions; no se atribuye un resultado a ese runner.

### Protección de alcance

- No se fusionó PR #252.
- No se desplegó Pages ni Worker.
- No se aplicaron migraciones en Neon.
- No hubo escrituras en Neon/R2 ni cambios de secretos/bindings.

---

## CHECKPOINT FINAL — Integración y activación de bloques 10–14 — 2026-12-10 (UTC)

### Código y certificación
- PR acumulada [#252](https://github.com/JASBH121101/Perfumer-a-JB/pull/252) fusionada a `main`: Bloques 3–14. Los Bloques 1–2 ya formaban parte de `main`.
- Commit de merge: `1af7b08bbf41771747fa0f407ec2f399b8c372e6`.
- PR de corrección [#253](https://github.com/JASBH121101/Perfumer-a-JB/pull/253) fusionada: separa el índice compuesto `idx_promotion_redemptions_promotion_customer` del índice directo `idx_promotion_redemptions_customer`.
- Commit de merge del hotfix: `1ede4edae6f85a0c3d349f118139a056c29510cd`.
- JB Expert QA sobre el HEAD integrado: run [48443138427](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48443138427), ambos jobs **SUCCESS**.
- Product Image Framing/PDF y Production API smoke de la secuencia acumulada #252: **SUCCESS**. Para la API, la prueba de activación posterior al despliegue se registra abajo.

### Neon PostgreSQL — producción
- Proyecto: `perfumeria-jb`; base: `perfumeria_jb`; rama principal: `br-solitary-pond-bdtld6xn`.
- Se creó antes del rollout el snapshot de recuperación `prod-backup-before-b10-b14-20261210`, branch id `br-still-sound-bd7hj2tm`. Se conserva para recuperación; no se ha eliminado.
- Se comprobó que `0016_procurement_reservations_payment_kinds.sql` ya estaba aplicada y no se repitió.
- Se aplicó la migración histórica complementaria `0016_currency_foreign_key_indexes.sql`, se aplicó `0020_product_templates.sql` (dependencia requerida por el nuevo catálogo) y se ejecutaron las migraciones `0021`–`0033`.
- Total aplicado en transacciones: **136 sentencias SQL**, sin errores.
- Validación posterior: 61 tablas públicas; 5 plantillas de producto; 7 productos existentes preservados; roles del sistema `catalog`, `manager`, `sales`, `support` y `warehouse`; índices de moneda y los dos índices de redenciones verificados.
- La migración `0028` incluye el arreglo del índice duplicado incorporado por el hotfix #253.

### Cloudflare Worker — producción
- Worker: `perfumeria-jb-stage`.
- Deployment activo: `2c2c9c69-0019-44ff-8b82-0ef01bc3a9f8`.
- Version id: `980fcd74-33a0-46c0-a747-2f284ce7c4f2`, tráfico 100%, publicado el 2026-12-10.
- El primer despliegue se revirtió inmediatamente al detectar HTTP 500 en el catálogo. La causa fue la ausencia de la migración 0020. Después de aplicar 0020 se volvió a desplegar la versión corregida y el smoke test pasó.
- Smoke test real posterior al despliegue: run [48444742575](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48444742575), **SUCCESS** en ambos orígenes configurados. Verificó CORS, `/health` con Neon conectado, `/auth/setup-status`, catálogo con productos, ficha de producto y 401 JSON en seis rutas protegidas sin sesión.

### Cloudflare Pages — estado de publicación
- Proyecto: `perfumeria-jb`; rama de producción: `main`; salida: `public/`.
- Se habilitó temporalmente el deployment de producción desde GitHub y se mantuvieron los previews desactivados. Este checkpoint inicia la publicación de `main`; el identificador y resultado del deployment se agregarán cuando Cloudflare confirme su finalización.
- Después de confirmar el deployment de producción, el auto-deploy se volverá a desactivar para mantener futuras publicaciones bajo control.

### Respaldo cifrado — advertencia operativa
- El propietario indicó que `BACKUP_ENCRYPTION_KEY` ya estaba configurada. Sin embargo, la última consulta de solo lectura a la lista de secretos del Worker `perfumeria-jb-stage` no devolvió un secreto con ese nombre; solo aparecieron los secretos de autenticación y conexión.
- No se leyó, generó, sobrescribió ni eliminó ningún secreto. No se debe crear una clave nueva ni reemplazar la indicada por el propietario a ciegas.
- El catálogo, la tienda y las demás funciones no dependen de esa clave. Las operaciones de snapshot/restauración cifradas permanecen fail-closed hasta que la clave existente esté enlazada al Worker de producción correcto. Confirmar el binding antes de ejecutar el primer respaldo.

### Guardrails y estado
- No se escribieron datos comerciales de prueba en Neon; no se modificaron fotografías ni objetos R2.
- No se modificó el contenido de `main` más allá de los merges y este checkpoint documental.
- Los Bloques 10–14 están integrados y certificados; las migraciones requeridas están aplicadas; el Worker nuevo está desplegado y validado.
- **Cierre de Pages pendiente de confirmación de Cloudflare.** No declarar la tienda completamente publicada hasta verificar el deployment de producción y volver a apagar los disparadores automáticos.

### ACTUALIZACIÓN FINAL — Pages publicado y comprobado — 2026-12-10 01:03 UTC

- Deployment de producción Cloudflare Pages: `9fe5f649-46d7-4989-a567-5b8526b307b7`; URL específica `https://9fe5f649.perfumeria-jb.pages.dev`; estado final **SUCCESS**; commit de origen `aec1d1ab42ad1ad8128829b54854d7fa790dd9c5`.
- Smoke de Pages [48445102499](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48445102499): **SUCCESS** para el dominio de producción `https://perfumeria-jb.pages.dev/` y el deployment específico. Ambos devolvieron HTTP 200, el HTML y los recursos estáticos cargaron, el runtime config apuntó al Worker correcto, `/health` indicó Neon conectado y el catálogo devolvió 4 productos.
- Smoke del Worker [48444742575](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48444742575): **SUCCESS** para ambos orígenes; fichas de producto y controles de sesión verificados.
- La configuración de Pages quedó con `deployments_enabled=false`, `production_deployments_enabled=false` y `preview_deployment_setting=none`. Los próximos cambios requieren publicación explícita.
- **Estado de entrega:** Bloques 10–14 fusionados en `main`; migraciones aplicadas; Worker publicado y validado; Pages publicado y validado. La tienda pública ya sirve esta versión.
- **Única discrepancia pendiente:** la lista de secretos del Worker de producción no incluye `BACKUP_ENCRYPTION_KEY`, aunque el propietario indicó que ya la había configurado. No se modificó ni rotó ningún secreto. Antes de generar/restaurar snapshots cifrados, verificar que la clave existente esté enlazada al Worker exacto `perfumeria-jb-stage`; las rutas de respaldo permanecen fail-closed mientras el binding no exista.

- Smoke adicional de publicación, catálogo y entrega de imagen R2: run [48445645361](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48445645361), **SUCCESS**. El dominio de producción y el deployment específico devolvieron HTTP 200; se descargó una imagen real desde `/media/products/…` con content-type de imagen.
- Limpieza de integración: PR antiguas de los Bloques 3–14 (#231, #232, #234, #236, #237, #239, #240–#251 excepto #252/#253) cerradas como supersedidas por #252; cada una conserva comentario con la razón. Los PR #252 y #253 están fusionados.


## CHECKPOINT — MAISON JB + ficha de producto — certificación integral — 2026-12-10 (UTC)

**Rama:** `feature/maison-jb-rebrand-detail-skeleton`  
**PR:** [#254](https://github.com/JASBH121101/Perfumer-a-JB/pull/254)  
**HEAD evaluado por JB Expert QA:** `29f6909f97ff7323bdb79e17383ea7286ff6e7d0`  
**Run integral:** [48462995736](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48462995736)

### Resultado

- Auditoría independiente de dependencias: **SUCCESS**.
- Job integral JB Expert QA: **SUCCESS**.
- Contratos/migraciones en modo de prueba y validación de bundle/configuración Worker sin deploy: **SUCCESS**.
- Auditoría estática JB Expert QA, Chromium, comparación de rendimiento/accesibilidad y medición GET-only del catálogo real: **SUCCESS**.
- Responsive/accesibilidad del catálogo público y Admin simulado; matriz responsive de ocho módulos Admin: **SUCCESS**.
- Navegación fija Admin, PWA/offline, configuración sintética y recorrido funcional móvil Admin: **SUCCESS**.
- Matriz visual de plantillas/campañas, catálogo/configuraciones/contactos, navegación/historial y flujo comercial WhatsApp/PDF: **SUCCESS**.
- Auditoría visual A4 del catálogo PDF con datos sintéticos y publicación de evidencias: **SUCCESS**.
- Publicación de reportes compactos QA: **SUCCESS**.
- No hubo pasos fallidos. Los pasos genéricos de auditoría responsive/accesibilidad (30) y galería visual completa bajo demanda (34) quedaron **SKIPPED**; son pasos opcionales/duplicados. Las comprobaciones específicas responsive y las evidencias A4/reportes sí finalizaron correctamente.
- Artefactos vigentes del run: `perfumeria-jb-qa-reports` (102,677,688 bytes) y `product-image-pdf-a4-evidence` (14,079,121 bytes).

### Alcance certificado

1. Identidad MAISON JB, slogan y paleta aprobada aplicados al catálogo y documentos PDF.
2. Logotipo maestro SVG entregado por el propietario integrado en portada del catálogo web y portada PDF, conservando proporción y sin recorte.
3. Ficha de producto: skeleton inmediato, limpieza de contenido anterior, cancelación/control de solicitudes concurrentes y estado de error con retorno al catálogo.
4. Pruebas funcionales, responsive, accesibilidad, visuales y comerciales cubiertas por el run indicado.

### Límites y autorización

- La certificación corresponde al HEAD evaluado arriba. Este checkpoint documental se añade después como registro de resultados; no cambia el código funcional evaluado.
- PR #254 quedó **CLOSED / MERGED** el 2026-12-10. `main` contiene el merge commit `fd31c93f4ab19f2f197f4348f09103c8d41deab7`. No se publicó a Pages/Worker.
- No se aplicaron migraciones ni se realizaron escrituras en Neon/R2.
- La revisión del PR identificó 89 commits y 39 archivos modificados; el historial corresponde a los cambios de marca, ficha, caché, pruebas y documentación de esta entrega. No se observaron cambios de módulos comerciales ajenos al alcance.
- No se ejecutó un runner independiente identificado como Playground/Visual Actions; la certificación reportada es JB Expert QA/Chromium en previews aisladas.
- El merge se realizó con autorización explícita. Este checkpoint no autoriza despliegue; no hubo publicación a Pages/Worker.

**Conclusión:** MAISON JB + ficha de producto cuentan con certificación integral automatizada satisfactoria en el HEAD indicado. La entrega está lista para revisión de fusión; el PR continúa sin fusionar.


## CHECKPOINT — POST-MERGE MAISON JB — 2026-12-10 (UTC)

- **PR:** [#254 — MAISON JB branding and product-detail skeleton](https://github.com/JASBH121101/Perfumer-a-JB/pull/254) — **MERGED**.
- **Merge commit en main:** `fd31c93f4ab19f2f197f4348f09103c8d41deab7`.
- **Código funcional certificado antes del merge:** `29f6909f97ff7323bdb79e17383ea7286ff6e7d0`, JB Expert QA run [48462995736](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48462995736) — **SUCCESS**.
- **Re-certificación post-merge:** JB Expert QA run [48464334472](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48464334472), ejecutado sobre el merge commit `fd31c93f4ab19f2f197f4348f09103c8d41deab7` — **SUCCESS**. Los dos jobs finalizaron correctamente: auditoría independiente de dependencias y auditoría estática/visual.
- Contratos/migraciones en modo de prueba, validación Worker sin deploy, auditoría JB Expert QA, comparación Chromium/rendimiento/accesibilidad, medición de tienda pública GET-only, responsive de catálogo y Admin, matriz de ocho módulos, navegación fija, PWA/offline, pruebas funcionales móvil, plantillas/campañas, catálogo/contactos, historial, WhatsApp/PDF y auditoría A4 — **SUCCESS**.
- Ningún paso fallido. La galería visual completa bajo demanda fue el único paso **SKIPPED**.
- Evidencias del run post-merge: `product-image-pdf-a4-evidence` (14,079,121 bytes; artifact ID `16363466597`, disponible hasta 2026-12-17) y `perfumeria-jb-qa-reports` (104,050,753 bytes; artifact ID `16363069224`, disponible hasta 2026-12-11).
- **Build post-merge:** run [48464334531](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48464334531) — **SUCCESS**. El paso **Deploy tested Worker to Cloudflare** quedó **SKIPPED**. No hubo despliegue.
- No se aplicaron migraciones ni se realizaron escrituras en Neon/R2. Los previews y mediciones ejecutados son aislados y de solo lectura donde corresponde.
- No se ejecutó un runner independiente identificado como Playground/Visual Actions; la certificación aquí registrada es JB Expert QA/Playwright/Chromium.
- La publicación de Pages/Worker permanece pendiente de autorización explícita.


## CHECKPOINT — Identidad visual y certificación del Bloque 15 — 2026-12-10 (UTC)

### Identidad visual MAISON JB — verificación de fuente
- Paleta oficial vigente: borgoña `#5A0D1C`, dorado `#D4AF37`, marfil `#F6F2E9` y carbón `#1E1E1E`, según `Manual_de_Identidad_Maison_JB_CORREGIDO.pdf`. No usar la variante histórica con borgoña `#5A0C1B`.
- El catálogo, el color de tema del Admin y la portada PDF usan el borgoña oficial `#5A0D1C`.
- Recurso público del logotipo: `public/assets/maison-jb-logo-principal-borgona.svg`; lienzo `4572 × 3308`, `viewBox="0 0 4572 3308"`.
- El Git blob SHA del SVG en `main` es `1102e5b5e805ced756f1464ed5321d0d1948194e`, idéntico al Git blob SHA calculado desde el archivo transferido `Maison_JB_Logotipo_Borgona_transfer_2026-12-09_210705.svg` (37,511 bytes). El archivo integrado corresponde byte por byte al SVG recibido.
- La descripción del SVG indica que el trazado se reconstruyó desde una referencia visual; no presentarlo como los vectores nativos del archivo de diseño original.
- La identidad visual y el SVG se integraron mediante PR #254, fusionada en `main` con commit `fd31c93f4ab19f2f197f4348f09103c8d41deab7`. La recertificación post-merge quedó SUCCESS en run `48464334472`.

### Bloque 15 — implementación y certificación
- **PR:** [#256 — MAISON JB Block 15: commercial department foundation](https://github.com/JASBH121101/Perfumer-a-JB/pull/256), CLOSED / MERGED.
- **Rama:** `feature/maison-jb-block-15-category-foundation`.
- **HEAD certificado:** `4730864e2b5052105239c3c434acb18afb45f247`.
- La migración `0034`, el dominio de departamentos, la persistencia, la asignación en Admin y la proyección pública están implementados.
- **JB Expert QA:** run [48472621192](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621192) — **SUCCESS**. Los dos jobs finalizaron correctamente: auditoría independiente de dependencias y auditoría estática/visual.
- Pasos obligatorios 1–29 y 31–33: **SUCCESS**, incluidos contratos/migración, Worker dry-run, auditoría estática, comparación Chromium, GET-only, responsive catálogo/Admin, matriz de ocho módulos, navegación fija, PWA/offline, configuración sintética, auditoría funcional móvil Admin, matriz visual de plantillas/campañas, auditoría funcional del catálogo/configuraciones/contactos, navegación/historial, flujo WhatsApp/PDF, auditoría visual A4 y publicación de evidencias/reportes.
- Paso 30 (auditoría responsive/accesibilidad genérica adicional) y paso 34 (galería visual completa bajo demanda): **SKIPPED**; son pasos opcionales, no fallos ni criterios obligatorios duplicados. No hubo pasos fallidos.
- Ejecuciones independientes sobre el mismo HEAD: Product Image Framing run [48472621194](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621194) — **SUCCESS**; Production API smoke test run [48472621212](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48472621212) — **SUCCESS**.
- **Guardrails:** migración `0034` no aplicada a Neon; sin escrituras en Neon/R2; sin cambios de secretos/bindings; sin despliegue de Cloudflare Pages/Worker. PR #256 fusionada mediante squash; ver checkpoint final al inicio del README.
- **Estado:** Bloque 15 implementado y certificado antes del merge. PR #256 fusionada y recertificada post-merge; ver checkpoint final al inicio del README. La publicación a Pages/Worker requiere autorización separada.



## CHECKPOINT — Correcciones del catálogo MAISON JB — 2026-12-10 (UTC)

### Revisión técnica inicial
- Se creó la rama de implementación `fix/maison-jb-catalog-navigation-filters` desde el commit documental `998e72172801222fa11b11804fcd17ca623a5315`; conserva el alcance ya registrado en el PR #263.
- Inspección de `public/assets/store.js`, `src/engines/site-engine.mjs`, `public/assets/catalog-options.js` y estilos de catálogo: la interfaz actual usa `segments` para representar clasificación comercial, mientras que el tipo real de producto se proyecta por separado en `productType`. Esta mezcla de contrato/UI es el punto principal que debe corregirse sin alterar datos comerciales.
- Se abrió la revisión del catálogo JB Collections (`Cat-logo`): su navegación ofrece filtros independientes por familia, audiencia, tipo y marca, con búsqueda y ordenamiento. La implementación MAISON JB debe adaptar esa separación semántica a los filtros aprobados (tipo de producto y clasificación comercial), no copiar literalmente sus categorías de perfumería.
- **Estado de este checkpoint:** revisión de referencia y código en curso; todavía no se declara implementación ni pruebas funcionales completadas.
- **Guardrails vigentes:** sin escrituras en Neon/R2, cambios de datos de productos, secretos/bindings ni despliegues.


### Implementación A — primer corte de filtros independientes
- `site-engine.mjs`: añade facetas públicas `productTypes` basadas en `productType`, filtro `productType` y selección `selectedProductType`; mantiene `segments` como clasificación comercial independiente.
- `postgres-catalog-repository.mjs`: calcula las facetas de tipo desde los productos publicados dentro del ámbito de categoría/departamento y aplica el filtro en la consulta paginada; conserva el filtro de clasificación existente.
- `src/worker/index.mjs`: acepta el parámetro público `productType`.
- `public/assets/shopify-catalog.mjs`: conserva el tipo seleccionado en la URL y en la navegación del historial.
- `public/index.html` y `public/assets/store.js`: incorporan selector separado para tipo de producto y renombran el selector existente como clasificación comercial; se enlazó su interacción.
- Navegación: el selector de departamentos se oculta cuando hay cero o un departamento disponible; la navegación de colecciones vacía ya no genera un botón «Todos» aislado.
- Estilos: ajuste de controles responsive y estado seleccionado borgoña/marfil según identidad MAISON JB.
- Se añadieron pruebas de contrato para facetas independientes y presencia de controles. **Pendiente ejecutar la suite y validar integración/SQL antes de certificar A.**
- No se modificaron datos de productos ni se ejecutaron escrituras en Neon/R2 o despliegues.


### Implementación A — integración de contrato y navegación
- Se completó la propagación del filtro `productType` por `src/application/catalog-application.mjs`, Worker, repositorio PostgreSQL, Site Engine, URL compartible e historial del navegador.
- Los tipos comerciales públicos se agrupan para no exponer subtipos técnicos como filtros independientes: `perfumes` (incluye attars, atomizadores y muestras del fabricante), `body-mist`, `sets` y `decants`. Los grupos se muestran solo cuando existen productos publicados dentro del ámbito activo.
- La clasificación comercial sigue siendo una dimensión independiente (`Inspiraciones`, `Originales`, familias comerciales y otras clasificaciones existentes).
- Se añadieron/ajustaron pruebas en `site-engine.test.mjs`, `public-catalog-query.test.mjs`, `public-storefront-experience.test.mjs` y `shopify-catalog-navigation.test.mjs`.
- **Validación todavía pendiente:** no se dispone de una ejecución de CI asociada al PR #265 mientras permanece en borrador; no se declara suite aprobada ni certificación. La revisión de A continúa hasta ejecutar CI y validar el comportamiento real en Chromium.


### Revisión de implementación — normalización y cobertura
- Se ajustó la normalización de identificadores para que los espacios y guiones se conviertan correctamente en separadores, sin alterar caracteres de texto por una expresión regular escapada.
- La faceta pública agrupa subtipos de fragancia bajo «Perfumes / Fragancias» y los filtra como un conjunto SQL acotado; «Body mist», «Sets» y «Decants» mantienen grupos independientes.
- Se agregó una prueba de integración de consulta para la combinación de tipo de producto + clasificación comercial.
- **Estado:** código y pruebas agregadas; no hay certificación todavía. El PR #265 permanece en borrador y aún no se ha ejecutado CI ni JB Expert QA/Chromium.


### Validación inicial de PR #265 — fallos detectados y corrección
- Primera ejecución real del workflow JB Expert QA: run [48561062847](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48561062847) — **FAILURE** en pruebas de contrato. La auditoría independiente de dependencias finalizó **SUCCESS**.
- Causa 1: cuatro aserciones de pruebas históricas seguían esperando el identificador de caché anterior `store.js?v=20261210-block16-departments-v1`, aunque el HTML usa el nuevo identificador de facetas.
- Causa 2: los fixtures añadidos para tipos/classificación no asignaban `catalogCategoryId` a la categoría activa, por lo que el Site Engine los excluía correctamente de la proyección pública. Se corrigen los fixtures; no se relaja la regla de visibilidad del motor.
- Workflow de Product Image Framing: run [48561062805](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48561062805) — **FAILURE** por las mismas referencias históricas de caché.
- La corrección de estas pruebas está en curso. A y B siguen sin certificación hasta que las suites completas y la auditoría Chromium terminen en SUCCESS.


### Corrección de segunda ejecución QA — alcance A
- Product Image Framing run [48562153180](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48562153180): **SUCCESS**.
- Smoke test API run [48562153610](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48562153610): **SUCCESS**.
- JB Expert QA run [48562153170](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48562153170): aún **FAILURE** en dos pruebas de contrato: una aserción adicional en `final-audit-certification.test.mjs` conservaba el identificador de caché anterior; el fixture de clasificación mezclaba el tipo Body mist/Sets con el campo `classification`, que no pertenece a sus esquemas públicos. Se ajusta el contrato de prueba para comprobar clasificación en perfumes y tipo de producto de forma independiente, respetando las allowlists reales de cada plantilla.
- No se modifica el esquema ni se exponen atributos internos de Body mist/Sets para hacer pasar una prueba. A continúa pendiente de la siguiente ejecución integral.

- Corrección adicional: `tests/final-audit-certification.test.mjs` también esperaba el cache-buster anterior; la aserción quedó alineada con `20261210-maison-jb-facets-v1`. Esta corrección se somete a una nueva ejecución integral antes de cerrar A.


### Ejecución de JB Expert QA — diagnóstico del bloqueo móvil
- Run [48564519130](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48564519130): auditoría de dependencias **SUCCESS**; job integrado de JB Expert QA **FAILURE**.
- La suite de contratos y las auditorías Chromium de catálogo, accesibilidad, responsive, PWA y configuración completaron correctamente. El bloqueo apareció en `scripts/audit-admin-mobile-functional.mjs`: durante la transición del pedido sintético a «En revisión», el formulario de estado fue validado antes de enviar y el campo obligatorio `reason` estaba vacío; no se produjo ninguna petición `PATCH`. El job omitió las fases siguientes de catálogo.
- Corrección de automatización en commit `388fcff4d61108cfd1e5d49397e2d541247e8895`: se espera a que termine la carga de datos del detalle (`networkidle`) y se verifica que el motivo siga presente y válido en el formulario dinámico antes del submit. No se cambia la validación funcional, la API, datos ni servicios productivos.
- **Estado:** corrección sometida a nueva ejecución; A no está certificada y B continúa detenida.


### Checkpoint A — certificación funcional aprobada en la rama
- Revisión certificada: commit de código `27a6245ea83eb6f9e862dafc89748b8466e5ee8f` (rama `fix/maison-jb-catalog-navigation-filters`).
- JB Expert QA run [48566818438](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48566818438): **SUCCESS** en los dos jobs. Pasaron los contratos/migraciones, validación del Worker, análisis de JB Expert QA, comparación de rendimiento/accesibilidad con Chromium, auditorías responsive del storefront y Admin, matriz de ocho módulos, navegación fija y PWA.
- La auditoría móvil del Admin pasó con **69/69 checks y 0 fallos**; confirmó el envío autenticado de la transición de estado del pedido. La auditoría del Admin simulado registró **11/11 checks**; la auditoría de configuración/contactos, **21 checks y 0 fallos**.
- Pasaron además la matriz visual de plantillas, la auditoría funcional del catálogo/configuraciones/contactos, la navegación e historial del catálogo público, el flujo comercial de pedido WhatsApp/PDF y la auditoría visual A4 del PDF.
- Product Image Framing y pruebas unitarias PDF run [48566818458](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48566818458): **SUCCESS**. Smoke test de API/CORS/Access run [48566818562](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48566818562): **SUCCESS**.
- Se publicaron los artefactos `perfumeria-jb-qa-reports` y `product-image-pdf-a4-evidence` en la ejecución JB Expert QA.
- La causa del bloqueo móvil anterior era una carrera de la automatización al interactuar con el formulario dinámico; la corrección espera la estabilización del detalle y valida el motivo antes de enviar. La nueva ejecución confirma que el flujo sí completó.
- **Estado A: IMPLEMENTACIÓN Y QA APROBADOS EN LA RAMA.** El PR #265 sigue abierto/en borrador. No se ha fusionado ni desplegado; no hubo escrituras en Neon/R2 ni cambios de datos de productos. B queda sin certificación independiente y continúa pausado hasta la siguiente instrucción.


### Checkpoint B — sistema visual MAISON JB certificado
- `public/index.html`, `public/assets/store.js` y `public/assets/catalog-visual-polish.css` actualizan los filtros del catálogo: tipos de producto y clasificación comercial se presentan como grupos de chips independientes, con navegación de colecciones reservada a colecciones curadas. La categoría y disponibilidad permanecen en sus selectores; ya no se repiten categorías/clasificaciones en otra navegación.
- Estado visual seleccionado: borgoña `#5A0D1C` con texto marfil `#F6F2E9`. Estado no seleccionado: superficie clara `#fffdf8`, borde borgoña y texto carbón `#1E1E1E`. Los controles conservan foco visible, objetivos táctiles de al menos 44 px, separación y ajuste responsive.
- Matriz responsive Chromium del catálogo: 360, 390, 768, 1024 y 1440 px. Sin overflow horizontal; chips seleccionados con contraste correcto y dimensiones táctiles. Se verificaron catálogo público, Admin simulado y ocho módulos Admin.
- El buscador fija una superficie clara y placeholder `#665b58` con opacidad completa. La matriz de plantillas/campañas reportó `searchPlaceholderContrastCases: 0`, contraste mínimo `6.45:1`, `horizontalOverflowCases: 0`, `clippedCampaignTitleCases: 0` y `mobileFilterLayoutGapCases: 0`; `issueCounts` quedó vacío.
- JB Expert QA run [48574958488](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48574958488): **SUCCESS** en ambos jobs. Pasaron contratos/migraciones, auditoría del motor, comparación de rendimiento/accesibilidad con Chromium, auditorías responsive del catálogo/Admin, matriz visual de plantillas/campañas, navegación fija y PWA, auditoría móvil del Admin, configuración/contactos, catálogo, navegación/historial, flujo comercial WhatsApp/PDF y auditoría visual A4.
- Resultados medidos: auditoría del Admin simulado `11/11` checks; auditoría funcional móvil Admin `69/69` checks con cero fallos; auditoría de configuración/contactos `21/21` checks con cero fallos.
- Product Image Framing y pruebas unitarias PDF run [48574958407](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48574958407): **SUCCESS**. Smoke test API/CORS/Access run [48574958428](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48574958428): **SUCCESS**.
- **Estado B: IMPLEMENTACIÓN Y QA APROBADOS EN LA RAMA.** PR #265 sigue abierto y en borrador. No se ha fusionado ni desplegado; no se modificaron datos de productos ni se ejecutaron escrituras en Neon/R2/producción. Las operaciones mutables de las auditorías se ejecutaron únicamente contra la preview sintética aislada; la medición de la tienda publicada fue solo GET.


### Checkpoint C — certificación integral pre-merge
- **Cobertura funcional de facetas:** `tests/site-engine.test.mjs` valida catálogo con solo Inspiraciones, con Inspiraciones + Originales, y con varios tipos publicados simultáneamente (Perfumes/Fragancias, Body mist y Sets). Comprueba la independencia entre tipo y clasificación, el filtro combinado (Perfumes + Originales), y que una opción obsoleta/ya vacía no permanezca seleccionada.
- **Publicación/despublicación:** el caso `public facets and departments track only currently published products across publish/unpublish changes` valida que un Decant en borrador no se exponga; al despublicar perfumes desaparecen sus facetas, clasificación, categoría y departamento, y al republicar un original vuelven únicamente las opciones correspondientes. Los contadores y el total del catálogo se comprueban en cada transición.
- **Consulta PostgreSQL:** `tests/public-catalog-query.test.mjs` comprueba las facetas públicas, estado seleccionado y la combinación de tipo + clasificación en la consulta del catálogo. No se ejecutó ninguna escritura ni migración sobre Neon.
- **Interfaz/Chromium:** `scripts/audit-catalog-product-navigation.mjs` valida departamentos con múltiples opciones, ocultamiento y limpieza cuando queda uno, y reaparición al volver a dos. La matriz Chromium cubre 360, 390, 768, 1024 y 1440 px, chips táctiles, contraste seleccionado borgoña/marfil, ausencia de overflow y navegación/historial. Las auditorías responsive/accesibilidad del catálogo, Admin y plantillas/campañas también finalizaron correctamente.
- **JB Expert QA:** run [48576752548](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48576752548) — **SUCCESS** en ambos jobs; incluye contratos, Worker, Chromium, responsive, accesibilidad, catálogo, Admin, PWA y PDF A4. La matriz visual reportó `horizontalOverflowCases: 0`, `clippedCampaignTitleCases: 0`, `contrastFailureCases: 0`, `mobileFilterLayoutGapCases: 0`, `searchPlaceholderContrastCases: 0`, contraste mínimo del placeholder `6.45:1` y `issueCounts: {}`.
- **Pruebas PDF/imagen:** run [48576752575](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48576752575) — **SUCCESS**. **Smoke test API/CORS/Access:** run [48576752718](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48576752718) — **SUCCESS**.
- **Resultado C:** cobertura funcional de escenarios y certificación automática integral aprobadas en la rama. La prueba de escenarios de inventario se ejecuta con fixtures sintéticos del Site Engine/consulta; la validación visual de Chromium se ejecuta en preview local aislada. No se afirma que los cuatro escenarios de inventario se hayan recorrido manualmente en la web productiva.
- **Guardrails:** PR #265 permanece abierto/en borrador; sin merge, publicación Pages/Worker, escrituras en Neon/R2, cambios de inventario, secretos o bindings. La certificación post-merge queda pendiente hasta que el propietario autorice la fusión.


## REVALIDACIÓN FINAL — PR #265 — 2026-12-10 (UTC)

- **Commit de código validado:** `9591eec00dbc690bc0f27fd9a96d72d6b8f92dbb`. La actualización presente de este README es documental; no cambia los archivos funcionales sometidos a prueba.
- **JB Expert QA:** [run 48581540426](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48581540426) — **SUCCESS**, ambos jobs completados: auditoría independiente de dependencias y auditoría estática/visual.
- **Detección y ejecución de Chromium:** paso 12 (resolución/verificación del ejecutable Chromium de Playwright) — **SUCCESS**; paso 14 (comparación de rendimiento y accesibilidad con Chromium) — **SUCCESS**; pasos 18 y 27 (auditoría responsive/accesibilidad y navegación/historial del catálogo) — **SUCCESS**. La suite automatizada usa Chromium administrado por Playwright, no depende del navegador instalado en el PC del usuario.
- **Catálogo en escritorio:** la matriz específica de navegación/historial recorrió 360, 390, 768, 1024 y 1440 px. El paso 27 finalizó **SUCCESS**, cubriendo expresamente los anchos desktop de 1024 y 1440 px.
- **Resto de la certificación:** paso 19 Admin simulado, 20 matriz responsive de ocho módulos, 21 navegación fija, 22 PWA/offline, 23 configuración sintética, 24 funcional móvil Admin, 25 matriz visual de plantillas/campañas (240 combinaciones), 26 catálogo/configuraciones/contactos, 28 flujo comercial WhatsApp/PDF y 31 auditoría PDF A4 — todos **SUCCESS**.
- **Pasos opcionales:** paso 30 auditoría genérica adicional y paso 34 galería visual completa bajo demanda — **SKIPPED** por condición de ejecución; no son fallos ni criterios obligatorios para este PR.
- **Workflows independientes sobre el mismo commit:** Product Image Framing [run 48581540492](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48581540492) — **SUCCESS**; Production API smoke test CORS/Access [run 48581540251](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48581540251) — **SUCCESS**.
- **Artefactos publicados:** `perfumeria-jb-qa-reports` (artefacto 16422831961; vence 2026-12-11 15:39 UTC) y `product-image-pdf-a4-evidence` (artefacto 16422712074; vence 2026-12-17 15:39 UTC).
- **Diagnóstico Chromium:** no se reproduce un fallo de detección en CI. El ejecutable Chromium de Playwright fue verificado y lanzado, y el catálogo pasó las auditorías Chromium responsive y de navegación, incluida la matriz PC. No se requiere un cambio adicional de detección del navegador para cerrar este checkpoint.
- **Estado del PR:** #265 sigue OPEN / DRAFT y mergeable; no está fusionado. No se desplegó Pages/Worker, ni se escribieron datos en Neon/R2, ni se alteraron inventario, secretos o bindings. La certificación post-merge y publicación permanecen pendientes.

## CHECKPOINT — CACHÉ, HERO Y CERTIFICACIÓN VISUAL MAISON JB — 2026-12-10 (UTC)

- **PR:** [#268](https://github.com/JASBH121101/Perfumer-a-JB/pull/268), rama `fix/maison-jb-cache-qa-geometry-20261210`, base `main`.
- **Commit funcional certificado:** `f5b7cf59d2b1849766e6b2cadcb083c5ecc35793`.
- **Caché:** el catálogo público y el Admin cambian el identificador de `styles.css` a `?v=20261210-maison-jb-cache-fix-v3`. La causa raíz era que `/assets/*` admite caché de 24 horas y `stale-while-revalidate` de 7 días; al cambiar CSS sin cambiar la URL, el navegador podía conservar estilos anteriores. `runtime-config.js` continúa con `no-store`.
- **Activos locales:** revisión estática de referencias HTML/CSS/ESM en catálogo y Admin: no se encontraron archivos locales faltantes. La ruta `../` es la navegación esperada desde Admin hacia la raíz pública.
- **Brecha QA cerrada:** el workflow ahora ejecuta en eventos `pull_request` la matriz general JB Expert QA con Chromium sobre la preview local sintética `127.0.0.1:8787`, temas claro/oscuro y capturas. Se añadió antes de cerrar la preview y utiliza `--allow-private-network` solo para ese host local. No audita ni escribe en producción.
- **JB Expert QA:** [run 48641677660](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48641677660) — **SUCCESS**; auditoría de dependencias 9/9 pasos y job estático/visual 39/39 pasos. La matriz general nueva (paso 30) terminó **SUCCESS**; el paso 32 de auditoría adicional contra URL pública quedó **SKIPPED** por su condición de ejecución (dispatch con URL o push a `main`), no por fallo.
- **Pruebas de contrato:** `977/977` aprobadas, cero fallos. Worker dry-run y auditoría estática del proyecto finalizaron correctamente.
- **Chromium / responsive / accesibilidad:** comparación de rendimiento/accesibilidad, medición pública GET-only, catálogo público, Admin simulado, matriz responsive de ocho módulos, navegación fija, PWA/offline, configuración de tienda, funcionalidad móvil Admin y matriz general JB Expert QA: **SUCCESS**. El hero MAISON JB aprobó los cinco viewports auditados.
- **Matriz de plantillas/campañas:** sin overflow horizontal, títulos recortados, solapes del asesor, fallos de contraste, brechas de filtros móviles, problemas de contraste del buscador, alturas inconsistentes, errores runtime ni solicitudes externas. `issueCounts: {}`; contraste mínimo del placeholder `6.45:1`.
- **Auditorías funcionales:** Admin configuración `11/11`; Admin móvil `69/69`; catálogo/configuraciones/contactos `21/21`; navegación de catálogo `37/37`; flujo comercial WhatsApp/PDF `51/51`. Auditoría visual A4 del PDF: **SUCCESS**.
- **Workflows independientes sobre el mismo commit:** Product Image Framing [run 48641677661](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48641677661) — **SUCCESS**; Production API smoke test CORS/Access [run 48641677764](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48641677764) — **SUCCESS**.
- **Evidencias:** [reportes QA](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48641677660/artifacts/16454238284) (artefacto 16454238284; vence 2026-12-11 20:43 UTC) y [evidencia PDF A4](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48641677660/artifacts/16453504202) (artefacto 16453504202; vence 2026-12-17 20:43 UTC).
- **Guardrails:** las escrituras funcionales se ejecutaron solo contra el servidor sintético local/en memoria; la medición de la tienda publicada fue GET-only y confirmó `noApiWriteRequests: true`. Sin escrituras Neon/R2, migraciones, cambios de secretos/bindings ni despliegues Pages/Worker.
- **Estado:** certificación pre-merge aprobada en la rama. PR #268 permanece abierto y sin fusionar. La corrección de caché/hero no está aplicada en producción hasta autorizar e integrar el PR; la certificación post-merge queda pendiente.


## AJUSTE ADICIONAL — PORTADA MAISON JB EN PC — 2026-12-10 (UTC)

- Se continúa el trabajo dentro del PR #268 y su rama `fix/maison-jb-cache-qa-geometry-20261210`; no se fusiona ni se despliega.
- Causa visual abordada: el hero heredaba la proporción del SVG a todo el ancho de escritorio y el logotipo podía crecer hasta 1100 px, haciendo que la portada se percibiera demasiado grande.
- Ajuste CSS: en escritorio el hero queda centrado con altura fluida `clamp(360px, 42vw, 620px)`; el lockup SVG se limita a 820 px de ancho y al alto disponible, manteniendo `object-fit: contain` y sus proporciones originales. En móvil se conserva el comportamiento fluido previo.
- Se amplían las pruebas de contrato y la auditoría Chromium para comprobar el límite de altura del hero y ancho del logotipo, además del centrado geométrico ya existente.
- **Estado:** implementación añadida; certificación Chromium/CI de esta revisión pendiente. No afirmar reparación certificada hasta que el workflow finalice correctamente.
- **Guardrails:** sin cambios en `main`, producción, Neon, R2, inventario, secretos, bindings ni despliegues.


### Revalidación del ajuste de tamaño PC — 2026-12-10 (UTC)
- La primera ejecución de CI sobre la geometría compacta detectó una aserción contractual obsoleta en `tests/catalog-pdf.test.mjs`: todavía exigía `aspect-ratio:4572/3308` para el contenedor, aunque esa proporción ahora se conserva únicamente en el SVG maestro. No fue un fallo del SVG ni de su carga.
- Se alineó el contrato para exigir la altura desktop `clamp(360px,42vw,620px)`, el ancho máximo visual `min(100%,820px)` y `object-fit:contain`. Se preservan las verificaciones del `viewBox`, dimensiones nativas, paleta y ausencia de deformación del SVG.
- Ejecución previa: JB Expert QA [48645207664] y Product Image Framing [48645207710] fallaron únicamente por esta aserción antigua; smoke test API/CORS/Access [48645207589] pasó.
- Corrección de la aserción añadida en commit `eeabad9347be9608edd19ded2c15f621f7340e73`. **La certificación de esta revisión corregida está pendiente de la nueva ejecución de CI/Chromium.**

- Segunda pasada focal: la suite Product Image Framing confirmó que el contrato móvil buscaba `aspect-ratio:auto` como primera propiedad de la regla `@media`. La regla móvil sí conservaba esa propiedad, pero ahora antecede `width`/`height`; se hizo flexible el matcher sin quitar la verificación. Corrección en commit `3a0eedda01b0141dc6a45b75aa2b3e10d8c71440`.
- Las nuevas ejecuciones del último commit deben completar JB Expert QA, Chromium, Product Image Framing y smoke test antes de considerar el PR mergeable funcionalmente.


## CHECKPOINT — REFACTORIZACIÓN DE COMPRAS Y PROVEEDORES — 2026-12-11 (UTC)

- Se extraen las operaciones de proveedores, órdenes de compra, recepción y abonos desde `catalog-application.mjs` a `catalog-application-procurement.mjs`.
- `createCatalogApplication` conserva su contrato público mediante composición e inyección explícita de dependencias.
- La prueba de compras/proveedores conserva las actualizaciones recientes de `main` e inspecciona también el módulo extraído.
- Rama reconstruida sobre `main` `1b77744932144745c2738c14bdea12ca3b82c230`. Sin cambios a esquema, datos Neon, Worker, Pages, R2, secretos ni bindings.
- Certificación completa de esta versión reconstruida pendiente; no fusionar ni publicar hasta que todos los checks estén verdes.


## CHECKPOINT — CONFIRMACIÓN DE REVISIÓN EN PRODUCTOS Y ABONOS — 2026-12-11 (UTC)

- El guardado de producto solicita confirmación de revisión antes de subir fotografías a R2 o escribir el producto; cancelar no crea escrituras ni subidas.
- El registro de abonos de crédito presenta cuenta, saldo, fecha, importes, monedas y formas de pago antes del POST; incluye protección frente a envíos repetidos.
- Se reutiliza el diálogo de revisión Admin existente y se agregan pruebas de contrato para orden de confirmación, cancelación y prevención de duplicados.
- Se actualiza la versión del módulo Admin y la caché PWA a v83 para evitar servir código anterior.
- Sin cambios de esquema/migraciones, lógica contable, cálculos de saldo, Worker API, Neon o datos de producción. Certificación integral pendiente; no desplegar antes de aprobación.


## CHECKPOINT — BLOQUE 5: CERTIFICACIÓN INTEGRAL Y CIERRE DEL ADMIN — 2026-12-11 (UTC)

**Estado de auditoría base:** aprobada sobre `main` en el commit `078784b55b5654d2829723ead89fcf3a0b509766`; la validación de este checkpoint añade una prueba integradora y vuelve a ejecutar JB Expert QA antes de fusionar.

- Se conserva la navegación y los paneles de los ocho módulos: Inicio, Ventas, Pedidos, Inventario, Créditos, Gastos, PDF y Configuración.
- Se verifica expresamente que las ventas registradas desde Admin y los pedidos enviados desde el catálogo público continúan en módulos y flujos separados.
- Se comprueba la presencia de búsqueda/filtros de inventario, alertas de stock, historial de movimientos y rotación.
- Se valida que los recursos responsive del Admin se cargan y que el Service Worker conserva la generación de caché `perfumeria-jb-admin-shell-v83`.
- Se agrega `tests/admin-final-certification.test.mjs` como contrato integrador de los bloques 3, 4 y 5. La prueba no realiza escrituras ni usa datos reales.
- **JB Expert QA base:** [run 48863503426](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/48863503426) sobre `078784b55b5654d2829723ead89fcf3a0b509766`: los dos jobs finalizaron **SUCCESS**; contratos/migraciones, bundle Worker dry-run, Chromium, accesibilidad, responsive, navegación, PWA, configuración sintética, auditoría funcional móvil Admin, catálogo y PDF finalizaron correctamente. Los dos pasos omitidos quedaron **SKIPPED por condición**, no por fallo.
- **Producción Pages base:** deployment `6be42307-b5b3-4590-a154-f0969f408c8a`, commit `078784b55b5654d2829723ead89fcf3a0b509766`, etapa final **SUCCESS**.
- **Guardrails:** sin cambios de lógica comercial, esquema o migraciones; sin escrituras Neon/R2, cambios de secretos/bindings, ajustes de cuotas ni despliegues manuales. El merge certificado a `main` activa el despliegue automático habitual de Pages.


---

## CHECKPOINT — VALOR ACTUAL DEL INVENTARIO — 2026-12-12 (UTC)

**Estado:** COMPLETADO. PR #289 fusionado en `main`; producción desplegada correctamente en Cloudflare Pages (deployment `90984e25-4bd8-4d3f-94fb-ac293b81a2f4`). Certificación JB Expert QA previa a la fusión aprobada (run `48904756466`; 1046 pruebas unitarias/contrato, auditoría visual y funcional, PWA y mobile QA).

- Se reutiliza el cálculo existente de costo de adquisición × unidades físicas disponibles; no se introduce una segunda fuente de valoración.
- El KPI se denomina **Valor actual del inventario** y mantiene NIO y USD separados.
- El resumen conserva una presentación en cero para ambas monedas cuando no hay existencias positivas.
- Los productos con stock y costo de adquisición no registrado se identifican por nombre y unidades; no se incluyen como valor adquirido.
- El indicador queda protegido por `canReadFinancialData` y `data-financial-only`, al tratarse de información financiera.
- El gráfico por tipo adopta el nombre **Valor actual por tipo**.
- El Service Worker refresca los módulos Admin y métricas modificados durante la instalación del shell.
- Las pruebas unitarias y la auditoría móvil se amplían para cubrir inventario cero y costos pendientes.
- Guardrails: sin cambios en datos, Neon, inventario histórico, ventas, compras ni movimientos financieros.

---

## CHECKPOINT — CUENTAS PENDIENTES DE PROVEEDORES — 2026-12-12 (UTC)

**Estado:** Implementación y certificación automatizada completadas en PR #290. El estado de fusión y publicación se registra en el historial del PR y en Cloudflare Pages/Workers.

- Se agrega una entrada visible **Cuentas pendientes** al menú de Proveedores y compras.
- La vista reutiliza el historial y el diálogo de abonos; no duplica formularios ni registros.
- El listado pendiente se filtra en PostgreSQL mediante `balance_minor > 0` y prioriza la fecha de vencimiento.
- El historial completo y el resumen por moneda se conservan; NIO y USD no se mezclan.
- La navegación ofrece un acceso directo a cuentas pendientes y cambia el encabezado/contexto de la vista.
- Los botones de acción se denominan **Registrar abono** y **Ver pagos**; las compras liquidadas se identifican claramente.
- Los flujos de pago y recepción localizan la compra directamente por ID, sin depender de que esté entre las últimas 200 compras.
- El registro de abonos sigue utilizando `purchase_order_payments` y su integración financiera existente; no se crea un movimiento duplicado.
- La PWA refresca los módulos de navegación y compras modificados.

- **Certificación JB Expert QA:** run `48983865631` aprobado; 1053 pruebas ejecutadas, 1053 aprobadas y 0 fallidas.
- **Auditoría funcional de compras:** 24 comprobaciones aprobadas y 0 fallidas sobre datos sintéticos; navegación de cuentas pendientes, abonos, liquidación e historial verificados.
- **Regresión de compras antiguas:** recepción y registro de abonos vuelven a consultar la compra por ID después de la actualización; se añadieron dos pruebas específicas.
- **API smoke test:** run `48983865664` aprobado. **Product Image Framing:** run `48983865707` aprobado.
- Las auditorías usaron una vista previa aislada y sesiones/datos sintéticos; no generaron escrituras en Neon de producción.
- Guardrails: sin cambios en datos de producción, compras históricas, abonos, inventario, ventas ni Neon.

### Estado de ampliación — fotografías históricas (2026-12-13)

- La base de la Fase 2 sí quedó fusionada y desplegada en producción mediante PR [#304](https://github.com/JASBH121101/Perfumer-a-JB/pull/304), merge SHA `99a6bf32d4a2c01a1e81fcb9c99c872dbca63829`. Este estado no implica que las fotografías históricas ya estén recortadas.
- Rama de ampliación: `feature/maison-jb-existing-photo-review-20261213`.
- El editor de productos incorpora una acción por imagen guardada: «Preparar recorte». La vista previa se genera localmente en el navegador, compara original y propuesta y permite aprobar o rechazar antes del guardado.
- Una propuesta no se escribe en R2 al generarse ni al rechazarse. Tras la confirmación final del producto, el Admin envía únicamente el WebP transparente aprobado a una ruta autenticada del Worker; el Worker lo guarda como derivado del mismo ID de foto y nunca reemplaza la imagen principal.
- Si se cancela el editor después de cargar la variante pero antes de guardar el producto, el Admin elimina exclusivamente ese derivado temporal; la fotografía original permanece intacta.
- El service worker precarga `product-image-background-removal.js` y la URL del Admin agrega el parámetro `saved-photo-review=20261213-v1` para invalidar la copia anterior.
- Pruebas agregadas/actualizadas: `tests/worker-photo-upload.test.mjs` y `tests/admin-existing-image-background-review.test.mjs`.
- Restricción: el algoritmo sigue siendo heurístico (fondo claro y uniforme conectado al borde), no segmentación IA. Si la imagen no resulta elegible, se conserva la original. La fotografía original de Born in Roma adjuntada por el usuario pasó la prueba local y la vista previa conserva tapa, logotipo, cuerpo negro y degradado borgoña; sigue pendiente cotejar la fotografía exacta desde R2/Admin autenticado para confirmar que es la misma.
- No se ejecutó procesamiento en lote, no se tocaron precios, existencias, pedidos, Neon ni datos financieros. La escritura R2 solo se activa después de aprobar y confirmar el guardado del producto.
- Estado de la ampliación en este checkpoint: implementada en rama; pruebas automatizadas y certificación post-merge pendientes. No está desplegada.



### Validación de fotos históricas — PR #306 (2026-12-13)

- JB Expert QA [run 49046167225](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49046167225): SUCCESS; los dos jobs completaron 9/9 y 37/37 pasos, sin fallos.
- Product Image Framing [run 49046167243](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49046167243): SUCCESS.
- Production API smoke test [run 49046167212](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49046167212): SUCCESS.
- Revisión de la fotografía original Born in Roma adjuntada por el usuario (no captura): formato detectado WebP, 1152×1536 px. La evaluación local con la configuración del procesador (reescala de análisis 900×1200) obtuvo perímetro uniforme 100%, desviación estándar RGB 0.44 y cobertura de fondo conectada 53.8%; la propuesta transparente conserva la silueta negra, tapa dorada, logotipo y degradado borgoña. Se generaron una vista comparativa y un PNG transparente de revisión, sin almacenarlos en R2 ni reemplazar el original.
- Esta prueba usa el archivo original compartido en el chat, pero no demuestra por sí sola que sus bytes sean idénticos al objeto actualmente guardado en R2. Tras desplegar el flujo, se debe abrir la imagen desde el Admin autenticado y confirmar el recorte sobre la fotografía recuperada del catálogo. No se hicieron escrituras en R2/Neon durante esta prueba.
- Corrección de caché: se eliminó el parámetro `saved-photo-review=20261213-v1` duplicado del script Admin.
- PR #306 permanece abierto y en borrador; no fusionado ni desplegado. No pasar a listo para revisión hasta validar el original de Born in Roma servido desde el catálogo/Admin.

- Artefactos de revisión de la foto adjunta: `born-in-roma-real-cutout-preview-v2.jpg` (comparación original/escenario Dark Luxury) y `born-in-roma-transparent-review.png` (propuesta transparente local). Son evidencias visuales de prueba, no archivos guardados en R2.


---

## CHECKPOINT — FASE 2 Y ESCENARIOS FOTOGRÁFICOS MAISON JB — 2026-12-13 (UTC)

**Estado actual verificado:** implementación de Hero/carrusel y tratamiento fotográfico fusionada en `main`; el generador de escenarios con superficies de apoyo también está incluido en el HEAD actual y su despliegue de Cloudflare Pages terminó SUCCESS.

### Historial de integración confirmado

- **PR #304 — Hero, carrusel y tratamiento de fotografías:** fusionada en `99a6bf32d4a2c01a1e81fcb9c99c872dbca63829`; Cloudflare Pages deployment `918747f2` SUCCESS.
- **PR #306 — revisión de fotografías históricas:** fusionada el 2026-12-13; merge commit `81d870d48d27d3a096d794247c9953b4af14acea`. El Admin permite «Preparar recorte» por fotografía guardada, comparar original/propuesta y persistir solo la variante aprobada, sin reemplazar el original. Los checks asociados y Cloudflare Pages terminaron SUCCESS.
- **PR #308 — selector de fondos de estudio:** fusionada el 2026-12-13; merge commit `4d146c9a7e2d704fedc22c22d22b1a4088c94a09`.
- **Composición escénica mejorada:** commit actual de `main` `66f52f4b264a704b8a551ce69cbbfce0abff5fa9` (árbol `ce9488460ebe568cbb9a3fac15e31d73811747ea`). Cloudflare Pages, auditoría independiente de dependencias, auditoría estática/visual opcional, Product Image Framing/PDF y API smoke test finalizaron SUCCESS. Referencias: [JB Expert QA](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49060458271), [API smoke test](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49060458280), [Product Image Framing](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49060458317), [Cloudflare Pages](https://github.com/JASBH121101/Perfumer-a-JB/runs/150910662633).

### Qué hace actualmente el generador de estudio

- Módulo: `public/assets/product-image-studio.js`; la interfaz y orquestación viven en `public/assets/admin-v2.js`.
- El análisis automático toma muestras de los píxeles visibles del frasco aislado y recomienda un acabado. Los cuatro presets disponibles son `burgundy-luxury`, `blue-night`, `champagne-luxury` y `charcoal-gold`.
- La composición Canvas local genera un fondo arquitectónico y un pedestal/superficie de apoyo. Las geometrías implementadas son cilíndrica, escalonada, travertino y hexagonal, asociadas a acabados distintos.
- Se dibujan textura y reflejo de superficie, sombra de contacto debajo del frasco e iluminación ambiental. El frasco aislado se vuelve a dibujar por encima de esos elementos, sin aplicar filtros de color a sus píxeles.
- La salida actual es WebP de 900×1200 px, con calidad 0.91 y límite de 5 MB. La fotografía de origen se limita a 5 MB.
- El flujo mantiene la comparación ORIGINAL / PROPUESTA MAISON JB, la selección manual, regeneración de variaciones y aprobación explícita. Aplicar el escenario crea una fotografía nueva en el flujo normal; el original existente en R2 no se sobrescribe ni se elimina.
- El procesamiento es local en el navegador. No es generación con IA ni utiliza un servicio externo. Para generar la escena necesita un recorte transparente válido o una fotografía que pueda aislarse de forma segura mediante el proceso local existente; si no puede aislar el frasco con seguridad, conserva la fotografía original y detiene la composición.

### Límite y validación manual pendiente

- Los checks automatizados confirman contratos, presets, integración del Admin/PWA, preservación de originales y ejecución del pipeline. No equivalen a una revisión fotográfica humana de cada tipo de envase.
- **Pendiente:** abrir el Admin autenticado, cargar una fotografía real recuperada del catálogo/R2 y confirmar visualmente que el frasco descansa sobre la superficie, que la sombra de contacto se aprecia y que el material/color del pedestal combina con el envase. Probar al menos un frasco claro y uno oscuro; registrar el resultado antes de declarar cerrada la aceptación visual.
- Si el navegador/PWA sigue mostrando una versión anterior, comprobar que haya actualizado el shell del Admin y cargado la versión actual del módulo antes de juzgar el resultado.
- No se hicieron escrituras en Neon ni cambios de datos financieros, inventario o pedidos durante esta auditoría. No se ejecutó procesamiento masivo de fotografías históricas.

### Corrección visual adicional — pedestales y superficie de apoyo (PR en curso, 2026-12-13)

La captura móvil compartida por el usuario mostró que la composición generada seguía leyéndose como un frasco suspendido: el pedestal anterior ocupaba poco alto y sus tonos se confundían con el piso/fondo en los acabados grafito y azul. Se prepara una corrección común para los cuatro acabados, no solo para Borgoña:

- Aumenta el tamaño relativo y la profundidad del pedestal, la elipse superior y el borde de apoyo.
- Define un plano de suelo independiente con transición visible respecto al fondo.
- Refuerza el contraste de materiales para cilindro mármol borgoña, pedestal escalonado azul, bloque macizo de travertino champagne y pedestal hexagonal carbón.
- Refuerza sombra de contacto bajo el frasco y reflejo controlado sobre la superficie.
- Mantiene el frasco centrado y apoya el límite inferior del recorte exactamente sobre la superficie superior.
- Versiona el módulo importado, el Admin y el shell de la PWA para evitar que el dispositivo siga usando el compositor anterior.
- Añade una auditoría de render real en Chromium: genera las cuatro escenas con un frasco sintético claro y uno oscuro, guarda capturas por acabado y valida por píxeles que la superficie se distingue del suelo.

**Estado:** cambios preparados en rama `feature/maison-jb-studio-support-visibility-20261213`; pendientes CI/JB Expert QA y revisión visual del artefacto. No se han realizado operaciones en Neon/R2 ni se ha desplegado a producción. La aprobación final requiere además revisar desde el Admin autenticado las fotografías reales del catálogo.

### Relación con el checkpoint Luxury Hybrid original

Este checkpoint complementa —no reemplaza— el **CHECKPOINT GENERAL — REDISEÑO VISUAL Y EXPERIENCIA DE COMPRA — LUXURY HYBRID del 2026-12-12**. La arquitectura pública y el orden de las ocho fases permanecen vigentes. El Hero es la sección principal de presentación de la tienda; el carrusel es el componente que rota diapositivas/productos dentro de esa zona. Las fases 3–8 no se consideran iniciadas por los cambios del Admin fotográfico.

**Nota de continuidad:** las entradas históricas anteriores que describían PR #306 como abierta/no fusionada reflejan el estado de ese momento y quedan superadas por este checkpoint, que registra el merge real.


### CHECKPOINT — ACABADOS ADAPTATIVOS DE FOTOGRAFÍA — 2026-12-13

**Estado: IMPLEMENTACIÓN EN RAMA · QA AUTOMATIZADA PENDIENTE · SIN MERGE NI DEPLOY.**

- Rama: `feature/maison-jb-adaptive-studio-finishes-20261213`.
- Borgoña Luxury se diferencia de Carbón Premium: mármol negro-vino con vetas borgoña/doradas discretas, fondo vino profundo y luz cálida suave. Su recomendación automática queda reservada a frascos cálidos rojizos o tonos vino; los frascos oscuros neutros permanecen en Carbón Premium.
- Azul Nocturno usa mármol azul noche con vetas minerales plateadas, fondo azul profundo e iluminación fría moderada.
- Champagne Luxury usa mármol champagne beige con vetas minerales claras y dorado tenue, fondo cálido oscuro e iluminación cálida controlada.
- Los tres acabados adaptativos mantienen una composición de estudio minimalista, centrada y con superficie baja; no añaden arcos, paneles ni pedestales voluminosos.
- Carbón Premium conserva sus parámetros, arquitectura, suelo y acabado aprobados. La fotografía original de Born in Roma no se modifica.
- La textura de mármol se compone localmente en Canvas detrás del frasco recortado; el render no aplica filtros a los píxeles del envase ni llama servicios externos. Los originales siguen protegidos por el flujo actual de comparación y aprobación.
- Se actualizan la etiqueta del selector Borgoña y las versiones del módulo/Admin/PWA para evitar caché anterior.
- Se amplían las pruebas unitarias y la auditoría de composiciones a frascos claros, oscuros neutros, azules y borgoña.
- **Pendiente:** ejecutar suite completa, JB Expert QA, Product Image Framing y revisar capturas de los cuatro escenarios. No declarar aceptado visualmente hasta revisar esas evidencias. No se realizaron operaciones en Neon/R2 ni se modificó `main`.


### CHECKPOINT — PLANTILLAS REUTILIZABLES DEL ESTUDIO FOTOGRÁFICO — 2026-12-13

**Estado: IMPLEMENTACIÓN EN RAMA · PENDIENTE QA, REVISIÓN VISUAL, MERGE Y DEPLOY.**

- Rama: `feature/maison-jb-scene-templates-20261213`.
- Se agregan tres escenarios de fondo independientes y sin frascos: Borgoña + mármol claro (nuevo), Borgoña + mármol negro y Azul noche + mármol azul.
- Carbón Premium conserva su renderizador y parámetros originales; Born in Roma mantiene su fotografía sin cambios.
- El frasco recortado se superpone a la plantilla, se adapta automáticamente y apoya su base sobre la superficie. La sombra y el reflejo siguen la posición real del frasco.
- El editor permite ajustar escala (70–120 %), posición horizontal y altura de apoyo; incluye una vista previa cuadrada del catálogo con la misma imagen que se guardará.
- Se reconoce una imagen PNG/WebP que ya tiene transparencia y se evita intentar quitar su fondo otra vez.
- La imagen original se conserva; aprobar el escenario produce una fotografía nueva que sigue el flujo de guardado actual.
- El PWA precarga las tres plantillas para que el editor pueda recuperarlas también en una sesión offline si ya quedaron almacenadas.
- Pendiente: suite completa, JB Expert QA, revisión real en Chromium/móvil con fotos de diferentes proporciones, merge a `main` y despliegue de producción.


## MAISON JB — Studio templates support alignment (2026-12-13)

- The three reusable SVG studio scenes use a tabletop contact baseline at 80.5% of the 900×1200 composition, matching the visible marble edge.
- Bottle scale, horizontal placement, and vertical contact offset remain adjustable in the Admin preview before approval.
- Carbón Premium remains on its original gallery scene; Born in Roma's saved catalog photo is not modified.
- Admin preview shows the composed image in the public catalog's square image frame before saving.

## CHECKPOINT — RECERTIFICACIÓN JB EXPERT QA · DIAGNÓSTICO Y CI — 2026-12-14

- Se inspeccionaron los reportes reales de JB Expert QA de los runs [49185718123](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49185718123) y [49185777758](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49185777758). Ambos pertenecen a HEADs anteriores (`50b723e4...` y `90cceee5...`) y registran 78/100; no representan el código actual.
- Desglose histórico: code-quality 40, security 95, dependencies 100, database 80 y language 100; pesos 30/35/20/10/5. Los 12 hallazgos medios por superar 700 líneas son heredados de `main`, no introducidos por Fase 3. No bajar el umbral ni alterar los pesos.
- El hallazgo de HTML dinámico correspondía al antiguo renderer de tarjetas. En el HEAD actual, `renderProducts` crea nodos DOM, usa `textContent` y `replaceChildren`; `tests/maison-jb-commercial-lines-ui.test.mjs` protege ese comportamiento.
- De cuatro alertas FK, dos eran falsos positivos por `UNIQUE`/`PRIMARY KEY` inline; las dos faltantes reales recibieron índices en `migrations/0042_foreign_key_supporting_indexes.sql`. La migración sigue sin aplicarse a Neon/producción.
- Corrección de cobertura CI: en el workflow `.github/workflows/jb-expert-qa.yml` se añadieron patrones `*.sql`, `**/*.sql`, `migrations/**`, `wrangler*.toml` y `cloudflare*` al filtro `pull_request.paths`. Commit: [18d9af0](https://github.com/JASBH121101/Perfumer-a-JB/commit/18d9af0c806a8b18518f506db69b85f4383ba0b0).
- La suite Node y el dry-run del Worker pasaron en los runs históricos; la auditoría de puntuación terminó con exit code 1 por quedar bajo el mínimo, y por eso los pasos posteriores de Chromium se omitieron en esos runs. Una ejecución visual anterior fue cancelada durante las actualizaciones de la rama.
- **Estado:** sin certificación nueva sobre el HEAD posterior a estas correcciones. Al momento de este checkpoint no aparece un run nuevo asociado al commit 18d9af0. Ejecutar manualmente `workflow_dispatch` con `run_full_qa=true` para obtener la auditoría integral; revisar el reporte y Chromium antes de certificar.
- PR #343 permanece en borrador, sin merge ni deploy. Las migraciones 0041/0042 no se han ejecutado en producción. No tocar Neon, R2 ni el tratamiento fotográfico aprobado.

## CHECKPOINT — FASE 3 · INTEGRACIÓN DEL CATÁLOGO Y ENDURECIMIENTO QA — 2026-12-14

**PR:** [#343 — feat(phase3): establish MAISON JB commercial lines](https://github.com/JASBH121101/Perfumer-a-JB/pull/343)  
**HEAD documentado:** `c897e3b6cae4b9c4f112f1cb9fbc5de785fe8712` al momento de preparar este checkpoint; verificar el HEAD posterior a este commit documental.

### Correcciones funcionales

- La consulta paginada PostgreSQL `getPublicCatalogPage` omitía `p.commercial_line_id` del SELECT final, aunque `groupProductRows` ya lo mapeaba. Se corrigió el SELECT para conservar la línea comercial en el catálogo público y se agregó una prueba de repositorio que valida tanto el dato como la proyección SQL.
- El renderer público `public/assets/store.js` ya no asigna `.innerHTML`: el selector de categorías crea elementos `<option>` mediante `document.createElement`, usa `textContent` y reemplaza opciones con `replaceChildren`; el estado de error limpia la cuadrícula con `replaceChildren`.
- Se añadió una prueba que prohíbe asignaciones `innerHTML` en todo `store.js`, además de proteger la tarjeta y sus chips aromáticos.
- Se versionó la URL del módulo público con `storefront-dom=20261214-v1` y se actualizaron las expectativas de cache-busting de los tests.
- Se agregó una prueba de clasificación manual de perfumes legacy: un producto sin línea puede asignarse explícitamente a `fragancias`, y una edición posterior que omite el selector conserva la asignación. No existe inferencia automática ni backfill.
- `site-engine.mjs` resuelve la definición de línea comercial una sola vez por producto y proyecta únicamente `id`, `name`, `subtitle` y `description` aprobados.

### Motor JB Expert QA

- Se creó la PR independiente [JB Expert QA #315](https://github.com/JASBH121101/JB-Expert-QA/pull/315) para corregir el detector PostgreSQL de FK sin índice: ahora reconoce `PRIMARY KEY` y `UNIQUE` inline como índices btree implícitos de una sola columna.
- La corrección conserva las alertas para claves foráneas realmente no indexadas; el umbral, pesos y penalizaciones del auditor no se modificaron.
- CI del HEAD `3d9d47ea6aeae39d5a49f8f4fd502f983081c7b9`: Core Validation SUCCESS; Block 7 — Auditor False-Positive and Quality Gate SUCCESS; JB Engines Certification SUCCESS; Security QA SUCCESS; Security Guard multi-runtime SUCCESS.
- PR #315 sigue abierta y en borrador, sin merge. Para probar la regla en esta rama de MAISON JB, `.github/workflows/jb-expert-qa.yml` quedó fijado al commit exacto `3d9d47ea6aeae39d5a49f8f4fd502f983081c7b9`, que ya superó la matriz de validación.

### Estado de certificación MAISON JB — actualización 2026-12-14

- **JB Expert QA:** ejecución #4595 / run [49191514025](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49191514025) terminó **SUCCESS** sobre el HEAD de código `2efe69ea208e1a810a5b0611a7889508f2edbdaa`.
- Suite Node completa: **1,185 tests passed, 0 failed, 0 skipped**. Wrangler Worker `dry-run`: SUCCESS. Auditoría de dependencias: SUCCESS.
- Auditoría del proyecto JB Expert QA 0.8.0: **82/100**, mínimo configurado 80; 35 reglas ejecutadas, 0 errores de reglas, 53 hallazgos. Desglose: code-quality 40, security 100, dependencies 100, database 100, language 100. No se bajaron umbrales ni se alteraron los pesos.
- La auditoría de catálogo público pasó en 6/6 viewports (mobile/tablet/desktop, light/dark), sin requests bloqueados. La matriz responsive de Admin, navegación fija, PWA, pruebas móviles funcionales, catálogo, pedido WhatsApp/PDF y PDF A4 terminaron SUCCESS. Admin móvil: 69 checks passed, 0 failed.
- El auditor visual informa un hallazgo de contraste WCAG en el texto de tarjeta heredado `p.product-inspiration`: 3.245:1 frente al mínimo 4.5:1 en el tema claro. No es el encabezado ni el subtítulo de las nuevas secciones comerciales (`commercial-line-section__*)); queda como remediación visual separada. La auditoría de navegador conservó `passed=true`, 6/6 viewports aprobados y 28 hallazgos totales.
- El paso opcional «Medir tienda pública con API real (solo GET)» quedó SKIPPED porque no se proporcionó `target_url`; no afirmar que ese smoke GET se ejecutó. Las comprobaciones browser/funcionales completadas utilizaron previews controladas o el target reportado por sus propios informes.
- **Migración 0041 validada de forma transaccional** en la rama Neon de QA existente `verify-maison-jb-0034-20261210` (`br-blue-grass-bdo4kuw3`), proyecto `perfumeria-jb`, DB `perfumeria_jb`: columna nullable, CHECK e índice creados correctamente dentro de la transacción; los tres IDs aprobados fueron aceptados y un ID no permitido fue rechazado. El test terminó con `ROLLBACK`; verificación posterior: no quedó columna ni índice y las 7 filas permanecieron. La rama principal de Neon fue consultada en solo lectura y sigue sin columna ni índice.
- **Estado de release:** código y CI de Fase 3 certificados en rama. La migración 0041 todavía no está aplicada a Neon principal/producción; aplicar la migración, hacer smoke GET al API con URL configurada y corregir el hallazgo de contraste antes de afirmar que todo el storefront está libre de hallazgos.
- PR #343 permanece abierta y en borrador. Sin merge, deploy, cambios en `main` ni escrituras en R2/Neon principal.


## CHECKPOINT — FASE 3 · FLUJO COMPLETO DE LAS TRES LÍNEAS COMERCIALES — 2026-12-14

- Contrato cerrado: `essences-privees` (ESSENCES PRIVÉES), `maison-jb-signature` (MAISON JB SIGNATURE) y `fragancias` (FRAGANCIAS).
- Recorrido implementado: selector Admin y validación de dominio → escritura/lectura PostgreSQL → proyección de Site Engine → secciones del catálogo → ficha pública individual.
- La ficha individual ahora muestra el nombre de la línea comercial aprobada, sin aceptar IDs arbitrarios y reutilizando el estilo Dark Luxury existente.
- Se amplió `tests/maison-jb-commercial-line-integration.test.mjs` para recorrer las tres líneas desde `prepareAdminProduct` hasta `buildPublicCatalog` y `getPublicProductDetail`, y comprobar que costo de compra y moneda de costo no se exponen.
- `tests/maison-jb-commercial-lines-ui.test.mjs` protege la presentación de la línea en la ficha; las pruebas existentes cubren secciones agrupadas, accesibilidad, render DOM seguro y conservación de productos legacy sin clasificar.
- Las pruebas PostgreSQL ya cubren lectura paginada de `commercial_line_id`, mapeo de productos y escritura parametrizada (incluye MAISON JB SIGNATURE); el contrato de dominio acepta exclusivamente las tres claves aprobadas.
- **Certificación condicionada:** no marcar Fase 3 como certificada hasta que el CI integral de JB Expert QA pase sobre el HEAD final de PR #343 y se verifique la aplicación controlada de la migración `0041_product_commercial_line.sql` en un entorno de base de datos objetivo.
- PR #343 permanece abierta/en borrador, sin merge ni deploy. La migración 0041 no se aplica a Neon/producción desde este bloque; no se modifica `main` ni se realizan escrituras en R2.


## CHECKPOINT — FASE 3 · CERTIFICACIÓN JB EXPERT QA Y VALIDACIÓN DE MIGRACIÓN — 2026-12-14

**HEAD de código validado:** `2efe69ea208e1a810a5b0611a7889508f2edbdaa`  
**Workflow:** [JB Expert QA #4595 — SUCCESS](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49191514025)

### Resultado de CI

- Suite Node: 1,185 passed, 0 failed, 0 skipped.
- Wrangler Worker dry-run: SUCCESS.
- Auditoría de dependencias: SUCCESS.
- JB Expert QA Project Auditor 0.8.0: 82/100 (mínimo 80); 35 reglas ejecutadas, 0 errores, 53 hallazgos. Especialistas: code-quality 40, security 100, dependencies 100, database 100, language 100.
- Chromium catálogo público: 6/6 viewports aprobados; mobile/tablet/desktop en light y dark; 0 viewports fallidos y 0 solicitudes bloqueadas.
- Responsive Admin: ocho módulos comprobados en mobile/tablet/desktop y ambos temas, sin fallos. Admin móvil funcional: 69 checks passed, 0 failed. PWA y catálogo/configuración Admin: SUCCESS.
- Navegación, flujo comercial público, Hero MAISON JB, render de escenarios, PDF A4 y auditoría responsive final: SUCCESS.
- Artefactos de la ejecución: `perfumeria-jb-qa-reports` y `product-image-pdf-a4-evidence` (disponibles desde el run de GitHub Actions).

### Hallazgos que se conservan explícitamente

- Los 12 hallazgos de severidad media del Project Auditor son alertas de tamaño de archivos existentes por encima de 700 líneas. Hay 41 hallazgos informativos adicionales. No se rebajó el umbral para obtener 82/100.
- Browser Auditor informa 28 hallazgos totales y un hallazgo alto de contraste en `p.product-inspiration` (3.245:1, foreground `#8a673d` sobre `#1e1e1e`, tema claro; WCAG AA requiere 4.5:1 para texto normal). Ese selector corresponde al texto de inspiración de la tarjeta, no al encabezado/subtítulo añadido para las líneas comerciales. El reporte general marca 6/6 viewports como aprobados; la corrección de contraste queda como remediación separada.
- La comprobación opcional de API pública con GET real fue SKIPPED por no haberse proporcionado `target_url`; no registrarla como smoke test completado.

### Validación SQL de migración 0041

- Proyecto Neon: `perfumeria-jb`; DB `perfumeria_jb`.
- Rama QA utilizada: `verify-maison-jb-0034-20261210` (`br-blue-grass-bdo4kuw3`), basada en la rama principal.
- En una transacción aislada se creó la columna nullable `products.commercial_line_id`, el CHECK de los tres IDs y `idx_products_commercial_line_public`.
- Se probaron los tres valores válidos y el rechazo de `unauthorized-line`.
- La transacción terminó con `ROLLBACK`. Una lectura posterior confirmó que columna e índice no existen en la rama QA y que continúan las 7 filas originales.
- Una consulta de solo lectura en la rama principal confirmó que no se ha aplicado 0041: columna e índice ausentes, 7 productos existentes.

### Estado

- **Fase 3 de código/CI: certificada en la rama**, incluyendo Admin → dominio → PostgreSQL → Site Engine → secciones públicas → ficha individual para las tres líneas.
- **Release/deploy: pendiente** de aplicar 0041 de manera controlada a la base principal, configurar el smoke GET real y decidir la remediación del contraste heredado.
- PR #343 sigue abierta/en borrador; sin merge, deploy, cambios en `main` ni escrituras en R2/Neon principal.


### 2026-12-14 — reparación QA del botón Guardar móvil

- JB Expert QA #4622 falló únicamente en la auditoría funcional móvil del Admin: la barra Guardar no se mantenía dentro del editor al desplazar los campos.
- Se ancló la barra al borde inferior del panel fijado al visual viewport, manteniendo el safe-area y el scroll independiente.
- No se cambió el comportamiento de guardado ni la API.
- Reparación en `fix/admin-product-save-viewport-qa-20261214`; requiere pruebas dirigidas y certificación integral completa antes de merge/deploy.

---

## CHECKPOINT — PENDIENTE: CLASIFICACIÓN COMERCIAL DE FRAGANCIAS Y RANGOS DE PRECIOS — 2026-12-14

**Estado: SOLICITUD DEFINIDA · NO IMPLEMENTADA · NO CERTIFICADA · NO FUSIONADA · NO DESPLEGADA.**

Este apartado registra exclusivamente lo solicitado por el usuario para el siguiente bloque de trabajo. No representa cambios ya realizados en código.

### Objetivo

Ordenar el catálogo de fragancias en tres familias comerciales independientes para que el cliente pueda navegar por segmentos y MAISON JB pueda posicionar los productos con precios diferenciados.

### 1. Tres secciones independientes en el catálogo público

Crear una sección propia para cada familia:

1. **Árabes**
2. **Diseñadores**
3. **Nicho**

Cada sección debe mostrar tanto perfumes originales como inspiraciones que pertenezcan a esa familia. No se deben mezclar las tres familias en una sola sección genérica de “Inspiraciones”.

La familia comercial describe el segmento o referencia olfativa del producto; no sustituye el tipo de producto. Por tanto, cada ficha debe conservar claramente si el artículo es **Original** o **Inspiración**.

Ejemplos de clasificación acordados:
- Un perfume original de una casa árabe pertenece a **Árabes**.
- Una inspiración basada en un perfume árabe pertenece a **Árabes**, pero su tipo continúa siendo **Inspiración**.
- Una inspiración basada en Creed Aventus se clasifica comercialmente en **Nicho**; no debe presentarse como un Creed original.
- Aplicar el mismo criterio a las familias **Diseñadores** y **Nicho**.

Los productos **Genéricos** no deben forzarse dentro de estas tres familias; conservar su tratamiento separado hasta que exista una decisión comercial específica.

### 2. Clasificación en Administración

En alta y edición de productos, permitir seleccionar la familia comercial correspondiente:
- Para productos **Originales**, seleccionar Árabes, Diseñadores o Nicho.
- Para productos **Inspiración**, seleccionar también Árabes, Diseñadores o Nicho, usando un atributo independiente del campo reservado a originales.
- Mantener los campos de identificación del tipo de producto y de la fragancia de referencia. La familia comercial no debe sobrescribir “Original/Inspiración”, la marca de referencia ni el nombre del perfume inspirado.

No inferir automáticamente la familia a partir del nombre, marca, proveedor o tipo. La clasificación debe ser explícita y editable.

### 3. Configuración de precios por familia

Agregar en Administración una configuración independiente para cada una de las tres familias. Cada configuración debe permitir editar:
- **Precio base** recomendado.
- **Precio mínimo** permitido.
- **Precio máximo** permitido.

Validaciones requeridas:
- Los importes deben ser números válidos y positivos.
- El mínimo no puede superar al máximo.
- El precio base debe quedar dentro del rango mínimo/máximo.
- Mostrar una advertencia clara cuando el precio asignado a un producto quede fuera del rango de su familia.
- Persistir la configuración y recuperarla al volver a abrir Administración.
- Respetar la moneda principal configurada en el sistema.

Los rangos deben ser independientes: la configuración de Nicho no debe alterar Árabes ni Diseñadores, y viceversa.

### 4. Reglas de precios existentes que deben conservarse

Los valores comerciales actuales son referencias iniciales y **no deben cambiarse automáticamente** al incorporar la nueva configuración:

| Escalón | Posicionamiento | Precio actual |
|---|---|---:|
| 1 | Gancho | C$750 |
| 2 | Tendencia | C$800 |
| 3 | Estrella | C$850 |

- Costo unitario de referencia actual: C$550.
- Dúo: descuento de C$100 sobre la suma.
- Trío: descuento de C$200 sobre la suma.

El usuario aprobó que los rangos por familia sean configurables; no aprobó una subida automática ni una modificación masiva de precios existentes. Los precios de los productos actuales deben permanecer intactos.

### 5. Persistencia, compatibilidad y seguridad de datos

- Revisar el modelo de producto, validación de dominio, mapeadores PostgreSQL, repositorio, API administrativa y proyección pública antes de implementar.
- Añadir el atributo independiente que permita clasificar inspiraciones sin reutilizar indebidamente el atributo de familia reservado a originales.
- Persistir los ajustes de precio por familia mediante la configuración existente del catálogo o el mecanismo de configuración adecuado, con validación en servidor.
- Mantener compatibilidad con productos históricos que todavía no tengan familia asignada; no inferir ni modificar sus datos.
- No exponer costos internos, márgenes, proveedores ni configuración administrativa en el catálogo público.
- No ejecutar migraciones ni escrituras sobre datos de producción sin revisión y autorización correspondiente.

### 6. Pruebas y certificación requeridas

Añadir pruebas para:
- Clasificación correcta de originales e inspiraciones en las tres familias.
- Separación entre tipo de producto (Original/Inspiración/Genérico) y familia comercial.
- Conservación de productos históricos sin clasificación.
- Presentación de las tres secciones públicas y ocultación de secciones vacías cuando corresponda.
- Creación, edición, persistencia y lectura de los ajustes de precio por familia.
- Validaciones de importes, límites y precio base.
- Advertencias por precios fuera de rango.
- Ausencia de cambios automáticos en precios existentes.
- No exposición pública de datos internos.

Después de implementar, ejecutar la certificación integral **JB Expert QA sobre el HEAD exacto que incluya estos cambios**, además de las pruebas específicas de catálogo y las comprobaciones visuales/responsive que correspondan. Supervisar todos los jobs; corregir los fallos reales y volver a certificar el código corregido. No reutilizar como aprobación una ejecución de un HEAD anterior.

### 7. Integración y publicación

- Incorporar este bloque al PR consolidado **#348**, siempre que siga abierto y la rama corresponda al trabajo vigente.
- No abrir un PR separado para este alcance si puede integrarse correctamente en el PR #348.
- Actualizar este README con los archivos realmente modificados, commit/HEAD, pruebas ejecutadas y enlaces de las certificaciones.
- Mantener separados los estados: pendiente, implementado en rama, certificado, fusionado y desplegado.
- **No fusionar ni desplegar** hasta que la certificación integral del HEAD final esté aprobada.
- Si algún check falla, no tocar `main` ni producción: corregir el componente fallido y repetir la certificación.
- Solo después de todos los checks aprobados, fusionar y verificar el despliegue de Cloudflare Pages/Worker y el smoke test de producción.

### Estado de este checkpoint

- [ ] Implementación de familias para originales e inspiraciones.
- [ ] Tres secciones públicas independientes.
- [ ] Configuración de precio base/mínimo/máximo por familia.
- [ ] Validaciones y persistencia administrativa.
- [ ] Pruebas unitarias, integración y regresión.
- [ ] Cambios incluidos en PR #348.
- [ ] Certificación integral del HEAD final aprobada.
- [ ] Merge autorizado por condición de QA.
- [ ] Despliegue y smoke test de producción verificados.

**Importante:** al momento de escribir este checkpoint, lo anterior está documentado como trabajo pendiente. No afirmar que se implementó, certificó, fusionó o publicó hasta contar con evidencia verificable.



## CHECKPOINT — MAISON JB: DOS ENVASES Y DOBLE FOTOGRAFÍA — 2026-12-14

**Estado:** IMPLEMENTACIÓN EN RAMA · CERTIFICACIÓN PENDIENTE · PR #351 ABIERTO · SIN MERGE NI DESPLIEGUE.

### Decisión física confirmada
- MAISON JB trabajará con dos modelos reales: `signature-dark` (vidrio negro) y `signature-clear` (vidrio transparente con tapa dorada).
- Los viniles adhesivos ya fueron encargados y se aplicarán directamente al envase. **No se diseñan, imprimen ni superponen etiquetas adicionales.**
- El vinil aplicado forma parte de la identidad física del producto y debe permanecer intacto y visible en las fotografías.

### Alcance implementado en esta rama
- Admin: selector persistente de modelo en `attributes.bottleModel`; no requiere migración SQL porque los atributos ya se guardan en `attributes_json`.
- Admin: cada foto admite rol Principal, Ambiental o Adicional. Solo puede haber una principal y una ambiental; al duplicar un rol, la asignación anterior pasa a Adicional.
- Las imágenes históricas sin rol conservan compatibilidad: primera = principal, segunda = ambiental, resto = adicional.
- El rol se conserva en el objeto de imagen junto a la metadata R2 dentro de `images_json`; no se crean rutas ni almacenamiento paralelos.
- Catálogo público: ordena Principal, Ambiental y Adicional, con miniaturas accesibles que identifican cada fotografía.
- La guía de Admin prohíbe alterar el vinil, tapa, vidrio, líquido, reflejos o forma del frasco; la foto ambiental debe ser una segunda toma contextual del producto real.
- No se exige borrar ni volver a subir fotos existentes. No se modifican datos de producción.

### Archivos modificados
- `public/admin/index.html`, `public/assets/admin-v2.js`, `public/assets/admin-mobile-pwa.css`
- `public/assets/product-detail-page.mjs`, `public/assets/shopify-catalog.css`, `public/assets/store.js`, `public/index.html`, `public/admin/sw.js`
- `tests/product-photo-presentation.test.mjs` y pruebas de caché relacionadas.

### Certificación pendiente
- [ ] Ejecutar pruebas dirigidas de modelo, roles, persistencia y galería pública.
- [ ] Ejecutar `node --test tests/*.test.mjs`.
- [ ] Ejecutar JB Expert QA sobre el HEAD que incluya estos cambios.
- [ ] Revisar Admin y catálogo en móvil, tablet y escritorio.
- [ ] Comprobar visualmente que el vinil físico permanece fiel en ambas fotografías.
- [ ] Registrar SHA y resultados reales de CI.

**Release:** integrar exclusivamente en PR #351. No ejecutar migraciones ni escrituras de producción. No fusionar ni desplegar hasta certificar el HEAD final y recibir aprobación.


## CHECKPOINT — IDENTIDAD CROMÁTICA PREMIUM DE PERFILES AROMÁTICOS — 2026-12-14

**Estado:** IMPLEMENTADO EN PR #351 · CERTIFICACIÓN PENDIENTE · SIN MERGE NI DESPLIEGUE.

### Decisión visual
- Los 14 perfiles aromáticos mantienen el vocabulario aprobado y la regla de selección de 2–4 perfiles.
- Cada perfil recibe identidad cromática propia con tonos profundos, apagados y de baja saturación, coherentes con Dark Luxury.
- El dorado MAISON JB #D4AF37 permanece como acento de marca; no se usa como fondo uniforme para todas las etiquetas.
- Se evitan neones, colores estridentes, degradados llamativos y bordes gruesos.

### Implementación en esta rama
- Admin: cada opción del selector táctil incluye una clave data-profile estable; los estados normal, seleccionado, deshabilitado y foco conservan tratamiento premium.
- Catálogo público: cada chip recibe la misma clave normalizada y un fondo, texto y borde específicos por familia.
- Las etiquetas siguen siendo texto real y accesible; el color no es el único medio para distinguirlas.
- No se modifican los valores guardados, los IDs, la clasificación olfativa ni las notas de salida/corazón/base. Sin migración SQL ni escrituras de datos.

### Paleta aplicada
| Perfil | Fondo | Texto | Borde |
|---|---|---|---|
| Cítrico | #454126 | #D8CE91 | #887C43 |
| Dulce | #493126 | #E2B98D | #9A6B48 |
| Amaderado | #29372E | #B7C8AD | #617B65 |
| Aromático | #344034 | #C1C9A6 | #75815C |
| Fresco | #263C37 | #A8D0BE | #638F7D |
| Acuático | #263B43 | #A6CCD5 | #648F9B |
| Especiado | #493326 | #D9B17F | #9C7048 |
| Floral | #403044 | #D2B5D5 | #92709A |
| Frutal | #4B3035 | #D9A6A7 | #9A646B |
| Avainillado | #463A2B | #E1CBA2 | #A58B5B |
| Ambarado | #49351F | #E0B66F | #9B7137 |
| Atalcado | #393348 | #C8BDDC | #8779A7 |
| Cuero | #453027 | #D0A17D | #91674F |
| Almizclado | #34383A | #C3C8C8 | #858D90 |

### Archivos
- public/assets/admin-v2.js, public/assets/admin-mobile-pwa.css
- public/assets/store.js, public/assets/maison-jb-commercial-lines.css, public/admin/index.html, public/index.html
- tests/maison-jb-commercial-lines-ui.test.mjs, tests/product-image-framing-ui.test.mjs

### Certificación automatizada
- [x] Regresión de perfiles aromáticos y regresión de Admin/catálogo.
- [x] Suite Node completa y pruebas contractuales/migración.
- [x] Contraste, foco, accesibilidad y responsive en catálogo público y Admin.
- [x] Matriz responsive de los ocho módulos Admin, navegación fija y PWA.
- [x] Recorridos funcionales de Admin móvil, catálogo, historial, WhatsApp/PDF y configuración comercial.
- [x] Comparación de rendimiento/accesibilidad con Chromium y auditoría visual PDF A4.
- [x] Smoke test de API (CORS + Access) y auditoría independiente de dependencias.
- [x] 153 pruebas de imágenes, encuadre, catálogo y PDF; 0 fallidas.

**HEAD certificado en CI:** `f0f00f331082f4626fa23f57e636ff5287b1ee56` (certificación registrada el 2026-12-14).
- JB Expert QA #4735: SUCCESS.
- Product Image Cutout, Framing and Catalog Tests #1890: SUCCESS (153/153).
- Production API smoke test #2459: SUCCESS.
- La medición del catálogo publicado fue GET-only; las pruebas funcionales del Admin utilizaron configuración y datos sintéticos.
- No se ejecutaron migraciones ni escrituras de prueba en Neon/R2.

**Pendiente de release:** revisión visual final y aprobación del propietario. PR #351 permanece abierta. No fusionar ni desplegar a producción sin autorización.


### Ajuste de QA — perfiles aromáticos y caché (2026-12-14)
- Causa del fallo en JB Expert QA: la regresión de perfiles aromáticos tenía una expresión regular sobreescapada; buscaba barras invertidas literales en `chip.dataset.profile`. Se corrigió la aserción para validar el atributo real.
- Se incrementaron los parámetros de caché de los estilos de perfiles aromáticos del Admin y del catálogo público, así como del módulo público que genera los chips.
- El marcado `data-profile` y las paletas diferenciadas permanecen intactos. No hay cambios de datos, API, esquema ni escrituras en producción.
- La siguiente ejecución encontró dos aserciones históricas que seguían esperando `aromatic-profiles=v2` tras actualizar CSS/JS a `v3`. Se sincronizaron ambas regresiones (`maison-jb-commercial-lines-ui` y `product-image-framing-ui`).
- La segunda pasada corrigió la aserción del atributo y sincronizó las expectativas de caché. La certificación automatizada final quedó aprobada en el HEAD registrado arriba.
 
## Checkpoint — Escenas fotográficas por perfil aromático (14-dic-2026)

**Rama:** `feat/storefront-aromatic-photo-scenes`

- Se incorpora un mapa visual para los 14 perfiles aromáticos existentes: cítrico, dulce, amaderado, aromático, fresco, acuático, especiado, floral, frutal, avainillado, ambarado, atalcado, cuero y almizclado.
- La primera etiqueta seleccionada funciona como perfil visual principal; las etiquetas secundarias permanecen intactas. Si no hay etiquetas, se utiliza `olfactoryFamily` como compatibilidad con registros anteriores.
- Las tarjetas del catálogo y la galería principal del detalle reciben una escena de iluminación/fondo distinta, manteniendo la base Dark Luxury.
- No se cambia el frasco Signature Dark/Clear, su etiqueta, tapa, forma ni los píxeles de la fotografía. La escena se pinta detrás del recurso visual; se aprovecha `transparentPath` cuando existe. Una foto totalmente opaca conserva su fondo original.
- Se añade prueba unitaria para los 14 perfiles, prioridad de etiqueta, compatibilidad histórica y fallback neutral.
- **Estado final:** PR #353 FUSIONADA · DESPLEGADA EN PRODUCCIÓN · CERTIFICACIÓN PRE-MERGE Y POST-MERGE SUCCESS.
- **Merge commit:** `9f90aa9b9bd716210e3744b097d663b6142fe9c0`.
- **Certificación pre-merge:** [JB Expert QA #4740](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49363733428) — SUCCESS.
- **Certificación post-merge:** [JB Expert QA](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49365497429) — SUCCESS; ambos jobs aprobados, sin pasos fallidos.
- **Cloudflare Pages:** deployment `b2f42116` — SUCCESS; [release de producción](https://b2f42116.perfumeria-jb.pages.dev).

## Checkpoint — Correcciones de buscador y visor del catálogo (PR #352, 14-dic-2026)

- Se elimina el relleno dorado del buscador y se conserva el campo carbón Dark Luxury.
- El visor guarda y restaura la coordenada exacta del catálogo al cerrar la fotografía, incluyendo Escape y Atrás de Android.
- **Estado final:** PR #352 FUSIONADA · DESPLEGADA EN PRODUCCIÓN · CERTIFICACIÓN PRE-MERGE Y POST-MERGE SUCCESS.
- **Merge commit:** `83a8fff770078639de5e68fd2b8f74e28de470d4`.
- **JB Expert QA post-merge:** [run](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49363753762) — SUCCESS.
- **Product Image Cutout, Framing and Catalog Tests:** [run](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49363753708) — SUCCESS.
- **Cloudflare Pages:** deployment `28dd5120` — SUCCESS; [release de producción](https://28dd5120.perfumeria-jb.pages.dev).

## Checkpoint — Experiencia compacta, carrusel inteligente y motor olfativo (15-dic-2026)

**Rama:** `feat/remove-admin-storefront-modals-20261215`  
**Alcance:** un único PR; cambios por bloques/commits dentro de la misma rama.  
**Estado:** implementación parcial; certificación integral pendiente. No fusionar ni desplegar hasta aprobar QA sobre el HEAD exacto.

### Estado verificado del código (15-dic-2026)
**Actualización JBAE UI:** commits `07a07bb` (adaptador seguro), `9e1d349` (interfaz y flujo de revisión), `c8dc0b3` (estilos móviles) y `50ac620` (pruebas iniciales). Las pruebas estáticas se corrigieron en `30b9adc`. La suite debe repetirse contra el HEAD definitivo.
- [x] Admin: acciones secundarias de producto agrupadas; categorías en filas con conteo y switch accesible.
- [x] Carrusel: modos manual/automático/inteligente configurables; intervalo 5–60 s; pausa por pestaña oculta, hover o foco; respeta `prefers-reduced-motion`.
- [x] Ranking inteligente inicial: usa únicamente campos olfativos ya registrados y explica los campos que influyeron; si no hay cobertura suficiente conserva el orden manual.
- [x] Corrección de QA: el auditor geométrico esperaba una versión antigua del CSS móvil. Se actualizó la expectativa para coincidir con `20261215-mobile-carousel-explain-v5` en el commit `7d849020fc472586e12fd1bad6a52b4deb92e319`. Repetir la auditoría sobre el nuevo HEAD.
- [x] JBAE — interfaz Admin: búsqueda de perfume original y marca opcional, selección explícita de coincidencia, estado de evidencia/fuente y vista previa editable. El módulo `admin-fragrance-assistant.mjs` normaliza las coincidencias sin elevar su estado de confianza.
- [x] JBAE — aplicación segura: solo permite proponer nombre del perfume de referencia, marca original, familia y notas de salida/corazón/fondo. La aplicación escribe exclusivamente en campos vacíos; lo manual tiene prioridad. No copia precio, costo, stock, concentración del producto comercial, intensidad, proyección, estela ni duración.
- [x] JBAE — API fail-closed: el Worker valida el binding, origen, sesión/permisos y forma de respuesta. Si el servicio no existe o falla, devuelve no disponible y no modifica el producto.
- [ ] JBAE — servicio real: todavía no hay evidencia de un Worker/Service binding `JBAE_FRAGRANCE` desplegado. La búsqueda visual ya está conectada a la ruta, pero no se puede completar hasta desplegar/configurar dicho servicio.
- [ ] Contrato requerido del servicio: responder `{ engine: "JBAE", matches: [...] }`; cada coincidencia debe incluir identidad `name` + `brand/house`, versión/concentración si existe, notas/familia en `attributes` o `value`, y estado/fuente dentro de `evidence`. Cada registro externo sigue `unconfirmed` salvo validación independiente.
- [ ] JBAE: resolver antes la licencia `UNLICENSED` de `@jb/advisor-engine` y la compatibilidad de ejecución Cloudflare Workers. No publicar ni copiar el paquete.
- [ ] JBAE: resolver antes la licencia `UNLICENSED` de `@jb/advisor-engine` y la compatibilidad de ejecución Cloudflare Workers. No publicar ni copiar el paquete.
- [ ] Ventanas: la auditoría del código Admin aún encuentra 8 llamadas a `showModal()`; el catálogo conserva diálogos de asesor/pedido y el visor de imagen sigue usando su implementación actual. La política de «solo Mi cuenta» todavía no está cumplida.
- [ ] Certificación: el run JB Expert QA del HEAD anterior falló únicamente en la comprobación de versión del CSS móvil del hero; imagen/framing y API smoke pasaron. El arreglo se empujó y los workflows del nuevo HEAD deben terminar antes de declarar QA SUCCESS.
- [ ] Revisar el carrusel en navegador real y añadir pruebas de intervalo, interacción, fallback, visibilidad y control del propietario; los tests unitarios actuales no certifican toda la experiencia visual ni el flujo Admin completo.

### Bloque A — Experiencia Admin y catálogo
- Admin Productos: filas compactas y escaneables con miniatura/nombre, precio/estado y stock visible; Editar como acción primaria; «Añadir al hero/carrusel» y Eliminar dentro de menú de acciones secundarias con confirmación segura.
- Admin Categorías: una fila por categoría con nombre, cantidad de productos y switch compacto; auditar duplicados, categorías heredadas y categorías sin uso antes de desactivar/eliminar. No borrar categorías ni reasignar productos automáticamente.
- Mantener el editor de producto como vista de página, no convertirlo en modal.
- Revisar el espacio lateral y superior en móvil para evitar controles pegados a los bordes.

### Bloque B — Catálogo público y carrusel
- Tarjetas del carrusel compactas en móvil: imagen a la izquierda y nombre, etiquetas, precio y CTA apilados a la derecha; evitar cortes de palabras y mostrar la siguiente tarjeta con un borde limpio.
- Reducir etiquetas repetidas y priorizar nombre/precio. Mantener la información comercial y accesibilidad.
- Corregir la posición del botón flotante «Asesor MAISON JB» para que no cubra el eslogan «Tu estilo, tu esencia» ni controles/contenido durante scroll.
- Conservar Dark Luxury y las fotografías originales/variantes aprobadas; no incrustar texto promocional en los frascos.

### Bloque C — Política de ventanas y navegación
- Retirar diálogos emergentes operativos del Admin y del catálogo público, convirtiéndolos en vistas o secciones dentro del flujo.
- Única ventana emergente permitida: «Mi cuenta» del catálogo público.
- Mantener funcionalidades, estados, accesibilidad, retorno al punto de origen y aislamiento de scroll/táctil. El visor de imagen pasa a expansión integrada en página.
- Las vistas «Cuenta» del Admin permanecen como navegación normal, no modal.

### Bloque D — Tres modos del carrusel
- Manual: selección/orden explícitos del propietario; mantener el límite de ocho productos publicados con fotografía.
- Automático: rotación programada, con intervalo configurable, controles accesibles, respeto a prefers-reduced-motion y sin alterar stock/publicación.
- Inteligente: recomendaciones explicables a partir de reglas/datos disponibles (ocasión, perfil olfativo, disponibilidad, demanda y temporada). El propietario conserva aprobación y puede fijar/excluir productos.
- Añadir controles de modo y configuración en Ajustes; desactivar el carrusel conserva selección y preferencias. Fallback al hero estático si no hay candidatos válidos.
- No presentar recomendaciones basadas en reglas como IA generativa. Registrar por qué se recomendó cada producto.

### Bloque E — Motor de clasificación olfativa (inicio de implementación en este mismo PR)
- Crear un módulo de dominio independiente, determinista y testeable para clasificar productos por familias/notas/perfiles y ocasiones de uso.
- Separar datos declarados (notas/familia/concentración), reglas inferidas y asignaciones confirmadas por el administrador. Nunca inventar notas ni atribuir una ocasión como hecho si no hay evidencia.
- Permitir múltiples ocasiones por perfume (diario, trabajo, casual, citas, noche, eventos/especiales) con nivel de confianza, explicación y origen de la clasificación.
- Comenzar con reglas transparentes y catálogo editable; no añadir servicios externos, API de pago, migraciones ni escritura productiva. La IA externa queda fuera de alcance hasta una decisión posterior.
- Casos de referencia para pruebas: Born in Roma, Good Girl clásico, Tommy Girl, Yara Candy e Invictus. No fijarles clasificaciones sin revisar sus datos olfativos y dejar la decisión editable.
- Integrar el resultado con el modo inteligente del carrusel solo cuando las reglas tengan cobertura suficiente; si no, usar selección manual y explicar que no hay clasificación disponible.

### Guardrails y certificación
- Mantener la selección manual como control principal y nunca cambiar productos destacados silenciosamente sin configuración explícita.
- No modificar inventario, precios, publicación, pedidos, permisos ni cuentas como efecto secundario de la selección.
- Sin migraciones ni escrituras de prueba en Neon/R2 de producción; sin servicios pagados.
- Añadir pruebas unitarias del motor, contratos de configuración, pruebas de UI Admin/storefront, regresión de pedidos/cuenta y matriz responsive 320–1440 px.
- Auditar que solo `#customer-account-dialog` siga siendo modal; pruebas de scroll táctil, teclado Android, foco y navegación Atrás.
- Actualizar este checkpoint con archivos, commits, SHA exacto, resultados de JB Expert QA, Product Image Framing y API smoke test. Solo fusionar/desplegar tras certificación SUCCESS y autorización expresa.


### Enmienda — autorrelleno de productos mediante JB Advisor Engine (JBAE)

**Decisión funcional aprobada:** el alta de perfumes debe incorporar un flujo de búsqueda, selección de coincidencia y propuesta de autorrelleno. El administrador no tendrá que investigar y transcribir manualmente la ficha olfativa.

**Arquitectura verificada en el repositorio central** JASBH121101/JB-Expert-QA, paquete packages/advisor-engine:
- Paquete @jb/advisor-engine v0.1.1, ESM, Node >=22.
- Dominio Fragrance Advisor, normalización de productos, matching de perfiles, evidencia y recomendaciones.
- Incluye snapshot local de Scento Perfume Database (2026-10-29, CC BY 4.0) y documentación de atribución.
- JBAE es un paquete de motor, no se ha confirmado que sea por sí solo una API HTTP pública. Su README indica que el motor clasifica/rankea candidatos suministrados y que el descubrimiento en vivo se realiza mediante proveedores de investigación configurados explícitamente.
- No se debe asumir que existe una API de búsqueda externa lista ni inventar proveedor, endpoint, notas o resultados. Primero se debe inspeccionar e integrar las interfaces reales del paquete y determinar la cobertura de la biblioteca local y proveedores disponibles.
- No copiar ni duplicar el motor dentro de MAISON JB/Nexora. Consumir el paquete o adaptar una integración mínima que respete su separación de dominios, evidencia y políticas de confianza.

**Flujo esperado en Admin — Nuevo producto:**
1. El administrador escribe el perfume de referencia (ej. «Invictus») y ejecuta Buscar.
2. Se muestran coincidencias diferenciadas por nombre, marca, versión/edición y concentración cuando existan esos datos.
3. El administrador selecciona la coincidencia exacta; no se importa la primera coincidencia automáticamente.
4. Se presenta una propuesta de autorrelleno para revisar: marca original/comercial (ej. Paco Rabanne), nombre del perfume de referencia (Invictus), familia olfativa, notas de salida/corazón/fondo, perfiles/etiquetas (cítrico, amaderado, acuático, gourmand, etc.) y descripción comercial.
5. Estela, intensidad, duración y ocasiones solo se sugieren si la evidencia disponible las respalda; se muestra origen/confianza y se dejan vacías cuando no hay soporte.
6. El administrador puede editar cada campo, aceptar la propuesta o descartarla. Nada se guarda automáticamente: el guardado final sigue dependiendo de la acción explícita del administrador.
7. Fotografía, nombre comercial propio del producto de MAISON JB, costo, precio y stock permanecen bajo control manual.

**Separación de identidad del producto:**
- Tipo: Original / Inspiración / Genérico, según el modelo vigente.
- Para una inspiración, el nombre comercial que MAISON JB vende lo escribe el administrador.
- «Marca de referencia» y «Perfume de referencia» guardan por separado la marca y el perfume original (ej. Paco Rabanne → Invictus).
- La ficha importada describe el perfume de referencia; no debe sustituir el nombre propio, marca propia, fotografía, precio ni datos comerciales de la inspiración.
- Las etiquetas olfativas son datos estructurados seleccionables y deben reutilizar el vocabulario y persistencia existentes, sin duplicar categorías.

**Criterios de aceptación específicos:**
- [ ] Búsqueda local primero en la biblioteca disponible de JBAE; investigación en vivo solo mediante proveedores reales configurados y permitidos.
- [ ] Coincidencias/versiones visibles y selección explícita de la correcta.
- [ ] Mapeo validado de campos JBAE al formulario MAISON JB; sin sobrescribir datos que el administrador ya escribió.
- [ ] Etiquetas múltiples normalizadas y compatibles con los perfiles aromáticos ya existentes.
- [ ] Cada campo importado conserva fuente/estado de evidencia; no presentar afirmaciones reportadas como verificadas.
- [ ] Sin evidencia: campo vacío o sugerencia marcada como no confirmada; nunca completar por intuición.
- [ ] Vista previa editable y botón explícito «Aplicar datos»; el guardado del producto sigue siendo manual.
- [ ] Pruebas para perfume original, inspiración (marca + referencia separadas), varias ediciones, coincidencia ambigua, datos parciales, sin resultados, error de proveedor y preservación de campos manuales.
- [ ] Sin API/servicios de pago, sin publicar el paquete UNLICENSED, sin migraciones ni escrituras de prueba en producción.

**Estado:** alcance funcional aprobado y documentado. Implementación, inspección completa de interfaces JBAE, integración, pruebas y certificación siguen pendientes. No afirmar que el autorrelleno ya existe ni que la API de búsqueda está disponible hasta verificarlo.


## Avance real de implementación — carrusel olfativo (15-dic-2026)

**PR #359 · rama** `feat/remove-admin-storefront-modals-20261215`

- Se ampliaron los ajustes del hero con `heroCarouselMode` (`manual`, `automatic`, `intelligent`) y `heroCarouselIntervalSeconds` (5–60, por defecto 8); el contrato los normaliza y expone en la configuración pública.
- Administración ya muestra el selector de modo y el intervalo; el intervalo solo queda editable en modo automático. La selección manual anterior y el límite de ocho productos no se reemplazaron.
- El modo automático rota con el intervalo guardado, conserva controles manuales y desactiva la rotación cuando el dispositivo solicita `prefers-reduced-motion`; pausa mientras el documento está oculto, el puntero está sobre el carrusel o el foco está dentro.
- Nuevo módulo `public/assets/hero-carousel-intelligence.mjs`: orden determinista y explicable de los productos que el propietario ya seleccionó, por cobertura de campos olfativos registrados. No crea candidatos, no altera disponibilidad ni inventa notas. Con menos de dos perfiles informados, conserva el orden manual y explica el fallback.
- Pruebas añadidas/extendidas: validación del contrato de modos/intervalo y motor de orden olfativo con desempates estables, datos incompletos y fallback.
- Caché de `store.js` y `admin-v2.js` versionada para que el navegador reciba estos cambios.

**HEAD de implementación parcial:** `a048008a72a41527ba9a502cac056a96c390b4e6` (commit de avance anterior a esta actualización documental/cache).
**Estado:** este bloque está implementado en código; pruebas de CI y regresión aún pendientes. El resto de los bloques A–C, integración operativa JBAE y conexión avanzada del motor quedan pendientes. El PR continúa Draft; no fusionado ni desplegado.
