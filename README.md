# MAISON JB — Checkpoint operativo vigente

**Actualizado:** 15-dic-2026  
**Repositorio:** [JASBH121101/Perfumer-a-JB](https://github.com/JASBH121101/Perfumer-a-JB)  
**Último merge funcional:** PR [#359](https://github.com/JASBH121101/Perfumer-a-JB/pull/359) · merge commit `11c18fcc48ab37fb2d2c3d3ef9275eaf346717c1`  
**Integración JBAE:** PR [#318](https://github.com/JASBH121101/JB-Expert-QA/pull/318) fusionado; Worker privado `jbae-fragrance` desplegado.  
**PR de retiro PDF:** [#369 — retirar catálogo PDF y mantener MAISON JB web-only](https://github.com/JASBH121101/Perfumer-a-JB/pull/369) · Draft · abierto  
**Rama de esta tarea:** `chore/remove-pdf-catalog-20261215`  
**HEAD funcional de código:** `6fa6f9d3a33b1ff440671dcb7c95c1a36ecbc565` (los commits posteriores solo han actualizado este checkpoint, sin modificar el código funcional).  
**Estado de esta tarea:** cambios propuestos en PR Draft; validación CI pendiente de resultados consultables. No fusionado ni desplegado a producción.

## Decisión vigente: catálogo exclusivamente web

MAISON JB dejará de ofrecer generación/impresión de catálogo PDF. La experiencia comercial oficial será el catálogo web.

- Se retira el módulo PDF del Admin, su navegación, filtros, selector de diseño, generación e impresión.
- Se retiran el generador PDF, la portada PDF y la auditoría visual A4 específica.
- Se elimina la generación/publicación de artefactos de evidencia PDF A4 en GitHub Actions.
- Se conservan las campañas estacionales del catálogo web mediante `storefront-campaigns.js`; no se conservan plantillas de documentos PDF.
- Se conservan respaldos y transferencias JSON/CSV, las fotografías originales y sus derivados de estudio, el catálogo, pedidos, pagos, inventario, clientes y proveedores.
- La API de Actions mostró 151 artefactos activos: paquetes `perfumeria-jb-qa-reports` y `perfumeria-jb-worker-bundle`; no existen artefactos PDF/A4 independientes por nombre. Los PDFs A4 históricos están dentro de los ZIP generales de QA. Se preservan esos ZIP para no destruir informes y evidencia de otras áreas; no se generan nuevos PDFs A4.

### Estado técnico de la rama

**Implementado en esta rama:** retirada del módulo PDF del Admin y sus handlers; módulo separado de campañas web; shell PWA Admin rotado a v100; auditorías móviles, responsive, navegación, rendimiento y flujos comerciales actualizadas para siete módulos; selector QA sin ejecución A4; workflows sin publicación de evidencia PDF A4.

**Pendiente:** obtener los resultados de CI de PR #369, corregir cualquier regresión y actualizar este checkpoint con el SHA realmente certificado. La limpieza verificó que no había artefactos PDF/A4 separados para borrar; los PDFs históricos dentro de los informes QA permanecen como archivo de auditoría.

**Guardrails:** no se modifica precio, costo, inventario, publicaciones, pedidos ni datos comerciales; no se borran fotografías; no se alteran datos de Neon/R2; no se despliega Pages/Worker ni se fusiona esta rama sin aprobación expresa.

> Los resultados y pendientes de PR #359 documentados debajo son un registro histórico anterior a su fusión. No representan el estado actual de main ni certifican esta rama de retirada PDF.

---

## Checkpoint histórico — PR #359 (captura del 15-dic-2026 18:18 UTC)

**Actualizado:** 15-dic-2026 18:18 UTC  
**PR principal:** [#359 — MAISON JB](https://github.com/JASBH121101/Perfumer-a-JB/pull/359)  
**Rama:** `feat/remove-admin-storefront-modals-20261215`  
**HEAD funcional con QA aprobado:** `da17c9bd3d4b3ba76b9c2287f0ad5c2b3eec6199`  
**Base:** `main` · `d55764ced3c845025ef296a75983b4480b05a087`  
**Estado:** abierto · Draft · no fusionado · no desplegado.

> Este checkpoint sustituye los estados anteriores de CI consignados más abajo. Los bloques que citan otros run IDs o SHA anteriores son históricos. La certificación descrita aquí corresponde al código de `da17c9b`; cualquier nuevo cambio funcional requiere repetir las pruebas afectadas sobre su nuevo SHA.

## Último resultado verificado — certificación por impacto

**Resultado:** PASS para el alcance seleccionado por el mapa de impacto; no equivale a certificación integral de JB Expert QA ni de todo el ecosistema.

| Ejecución | Resultado | Alcance |
|---|---|---|
| JB Expert QA — run [49612427113](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49612427113) | **SUCCESS** | Suite contractual/migración seleccionada, dry-run del Worker, visual, responsive y auditorías funcionales asociadas |
| Auditoría independiente de dependencias — dentro de run 49612427113 | **SUCCESS** | Dependencias del proyecto |
| Product Image Cutout, Framing and Catalog Tests — run [49612427185](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49612427185) | **SUCCESS** | Recorte, encuadre, catálogo e integración PDF |
| Production API smoke test — run [49612427196](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49612427196) | **SUCCESS** | Smoke test de API, CORS y Access |
| Reportes de QA | **Publicados** | Artefacto `perfumeria-jb-qa-reports`, ID `16915985255` |

### Auditorías funcionales aprobadas

- Admin móvil: **71/71 checks**.
- Matriz responsive de los ocho módulos Admin: **74/74 checks**.
- Hero MAISON JB: **55/55 checks** de geometría/centrado.
- Navegación e historial del catálogo público: **37/37 checks**.
- Visor de imágenes: **16/16 checks**.
- Foco del asesor público: **14/14 checks**.
- Flujo comercial público: **67/67 checks**. Incluye pedido desde la ficha, capa de pedido sobre la ficha, retorno del foco, restauración de scroll, disponibilidad bajo pedido, límites de stock, persistencia sintética, WhatsApp y separación entre catálogo público y generación PDF Admin.
- Responsive y accesibilidad del catálogo y del Admin simulado: **SUCCESS**.
- Navegación fija Admin: **SUCCESS**.
- Render de los escenarios visuales MAISON JB: **SUCCESS**.

### Correcciones verificadas durante esta ejecución

1. La auditoría del asesor ahora abre el control cuando está accesible y prueba la obstrucción después; no usa clic programático sobre un control oculto.
2. El cierre del carrito restituye el scroll de catálogo capturado al abrir.
3. Al abrir el pedido desde una ficha de producto, la vista del pedido ocupa la capa superior (`z-index: 1001` frente a `1000` de la ficha), y la ficha queda temporalmente `inert`/oculta a tecnologías de asistencia. Al cerrar, restaura la ficha, el estado accesible y el foco en el botón de origen.
4. Se actualizaron las expectativas de pruebas estáticas para los nuevos identificadores de caché de recursos.

### Pasos omitidos por selección de alcance — NO cuentan como PASS

- Auditoría PWA instalable/fallback offline Admin y auditoría funcional de configuración de tienda sintética.
- Matriz visual completa de plantillas/campañas y auditoría de navegador de configuración/contactos.
- Auditoría responsive/accesibilidad global de JB Expert QA y certificación integral del motor.
- Auditoría visual A4 del PDF y publicación de sus evidencias específicas.
- Galería visual completa bajo demanda.
- Benchmark comparativo general y medición de tienda real; no eran necesarios para este mapa de impacto.

Las pruebas unitarias/contractuales seleccionadas de configuración del storefront sí forman parte del job principal y pasaron; lo omitido es la auditoría de navegador independiente de configuración/contactos. Los pasos omitidos siguen pendientes de una solicitud de certificación/release que los incluya.

### Pendientes reales antes de cerrar PR #359

- Completar y aprobar la conexión operativa JBAE: PR #318 del repositorio `JB-Expert-QA` sigue separado, Draft y sin desplegar. El dry-run del Worker no acredita un Service Binding operativo ni búsqueda en vivo desde MAISON JB.
- Segunda etapa del carrusel inteligente (ocasiones, demanda y temporada) sigue pendiente; no se deben simular señales no disponibles.
- Ejecutar las auditorías omitidas si se requiere certificación de PWA, configuración/contactos, campañas o PDF A4.
- Revisión final del PR y aprobación expresa del propietario.

**No fusionar ni desplegar:** PR #359 sigue en Draft. La aprobación de esta selección de QA no autoriza merge/deploy ni cambia datos de producción. El flujo comercial y Admin se probaron con datos sintéticos/fixtures; el smoke test fue separado. No se realizaron escrituras de prueba en Neon/R2 de producción.


## Política vigente de selección y certificación QA por impacto — 15-dic-2026

**Cambio aplicado en código; certificación CI pendiente sobre el HEAD que contiene esta política.** El selector anterior ejecutaba QA integral ante cualquier cambio en `scripts/**`, `.github/workflows/**` o `src/**`, y además activaba categorías completas mediante prefijos genéricos como `admin-`. Esa conducta no respetaba la política aprobada de impacto.

### Reglas obligatorias

1. **Mapeo explícito:** cada archivo/cambio funcional se asigna a un componente, capacidad, pruebas directas, auditorías y dependencias relacionadas mediante `scripts/select-qa-scope.mjs`.
2. **Cierre de dependencias:** se agregan únicamente las pruebas del módulo o integración que consume el componente modificado. No se ejecutan suites ajenas solo porque comparten una categoría o prefijo.
3. **Auditorías de navegador separadas:** responsive Admin, navegación, PWA, configuración, operación móvil, configuración de catálogo, visual storefront, hero, variantes, navegación de producto, flujo comercial y PDF tienen salidas/condiciones independientes en el workflow.
4. **Pruebas editadas:** al cambiar un archivo `tests/*.test.mjs`, se ejecuta esa prueba directamente; no se habilita por defecto la batería de toda su área.
5. **Infraestructura QA:** cambios en `scripts/select-qa-scope.mjs`, su prueba contractual o `.github/workflows/jb-expert-qa.yml` ejecutan la prueba de política `tests/qa-scope-selector.test.mjs`; no disparan certificación integral por sí solos.
6. **Scripts de auditoría:** cada auditoría conocida activa su propio conjunto de pruebas y su paso de workflow. Un cambio en `scripts/audit-public-commercial-flow.mjs`, por ejemplo, no activa PWA Admin, inventario, finanzas ni todas las suites.
7. **Dependencias:** cambios en `package.json` o lockfiles activan instalación/auditoría de dependencias, sin forzar por sí solos todas las pruebas funcionales.
8. **Worker y base de datos:** cambios del Worker ejecutan contratos Worker y validación de bundle; cambios de esquema/migraciones ejecutan pruebas de base de datos/repositories relacionadas. No se hacen escrituras de prueba en Neon/R2 de producción.
9. **Rutas sin clasificar:** cualquier archivo de código sin regla explícita detiene el CI con la lista de rutas pendientes de mapear. No se convierte silenciosamente en QA integral ni se omite como si estuviera certificado.
10. **Certificación integral separada:** la batería completa se conserva para solicitud explícita `run_full_qa=true` o las ramas de fase de release que ya la exigen. CI verde de una selección parcial no equivale a certificación integral del motor ni del ecosistema.

### Ejemplos de selección esperada

| Cambio | Se ejecuta | Se omite, salvo impacto adicional probado |
|---|---|---|
| `maison-jb-admin-compact.css` | Contratos de ergonomía/compactación/accesibilidad Admin y matriz responsive Admin | PWA, pagos, inventario, compras, gastos y finanzas |
| `admin-operations-navigation.js` | Navegación, historial, foco y auditoría de navegación Admin | PWA, configuración comercial, inventario y finanzas |
| `admin-fragrance-assistant.mjs` | UI/contrato Admin del asesor, JBAE bridge y notas olfativas | Ventas, inventario, finanzas y Worker API si no cambió |
| `advisor-ui.js` | Contrato del asesor público y experiencia storefront integrada | Admin PWA, inventario, finanzas y flujo de pago |
| `src/domain/storefront-settings.mjs` | Normalización/publicación de preferencias y modos del carrusel; tests de settings + ranking | Worker API, ventas, inventario y finanzas |
| `store.js` | Catálogo público, asesor, navegación de producto y flujo comercial | Auditorías funcionales Admin y PWA |
| `catalog-pdf-*.mjs` | Contratos y auditoría visual PDF A4 | Admin general, navegación pública y flujo WhatsApp |
| `product-image-lightbox.mjs` / `catalog-sharing.css` | Visor, zoom/pan, teclado e integración de fotografía | Recorte, eliminación de fondo y framing del producto |
| `catalog-commercial-ui.mjs` | Vista de pedido integrada y flujo comercial público | Admin PWA, inventario y finanzas |
| `storefront-modal-scroll-lock.css` | Modal de cuenta que se conserva | Asesor, pedido y visor ya convertidos en vistas integradas |
| `store.js` | Carrusel hero, asesor flotante y auditoría visual del storefront | Historial de búsqueda, pedido, pagos y navegación de ficha si no cambian |
| `scripts/compare-browser-performance.mjs` | Test unitario del selector PDF (nativo e inline) | Benchmark completo de rendimiento |
| `scripts/performance-preview-server.mjs` / `scripts/measure-live-storefront.mjs` | Comparación de rendimiento con Chromium | — (solo cuando cambia esa infraestructura o se solicita QA integral) |
| `src/worker/**` / `wrangler.api.toml` | Contratos/hardening Worker y bundle Wrangler dry-run | Matrices visuales Admin/storefront |
| `package-lock.json` | Auditoría de dependencias | Matriz funcional completa |

### Resultado esperado de este cambio

- El job principal consume las salidas granulares del selector; cada auditoría Admin y pública tiene su propia condición.
- Las auditorías Playwright seleccionadas usan un preview local y Chromium; la matriz general de JB Expert QA (responsive/accesibilidad global) queda reservada para certificación integral. Una auditoría puntual no dispara esa matriz general.
- La instalación del motor se hace solo cuando hay auditorías que requieren Playwright, comparación de rendimiento, auditoría remota o certificación integral. La instalación de Perfumería JB se omite si solo se ejecutan pruebas contractuales autocontenidas.
- La auditoría independiente de dependencias solo instala y ejecuta `npm audit` cuando hay cambio de manifiesto/lockfile o certificación integral.
- El paso **«Bloquear cambios sin mapa de impacto QA»** hace visible cualquier archivo que necesite clasificación.
- La prueba `tests/qa-scope-selector.test.mjs` verifica rutas de política, CSS Admin, navegación, asesor, catálogo, PDF, Worker, dependencias, archivos desconocidos y certificación integral.

**Estado actual (reemplazado por el checkpoint superior):** el selector, sus contratos y los gates del workflow pasaron la suite de impacto en el run `49612427113`, sobre el código `da17c9bd3d4b3ba76b9c2287f0ad5c2b3eec6199`. Esta aprobación cubre solo la selección de pruebas indicada en el checkpoint; no certifica integralmente el motor ni el ecosistema. PR #359 permanece Draft, abierto, sin merge y sin deploy.

## Reconciliación obligatoria del alcance de las capturas

Esta sección consolida los requisitos funcionales aprobados en las capturas compartidas el 14–15-dic-2026. Tiene prioridad para interpretar qué está implementado, qué requiere completar y qué sigue bloqueando la certificación. No convertir un elemento implementado en código en una afirmación de certificación.

| Área / requisito | Estado real documentado | Qué falta para cerrarlo |
|---|---|---|
| Admin compacto: productos, acciones secundarias agrupadas y categorías en filas con conteo/switch | **Implementado en código** | Regresión visual y funcional en móvil/desktop sobre el HEAD final. |
| Catálogo: tarjetas móviles compactas, jerarquía visual y botón Asesor sin solapamiento | **Implementado en código** | Validación física y regresión tras los cambios restantes. |
| Navegación sin ventanas operativas | **Implementada parcialmente en código**: existe navegación por vistas y submódulos; las operaciones acordadas se han convertido en paneles inline. | Certificar navegación completa, retorno al origen, foco, scroll, teclado, Atrás de Android y ausencia de capas/bloqueos residuales. |
| Ocho diálogos operativos del Admin | **Los ocho están convertidos en secciones integradas en el código**; ya no deben depender de dialog, showModal() ni dialog.close(). | Ejecutar E2E de cada flujo y demostrar que formularios, acciones, datos y permisos siguen funcionando. |
| Asesor del catálogo | **Convertido en vista integrada/no modal**. | Certificar apertura, cierre, foco, teclado, accesibilidad y uso real desde catálogo. |
| Pedido del catálogo | **Convertido en vista integrada/no modal**; el flujo conserva validaciones de cantidades, contacto, pago, dirección/GPS, solicitud y WhatsApp/fallback. | Certificar pedido completo, límites de stock, cantidades, validaciones y retorno de navegación. |
| Visor de imágenes | **Convertido en vista expandida integrada/no modal**, con zoom/pan y soporte de Escape, foco e historial. | Certificar táctil, pinch, doble toque, zoom, cierre, Atrás de Android y restauración de posición. |
| Política de ventanas | **Objetivo de producto: «Mi cuenta» debe ser el único modal público**. | Auditoría DOM/E2E final para confirmar que ninguna otra ventana operativa/modal permanece activa. |
| JBAE: buscador, selección explícita y vista previa editable | **Interfaz y ruta protegida implementadas en MAISON JB**. | Completar pruebas con servicio real desplegado: coincidencias, ambigüedad, sin resultados, errores y datos parciales. |
| JBAE: servicio real y Service Binding | **Worker privado preparado en JBAE PR #318 y binding declarado en configuración**; no equivale a servicio desplegado. | Aprobar y desplegar el Worker privado, confirmar misma cuenta Cloudflare, binding por entorno y smoke/E2E desde MAISON JB. |
| JBAE: licencia y procedencia | **Guardrails documentados**: no publicar @jb/advisor-engine en npm ni cambiar su metadata UNLICENSED; atribución Scento CC BY 4.0 y evidencia reported. | Mantener estos controles en CI, Worker, API y UI; no presentar claims reportados como verificados. |
| Carrusel manual, automático e inteligente inicial | **Implementado en código**: automático configurable y selección inteligente determinista basada en datos registrados de productos elegidos por el propietario. | Certificar los tres modos, pausas, movimiento reducido, fallback y explicación del orden. |
| Segunda etapa inteligente: ocasiones, demanda y temporada | **Pendiente**. | Implementar solo señales disponibles y confiables; explicar cada recomendación y mantener la selección final bajo control del propietario. |
| Certificación móvil, Android, accesibilidad, regresiones, JB Expert QA, imágenes y API | **Parcial**: existen éxitos independientes; la batería integral no terminó. | Reparar el paso 25, ejecutar los pasos 26–32 y repetir la batería completa sobre un solo SHA. |
| Merge y despliegue | **Bloqueados**. PR #359 continúa abierto, Draft, sin fusionar y sin desplegar. | Todos los checks requeridos en SUCCESS sobre el HEAD exacto, revisión del resultado y aprobación expresa del propietario. |

### Alcance funcional obligatorio de los ocho paneles Admin

Los ocho flujos que deben probarse de extremo a extremo son: (1) abono de gasto, (2) pago de crédito, (3) revisión/confirmación de registro, (4) perfil e historial de cliente, (5) diseño/campaña PDF, (6) perfil e historial de proveedor, (7) recepción de compra/entrada a inventario y (8) pago/historial de proveedor. La conversión visual a vistas inline no basta: se deben verificar guardado/confirmación, validaciones, permisos/RBAC, estado resultante, retorno al módulo de origen, foco y navegación por teclado/táctil.

### Protección de datos y reglas no negociables

- No romper ni eliminar operaciones existentes al retirar diálogos: conservar datos comerciales, inventario, compras, pagos, clientes, proveedores, pedidos y permisos.
- No modificar stock, costo, precio, publicación, pedidos o selección de productos mediante el carrusel o recomendaciones JBAE.
- JBAE nunca guarda automáticamente: el administrador selecciona la coincidencia, revisa/edita la propuesta y aplica expresamente; guardar el producto continúa siendo una acción independiente.
- No inventar notas, versiones/ediciones, concentración, estela, intensidad, duración, ocasiones ni fuentes. Mantener evidencia y atribución por campo.
- Mantener Dark Luxury, responsive, accesibilidad, reduced motion y compatibilidad móvil/Android.
- No introducir servicios pagados, publicar el paquete privado, ejecutar migraciones ni escribir datos de prueba en Neon/R2 de producción.

### Bloqueador actual de certificación

El workflow 49454515138 falla en el paso 25, auditoría PWA instalable/fallback offline del Admin (scripts/audit-admin-pwa.mjs:231): Playwright informa que #product-editor / el asistente de producto intercepta el clic destinado a #admin-record-review-confirm. Debe determinarse mediante reproducción si el problema es una capa/flujo UI o una secuencia de prueba mal aislada. No usar force: true, no ocultar elementos y no inflar timeouts como sustituto de corregir la causa.

Los pasos 26–32 quedaron omitidos por el fallo anterior: prueba funcional Admin, auditoría móvil Admin, matriz de plantillas/campañas, catálogo/contactos, historial, pedido WhatsApp/PDF y auditoría responsive/accesibilidad final. No existe certificación integral hasta que esos pasos se ejecuten y pasen en el nuevo HEAD.

### Orden de cierre obligatorio

1. Reparar y reproducir el paso 25 sin debilitar la aserción de comportamiento.
2. Ejecutar el test afectado y las pruebas relacionadas con revisión/guardado; luego repetir el workflow completo.
3. Confirmar que los pasos 26–32 se ejecutan y pasan, además de los checks de imagen y API.
4. Certificar los ocho paneles Admin, asesor, pedido, visor, navegación y «Mi cuenta» en móvil/Android, teclado, accesibilidad y regresión.
5. Completar la segunda etapa del carrusel con señales confiables y control del propietario.
6. Aprobar, desplegar y verificar JBAE PR #318 y su Service Binding; ejecutar búsqueda E2E desde MAISON JB.
7. Repetir cualquier prueba que corresponda después de cambios y registrar un único SHA certificado.
8. Presentar los resultados para aprobación expresa. No fusionar ni desplegar antes de esa aprobación.

---

## Estado verificado más reciente

### MAISON JB — workflow run `49454515138`
- Auditoría independiente de dependencias: **SUCCESS**.
- Contratos/migración, configuración y bundle Worker sin deploy, auditoría JB Expert QA, Chromium baseline, medición GET real, hero, render de escenarios, responsive/accesibilidad del catálogo, responsive/accesibilidad del Admin, matriz de ocho módulos y navegación fija Admin: **SUCCESS**.
- Job de auditoría estática/visual: **FAILURE** en el paso 25, «Auditoría PWA instalable y fallback offline — Admin».
- El log muestra un fallo de interacción Playwright en `scripts/audit-admin-pwa.mjs:231`: al pulsar `#admin-record-review-confirm`, un elemento del asistente/editor de producto (`#product-editor`, paso 3 y `#editor-message`) intercepta los eventos de puntero. Playwright agota el timeout. Por tanto, no está demostrado todavía si el defecto es del flujo UI o de la secuencia/aislamiento de la prueba; hay que reproducirlo y corregirlo.
- Pasos 26–32 (prueba funcional Admin, auditoría móvil Admin, matriz de plantillas/campañas, auditoría catálogo/contactos, historial, pedido WhatsApp/PDF y auditoría responsive/accesibilidad final) quedaron **SKIPPED** por el fallo anterior.
- Artefacto de reportes: [perfumeria-jb-qa-reports](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49454515138/artifacts/16839793510).
- La medición de tienda pública fue GET-only; no se reportan escrituras de prueba.
- No declarar certificación integral ni release-ready hasta reparar el fallo y ejecutar los pasos omitidos en un nuevo run sobre el HEAD actualizado.

### Checks independientes del mismo HEAD
- Product Image Cutout, Framing and Catalog Tests — run `49454515145`: **SUCCESS**.
- Production API smoke test CORS + Access — run `49454515163`: **SUCCESS**.

### JBAE — PR #318
- Repo: `JASBH121101/JB-Expert-QA`.
- [PR #318](https://github.com/JASBH121101/JB-Expert-QA/pull/318), rama `feat/jbae-private-fragrance-worker-20261215`.
- HEAD: `f553446e6b1e9d73333b9110d62294737956754f`.
- Estado: abierto · Draft · no fusionado · no desplegado; mergeable según la consulta más reciente.
- CI del HEAD: Wrangler bundle, Security QA, Core validation, Node 22/24, package distribution, JB Engines Certification y Block 7 — **SUCCESS**.
- Worker `jbae-fragrance` empaqueta correctamente en dry-run, pero no está desplegado. MAISON JB debe responder de forma segura (503) si el binding aún no está disponible.
- El Worker usa el catálogo local Scento snapshot 2026-10-29; no es búsqueda externa en vivo. Mantener atribución CC BY 4.0, estado de evidencia `reported`, aviso de no respaldo y reserva de derechos de terceros.
- No publicar `@jb/advisor-engine` en npm ni alterar su metadata `UNLICENSED`; la integración prevista es privada mediante Cloudflare Service Binding.

## Próximas acciones obligatorias (orden de continuación)

1. **Reproducir el fallo del paso 25.** Abrir `scripts/audit-admin-pwa.mjs` alrededor de la línea 231 y revisar el flujo que crea/revisa producto y confirma `#admin-record-review-confirm`. Comprobar si el editor/wizard queda abierto encima del panel de revisión, si el test no cierra/restaura el wizard o si el selector/espera entra al flujo equivocado.
2. **Corregir la causa real**, no debilitar la prueba con `force: true`, timeouts arbitrarios ni ocultando elementos. Si es defecto UI, arreglar navegación, capas, foco y cierre/restauración. Si es defecto del test, corregir la secuencia y mantener una aserción que pruebe el comportamiento del usuario.
3. Ejecutar localmente el test PWA/flujo Admin afectado y las pruebas relacionadas con revisión/guardado de registros.
4. Reejecutar el workflow completo en el nuevo HEAD. Confirmar que pasos 25–32 ya no se omitan.
5. Atender cualquier fallo nuevo y repetir hasta que los checks requeridos estén **SUCCESS sobre el mismo SHA**.
6. Completar segunda etapa del carrusel inteligente: ocasión/familia y señales de disponibilidad/demanda/temporada únicamente cuando existan datos confiables; explicar cada recomendación y mantener la selección del propietario.
7. Certificar y aprobar por separado JBAE PR #318; solo después desplegar el Worker privado, configurar/verificar el Service Binding en el entorno objetivo y probar la búsqueda E2E desde MAISON JB.
8. Cuando todo esté certificado, presentar el resultado para aprobación expresa de merge/deploy. **No fusionar ni desplegar sin aprobación expresa.**

## Condiciones que no cambian
- Mantener Dark Luxury y responsive.
- No sobrescribir datos manuales ni guardar productos sin acción explícita del administrador.
- JBAE no puede inventar notas, versiones, estela, intensidad, duración u ocasiones.
- No modificar precio, costo, stock, publicación, pedidos ni selección del propietario mediante recomendaciones.
- No ejecutar migraciones ni escrituras de prueba en Neon/R2 de producción.
- No incorporar servicios pagados.
- «Mi cuenta» debe seguir siendo el único modal público; las otras superficies acordadas son vistas integradas.
- No confundir pruebas exitosas parciales con certificación integral.

---

## Historial y detalle de implementación


**Fecha de actualización:** 15-dic-2026  
**PR:** [#359 — MAISON JB: compactar Admin, mejorar carrusel e iniciar motor olfativo](https://github.com/JASBH121101/Perfumer-a-JB/pull/359)  
**Rama:** `feat/remove-admin-storefront-modals-20261215`  
**Base:** `main` · `d55764ced3c845025ef296a75983b4480b05a087`  
**HEAD de código verificado en esta revisión:** `588b50e1cd55290045d3c445ef3ba901b8adbf56`. El README es un checkpoint documental y su commit posterior no altera ese código.
**Estado:** PR abierto, Draft, sin fusionar y sin desplegar. Implementación parcial. La certificación integral del HEAD exacto sigue pendiente.

> Este documento es el checkpoint operativo del PR: distingue código ya incorporado, tareas pendientes, criterios de aceptación y condiciones de release. No interpretar una casilla implementada como certificación de producción.

## 1. Objetivo general

Consolidar en un solo PR la experiencia compacta del Admin, mejoras del catálogo público y carrusel configurable/inteligente, navegación sin ventanas operativas y alta de perfumes asistida por JB Advisor Engine (JBAE), manteniendo la identidad Dark Luxury y la integridad de los datos comerciales.

## 2. Implementado en el PR

### 2.1 Admin: productos y categorías
- [x] Lista de productos compacta, con acciones secundarias agrupadas y edición como acción principal.
- [x] Categorías presentadas en filas con conteo de productos.
- [x] Refinamiento móvil adicional: producto a la izquierda, precio/estado a la derecha, stock visible y acciones al pie; oculta datos secundarios redundantes sin perder la acción de edición.
- [x] Refinamiento móvil de categorías: fila más compacta con nombre, conteo y control de departamento/estado; se oculta la etiqueta redundante Activa/Inactiva en móvil, manteniendo el estado accesible en el switch.
- [x] Switch accesible para estado de categoría (`role="switch"`, `aria-checked`).
- [x] Estilos dedicados en `public/assets/maison-jb-admin-compact.css`.
- [x] No se eliminan categorías ni se reasignan productos automáticamente.

### 2.2 Carrusel del hero
- [x] Tres modos configurables: manual, automático e inteligente.
- [x] Intervalo automático configurable entre 5 y 60 segundos (predeterminado: 8).
- [x] El modo automático conserva controles manuales y pausa cuando la pestaña está oculta, hay hover o el foco está dentro del carrusel.
- [x] Respeta `prefers-reduced-motion`.
- [x] El modo inteligente inicial ordena de forma determinista los productos ya seleccionados por el propietario, según la cobertura de campos olfativos registrados.
- [x] Explica qué campos influyeron en el orden; con cobertura insuficiente conserva el orden manual y explica el fallback.
- [x] No inventa notas, no crea candidatos ni cambia stock, publicación o selección del propietario.
- [x] Se mantiene el límite de ocho productos destacados con fotografía.
- [x] Contrato de configuración normaliza `heroCarouselMode` y `heroCarouselIntervalSeconds`.

**Límite actual:** el ranking inteligente implementado se basa en cobertura olfativa registrada. La priorización avanzada por ocasión, demanda y temporada todavía no está implementada ni debe anunciarse como disponible.

### 2.3 JBAE: interfaz y aplicación segura
- [x] Interfaz de búsqueda de perfume de referencia con marca opcional.
- [x] Selección explícita de coincidencia; no se importa automáticamente el primer resultado.
- [x] Presentación de fuente/estado de evidencia y vista previa editable.
- [x] Normalización de identidad, familia y pirámide olfativa.
- [x] La aplicación solo propone marca original, perfume de referencia, familia y notas de salida/corazón/fondo.
- [x] Solo completa campos vacíos; los datos escritos manualmente tienen prioridad.
- [x] No copia precio, costo, stock, nombre comercial propio, concentración del producto vendido, intensidad, proyección, estela ni duración.
- [x] El administrador debe aplicar explícitamente la propuesta; guardar el producto sigue siendo una acción manual independiente.
- [x] Pruebas unitarias iniciales para normalización, evidencia, deduplicación de notas, lista permitida de campos y preservación de datos comerciales.

### 2.4 API JBAE: protección
- [x] Ruta Worker `/api/admin/advisor/fragrance-search`.
- [x] Valida origen, sesión, permisos y estructura de respuesta.
- [x] Requiere el binding de servicio `JBAE_FRAGRANCE`.
- [x] Falla de forma cerrada si el binding no existe, el proveedor falla o la respuesta no cumple el contrato.
- [x] La ruta de búsqueda no guarda ni modifica el producto.

**Importante:** la interfaz y la ruta protegida están incorporadas, pero eso no significa que la búsqueda ya funcione en producción. Falta desplegar/configurar y verificar el servicio real.

## 3. Auditoría comparativa: implementado, parcial y pendiente

Esta sección refleja la lectura del código real en el HEAD auditado, no solo el checklist que había antes. Se actualizará conforme avance el PR.

### Bloque A — Catálogo público y presentación móvil
- [x] Tarjetas móviles con fotografía, texto y CTA en jerarquía compacta; CSS específico en `public/assets/maison-jb-phase4-mobile-storefront.css`.
- [x] Hero/carrusel con dimensiones móviles compactas, imagen contenida, título y controles.
- [x] Protección del botón flotante «Asesor MAISON JB» frente al eslogan, controles del hero, filtros, tarjetas y footer mediante `updateAdvisorFabObstruction()` en `public/assets/store.js`.
- [x] Auditoría automatizada de variantes de catálogo en este HEAD: cero desbordamientos horizontales, títulos recortados, solapamientos del asesor, fallos de contraste, errores de runtime o solicitudes externas bloqueadas.
- [x] Orden de contenido existente: Hero → buscador/filtros → descubrimiento por familia/ocasión → catálogo completo → La Casa/Footer.
- [x] Refinamiento móvil de las tarjetas del carrusel de descubrimiento: foto a la izquierda y contenido compacto a la derecha, con scroll horizontal y snap; se eliminan etiquetas secundarias repetitivas dentro de estas tarjetas.
- [ ] Verificación visual final en dispositivos físicos y validación del acabado después de los cambios del Bloque B.

**Conclusión A:** la funcionalidad y el CSS descritos ya están en el código. No volver a implementar el botón flotante ni rehacer las tarjetas desde cero; solo corregir regresiones verificadas.

### Bloque B — Navegación sin ventanas operativas
**Parcialmente implementado.** Ya existe infraestructura de vistas y navegación de submódulos: Inicio (analítica, finanzas, caja, bancos e inventario), Ventas, Gastos, Créditos/Clientes, PDF y Ajustes. `admin-operations-navigation.js` gestiona apertura, retorno, foco y cambio de vistas. Esto se debe reutilizar; no crear un segundo sistema de navegación.

**Paneles operativos Admin convertidos en vistas integradas:**
- [x] `#operating-expense-payment-dialog` — abonos de gastos, dentro de Gastos.
- [x] `#credit-payment-dialog` — pagos e historial de créditos, dentro de Créditos.
- [x] `#admin-record-review-dialog` — confirmación reutilizable para ventas, clientes y compras; se abre en el módulo de origen.
- [x] `#customer-profile-dialog` — expediente e historial del cliente, dentro de Créditos.
- [x] `#pdf-design-dialog` — diseño/campaña del PDF, dentro de PDF.
- [x] `#supplier-profile-dialog` — expediente e historial del proveedor, dentro de Abastecimiento.
- [x] `#purchase-receive-dialog` — recepción de compra e ingreso de inventario, dentro de Abastecimiento.
- [x] `#purchase-payment-dialog` — pagos e historial del proveedor, dentro de Abastecimiento.

Los ocho elementos son ahora secciones inline, sin etiqueta `<dialog>`, `showModal()` ni `dialog.close()`. `admin-operations-navigation.js` y `admin-catalog-navigation.js` resuelven el cambio de vista, el retorno al submódulo de origen y el foco. Se preservan los formularios y sus operaciones existentes.

**Pendiente de certificación:** ejecutar pruebas funcionales E2E de los ocho flujos, retorno al punto de origen, foco, scroll y teclado; corregir cualquier regresión detectada.

**Capas públicas:**
- [x] `#advisor-dialog` convertido en sección integrada: apertura/cierre mediante `hidden`, scroll al área, foco en el campo y anuncio de estado. No bloquea ni oscurece el resto del catálogo.
- [x] `#order-dialog` convertido en sección integrada: conserva cantidades máximas, validación del carrito, datos de contacto, método de pago preferido, dirección/GPS, registro de solicitud, WhatsApp y fallback. Al cerrar devuelve el foco al elemento que abrió la vista.
- [x] Visor de imagen convertido a sección expandida no modal; conserva zoom/pan, rueda, pinch, doble toque, Escape, foco de retorno y entrada temporal del historial para Atrás de Android.
- «Mi cuenta»: `customer-account-ui.mjs` crea dinámicamente `#customer-account-dialog`; **debe seguir siendo el único modal público al finalizar el Bloque B**.

Las tres superficies públicas (asesor, pedido y visor de imagen) ya son vistas integradas/no modales. Los ocho diálogos ya están convertidos en el código a paneles integrados. La certificación E2E de cada flujo y la revisión física móvil siguen pendientes. La auditoría Chromium debe validar apertura/cierre, teclado, scroll y foco en el HEAD de este cambio.

**Pruebas pendientes:** teclado Android, visual viewport, scroll táctil, foco/teclado, Escape donde corresponda, navegación Atrás, restauración de posición, ausencia de bloqueo residual y formularios completos. No eliminar acciones existentes ni sustituirlas por enlaces sin funcionalidad.

### Bloque C — Motor inteligente del carrusel
- [x] Sección de descubrimiento por familias olfativas y ocasiones ubicada después del buscador/filtros y antes del catálogo completo; solo agrupa productos publicados/devueltos por el catálogo con datos registrados y al menos dos productos por etiqueta.
- [x] Tarjetas horizontales compactas para esas filas en móvil; la segunda tarjeta entra mediante desplazamiento horizontal, no queda cortada por el viewport.
**Primera etapa implementada; segunda etapa pendiente.**
- [x] Manual, automático e inteligente configurables; intervalo de 5–60 segundos.
- [x] Rotación con pausa por pestaña oculta, hover/foco y respeto a movimiento reducido.
- [x] Ranking determinista de productos seleccionados por el propietario, basado en cobertura de familia, perfiles aromáticos, notas de salida/corazón/fondo y acordes registrados.
- [x] Explicación del orden y fallback al orden manual cuando la cobertura es insuficiente.
- [x] Pruebas unitarias para estabilidad de empates, suficiencia de datos y ausencia de invención.
- [ ] Segunda etapa: considerar ocasiones de uso y, solo con datos verificables, disponibilidad, demanda e información de temporada.
- [ ] Separar explícitamente datos registrados, reglas derivadas y decisiones del administrador; mostrar motivo de cada recomendación.

No duplicar el motor existente ni llamar «IA generativa» al ranking determinista. La recomendación nunca puede alterar stock, precio, publicación, pedido o selección del propietario.

### Bloque D — JBAE: servicio privado e integración completa

**La interfaz y el endpoint protegido de MAISON JB están incorporados. El Worker privado está implementado y certificado por CI en JBAE PR #318, pero todavía no está fusionado ni desplegado; por eso la llamada productiva desde MAISON JB aún no está activa.**

- [x] Interfaz de búsqueda con perfume original y marca opcional.
- [x] Selección explícita de coincidencia y vista previa editable; no se importa automáticamente el primer resultado.
- [x] Normalización de identidad, concentración cuando esté disponible, familia olfativa, pirámide y metadatos de evidencia.
- [x] Aplicación limitada a campos de referencia y notas; solo completa campos vacíos y no reemplaza datos manuales/comerciales.
- [x] Vista previa Admin presenta estado `reported`, fuente, atribución, licencia CC BY 4.0, enlaces seguros a fuente/licencia y aviso de no respaldo/derechos de terceros.
- [x] Versiones de caché renovadas para `admin-v2.js` y `admin-fragrance-assistant.mjs`; el HTML y la prueba de referencias verifican el nuevo token.
- [x] Endpoint `POST /api/admin/advisor/fragrance-search`, con validación de origen/sesión/permisos y respuesta cerrada.
- [x] Binding `JBAE_FRAGRANCE` agregado a `wrangler.api.toml`, apuntando al Worker privado `jbae-fragrance`.
- [x] Adaptador privado en [JBAE PR #318](https://github.com/JASBH121101/JB-Expert-QA/pull/318): `POST /v1/fragrance/search`, importando biblioteca e índice originales de JBAE, sin duplicar su algoritmo.
- [x] Contrato acotado: máximo seis coincidencias, consulta de 2–120 caracteres, marca opcional de hasta 80 caracteres y cuerpo máximo de 4 KiB.
- [x] Bundle Wrangler real validado con `deploy --dry-run`, sin despliegue; último bundle observado: 963.29 KiB / 214.47 KiB gzip.
- [x] JBAE CI en HEAD `f553446e6b1e9d73333b9110d62294737956754f`: Core validation, Node 22/24, Security QA, package distribution, JB Engines Certification, Block 7 y Wrangler bundle — **SUCCESS**.
- [x] El adaptador consulta el snapshot local Scento del 2026-10-29. No es búsqueda web en vivo; proveedores externos no están conectados en esta entrega.
- [x] Atribución del dataset y enlace CC BY 4.0; claims importados continúan en evidencia `reported`, sin elevarse a `verified`.
- [x] El payload y la vista previa informan que Scento no respalda ni avala a JBAE/JB Parfums y que la licencia de la base no concede automáticamente derechos sobre marcas, imágenes u otros derechos de terceros.
- [ ] Fusionar y desplegar el Worker privado JBAE después de las aprobaciones correspondientes; confirmar que pertenece a la misma cuenta Cloudflare que MAISON JB.
- [ ] Confirmar el binding en los entornos objetivo y ejecutar pruebas E2E desde Admin con el servicio desplegado.
- [ ] Validar marca/edición/concentración, coincidencias ambiguas, resultados parciales, sin resultados y fallo upstream con el servicio desplegado.
- [ ] Ampliar descubrimiento en vivo solo mediante proveedores autorizados y configurados por separado.
- [ ] Estela, intensidad, duración y ocasiones permanecen vacías si JBAE no aporta evidencia admisible; no se inferirán por concentración ni nombre.

**Propiedad y distribución:** `UNLICENSED` en `@jb/advisor-engine` describe que no se ha otorgado una licencia de redistribución pública. No impide al propietario usar e integrar internamente su propio código. Esta integración no publica el paquete en npm ni concede derechos públicos de redistribución. El dataset Scento tiene condiciones separadas (CC BY 4.0), con atribución, aviso de no respaldo y reserva de derechos de terceros.

**Disponibilidad real:** mientras el Worker `jbae-fragrance` no esté desplegado y el binding esté configurado en el entorno objetivo, la ruta de MAISON JB responde 503 de forma segura. La búsqueda no guarda ni modifica el producto.

### Bloque E — Certificación y regresión
- [x] Auditoría de dependencias del HEAD auditado: SUCCESS.
- [x] Pruebas seleccionadas de contrato/migración y validación de configuración/bundle Worker: SUCCESS.
- [x] JB Expert QA ejecutó su auditoría del proyecto y las auditorías visuales/responsive previas al punto de fallo: SUCCESS.
- [x] Product Image Cutout, Framing and Catalog Tests: SUCCESS en el HEAD auditado.
- [x] Production API smoke test: SUCCESS en el HEAD auditado.
- [ ] Repetir la certificación completa después de este ajuste y de todas las implementaciones restantes.
- [x] La auditoría funcional del catálogo, configuraciones y contactos pasó en la ejecución `49444295843` (paso 29: SUCCESS). La ejecución integral quedó cancelada en el paso 32 de JB Expert QA; no equivale a certificación completa.
- [ ] Repetir todos los jobs sobre el HEAD actual, incluidos los pasos cancelados/omitidos y la nueva navegación inline.
- [ ] Ejecutar regresión de formularios operativos, compras, pagos, créditos, gastos, clientes, proveedores, PDF, pedidos y «Mi cuenta».
- [ ] Completar responsive 320–1440 px, pruebas físicas, accesibilidad, RBAC, consola, rendimiento y caché.
- [ ] Confirmar que «Mi cuenta» es la única capa modal pública y registrar SHA exacto certificado con enlaces de workflows.

**Incidencia anterior resuelta en CI:** el workflow `49442818251` había fallado en el paso 29 por la comprobación del estado de categoría. En la ejecución posterior `49444295843`, ese mismo paso terminó SUCCESS. La ejecución posterior fue cancelada en el paso 32 (JB Expert QA responsive/accesibilidad); los pasos condicionados posteriores quedaron omitidos. Además, la revisión detectó y corrigió una etiqueta `link` sin cierre en `public/index.html`; el cambio está en el commit `129bcf8` y aún debe certificarse.

**Reglas de release:** no fusionar mientras falte implementación o certificación; no desplegar a producción antes de que todos los checks requeridos sean SUCCESS sobre el HEAD exacto; no ejecutar migraciones ni escrituras de prueba en Neon/R2 de producción; no incorporar servicios pagados; esperar aprobación expresa antes de merge/deploy; después del merge, correr QA post-merge y verificar el despliegue real.

## 4. Arquitectura y límites de JBAE conocidos

- Repositorio del motor: `JASBH121101/JB-Expert-QA`, paquete `packages/advisor-engine`.
- Paquete inspeccionado: `@jb/advisor-engine` v0.1.1, ESM, Node >=22 y sin dependencias runtime de terceros en su núcleo.
- JBAE contiene lógica propia de dominio Fragrance Advisor, normalización/matching, evidencia, biblioteca local e índice de catálogo.
- La biblioteca local integra el snapshot Scento Perfume Database del 2026-10-29, con licencia CC BY 4.0 y atribución documentada.
- El núcleo clasifica/rankea candidatos suministrados; la búsqueda en vivo depende de proveedores configurados por separado. El Worker inicial de PR #318 consulta únicamente el catálogo local.
- PR #318 agrega una superficie HTTP interna para Cloudflare Service Binding; no publica JBAE como API pública ni como paquete npm.
- La metadata `UNLICENSED` restringe la redistribución pública no autorizada; no bloquea el uso interno del propietario de su propio código.
- La compatibilidad y el bundle del Worker deben quedar certificados por CI antes de cualquier despliegue.
- Los datos de Scento se mantienen como evidencia `reported`; presencia de un campo o ranking no significa verificación independiente.
- No inventar notas, versiones, fuentes, rendimiento ni resultados de búsqueda.

## 5. Archivos y módulos relevantes ya identificados

- `public/admin/index.html`
- `public/assets/admin-v2.js`
- `public/assets/maison-jb-admin-compact.css`
- `public/assets/admin-fragrance-assistant.mjs`
- `public/assets/hero-carousel-intelligence.mjs`
- `public/assets/store.js`
- `src/worker/index.mjs`
- `src/domain/admin-rbac.mjs`
- `wrangler.api.toml`
- `tests/admin-fragrance-assistant.test.mjs`
- Pruebas de contrato del carrusel, RBAC, catálogo, responsive y encuadre de imágenes.

## 6. Estado de CI y release

### MAISON JB — código en HEAD `588b50e1cd55290045d3c445ef3ba901b8adbf56`

El HEAD del PR es `5262f0a76200f1328843a10aab2f4fe9d3595d41`; ese commit solo actualizó este checkpoint, sin cambios de código funcional.

Ejecuciones asociadas al HEAD actual del PR:
- Product Image Cutout, Framing and Catalog Tests — run `49454120842`: **SUCCESS**.
- Production API smoke test (CORS + Access) — run `49454120811`: **SUCCESS**.
- JB Expert QA — run `49454120818`: **IN_PROGRESS**. Setup Node 24, instalación, contratos/migración, bundle Worker de MAISON, auditoría del proyecto y preparación Chromium: **SUCCESS**. En el último sondeo estaba ejecutando **Comparar rendimiento y accesibilidad con Chromium**. No hay fallos reportados en este run, pero todavía faltan las etapas posteriores: medición pública GET, preview visual, responsive/accesibilidad, ocho módulos Admin, PWA, catálogo, pedidos/PDF y reportes.
- En la revisión de código anterior `f51255220601b33ebf7a9243ec50a3479600c872`, la comparación Chromium sí terminó **SUCCESS** tras corregir la espera del selector de diseño PDF. El run actual repite esa comprobación sobre la revisión más nueva.

### Correcciones QA ya incorporadas
- [x] Corregida la aserción obsoleta de navegación inline en `tests/admin-inline-operations.test.mjs`.
- [x] Corregido el comparador Chromium para reconocer tanto el selector PDF como `<dialog>` en baseline y panel inline en la rama.
- [x] Actualizados los identificadores de caché del Admin tras los cambios de evidencia JBAE.
- [ ] Completar y revisar run `49454120818`; reparar cualquier regresión que aparezca y registrar su resultado final sobre el HEAD exacto.

### JBAE — PR #318
- Pull request [#318](https://github.com/JASBH121101/JB-Expert-QA/pull/318), rama `feat/jbae-private-fragrance-worker-20261215`, permanece Draft, abierto, sin merge y sin deploy.
- En HEAD `f553446e6b1e9d73333b9110d62294737956754f`, Worker Wrangler bundle, Security QA, Core validation, Node.js 22/24, package distribution, JB Engines Certification y Block 7 — **SUCCESS**.
- El Worker empaqueta correctamente, pero no se publica ni se despliega en esta etapa.

**Reglas de release:** no fusionar ninguno de los PR mientras falte implementación o certificación; no desplegar a producción antes de que todos los checks requeridos estén SUCCESS sobre el HEAD exacto; no ejecutar migraciones ni escrituras de prueba en Neon/R2 de producción; no incorporar servicios pagados; esperar aprobación expresa antes de merge/deploy; después del merge, correr QA post-merge y verificar el despliegue real.

## 7. Orden de trabajo acordado

La comparación del código y las pruebas evita reconstruir el Bloque A, la navegación por submódulos, la primera etapa del carrusel y la UI/API segura de JBAE. Los ocho diálogos Admin ya están convertidos en secciones integradas; ahora corresponde certificar sus flujos reales.

1. Terminar y corregir la auditoría E2E de los ocho paneles Admin: abono de gasto, pago de crédito, revisión previa al guardado, perfil de cliente, diseño PDF, perfil proveedor, recepción de compra y pago a proveedor. Validar retorno a la vista de origen, foco, Escape, scroll y teclado.
2. Completar la segunda etapa del carrusel por ocasión/familia, con señales de disponibilidad/demanda/temporada solo cuando haya datos confiables; mantener la selección bajo control del propietario.
3. Certificar PR #318 y el bundle del Worker privado; dejar el binding MAISON JB conectado al servicio `jbae-fragrance`. `UNLICENSED` no bloquea el uso interno del propietario ni requiere publicar el paquete.
4. Ejecutar certificación integral responsive, accesibilidad, seguridad/RBAC, contratos, imágenes, API, navegación y regresión sobre un único HEAD definitivo.
5. Solo después de todos los checks SUCCESS, solicitar aprobación expresa para fusionar y desplegar; después ejecutar QA post-merge.

**Estado final del checkpoint:** PR #359 abierto y Draft. Admin compacto, navegación pública sin ventanas (asesor, pedido y visor), conversión en código de los ocho paneles operativos Admin, modos iniciales del carrusel y UI/API protegida de JBAE están incorporados. La certificación E2E de los paneles sigue pendiente; también certificar/fusionar/desplegar el Worker privado JBAE y comprobar su binding real, la segunda etapa de inteligencia y la certificación integral del HEAD actual. `UNLICENSED` no es un bloqueo para el uso interno del propietario.


## 8. Política QA por impacto — ajuste del 15-12-2026

**Regla operativa:** cada cambio ejecuta las pruebas directas de su componente, el cierre de dependencias que realmente consume y la regresión justificada de sus integraciones. No se debe activar una batería completa de un área solo porque el archivo pertenezca a Admin o al catálogo. La certificación integral permanece separada y se reserva para una solicitud explícita de QA integral o una certificación final de motor/ecosistema.

### Corrección aplicada en este checkpoint
- [x] Separar la modificación del auditor `scripts/audit-public-commercial-flow.mjs` de la ejecución del recorrido comercial completo.
- [x] Cuando cambia el propio auditor comercial, ejecutar únicamente `tests/public-commercial-flow.test.mjs` para validar el contrato del auditor.
- [x] Reservar la auditoría de navegador `publicCommercialFlow` para cambios en las superficies funcionales que protege (por ejemplo, vista de pedido, estilos de vistas inline, runtime de ventas/pedidos), o para una certificación integral explícita.
- [x] Añadir pruebas del selector que verifican que editar el auditor no inicia preview, motor Playwright, pedidos, pagos, ventas, inventario ni finanzas.
- [x] Añadir una aserción de alcance para `public/assets/advisor-ui.js`: contratos de asesor y experiencia pública, sin activar la auditoría de pedidos/pagos/ventas.

### Límites y garantías
- No se eliminan aserciones ni se rebajan criterios PASS/FAIL.
- Un cambio funcional en pedidos/checkout sigue activando sus contratos y auditorías correspondientes.
- Un cambio del propio script de auditoría valida el script, no repite automáticamente el flujo productivo que el script inspecciona.
- Los cambios de workflow/selector ejecutan la prueba de política QA; los archivos sin mapa siguen bloqueando CI hasta recibir una regla explícita.
- Los cambios en dependencias, Worker, RBAC, base de datos, imágenes, PDF, navegación, asesor y carrusel mantienen sus rutas de certificación independientes.
- La certificación integral no se considera completada por CI verde parcial ni por el éxito de una suite aislada.

### Pendiente de evidencia
- [ ] Confirmar que la nueva prueba `tests/qa-scope-selector.test.mjs` pasa en Actions sobre el SHA resultante.
- [ ] Revisar la lista real de suites seleccionadas por el diff de la PR #359 después del ajuste; los componentes funcionales que sí cambiaron conservan su certificación de impacto.
- [ ] Registrar resultados PASS/FAIL/PENDING y SHA exacto del nuevo HEAD. No fusionar ni desplegar sin aprobación expresa.


## 9. Corrección del visor y granularidad QA — 15-12-2026

### Hallazgo del último fallo
- La auditoría comercial buscaba `dialog.product-image-lightbox` y consultaba la propiedad nativa `dialog.open`.
- La implementación real del visor crea `section.product-image-lightbox[role="region"]`, con estado accesible `aria-hidden`, pantalla completa mediante CSS y cierre por Escape.
- El fallo de Actions era una incompatibilidad del selector/assert del auditor con el contrato vigente del componente; no demostraba que el visor estuviera roto.

### Ajustes incorporados en este checkpoint
- [x] El E2E identifica el visor como región accesible, comprueba que ocupa el viewport y valida el estado abierto.
- [x] La comprobación de cierre con Escape valida `hidden`, `aria-hidden` y restauración de scroll, sin exigir una API nativa de `<dialog>` que el componente no utiliza.
- [x] Se agregó una prueba de contrato para impedir que vuelva el selector obsoleto `dialog.product-image-lightbox`.
- [x] Editar los auditores Admin móvil, catálogo, PWA o hero ejecuta las pruebas de contrato asociadas, no la auditoría de navegador completa por el mero hecho de editar el script.
- [x] La navegación interna del catálogo Admin ejecuta los contratos de menú, operaciones inline y navegación; no dispara el recorrido completo de CRUD, configuración, compras y contactos.
- [x] Los cambios de CSS de las vistas inline públicas ejecutan contratos de experiencia pública y asesoría, no el flujo completo de pedidos/pagos/ventas.
- [x] Los cambios funcionales de `admin-v2.js`, navegación operativa Admin, checkout público, storefront y Worker conservan las auditorías de impacto que corresponden a las superficies funcionales modificadas.

### Estado de certificación
- [ ] Ejecutar y revisar la suite de contratos seleccionada sobre el nuevo HEAD.
- [ ] Confirmar que el E2E del visor y el recorrido comercial completo terminan PASS.
- [ ] Revisar de nuevo la lista de pasos ejecutados para confirmar que ningún auditor no relacionado se active por editar su propio script.
- [ ] Registrar SHA y evidencia PASS/FAIL/PENDING. PR #359 sigue abierta y Draft; sin merge ni despliegue.


### Seguimiento E2E del visor — evidencia del 15-12-2026
- El selector corregido del visor ya abrió y cerró correctamente: la sección terminó con `hidden=true` y `aria-hidden=true`.
- El nuevo fallo se redujo a una expectativa incorrecta del test: esperaba volver al scroll inicial del recorrido (`620px`), pero el componente guarda y restaura el scroll exacto existente cuando se abre el visor (en esta ejecución, `1964px`).
- El auditor ahora captura `window.scrollY` inmediatamente antes de abrir el visor y compara el cierre contra ese valor real. No se altera el comportamiento de producción para acomodar una expectativa global anterior.
- [ ] Confirmar el siguiente run completo, incluido el E2E comercial.
