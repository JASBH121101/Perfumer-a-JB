# MAISON JB — Checkpoint PR #359

**Fecha de actualización:** 15-dic-2026  
**PR:** [#359 — MAISON JB: compactar Admin, mejorar carrusel e iniciar motor olfativo](https://github.com/JASBH121101/Perfumer-a-JB/pull/359)  
**Rama:** `feat/remove-admin-storefront-modals-20261215`  
**Base:** `main` · `d55764ced3c845025ef296a75983b4480b05a087`  
**HEAD actual de implementación/pruebas:** `dab66c7d15a8cd829f2214a446884cf25a7be031`. Incluye refinamientos de carruseles móviles, filas compactas Admin, conversión de los ocho paneles operativos y actualización de las pruebas estructurales. La certificación integral sigue pendiente.  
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

### Bloque D — JBAE: servicio real e integración completa
**Interfaz, normalización, aplicación segura y endpoint protegidos ya están incorporados; el servicio real no está conectado.**
- [x] Interfaz de búsqueda, marca opcional, selección explícita de coincidencia y vista previa editable.
- [x] Normalización de identidad, concentración cuando venga disponible, familia, pirámide olfativa y metadatos de evidencia.
- [x] Aplicación limitada a campos de referencia y notas; completa solo campos vacíos y no reemplaza datos manuales/comerciales.
- [x] Endpoint `POST /api/admin/advisor/fragrance-search`, con validación de origen/sesión/permisos y respuesta cerrada.
- [ ] Configurar el binding `JBAE_FRAGRANCE`: no está presente en `wrangler.api.toml` ni en `wrangler.toml`; sin él, el endpoint responde 503 de forma segura.
- [ ] Resolver autorización/licencia: `@jb/advisor-engine` v0.1.1 declara `UNLICENSED`; no copiar, empaquetar, publicar ni desplegar ese código hasta autorización expresa.
- [ ] Verificar interfaces, adaptadores y dependencias reales para Workers; el paquete documenta que rankea candidatos suministrados y que la búsqueda en vivo requiere proveedores configurados separadamente.
- [ ] Implementar y desplegar el servicio aislado solo después de resolver licencia y compatibilidad; configurar binding en cada entorno necesario.
- [ ] Completar búsqueda local/proveedores permitidos, identidad por marca/edición/concentración, evidencia y estados de confirmación.
- [ ] Incluir perfiles/etiquetas y descripción solo cuando el origen los proporcione; estela, intensidad, duración y ocasiones permanecen vacíos si no hay respaldo.
- [ ] Pruebas end-to-end de búsqueda, coincidencia ambigua, ediciones, campos parciales, sin resultados, fallo de proveedor y preservación de todos los datos comerciales.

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
- Paquete inspeccionado: `@jb/advisor-engine` v0.1.1, ESM, declarado para Node >=22.
- El paquete contiene lógica de dominio Fragrance Advisor, normalización/matching, evidencia y biblioteca local.
- Incluye snapshot de Scento Perfume Database (2026-10-29, CC BY 4.0) y documentación de atribución.
- El motor clasifica/rankea candidatos suministrados; la investigación en vivo depende de proveedores configurados por separado.
- No se ha confirmado que el paquete sea una API HTTP pública lista para desplegar.
- La licencia `UNLICENSED` y compatibilidad Workers son bloqueos técnicos/legales pendientes.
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

Resultados más recientes asociados al HEAD `dab66c7d15a8cd829f2214a446884cf25a7be031`:
- Product Image Cutout, Framing and Catalog Tests — run `49450020634`: **SUCCESS**.
- Production API smoke test (CORS + Access) — run `49450020646`: **SUCCESS**.
- JB Expert QA — run `49450020750`: **IN PROGRESS** en el paso de auditoría del proyecto. La auditoría independiente de dependencias ya terminó **SUCCESS**.

En la ejecución anterior `49449850923` la auditoría de dependencias terminó SUCCESS y el job seleccionado reportó dos comprobaciones estructurales que aún esperaban comportamiento antiguo de diálogos. Las aserciones se actualizaron para reflejar paneles integrados y el montaje de Gastos dentro de su módulo; el HEAD actual está ejecutando una nueva ronda. No se debe declarar la certificación integral aprobada hasta que termine JB Expert QA y todas las pruebas requeridas estén en SUCCESS sobre el mismo SHA.

**Reglas de release:**
1. No fusionar mientras falte implementación o certificación.
2. No desplegar a producción antes de que todos los checks requeridos sean SUCCESS sobre el HEAD exacto que se va a fusionar.
3. No ejecutar migraciones ni escrituras de prueba en Neon/R2 de producción.
4. No incorporar servicios pagados ni exceder cuotas gratuitas.
5. Tras certificación completa, solicitar y esperar aprobación expresa antes de merge/deploy.
6. Después del merge, ejecutar QA post-merge y verificar el deployment real antes de declarar terminado.

## 7. Orden de trabajo acordado

La comparación del código y las pruebas evita reconstruir el Bloque A, la navegación por submódulos, la primera etapa del carrusel y la UI/API segura de JBAE. Los ocho diálogos Admin ya están convertidos en secciones integradas; ahora corresponde certificar sus flujos reales.

1. Terminar y corregir la auditoría E2E de los ocho paneles Admin: abono de gasto, pago de crédito, revisión previa al guardado, perfil de cliente, diseño PDF, perfil proveedor, recepción de compra y pago a proveedor. Validar retorno a la vista de origen, foco, Escape, scroll y teclado.
2. Completar la segunda etapa del carrusel por ocasión/familia, con señales de disponibilidad/demanda/temporada solo cuando haya datos confiables; mantener la selección bajo control del propietario.
3. Resolver autorización/licencia del paquete JBAE `UNLICENSED`, compatibilidad del runtime y proveedores de búsqueda antes de configurar el servicio real.
4. Ejecutar certificación integral responsive, accesibilidad, seguridad/RBAC, contratos, imágenes, API, navegación y regresión sobre un único HEAD definitivo.
5. Solo después de todos los checks SUCCESS, solicitar aprobación expresa para fusionar y desplegar; después ejecutar QA post-merge.

**Estado final del checkpoint:** PR #359 abierto y Draft. Admin compacto, navegación pública sin ventanas (asesor, pedido y visor), conversión en código de los ocho paneles operativos Admin, modos iniciales del carrusel y UI/API protegida de JBAE están incorporados. La certificación E2E de los paneles sigue pendiente; también el servicio real JBAE (incluida licencia/autorización), la segunda etapa de inteligencia y la certificación integral del HEAD actual.
