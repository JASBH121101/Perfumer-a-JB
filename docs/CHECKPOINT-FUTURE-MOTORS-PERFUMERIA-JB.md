# CHECKPOINT — Mejoras futuras de los motores de Perfumería JB

**Estado:** ACTIVO · FASE A COMPLETADA · FASE B1 COMPLETADA · FASE B2 IMPLEMENTADA EN ADMIN (POLÍTICAS, EVIDENCIA POR ATRIBUTO Y CACHÉ INDEXEDDB LOCAL); VALIDACIÓN DE SESIÓN REAL PENDIENTE  
**Última actualización:** 17-dic-2026  
**Alcance:** exclusivamente los dos motores integrados en el repositorio Perfumería JB.  
**Prioridad vigente del proyecto:** terminar catálogo público, Admin y flujos operativos. Las mejoras de los dos motores ya están autorizadas y avanzan en fases acotadas sin tocar repositorios de motores independientes.

> Este checkpoint es el plan activo para los dos motores integrados en Perfumería JB. No autoriza cambios en repositorios independientes JB Expert QA, JB Security Guard o JB Resilience Engine, ni contratación de proveedores de pago sin evaluación.

## Estado verificado — 17-dic-2026

**HEAD funcional:** merge #411 `446206eb833386a130d317ec37233e97879b0363`.  
**Pages producción:** deployment `c64111a6-7a12-4f14-9ba6-bb263cf12b33` — [abrir despliegue](https://c64111a6.perfumeria-jb.pages.dev/) — código #411, build/deploy SUCCESS.

| PR | Resultado integrado |
|---|---|
| #394 | Identity Resolver de coincidencia exacta; aliases de ocasiones y ranking por disponibilidad en Carousel Intelligence. |
| #396 | Evidence Ledger por atributo: estados, fuentes, fechas, confianza y alternativas. |
| #398, #400, #401 | Políticas B2, diagnóstico por atributo e integración del preview en Admin. |
| #402, #408 | Caché local inicial localStorage y evolución IndexedDB con fallback, frescura y actualización manual. |
| #404 | Clases de fuente explícitas: oficial, secundaria/especializada, proveedor, comunidad, inferencia editorial, manual y desconocida. |
| #406, #409, #411 | Carrusel editorial minimalista; encuadre/sombra corregidos y flujo vertical estricto para separar fotografía, perfiles y acción en móvil. |
| #412 | NEXORA v12: `timesOfDay` es multiselect opcional para Perfumes y Body Mist, alineado con el Admin. |

**Validación de los PR de catálogo/Admin/motores:** suite completa Node + Worker dry-run, JB Expert QA según mapa de impacto, auditoría de dependencias, pruebas de imagen/Storefront/PDF y smoke test API/CORS/Access: SUCCESS para los HEAD fusionados indicados. PR #411 pasó suite Node/Worker, auditoría responsive/visual y pruebas de imagen/Storefront/PDF antes del merge. La sesión real del propietario no se simula ni se da por certificada por esos checks.

**Restricciones verificadas:** no se agregaron APIs pagas, suscripciones, dependencias comerciales ni infraestructura nueva. PR #408 no modifica Worker JBAE, Service Binding, Neon, R2 ni migraciones. Las ramas intermedias #397 y #407 se cerraron como supersedidas.

### Criterio del carrusel y del editor

- El carrusel público solo muestra fotografía, perfiles olfativos y acción «VER FRAGANCIA»; conserva navegación, contador y pausa.
- #409 delimita la fila de la fotografía, recorta overflow, usa `object-fit: contain` y elimina el filtro rectangular `drop-shadow`.
- #411 aplica flujo vertical estricto `flex-direction: column`, vuelve a separar el escenario fotográfico y el bloque de perfiles/CTA, elimina pseudo-elementos superpuestos y mantiene la imagen en `position: absolute` dentro del botón para que su caja CSS no crezca con las dimensiones intrínsecas del archivo.
- La auditoría Chromium comprueba que foto y botón permanezcan dentro del marco, que las etiquetas empiecen después de la fotografía y que no haya solapamiento a PC, tablet y móvil.
- El error de guardado `timesOfDay must be text with at most 255 characters` se corrigió en #412 al alinear el contrato NEXORA con los checkboxes existentes. Se añadieron pruebas de creación/edición para arrays, duplicados, opciones no admitidas y Body Mist. No se reescribieron registros ni se migraron datos de producción.

### Estado de la caché JBAE tras PR #408

- IndexedDB es el almacenamiento principal, con hasta 36 registros, frescura de 24 horas y retención máxima de 30 días.
- Si IndexedDB no está disponible, se conserva la compatibilidad con la caché localStorage de PR #402 (máximo 12 entradas y 96 KiB por entrada).
- Los resultados solo son reutilizables como frescos si los atributos reportados conservan vigencia B2 y no hay conflictos. `not_reported` se trata como ausencia de dato; valores sin evidencia individual, fechas desconocidas/futuras, caducidad o conflicto requieren reconsulta.
- «Actualizar investigación» fuerza una consulta nueva y se mantiene la aplicación manual a campos vacíos.
- La caché permanece local al navegador; no se comparte entre dispositivos y no existe reconsulta automática en segundo plano.

### Pendiente manual de integración

Con sesión real del propietario: login → búsqueda JBAE → segunda búsqueda desde caché → actualización manual → selección de candidato → preview → aplicación solo a campos vacíos. Los workflows usan un Admin simulado; el smoke test CORS + Access no sustituye este recorrido autenticado.

---

## 1. Motores incluidos en este checkpoint

| Motor | Ubicación funcional | Responsabilidad |
|---|---|---|
| **JB Advisor Engine** | Admin: búsqueda, investigación de fragancias y autorrellenado | Resolver la identidad de una fragancia, investigar atributos con evidencia, preparar una ficha y generar contenido comercial revisable. |
| **Carousel Intelligence** | Catálogo público: carrusel editorial y recomendaciones por ocasión | Consumir la información ya guardada en la ficha y presentar fragancias y ocasiones coherentes, sin repetir investigaciones ni inventar atributos. |

## 2. Prioridad actual: terminar Perfumería JB

Antes de iniciar las mejoras futuras, cerrar y verificar como mínimo:

1. Catálogo público: presentación responsive, legibilidad móvil, tarjetas, fotografías, filtros, fichas y navegación. Incluye la mejora pendiente de jerarquía tipográfica móvil (etiqueta de ocasión, descripción comercial y familia olfativa) y la corrección del espacio vertical desbalanceado entre fotografía y contenido de la tarjeta.
2. Carrusel público: diseño, contenido, controles, sincronización con la ficha y comportamiento en móvil/escritorio.
3. Admin: registro y edición de productos, formularios, persistencia, filtros, disponibilidad, imágenes y experiencia móvil.
4. Flujos comerciales y operativos existentes: pedidos, WhatsApp, PDF/catálogo exportable y las integraciones ya incluidas en el alcance vigente.
5. Regresión y release: pruebas funcionales, responsive/visuales, seguridad, persistencia y evidencia reproducible en el HEAD candidato.

**Gate visual:** los fallos recurrentes o falsos positivos de auditoría visual deben clasificarse con evidencia (fallo real, viewport/selector incorrecto, fixture desactualizado o limitación del auditor). Corregir primero los defectos reales del catálogo/Admin y ajustar los tests del repositorio Perfumería JB cuando corresponda. No convertir este trabajo en una reescritura del repositorio independiente JB Expert QA.

**Regla de secuenciación:** mantener en paralelo el cierre de catálogo público/Admin y las mejoras acotadas de los motores. No permitir que el trabajo de motores desplace correcciones P0/P1, pedidos, publicación o flujos esenciales. No ampliar alcance solo porque una mejora resulte atractiva.

## 3. Estado base conocido de los motores

### 3.1 JB Advisor Engine — estado y límites

Ya existe una integración de búsqueda de fragancias desde el Admin hacia el endpoint protegido del Worker de Perfumería JB, que utiliza el Service Binding privado `JBAE_FRAGRANCE` para consultar JBAE.

Capacidades ya integradas según el checkpoint de inteligencia vigente:

- Búsqueda con variantes de nombre e idioma y resolución de aliases.
- Normalización de candidatos y presentación de coincidencias para selección humana.
- Investigación de atributos disponibles: concentración, público, familia y perfiles aromáticos, notas, ocasiones, temporadas, intensidad, proyección, estela y longevidad.
- Evidencia por atributo: fuente, URL, fecha/estado y confianza reportada cuando el proveedor la entrega.
- Descripción comercial basada en los atributos recuperados.
- Regla curada de familia comercial Árabe / Diseñador / Nicho basada en marca; separada de familia olfativa, notas y acordes.
- Aplicación manual/revisable y protección de campos ya poblados.
- Los datos externos permanecen `unconfirmed` hasta revisión humana.

Límites que deben seguir respetándose:

- No declarar verificado un atributo solo porque lo devolvió el proveedor.
- No inventar intensidad, proyección, estela, longevidad, concentración, público ni notas ausentes.
- No inferir el volumen real del frasco de MAISON JB a partir de la fragancia de referencia.
- No inferir Original / Inspiración / Genérico a partir de la identidad de la fragancia de referencia.
- No sobrescribir ediciones manuales ni modificar precio, costo, inventario o publicación.
- No elegir automáticamente entre candidatos ambiguos ni fusionar concentraciones/versiones distintas.

### 3.2 Carousel Intelligence — estado y límites

Ya existe un carrusel lineal por fragancia con fotografía protagonista, etiquetas del perfil olfativo y acción «VER FRAGANCIA», además de controles de navegación, contador, pausa y rotación automática. La secuencia consume ocasiones y atributos ya guardados en las fichas mediante Carousel Intelligence; no investiga por su cuenta.

Límites actuales:

- El carrusel no debe realizar investigación externa por su cuenta.
- No debe duplicar la investigación del JB Advisor Engine.
- Las recomendaciones iniciales curadas no equivalen a un sistema inteligente validado por demanda o comportamiento.
- No debe presentar como hechos atributos que no existan en la ficha o que sigan sin validar.
- Las ocasiones explícitas guardadas en Admin deben prevalecer sobre sugerencias genéricas o defaults.

## 3.3 Primera ola implementada — Fase A completada 17-dic-2026

**PR:** [#394 — JB Advisor identity + Carousel Intelligence](https://github.com/JASBH121101/Perfumer-a-JB/pull/394)  
**Estado:** MERGED · [merge commit `a5fccb66a97f5d72d4db965e62812e74948f4f10`](https://github.com/JASBH121101/Perfumer-a-JB/commit/a5fccb66a97f5d72d4db965e62812e74948f4f10)

- **JB Advisor Engine:** reemplazada la coincidencia parcial por igualdad exacta en los campos `inspiredBy` y `inspiredBrand`, o por la combinación exacta marca+perfume. `Sauvage` ya no devuelve `Sauvage Elixir` por substring; los flankers quedan separados. La marca sola conserva su función de filtro para devolver las inspiraciones de esa casa.
- **Carousel Intelligence:** aliases de ocasiones conocidos (`Office`, `Oficina`, `Oficina / Trabajo`, `Daily`, etc.) se normalizan a una taxonomía pública canónica; los tags desconocidos no entran en la secuencia pública.
- **Carousel Intelligence:** la disponibilidad es una prioridad editorial determinista: `available` → `on_order` → desconocida → `out_of_stock`. La cobertura olfativa solo desempata dentro del mismo nivel. No se infiere demanda ni popularidad.
- **QA:** se agregó el mapa de impacto para `src/advisor/fragrance/advisor.mjs`; la regla activa regresiones del asesor y auditoría de foco sin disparar certificación integral ni pruebas de inventario/finanzas/ventas sin relación.

**Validación sobre el HEAD final:** suite completa Node + Worker dry-run SUCCESS; auditoría de impacto/contratos y de foco público SUCCESS; auditoría de dependencias SUCCESS; preview visual temporal detenido correctamente. PR #394 quedó fusionada solo después de que ambos workflows terminaran SUCCESS.

No se desplegó Worker ni se tocó JB Expert QA independiente como producto. **Pages producción:** deployment `23707d0d-d0ac-4698-9dfd-51bb53b891ba` (`https://23707d0d.perfumeria-jb.pages.dev`), commit `a5fccb66a97f5d72d4db965e62812e74948f4f10`, build y deploy SUCCESS. Se verificó el asset servido `assets/hero-carousel-intelligence.mjs`; contiene `PUBLIC_OCCASION_ALIASES` y `availabilityPriority`. La publicación documental posterior está en un deployment independiente y no altera ese bundle funcional.

## 3.4 Segunda ola — Research Engine 2.0 · Evidence Ledger 1.0 completado

**PR:** [#396 — field-level research evidence](https://github.com/JASBH121101/Perfumer-a-JB/pull/396)  
**Merge:** `4cee9d893da90a3cc7de7ac2493f12428eb8de50`  
**Pages producción:** deployment `58be1584-c2dd-413b-8347-41fc04a63a2f`, URL `https://58be1584.perfumeria-jb.pages.dev`, build/deploy SUCCESS.

- Normalización explícita por atributo: `verified`, `cross_checked`, `reported`, `unconfirmed`, `inferred`, `not_found`, `unavailable`, `conflict`, `invalid_response`, `not_reported` y `value_without_field_evidence`.
- Conserva confianza reportada (el valor ausente permanece `null`, no `0%`), fecha de observación, método/versión, fuente, URL, atribución, licencia, nota y hasta cinco alternativas con su propia procedencia/confianza.
- Distingue ausencia de dato (`not_reported`) de hallazgo negativo (`not_found`), fuente no disponible (`unavailable`), contradicción (`conflict`) y valor recibido sin evidencia individual.
- El autorrelleno y la descripción no incluyen atributos conflictivos, no encontrados, no disponibles, inválidos o con estado no reconocido.
- La vista previa presenta el estado y la procedencia de cada campo; los bloqueados aparecen como filas informativas no editables con sus alternativas. Los valores sin evidencia individual se muestran con advertencia y requieren revisión humana.
- Mantiene aplicación manual y protección de campos existentes; no modifica precio, costo, inventario, disponibilidad, volumen real del frasco ni clasificación Original/Inspiración/Genérico.
- Rota la URL del módulo JBAE, query de CSS y shell PWA v103.
- El selector QA asigna el módulo de investigación a sus pruebas contractuales específicas; el guard de archivos sin mapa sigue activo.

**Validación:** cuatro workflows requeridos SUCCESS: full Node + Worker dry-run, auditoría/QA responsive + dependencias, pruebas imágenes/framing/storefront/PDF y smoke test API/CORS/Access. Las pruebas de contrato/migración seleccionadas, auditoría responsive general, matriz de ocho módulos Admin y auditoría funcional móvil simulada terminaron correctamente. Los alcances no relacionados quedaron SKIPPED según el mapa de impacto.

**Límite:** no se cambió el Worker privado ni su contrato JBAE. Tampoco se verificó una sesión real de propietario en navegador; la auditoría funcional utilizó el Admin simulado del pipeline. La certificación end-to-end del flujo autenticado permanece PENDING.

### Research Engine 2.0 — políticas B2 integradas (PR #398 y PR #404 MERGED)

**PR:** https://github.com/JASBH121101/Perfumer-a-JB/pull/398  
**Rama:** `feat/jbae-research-engine-b2-free`  
**SHA:** `f375fc5e1c6c8930c9ccf73b37c4124d7a23a7ec`

- Política determinista de prioridad de fuentes: fabricante/oficial > secundaria/especializada > proveedor > comunidad; conserva alternativas y procedencia.
- Evaluación de contradicciones: nunca elige automáticamente un valor si hay conflicto, aunque una fuente oficial tenga prioridad.
- Frescura por atributo con estados `fresh`, `stale`, `unknown_date` e `invalid_future_date`; fechas ausentes o futuras exigen revisión.
- Descriptor estable de identidad/versión para preparar caché compatible con el plan gratuito.
- Tests nuevos para prioridad, conflictos, vigencia y descriptor.
- No agrega servicios, APIs, suscripciones ni dependencias de pago. No modifica Worker privado ni Service Binding.

**Validación actual:** workflow de QA de PR #398 SUCCESS; suite de contratos/migración SUCCESS; mapa de impacto reconocido. Auditoría de dependencias SKIPPED por no haber cambios en manifiestos. Los pasos visuales ajenos al cambio quedaron SKIPPED por alcance.

**Estado tras PR #400/#401/#402/#408:** el diagnóstico B2 está conectado al candidato y al preview del Admin. La caché local persistente IndexedDB fue fusionada en PR #408, manteniendo fallback localStorage y actualización manual. No existe caché de servidor compartida ni reconsulta automática en segundo plano; la revalidación ocurre al volver a buscar o pedir actualización.

### Integración B2 — diagnóstico por atributo (PR #400 y PR #401 MERGED)

- **PR #400 MERGED:** se conecta el informe B2 al resultado de `normalizeJbaeFragranceMatch` mediante `researchEvidence`.
- Cada atributo normalizado expone estado, vigencia, conflicto, clase de fuente prioritaria, alternativas ordenadas y requisito de revisión humana.
- El informe resume atributos vencidos, sin fecha/fecha futura y en conflicto. No altera el valor de origen ni aplica automáticamente alternativas.
- Se añaden pruebas de integración del informe sobre evidencia normalizada. Suite Node completa, Worker dry-run y auditoría estática/visual: SUCCESS.
- **PR #401 MERGED:** el preview del Admin muestra vigencia, prioridad de fuente, revisión humana y orden de alternativas por atributo; conserva la aplicación manual.
- Infraestructura comprobada: proyecto Neon existente `perfumeria-jb` en plan `free_v3`; Worker de staging `perfumeria-jb-stage` mantiene el Service Binding privado `JBAE_FRAGRANCE`. Esto confirma infraestructura ya disponible, no confirma cuota libre restante ni autoriza crear recursos nuevos.
- No se ha creado tabla, no se ha ejecutado migración, no se ha modificado el Worker ni se ha desplegado. Caché de servidor compartida entre dispositivos y reconsulta automática siguen pendientes; no se habilitaron recursos remotos ni se alteró la ruta API.

### Caché local de investigación — PR #402 MERGED · evolución IndexedDB en PR #408 MERGED · 17-dic-2026

- **PR #402 (base inicial):** localStorage con clave normalizada por perfume, marca y versión del motor; TTL de 24 horas, máximo de 12 entradas y 96 KiB por entrada. Conserva exclusivamente respuestas de investigación JBAE; nunca tokens de sesión ni registros comerciales.
- **PR #408 (estado vigente):** IndexedDB es el almacenamiento principal, hasta 36 registros y retención máxima de 30 días. Solo reutiliza respuestas como frescas durante 24 horas cuando la evidencia reportada cumple la política B2 y no hay conflictos.
- **Fallback:** si IndexedDB no está disponible, mantiene compatibilidad de lectura/escritura con el formato localStorage de PR #402 (12 claves, 96 KiB por entrada).
- El botón «Actualizar investigación» fuerza una consulta nueva; la expiración se revalida al volver a buscar. No hay llamadas en segundo plano.
- La caché permanece local a cada navegador y no se sincroniza entre dispositivos.
- Se guardan respuestas de investigación, no tokens, sesiones, precios, inventario ni fichas de productos. No se añadieron APIs, servicios, dependencias ni infraestructura de pago.

**Validación PR #402 (histórica, caché base localStorage):** Full Node suite + Worker dry-run SUCCESS · JB Expert QA/Admin simulado SUCCESS · auditoría de dependencias SUCCESS · Product Image/Framing/Storefront/PDF SUCCESS · API smoke CORS + Access SUCCESS. Esa PR no se desplegó por separado; su compatibilidad localStorage se conserva como fallback en PR #408.

**Validación PR #408 (estado vigente):** MERGED · Full Node suite + Worker dry-run SUCCESS · JB Expert QA (incluida matriz responsive de ocho módulos y auditoría funcional móvil) SUCCESS · auditoría de dependencias SUCCESS · Product Image/Framing/Storefront/PDF SUCCESS · API smoke CORS + Access SUCCESS. Pages producción para el código #411: deployment `c64111a6-7a12-4f14-9ba6-bb263cf12b33`, commit `446206eb833386a130d317ec37233e97879b0363`, build/deploy SUCCESS.

**Pendiente manual:** validar con sesión real del propietario (login → búsqueda → segunda búsqueda desde caché → actualización manual → preview → aplicar solo a campos vacíos). La caché compartida y reconsulta automática de servidor quedan fuera del alcance gratuito actual; no son capacidades implementadas ni se deben declarar como PASS.

### Pendientes restantes — Research Engine 2.0 (B2)

- Verificar manualmente el flujo completo de propietario autenticado en Admin (búsqueda, cache hit, actualización manual, preview y aplicación a campos vacíos).
- Añadir/evaluar casos reproducibles de proveedor no disponible, respuesta inválida, conflicto real y evidencia caducada, con resultado PASS/FAIL/PENDING.
- Mantener la decisión de caché compartida entre dispositivos y reconsulta automática en segundo plano como fuera de alcance hasta justificar coste, autenticación, retención y arquitectura; no crear infraestructura de pago.
- Mantener la política B2: fuentes declaradas con procedencia, contradicciones visibles y frescura por atributo. Nunca resolver conflictos ni declarar verificación sin evidencia.

No declarar Research Engine 2.0 completamente certificado hasta ejecutar el flujo real autenticado y registrar evidencia reproducible para los casos de proveedor no disponible, respuesta inválida, conflicto real y evidencia caducada. La caché compartida/segundo plano solo se incorpora si se aprueba explícitamente un diseño compatible con el coste y la seguridad.

## 4. Roadmap futuro — JB Advisor Engine

### Fase A — Identity Resolver 2.0

Objetivo: resolver correctamente la identidad antes de investigar.

Mejoras propuestas:
- Normalización robusta de nombres, marcas, idiomas, puntuación, tildes y errores tipográficos moderados.
- Alias y transliteraciones con trazabilidad de la variante que produjo el match.
- Desambiguación por marca, concentración, versión, género comercial y presentación cuando esos datos existan.
- Separar homónimos, flankers, concentraciones y reformulaciones; no fusionar productos distintos.
- Puntuación de relevancia explicable y umbrales calibrados con casos positivos, ambiguos y negativos.
- Respuesta explícita para `no_match`, `ambiguous`, `provider_unavailable`, `invalid_response` y `match`.

Criterio de aceptación: ningún candidato se convierte en ficha seleccionada sin identidad suficientemente sustentada y, cuando exista ambigüedad, confirmación humana explícita.

### Fase B — Research Engine 2.0

Objetivo: investigar atributos individualmente, no tratar toda la ficha como una única afirmación.

Mejoras propuestas:
- Orquestación por atributo: identidad, concentración, público, notas, familia, perfiles, ocasiones, temporadas, rendimiento y demás campos compatibles.
- Prioridad a fuentes oficiales de marca/fabricante; fuentes secundarias como complemento claramente etiquetado.
- Registro por atributo de valor, fuente, URL, tipo de fuente, fecha de consulta, estado, confianza, método y versión del investigador.
- Distinguir dato ausente, fuente que niega el dato, conflicto entre fuentes, dato inferido y error del proveedor.
- Resolver contradicciones sin ocultarlas: mostrar alternativas y su procedencia.
- Cache/versionado de investigaciones para reutilizar evidencia vigente y evitar búsquedas duplicadas.
- Política de frescura: definir qué atributos requieren reconsulta y cuáles pueden reutilizar evidencia anterior.

Criterio de aceptación: cada valor propuesto debe poder rastrearse a evidencia concreta; ausencia de evidencia nunca se convierte en un valor inventado.

### Fase C — Autofill Intelligence 2.0

Objetivo: convertir la investigación en una propuesta de ficha útil, segura y reversible.

Mejoras propuestas:
- Matriz explícita campo → fuente permitida → umbral de confianza → política de aplicación.
- Preview completa antes de aplicar, con valor actual, valor propuesto, fuente, confianza y motivo.
- Completar solo campos vacíos por defecto; sobrescritura únicamente mediante acción explícita y diferenciada.
- Protección de overrides manuales y registro de quién/cuándo aceptó o editó cada valor.
- Generación de descripción comercial larga/corta basada exclusivamente en atributos sustentados.
- Regeneración de descripción sin destruir texto manual: conservar versiones y permitir comparar/restaurar.
- Distinguir clasificación comercial (Árabe / Diseñador / Nicho), familia olfativa, tipo de producto y clasificación Original / Inspiración / Genérico; cada una con reglas propias.
- Nunca deducir contenido real del frasco, precio, costo, inventario o disponibilidad desde datos de la fragancia de referencia.
- Validación de esquema y tipos antes de persistir; operación transaccional o reversible si la aplicación falla.

Criterio de aceptación: ninguna aplicación parcial o fallida debe dejar una ficha incoherente; los cambios deben ser auditables y reversibles.

### Fase D — Knowledge Library y Audit Trail

Objetivo: reutilizar conocimiento sin perder procedencia.

Mejoras propuestas:
- Biblioteca de identidades, aliases, fuentes y atributos aceptados/rechazados.
- Historial de consultas y resultados con datos sensibles excluidos.
- Versionado de evidencia y de reglas de clasificación.
- Detección de cambios en fuentes y caducidad de atributos.
- Exportación de un expediente de investigación por producto.
- Herramientas de corrección para que un rechazo humano alimente pruebas de regresión, no una regla opaca.

Criterio de aceptación: una investigación repetida debe poder explicar qué evidencia reutilizó, qué volvió a consultar y por qué.

## 5. Roadmap futuro — Carousel Intelligence

### Fase A — Recommendation Intelligence

Objetivo: recomendar ocasiones coherentes con cada fragancia usando datos ya disponibles.

Mejoras propuestas:
- Motor de reglas transparente que relacione atributos confirmados con ocasiones.
- Separar ocasión confirmada/editorial, sugerencia automática y asignación manual del administrador.
- Considerar familia, perfiles, concentración, público y temporada solo cuando estén presentes y sean pertinentes.
- Respetar siempre las ocasiones elegidas manualmente en Admin.
- Explicar brevemente por qué se recomienda una ocasión.
- No inferir contexto personal del cliente ni afirmar que una fragancia es ideal para todos.

### Fase B — Editorial Carousel Intelligence

Objetivo: convertir el carrusel en una presentación editorial consistente, no en un simple slider.

Mejoras propuestas:
- Copy sincronizado con la fragancia, ocasión y atributos disponibles.
- Variantes de texto corto/largo con límites de longitud y fallback.
- Ordenación configurable por prioridad editorial, disponibilidad y campañas vigentes.
- Evitar repetir productos, ocasiones o mensajes consecutivos sin necesidad.
- Fallback determinista cuando falten datos: ocultar el atributo, usar copy neutro o no mostrar recomendación.
- Mantener controles accesibles, pausa, navegación por teclado/táctil y respeto a preferencias de movimiento reducido.

### Fase C — Contexto comercial medible (opcional y posterior)

Objetivo: mejorar la selección editorial sin inventar señales.

Solo si existen datos reales, autorizados y suficientes:
- Incorporar disponibilidad real y campañas activas.
- Evaluar demanda/ventas agregadas y estacionalidad con muestras suficientes.
- Medir clics y conversión de las recomendaciones respetando privacidad.
- Comparar variantes mediante experimentos controlados.
- Mostrar cuándo una recomendación es editorial y cuándo deriva de señales observadas.

No simular popularidad, demanda, tendencias ni personalización si esos datos no existen.

## 6. Integración entre los dos motores

Arquitectura objetivo:

1. JB Advisor Engine resuelve identidad e investiga.
2. El Admin revisa, corrige y acepta atributos.
3. La ficha persistida se convierte en la fuente interna de verdad para el catálogo.
4. Carousel Intelligence consume únicamente la ficha y las ocasiones aprobadas.
5. El carrusel genera recomendaciones/copy sin volver a investigar.
6. Las correcciones del Admin pueden alimentar el historial y las pruebas del Advisor, con trazabilidad.

**Separación obligatoria:** Advisor investiga y prepara datos; el Admin gobierna su aceptación; Carousel presenta y recomienda usando datos aceptados. Ningún motor debe saltarse al Admin ni escribir directamente datos operativos sensibles.

## 7. Calidad, pruebas y certificación para la etapa futura

No se aceptará una mejora por compilar o por tener CI verde solamente. Cada fase deberá tener:

- Pruebas unitarias y contractuales.
- Casos positivos, negativos, ambiguos y de proveedor caído.
- Pruebas de regresión con fragancias reales y fixtures reproducibles.
- Pruebas de seguridad, permisos, validación de entrada y protección de datos.
- Pruebas de persistencia, idempotencia, rollback y overrides manuales.
- Pruebas visuales/responsive del Admin y del catálogo en móvil y escritorio.
- Evidencia por atributo, decisión y resultado.
- Estado PASS / FAIL / PENDING, con SHA y versión exactos.
- Certificación por componente, integración Advisor→Admin, integración Admin→Carousel y flujo completo.

Los fallos actuales o recurrentes de auditoría visual reportados por JB Expert QA deben triagearse con casos reproducibles: separar defectos visuales reales de falsos positivos, problemas de viewport, selectores frágiles, snapshots desactualizados y errores del propio auditor. Las correcciones de pruebas específicas de MAISON JB pertenecen al repositorio Perfumería JB. Los defectos del motor general se anotan para una etapa separada, sin tocar ahora el repositorio independiente JB Expert QA. Este checkpoint no autoriza reescribir ni ampliar ese motor.

## 8. Orden de ejecución activo

1. **Fase A — COMPLETADA:** Identity Resolver exacto, separación de flankers, taxonomía canónica de ocasiones y prioridad editorial por disponibilidad.
2. **Fase B1 — COMPLETADA:** Evidence Ledger por atributo, estados explícitos, fuentes/alternativas, protección contra conflictos y vista previa Admin.
3. **Fase B2 — SIGUIENTE:** prioridad de fuentes oficiales, resolución trazable de conflictos, caché/versionado, vigencia por atributo y resiliencia de proveedor.
4. **Fase C:** Autofill Intelligence con matriz campo-fuente-confianza, preview, protección de overrides manuales, regeneración de descripción y aplicación reversible.
5. **Fase D:** Recommendation Intelligence de Carousel con razones explicables, prioridad de ocasiones explícitas en Admin y fallbacks deterministas.
6. Capa editorial y, solo cuando existan datos reales suficientes, señales comerciales agregadas.
7. Certificar por separado Advisor→Admin, Admin→Carousel y flujo completo; ejecutar regresión del catálogo/Admin.

## 9. Fuera de alcance

Este plan no incluye:
- Los repositorios independientes JB Expert QA, JB Security Guard o JB Resilience Engine como proyectos de producto.
- ERP, Nexora u otros proyectos.
- Entrenamiento de modelos propios ni contratación de APIs/proveedores de pago sin evaluación y aprobación.
- Autonomía sin supervisión para modificar datos comerciales o publicar productos.

## 10. Condición para continuar y cerrar

El checkpoint permanece ACTIVO hasta completar las fases aprobadas y certificar los dos motores dentro de Perfumería JB. Cada fase deberá cerrarse con PR, pruebas PASS/FAIL/PENDING, SHA de merge y verificación de integración. Los cambios del motor no deben modificar precios, inventario, clasificación manual ni publicar productos por sí solos.

**Decisión registrada:** el propietario autorizó iniciar las mejoras ahora. El alcance se limita a JB Advisor Engine y Carousel Intelligence dentro de `Perfumer-a-JB`; los repositorios independientes de motores quedan fuera de alcance.
