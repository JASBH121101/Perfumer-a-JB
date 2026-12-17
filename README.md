# MAISON JB — Repositorio y checkpoint operativo

> **Checkpoint operativo vigente (17-dic-2026):** [Auditoría de motores, MAISON JB Intelligence Layer, mejoras integradas y certificación pendiente](docs/CHECKPOINT-2026-12-16-INTELLIGENCE.md). Este documento registra la línea base actual de JBAE, Carousel Intelligence y el mapa de impacto de QA. Los estados históricos que siguen más abajo no deben usarse como estado actual.
>
> **Roadmap activo de motores (FASE A COMPLETADA · FASE B1 EVIDENCE LEDGER COMPLETADA · FASE B2 PENDIENTE):** [Mejoras de JB Advisor Engine y Carousel Intelligence dentro de Perfumería JB](docs/CHECKPOINT-FUTURE-MOTORS-PERFUMERIA-JB.md). PR #394 está fusionada y sus workflows completos terminaron SUCCESS. Se trabaja solo en estos dos motores dentro de este repositorio; catálogo público/Admin siguen siendo prioridad de producto. Los repositorios independientes JB Expert QA, JB Security Guard y JB Resilience Engine quedan fuera de alcance.

## Estado operativo vigente — actualización 16-dic-2026

- **Base funcional tras PR #385:** `092a38b6889f58a192fca1b7f3f2575bfc27e9cd`. Después se integraron los checkpoints y regresiones mediante PR #382, #386 y #387; el HEAD actual se consulta en la rama `main`.
- **PR #381:** MERGED. **PR #384:** MERGED en `99121b7565d44f5bd7b47109e6caf990a7586557`.
- **PR #385:** MERGED en `092a38b6889f58a192fca1b7f3f2575bfc27e9cd`.
- **PR #386:** MERGED en `1f3015703a25d1582e9b2363086011d243a36b79` (expectativas de tests y workflow full-suite).
- **PR #387:** MERGED en `a2a308fc04b38cad515040417de2397af825de0a` (regresiones del release actual).
- **PR #382:** MERGED en `7ec72d15ea2c75a3e7c465e7dbecfb64d50bb654` (checkpoint actualizado).
- **JB Expert QA / JBAE Worker PR #326:** MERGED en [JB-Expert-QA](https://github.com/JASBH121101/JB-Expert-QA/pull/326), commit `6653e856d3f7df7f274f86316d2d3534dc346b88`. Matriz completa: 30/30 SUCCESS; Worker bundle: 9/9 PASS.
- **JBAE Admin:** el asistente ya normaliza concentración, público, familia, perfiles, notas, ocasiones, temporadas, intensidad, proyección, estela y longevidad cuando el proveedor entrega esos datos. Genera descripción comercial basada solo en atributos recuperados; conserva la revisión manual y no toca precio/inventario/publicación.
- **Carousel Intelligence:** carrusel lineal por fragancia, copy sincronizado con el producto y sus ocasiones guardadas, rotación 6,5 s, pausa/controles, filtro de disponibilidad con «Todas». El carrusel consume la ficha estructurada; no ejecuta investigación externa por sí mismo.
- **Búsqueda Honor & Glory:** el Worker ahora prueba variantes acotadas en inglés/español y conserva la identidad original del proveedor. Pruebas sintéticas: 9 PASS, 0 FAIL. Esto valida la lógica de alias, no garantiza que cualquier perfume esté en la fuente externa.
- **Certificación:** PR #384 y #385 tienen sus checks de proyecto aprobados. El PR #326 tiene el Worker bundle y pruebas sintéticas aprobados; falta terminar la matriz completa de JB Expert QA antes de considerarlo certificado.
- **Despliegue:** el Worker desplegado en Cloudflare sigue siendo una versión anterior (deployment del 15-dic); la inspección de Cloudflare solo muestra binding entrante desde `perfumeria-jb-stage`. No hay evidencia de que el código recién fusionado esté desplegado ni conectado a producción. Se requiere despliegue privado de staging y prueba real antes de habilitar producción.

---


## Historial previo (referencia; no usar como estado actual)

## Checkpoint de QA — cierre de validación PR #381 · 16-dic-2026

