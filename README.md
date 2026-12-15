# MAISON JB — Checkpoint PR #359

**Fecha de actualización:** 15-dic-2026  
**PR:** [#359 — MAISON JB: compactar Admin, mejorar carrusel e iniciar motor olfativo](https://github.com/JASBH121101/Perfumer-a-JB/pull/359)  
**Rama:** `feat/remove-admin-storefront-modals-20261215`  
**Base:** `main` · `d55764ced3c845025ef296a75983b4480b05a087`  
**HEAD documentado:** `30afd8ae2696c4318b9a0193d2ae3803065af7c3`  
**Estado:** PR abierto, Draft, sin fusionar y sin desplegar. Implementación parcial. La certificación integral del HEAD exacto sigue pendiente.

> Este documento es el checkpoint operativo del PR: distingue código ya incorporado, tareas pendientes, criterios de aceptación y condiciones de release. No interpretar una casilla implementada como certificación de producción.

## 1. Objetivo general

Consolidar en un solo PR la experiencia compacta del Admin, mejoras del catálogo público y carrusel configurable/inteligente, navegación sin ventanas operativas y alta de perfumes asistida por JB Advisor Engine (JBAE), manteniendo la identidad Dark Luxury y la integridad de los datos comerciales.

## 2. Implementado en el PR

### 2.1 Admin: productos y categorías
- [x] Lista de productos compacta, con acciones secundarias agrupadas y edición como acción principal.
- [x] Categorías presentadas en filas con conteo de productos.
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

## 3. Pendiente por implementar

### Bloque A — Catálogo público y presentación móvil
- [ ] Verificar tarjetas del carrusel en dispositivos reales: imagen, nombre, etiquetas, precio y CTA sin cortes ni solapamientos.
- [ ] Reducir etiquetas repetidas y priorizar nombre/precio sin perder información comercial.
- [ ] Ajustar el botón flotante «Asesor MAISON JB» para que nunca tape «Tu estilo, tu esencia» ni controles/contenido durante scroll.
- [ ] Comprobar espacios laterales/superiores y legibilidad en móvil.
- [ ] Mantener Dark Luxury, accesibilidad y fotografías aprobadas; no alterar frascos, etiquetas ni tapas.

### Bloque B — Navegación sin ventanas operativas
**Política acordada:** retirar ventanas emergentes de operaciones. La única ventana modal que debe conservarse en el catálogo público es «Mi cuenta».

- [ ] Convertir las 8 ventanas operativas del Admin en vistas o secciones integradas:
  1. `#operating-expense-payment-dialog`
  2. `#credit-payment-dialog`
  3. `#admin-record-review-dialog`
  4. `#customer-profile-dialog`
  5. `#pdf-design-dialog`
  6. `#supplier-profile-dialog`
  7. `#purchase-receive-dialog`
  8. `#purchase-payment-dialog`
- [ ] Convertir el diálogo público de asesor y el diálogo de pedido en vistas/secciones dentro del flujo.
- [ ] Convertir el visor de imagen en expansión integrada en página, no modal.
- [ ] Conservar únicamente «Mi cuenta» como modal público.
- [ ] Mantener formularios, validaciones, envío, estados, retorno al punto de origen, foco, navegación Atrás y aislamiento de scroll/táctil.
- [ ] El editor de producto seguirá siendo una vista de página; no convertirlo en modal.
- [ ] Las opciones de Cuenta del Admin siguen como navegación normal.

**Pruebas necesarias:** teclado Android, visual viewport, scroll táctil, foco/teclado, Escape cuando corresponda, navegación Atrás, restauración de posición y ausencia de bloqueo de scroll residual.

### Bloque C — Motor inteligente del carrusel, segunda etapa
- [ ] Ampliar la clasificación explicable para considerar ocasiones de uso, perfiles olfativos y, solo cuando existan datos confiables, disponibilidad, demanda y temporada.
- [ ] Separar hechos registrados, reglas inferidas y decisiones confirmadas por el administrador.
- [ ] Mantener selección, fijación y exclusión de productos bajo control del propietario.
- [ ] Registrar/mostrar por qué se recomienda cada producto.
- [ ] Si no hay cobertura suficiente, conservar el orden manual y explicar el motivo.
- [ ] No presentar reglas deterministas como IA generativa.
- [ ] No cambiar inventario, precios, publicación ni pedidos por la recomendación.

### Bloque D — JBAE: servicio real e integración completa
- [ ] Resolver licencia y autorización de distribución del paquete `@jb/advisor-engine` v0.1.1, actualmente identificado como `UNLICENSED`. No publicarlo ni copiarlo sin autorización.
- [ ] Verificar compatibilidad real del paquete y sus dependencias con Cloudflare Workers.
- [ ] Implementar/desplegar el servicio aislado `JBAE_FRAGRANCE` y configurar el Service Binding en el entorno correspondiente.
- [ ] Verificar que el servicio consume las interfaces reales del motor JBAE; no duplicar su lógica dentro de MAISON JB/Nexora.
- [ ] Implementar búsqueda local primero y proveedores externos solo si son reales, permitidos y configurados. No asumir que el paquete por sí solo es una API HTTP pública.
- [ ] Validar contrato de respuesta: `{ engine: "JBAE", matches: [...] }`.
- [ ] Cada coincidencia debe incluir identidad y fuente/estado de evidencia; versión, edición y concentración solo cuando existan.
- [ ] Los registros externos permanecen `unconfirmed` hasta contar con validación independiente.
- [ ] Mapear etiquetas olfativas múltiples al vocabulario estructurado existente, sin duplicar categorías ni sobrescribir valores manuales.
- [ ] Completar pruebas de búsqueda, selección, coincidencia ambigua, distintas ediciones, datos parciales, sin resultados, fallo de proveedor y preservación de campos comerciales.

**Flujo funcional final esperado:**
1. El administrador escribe el perfume original y, opcionalmente, la marca.
2. JBAE presenta coincidencias distinguibles por marca, versión/edición y concentración cuando existan.
3. El administrador selecciona la coincidencia exacta.
4. Se presenta una ficha editable: marca y perfume de referencia, familia, notas de salida/corazón/fondo, perfiles/etiquetas y descripción cuando haya evidencia.
5. Estela, intensidad, duración y ocasiones solo se proponen con respaldo suficiente; de lo contrario quedan vacías.
6. El administrador aplica explícitamente los campos permitidos y guarda el producto manualmente.

**Separación obligatoria:** el nombre comercial de MAISON JB, fotografía, costo, precio y stock son datos propios del producto vendido y permanecen bajo control manual. Para una inspiración, marca original y perfume de referencia se guardan separados del nombre comercial propio.

### Bloque E — Certificación y regresión
- [ ] Ejecutar suite completa de pruebas sobre el HEAD definitivo.
- [ ] Ejecutar JB Expert QA completo y comprobar todos los jobs.
- [ ] Ejecutar Product Image Cutout, Framing and Catalog Tests.
- [ ] Ejecutar Production API smoke test.
- [ ] Auditar permisos/RBAC y seguridad de la ruta JBAE.
- [ ] Probar formularios operativos, compras, pagos, créditos, gastos, clientes, proveedores, PDF, pedidos y «Mi cuenta».
- [ ] Matriz responsive de 320 a 1440 px y pruebas en móvil real.
- [ ] Verificar navegación por teclado, accesibilidad, foco, contraste y movimiento reducido.
- [ ] Confirmar que solo «Mi cuenta» continúa usando modal.
- [ ] Revisar errores de consola, rendimiento, carga y caché de recursos.
- [ ] Registrar en este README el SHA exacto certificado y enlaces/resultados de cada workflow.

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

- Product Image Cutout, Framing and Catalog Tests: último resultado consultado SUCCESS en el HEAD de implementación anterior.
- Production API smoke test: último resultado consultado SUCCESS en el HEAD de implementación anterior.
- JB Expert QA: la ejecución consultada seguía en progreso; el job de auditoría de dependencias había terminado SUCCESS. No se ha confirmado SUCCESS integral del HEAD actual.
- El README se actualiza en el HEAD `30afd8ae2696c4318b9a0193d2ae3803065af7c3`; la última ejecución de CI conocida corresponde a un commit anterior. Hay que volver a certificar el HEAD definitivo.

**Reglas de release:**
1. No fusionar mientras falte implementación o certificación.
2. No desplegar a producción antes de que todos los checks requeridos sean SUCCESS sobre el HEAD exacto que se va a fusionar.
3. No ejecutar migraciones ni escrituras de prueba en Neon/R2 de producción.
4. No incorporar servicios pagados ni exceder cuotas gratuitas.
5. Tras certificación completa, solicitar y esperar aprobación expresa antes de merge/deploy.
6. Después del merge, ejecutar QA post-merge y verificar el deployment real antes de declarar terminado.

## 7. Orden de trabajo acordado

1. Completar y probar navegación sin ventanas, comenzando por las vistas públicas de asesor/pedido y el visor de imagen; después convertir los ocho diálogos operativos del Admin.
2. Completar pruebas de teclado, móvil, scroll, foco y navegación.
3. Resolver licencia/compatibilidad y desplegar el servicio real JBAE; verificar búsqueda de extremo a extremo.
4. Ampliar el motor inteligente del carrusel con reglas explicables y datos suficientes.
5. Ejecutar certificación integral en el HEAD definitivo, actualizar resultados y solicitar aprobación.
6. Solo con aprobación expresa: fusionar, desplegar y certificar post-merge.

**Estado final del checkpoint:** PR #359 abierto y Draft. Los bloques Admin compacto, modos iniciales del carrusel y UI/API protegida de JBAE están incorporados. La navegación sin ventanas, el servicio real JBAE, la segunda etapa de inteligencia y la certificación integral siguen pendientes.