**PR:** [#381 — recomendaciones por ocasión, zoom y filtros móviles](https://github.com/JASBH121101/Perfumer-a-JB/pull/381)  
**Rama:** `feat/maison-occasion-zoom-ux` → `main`  
**SHA funcional validado:** `a3a43d6392dc1f98c145f182151ca1d2156d1588`  
**Estado:** CI y QA automatizado del alcance aprobados · PR abierta · sin merge · sin despliegue.

### Evidencia verificada sobre el SHA funcional

- **JB Expert QA — run [#49894896726](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49894896726): SUCCESS.**
  - Cobertura estática completa: `analysisScope.complete = true`.
  - Score estático: **96/100**, con umbral configurado de **80/100**.
  - Auditoría estática y visual: **41 pasos SUCCESS, 0 FAIL y 3 SKIPPED**.
  - Pasaron contratos/migraciones, bundle del Worker sin despliegue, auditoría estática, comparación de rendimiento/accesibilidad, auditorías responsive del catálogo y Admin, matriz responsive de los ocho módulos Admin, PWA/offline, configuración sintética, navegación/historial, visor, campañas, flujo comercial WhatsApp/PDF y foco del asesor.
- **Product Image Cutout, Framing and Catalog Tests — run [#49894896743](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49894896743): SUCCESS.** Suite: **177 PASS, 0 FAIL**.
- **Production API smoke test — run [#49894896754](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49894896754): SUCCESS.** Se validaron rutas públicas, CORS, conexión de base de datos, lectura del catálogo y autorización de rutas privadas.
- Las pruebas específicas confirman el campo `longevity` en la plantilla de perfumes versión 11, persistencia de valores permitidos y rechazo de valores no permitidos.
- Las pruebas de ocasiones confirman selección múltiple, prioridad de etiquetas guardadas en Admin, respeto de una selección vacía, recomendaciones iniciales y navegación del carrusel.
- Las pruebas del visor confirman doble toque 1×/2.5×, distinción entre toque y arrastre, pinch, pan y zoom con rueda en la auditoría de navegador.

### Pasos omitidos y límites de esta evidencia

- **SKIPPED:** bloqueo de mapa de impacto, auditoría agregada general responsive/accesibilidad y publicación de galería visual opcional. Las auditorías específicas responsive/accesibilidad de catálogo y Admin sí terminaron SUCCESS. Un paso omitido no se contabiliza como PASS.
- La evidencia visual procede de Chromium y automatización del workflow; no hay una inspección manual documentada en teléfonos y equipos físicos.
- Se observaron avisos de deprecación de `punycode` y de acciones configuradas para Node 20 ejecutadas bajo Node 24. No provocaron fallos en esta ejecución.

### Decisión de release

**QA automatizado del alcance de PR #381: PASS.** Esto no certifica por sí solo el motor JB Expert QA completo ni todo el ecosistema Perfumería JB. Mantener PR sin merge y sin despliegue hasta completar la comprobación manual pendiente y obtener aprobación expresa para la liberación.

---



**Estado vigente:** [PR #381 — recomendaciones por ocasión, zoom de fotografía y filtros móviles](https://github.com/JASBH121101/Perfumer-a-JB/pull/381)  
**Rama:** `feat/maison-occasion-zoom-ux` → `main`  
**Última revisión del PR:** 16-dic-2026 15:08 UTC  
**Estado de release:** abierto · mergeable según GitHub · **sin merge · sin despliegue · NO CERTIFICADO**.

> Este bloque sustituye como fuente de verdad a los estados históricos que aparecen más abajo. Las cifras y resultados antiguos corresponden a otros HEAD/PR y no certifican el PR #381.

## Checkpoint actual — PR #381

### Resumen de estado

| Área | Estado | Evidencia / pendiente |
|---|---|---|
| Recomendaciones por ocasión | **Implementado en la rama** | Navegación por ocasiones y carrusel dinámico; falta ejecutar pruebas y comprobarlo visualmente. |
| Asignaciones iniciales | **Implementadas en la rama** | Good Girl Clásico: cita romántica, salida nocturna y formal. Born in Roma: salida nocturna, fiesta/eventos y cita romántica. |
| Prioridad de Admin | **Implementada en la rama** | Las etiquetas explícitas guardadas en Admin prevalecen sobre las asignaciones iniciales. Falta probar persistencia real del formulario. |
| Selector múltiple de ocasiones | **Implementado en la rama** | Checkboxes para elegir varias ocasiones; falta validar edición, guardado y recarga del producto. |
| Zoom de fotografía del carrusel | **Integración de código identificada** | El carrusel está dentro de `#catalogo`, raíz donde se inicializa el visor compartido. Falta probar toque, pinch/drag, doble toque, rueda, cierre y restauración de scroll en navegador real. |
| Tamaño de fotografía | **CSS implementado** | Se amplió la columna de imagen manteniendo proporción; falta inspección visual en móvil y escritorio. |
| Filtros móviles | **CSS implementado** | Cuatro filtros con altura/alineación compacta; falta verificación en tamaños reales, incluidos 320–380 px. |
| Pruebas automatizadas nuevas | **Añadidas, no ejecutadas** | Hay asserts para recomendaciones, Admin, carrusel y estilos; no existe evidencia de que la suite haya terminado PASS sobre el HEAD actual. |
| CI / JB Expert QA | **PENDIENTE** | No hay ejecución de workflow ni estado de checks registrado para el HEAD revisado. |
| Revisión visual móvil/PC | **PENDIENTE** | No se ha documentado una sesión visual reproducible ni capturas de evidencia. |
| Merge y despliegue | **BLOQUEADOS** | No fusionar ni desplegar hasta completar certificación y recibir aprobación expresa. |

### Cambios que contiene la rama

- Recomendaciones editoriales organizadas por ocasión, con selector de ocasión y carrusel.
- Asignaciones de inicio para Good Girl Clásico y Born in Roma; no son una clasificación definitiva ni sustituyen la futura mejora de los motores inteligentes.
- Campo de Admin «Ocasiones recomendadas» como selección múltiple.
- Activación del visor compartido desde las fotografías de las recomendaciones.
- Mayor espacio visual para las fotografías del carrusel.
- Ajustes compactos y alineados para los filtros móviles.
- Pruebas contractuales añadidas/ajustadas para estas capacidades.

### Lo que NO está incluido en este PR

- No se ha mejorado todavía el motor inteligente de asesoría ni el motor de registro/clasificación automática de productos.
- Las asignaciones de Good Girl y Born in Roma son datos iniciales curados; no representan inteligencia automática avanzada.
- No se afirma que las recomendaciones estén calibradas con demanda, temporada o comportamiento de clientes.
- No se han validado visualmente todos los dispositivos ni se ha certificado el comportamiento real de gestos de zoom.

### Plan de certificación pendiente

1. **Integridad y alcance:** revisar el diff completo de los 27 archivos y confirmar que no se sobrescribieron versiones de caché, estilos o funcionalidades previas.
2. **Pruebas unitarias/contractuales:** ejecutar `npm test` (script: `node --test tests/*.test.mjs`) en entorno compatible con Node `>=24`; guardar salida y resultado.
3. **Pruebas específicas:** verificar las asignaciones de ocasión, prioridad de etiquetas Admin, selector múltiple, navegación/carrusel y activación del visor.
4. **Integración del visor:** probar desde una tarjeta del carrusel el toque para ampliar, pinch/zoom y desplazamiento táctil, doble toque, rueda/zoom con cursor en escritorio, Escape/cierre y restauración del scroll.
5. **Responsive visual:** inspeccionar 320, 360, 390/ Android y escritorio; revisar desbordes, recortes, proporción de botella, legibilidad y alineación de filtros.
6. **Regresión:** comprobar catálogo, filtros, navegación de ficha, Admin, persistencia de producto y consola sin errores.
7. **CI:** ejecutar los workflows requeridos y revisar que todos terminen en SUCCESS sobre el SHA exacto candidato a certificar. Un test local aislado o CI parcial no equivale a certificación integral.
8. **Cierre:** registrar SHA, ejecuciones, evidencias PASS/FAIL/PENDING; solo entonces solicitar aprobación para merge y despliegue. Después del merge, ejecutar QA post-merge y verificar producción.

### Criterio de aprobación

**No declarar CERTIFICADO** hasta disponer de pruebas ejecutadas y aprobadas, revisión visual documentada en móvil y escritorio, regresión de las integraciones afectadas y checks requeridos en SUCCESS sobre el mismo HEAD. Si una prueba falla, registrar el fallo y corregirlo; no reducir aserciones ni ocultar fallos para obtener un verde artificial.

---

## Historial técnico previo (referencia, no estado vigente)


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
- La priorización por demanda y temporada sigue pendiente; no se deben simular señales no disponibles.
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
| Etapa adicional de inteligencia: demanda y temporada | **Pendiente**. | Implementar solo señales disponibles y confiables; explicar cada recomendación y mantener la selección final bajo control del propietario. |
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
6. Completar siguiente etapa de inteligencia: demanda y temporada únicamente cuando existan datos confiables; explicar cada recomendación y mantener la selección del propietario.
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

### Bloque C — Descubrimiento y selección inteligente por ocasión
- [x] Una sola sección «Para cada ocasión», ubicada después del catálogo completo y antes de La Casa.
- [x] Retirados los bloques redundantes de familias olfativas y líneas comerciales; los filtros de tipo, clasificación y familia siguen disponibles para explorar el catálogo.
- [x] La sección agrupa únicamente productos publicados/devueltos por el catálogo con etiquetas de ocasión (`timesOfDay`) registradas explícitamente en Admin y al menos dos productos por ocasión.
- [x] Ranking determinista por cobertura olfativa registrada y disponibilidad real (`available`, `on_order`, `out_of_stock`), con desempate estable.
- [x] Cada recomendación expone su motivo y la sección explica los criterios; cuando no hay señales fiables se conserva el orden del catálogo.
- [x] Demanda y temporada quedan fuera del ranking hasta que existan métricas verificables y trazables. No se infieren ocasiones, notas ni rendimiento.
- [x] Tarjetas horizontales compactas y accesibles en móvil, con altura flexible, contenido legible y fotografía sin deformación ni recorte.
- [x] Pruebas unitarias para ocasiones explícitas, múltiples etiquetas, disponibilidad, motivos, fallback y ausencia de invención.
- [x] La selección solo ordena productos ya publicados/devueltos; no modifica stock, precio, publicación, pedidos ni decisiones del propietario.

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

## Consolidación selectiva PR #305 + PR #264 → PR #375 — 16 de diciembre de 2026

### Decisión por calidad
- **PR #305:** el flujo de preparar/revisar transparencias de fotografías existentes, conservar el original y almacenar el derivado hermano ya estaba integrado en la arquitectura actual de #375. No se duplicó. Se añadió el incremento real de calidad que faltaba: limpieza esperada de derivados creados por la sesión ante rechazo explícito del guardado (4xx), y preservación de medios ante resultado ambiguo de red/servidor para evitar borrar una foto que un producto ya guardado pudiera referenciar.
- La limpieza del editor espera la respuesta del Worker, informa fallos y solo elimina el derivado temporal de esa sesión. El original R2 nunca se sobrescribe. Se actualizó la versión de caché PWA del Admin y se añadieron pruebas para original inexistente, variante duplicada, MIME no permitido, limpieza y preservación ante resultado ambiguo.
- **PR #264:** no se portó código. #375 ya dispone de facetas independientes de tipo de producto, clasificación comercial y familia comercial, consultas PostgreSQL/Site Engine y persistencia en URL/historial. La rama antigua de #264 rechaza `out_of_stock`, mientras #375 lo admite; traerla habría degradado la funcionalidad.
- Durante la certificación integral se hicieron dos refactorizaciones de calidad necesarias para respetar el límite del motor JB Expert QA (700 líneas): se eliminó el doble bloqueo de scroll de la cuenta de cliente y se separó el selector QA puro de su adaptador CLI. Se mantuvo el umbral original; no se bajaron exigencias ni se silenciaron hallazgos.

### Certificación integral final
- **HEAD certificado:** `6d8cad8241d8ad7101ad543c9478ea6c4b8e6201`.
- **JB Expert QA — PR run #5310:** SUCCESS. Suite completa: **1,346 PASS / 0 FAIL**. El `project-cli` ejecutó 35 reglas, sin errores de reglas, y aprobó **80/100** con mínimo configurado **80**. Especialistas: calidad de código 35, seguridad 100, dependencias 100, base de datos 90 e idioma 100. Sin bloqueo crítico, error de ejecución ni especialista sin ponderación.
- **Product Image Cutout, Framing and Catalog Tests — run #2229:** SUCCESS, **167 PASS / 0 FAIL**.
- **Production API smoke test (CORS + Access) — run #2770:** SUCCESS.
- El workflow integral completó en PASS la comparación Chromium de rendimiento/accesibilidad, medición de producción solo GET, preview aislada, centrado del hero, render de escenarios visuales, responsive/accesibilidad del catálogo, hero estático, Admin simulado, matriz responsive de ocho módulos Admin, navegación fija, PWA offline, configuración sintética, recorrido móvil Admin, matriz de campañas, funciones del catálogo, navegación/historial, visor, foco del asesor, flujo WhatsApp/PDF y auditoría responsive/accesibilidad final.
- Evidencia de recorridos funcionales: Admin móvil **74/74**, matriz responsive de ocho módulos **74/74**, navegación fija Admin **42/42**, PWA **13/13**, configuración de catálogo **25/25**, navegación del catálogo **37/37**. La auditoría browser Chromium cubrió 6 viewports y 2 temas sin viewports fallidos; los hallazgos informativos no bloquearon la certificación.
- La medición pública de producción fue de solo lectura; no ejecutó escrituras de pedidos, productos, clientes, pagos, Neon ni R2.
- Artefacto de evidencias: `perfumeria-jb-qa-reports`, run #5310 (85,403,615 bytes; disponible por 24 horas desde su publicación).

### Estado de integración y despliegue
- #305 y #264 están **cerrados sin merge**, con comentarios que documentan por qué su valor se consolidó o ya estaba superado.
- #375 sigue **abierto y mergeable**. A la hora de este checkpoint, todavía no se ha fusionado ni desplegado a producción.
- El merge y el despliegue deben realizarse sobre el HEAD certificado; después corresponde verificar Pages, Worker/API, catálogo público, Admin/PWA y preservar el hero MAISON JB.

## Checkpoint PR #381 — MAISON JB / ocasiones y zoom — 16-12-2026

### Corrección aplicada
- Se corrigió el parser de escala del auditor de imágenes. La expresión regular anterior estaba sobre-escapada y devolvía escala 1 aunque el visor hubiera aplicado el zoom real.
- Se añadió una prueba unitaria para el doble toque: alterna entre 1× y 2.5× y vuelve a 1×.
- No se desactivó ni se rebajó ninguna comprobación del visor.

### Evidencia verificada sobre el HEAD funcional `9d4e70fc9849b587188da1943c1ea5db5c25e524`
- **Product Image Cutout, Framing and Catalog Tests — run #49885349765:** PASS, 177 pruebas, 0 fallos.
- **Production API Smoke Test — run #49885349978:** PASS.
- **JB Expert QA — run #49885350050:** 39 pasos PASS; el único paso fallido fue el veredicto final del score estático.
- **Visor de imágenes:** PASS, 21/21 comprobaciones. Doble toque 2.5×, segundo doble toque 1×, pinch 1.75×, paneo sin alterar la escala, rueda de ratón, Escape, cierre y Back de Android; sin fallos de limpieza de imagen, scroll o foco.
- **Catálogo público:** auditoría responsive/accesibilidad PASS, 6/6 combinaciones de viewport, 2 temas, 0 viewports fallidos.
- **Admin simulado:** auditoría responsive/accesibilidad PASS, 6/6 combinaciones, 0 viewports fallidos.
- **Admin móvil:** auditoría funcional PASS; 74 comprobaciones.
- **Matriz responsive Admin:** PASS; 74 comprobaciones.
- **Navegación fija Admin:** PASS; 42 comprobaciones.
- **PWA y fallback offline:** PASS; 13 comprobaciones.
- **Configuración sintética de catálogo:** PASS; 25 comprobaciones.
- **Navegación del catálogo:** PASS; 48 comprobaciones.
- **Flujo comercial público:** PASS; 67 comprobaciones.
- También pasaron las comprobaciones de campañas/plantillas, hero, asesor, catálogo, historial y pedido WhatsApp/PDF.
- La medición contra producción fue solo GET y confirmó cero escrituras API.

### Bloqueo real de certificación integral
- **Score JB Expert QA: 74/80.** El mínimo configurado sigue siendo 80. No se modificó el umbral ni se silenciaron hallazgos.
- El análisis ejecutó 35 reglas, sin errores de reglas, con análisis completo de 417 archivos y 71 hallazgos.
- El score bajo se explica por deuda existente en la base: 14 alertas medias de tamaño de archivos que ya superaban 700 líneas en `main`; una detección HTTP alta sobre el namespace XML de SVG `http://www.w3.org/2000/svg` en `scripts/audit-maison-jb-carousel.mjs` (no es un endpoint ni tráfico de red); y dos alertas de índice FK en migraciones que ya tienen índice implícito por `UNIQUE(order_id)` y `PRIMARY KEY(user_id)`, respectivamente.
- Las dos migraciones y el script señalado no forman parte de los cambios de PR #381. No se añadieron índices duplicados ni se cambió el código para complacer falsos positivos.

### Estado
- **PR #381 permanece abierta y sin merge.**
- **No se desplegó a producción.**
- Las pruebas funcionales y visuales de esta rama pasaron; la certificación integral del ecosistema sigue **FAIL/PENDING** por el score estático 74/80. Hace falta una remediación separada de la deuda heredada y/o corregir los falsos positivos del analizador, manteniendo el mínimo de 80.
- Evidencia: [JB Expert QA run #49885350050](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49885350050), [Product Image suite #49885349765](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49885349765), [API smoke #49885349978](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49885349978).


## Seguimiento de certificación — PR #381 y duración de fragancia — 16-12-2026

### Corrección de `longevity`
- El formulario ya no depende de un campo dinámico que la plantilla NEXORA desconoce: `longevity` ahora está declarado en la plantilla oficial de Perfumes, versión **11**.
- Opciones permitidas: `4–6 horas`, `6–8 horas`, `8–10 horas`, `10+ horas` y `Por confirmar`.
- `prepareAdminProduct` valida la selección con el contrato de la plantilla; una opción inválida sigue siendo rechazada.
- Se añadió regresión para que el contrato del formulario exponga el campo y para que el registro conserve una duración válida.
- Se añadió comprobación de persistencia: `longevity` debe llegar a `attributes_json` al guardar el producto.
- No requiere migración SQL: los atributos del producto ya se guardan como JSON y se leen desde el mismo objeto.

### Remediación de JB Expert QA
- Issue [#324](https://github.com/JASBH121101/JB-Expert-QA/issues/324) y PR [#325](https://github.com/JASBH121101/JB-Expert-QA/pull/325), ahora **Ready for review**.
- Commit certificado del motor: `09a72c14aea3c3fa3f0fc587a64d0ed4dba6b81a`.
- Evidencia en el motor: Block 7 PASS, 31/31 pruebas; score **83/80**; cobertura completa; 0 críticos. Security QA 16/16; regresión Linux/Windows con Node 22/24; Core Node 22/24 y matriz JB Engines Certification en SUCCESS.
- Se mantiene el mínimo 80, los pesos y penalizaciones. El baseline solo reconoce deuda heredada exacta; el crecimiento y archivos grandes nuevos siguen penalizados.

### Integración con esta PR
- El workflow de Perfumería JB queda fijado al commit certificado del motor `09a72c14aea3c3fa3f0fc587a64d0ed4dba6b81a`, en lugar del motor anterior `294d0f0027890a72fd1afb8107186bd16d2d4a27`.
- En el HEAD de código `b4e231d958cdea793b9660cb3947b63e34d64692`, la suite de imágenes y el smoke test de API dieron SUCCESS; la auditoría JB Expert QA estaba en cola cuando se preparó este checkpoint.
- Al cambiar el pin del motor se vuelve a ejecutar la auditoría integral sobre el motor corregido. El veredicto final de PR #381 queda pendiente de ese run.

### Estado de integración
- PR [#381](https://github.com/JASBH121101/Perfumer-a-JB/pull/381): abierta, sin merge.
- PR [#325](https://github.com/JASBH121101/JB-Expert-QA/pull/325): abierta, lista para revisión, sin merge.
- No se ejecutó despliegue a producción ni se aplicaron migraciones a Neon.
