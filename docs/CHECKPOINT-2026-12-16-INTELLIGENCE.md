# CHECKPOINT — Motores MAISON JB + Intelligence Layer
**Actualización:** 16-dic-2026, 18:35 CST (2026-12-17 00:35 UTC)  
**Repositorio:** [JASBH121101/Perfumer-a-JB](https://github.com/JASBH121101/Perfumer-a-JB)  
**HEAD de MAISON JB al inicio del cambio:** `26e547da81ffe159fa84c3b5b26f60909bd238fc`.  
**Estado:** PR #384 y #385 fusionados; PR #326 fusionado; Worker JBAE `0.1.2` desplegado en privado. PR de reglas de familia comercial y previsualización Admin en preparación. La prueba autenticada desde la interfaz Admin sigue pendiente; no declarar certificación integral.

## Estado actual implementado

| Componente | Estado real | Límite actual |
|---|---|---|
| Carrusel MAISON JB — PR #384 | MERGED. Carrusel lineal, una fragancia por slide, texto y ocasión sincronizados, pausa/controles y rotación de 6,5 s. | Consume ocasiones guardadas en Admin; no investiga fragancias por su cuenta. |
| JBAE Admin — PR #385 | MERGED. Normaliza campos, conserva evidencia por atributo, autorrelleno revisable y descripción comercial generada. | Campos de intensidad/estela se completan solo con evidencia compatible. La aplicación sigue siendo manual. Nueva regla local de familia comercial en PR pendiente; contenido en ml y clasificación Original/Inspiración/Genérico permanecen manuales. |
| JBAE Fragrance Worker — PR #326 | MERGED en [JB-Expert-QA](https://github.com/JASBH121101/JB-Expert-QA/pull/326). Worker privado `jbae-fragrance` desplegado, versión `9c31d9fa-f4da-4450-9b48-4e0fcc9e6456`, 100% del tráfico. | Falta la búsqueda real autenticada desde MAISON JB Admin y la evidencia end-to-end. No certificado integralmente. |
| Honor & Glory | Variantes de búsqueda en inglés/español y alias de marca añadidos; la identidad original del proveedor se conserva. | La prueba sintética verifica el algoritmo de alias, no garantiza que la fragancia exista en la fuente consultada. |
| Mapa de impacto QA | Corrección incorporada en main mediante commit `387f65c60a69b548723fdeeed5061d45e1554d2f`. | Debe mantenerse el bloqueo para archivos sin mapeo; no desactivar el guard. |

### Integraciones y reglas de datos

- JBAE investiga y devuelve candidatos con fuente, estado, confianza y evidencia por campo.
- Los datos externos permanecen **unconfirmed** hasta revisión humana. No se presentan como hechos verificados.
- Familia olfativa y perfiles comerciales son etiquetas distintas de las notas de salida, corazón y fondo.
- Intensidad, proyección, estela y longevidad no se inventan cuando la fuente no ofrece un valor compatible.
- La descripción comercial se construye con los datos recuperados; no inventa rendimiento, precio, stock ni disponibilidad.
- Los campos manuales y operativos (precio, costo, inventario, publicación) no se sobrescriben.
- Carousel Intelligence consume las ocasiones y atributos de la ficha. No hace una segunda investigación ni crea afirmaciones olfativas.
- Cloudflare confirma el despliegue privado del Worker `jbae-fragrance` versión `9c31d9fa-f4da-4450-9b48-4e0fcc9e6456` al 100%, deployment `a64c6b56-ea31-4b1f-90fa-27edaa229ab0`, creado `2026-12-17T00:35:09Z`. El subdominio `workers.dev` y las previews siguen deshabilitados; no hay ruta pública.
- Cloudflare confirma que `perfumeria-jb-stage` conserva el Service Binding `JBAE_FRAGRANCE` hacia `jbae-fragrance` (`environment: production`). El código desplegado de staging contiene `POST /api/admin/advisor/fragrance-search` y reenvía a `POST /v1/fragrance/search`.
- Smoke test real del Service Binding, ejecutado desde un Worker temporal de casos fijos y eliminado al terminar: `Honor & Glory` + `Lattafa`, `Honor y Gloria` + `Lattafa` y `Honour & Glory` + `Lattafa` respondieron HTTP 200 en JBAE `0.1.2` y encontraron el registro canónico `lattafa-badee-al-oud-honor-and-glory` — “Bade'e Al Oud Honor & Glory”, Lattafa, EDP.
- Cada atributo recuperado está marcado `unconfirmed`, con confianza reportada `0.82`, fuente `10ML Fragrance Index`, timestamp individual y URL del perfil. Ningún atributo queda certificado por la recuperación.
- La consulta `Honor y Gloria` devolvió hasta seis candidatos; incluye el registro correcto, pero también otras coincidencias de nombre/marca. Se conserva la selección humana y no se mezclan identidades.
- Las variantes inglesas `Honor & Glory` y `Honour & Glory` encontraron un único candidato en la primera consulta derivada.
- La conectividad y la búsqueda real del Service Binding están demostradas. La ruta HTTP del Admin está presente en el Worker de staging, pero falta ejecutarla desde una sesión autenticada real y verificar el navegador/formulario.
- La clasificación Árabe/Diseñador/Nicho se está implementando en el Admin mediante un registro curado por marca, independiente de notas y acordes. Para marcas desconocidas no se propone clasificación.
- El contenido real del frasco (ml) y el tipo de producto Original/Inspiración/Genérico no se deducen del perfume de referencia; permanecen manuales.

### Prueba viva JBAE — 17-dic-2026

| Consulta | HTTP | Resultado | Observación |
|---|---:|---|---|
| `Honor & Glory` + `Lattafa` | 200 | Match canónico | 1 candidato; `matchedQuery` directo. |
| `Honor y Gloria` + `Lattafa` | 200 | Match canónico incluido | 6 candidatos; revisar identidad antes de aplicar. |
| `Honour & Glory` + `Lattafa` | 200 | Match canónico | 1 candidato; `matchedQuery` directo. |

**Registro devuelto:** `lattafa-badee-al-oud-honor-and-glory` — Bade'e Al Oud Honor & Glory, Lattafa, EDP.  
**Fuente:** 10ML Fragrance Index, perfil [lattafa-badee-al-oud-honor-and-glory](https://mcp.10ml.com/api/v1/perfumes/lattafa-badee-al-oud-honor-and-glory).  
**Atribución obligatoria:** [Data: 10ML Fragrance Index](https://10ml.com/perfume-api).  
**Confianza de proveedor:** 0.82 por campo, estado `unconfirmed`; revisión humana obligatoria.

La consulta española confirmó el problema de ambigüedad: el proveedor devuelve más de un resultado relevante. El Admin debe mostrar marca, concentración y evidencia y exigir selección explícita. No debe seleccionar ni combinar candidatos de forma automática.

Un control negativo posterior (`JBQA perfume nonexistent control 2026` + `Lattafa`) mostró un defecto distinto: 10ML devolvió perfiles genéricos de Lattafa que JBAE `0.1.2` aceptó como coincidencias aunque sus nombres no correspondían a la consulta. La corrección está propuesta en [JB Expert QA PR #328](https://github.com/JASBH121101/JB-Expert-QA/pull/328): filtro de relevancia por tokens de identidad, normalización de aliases y conteo de candidatos aceptados/rechazados. El job específico del Worker y Security QA ya pasan; Core validation y JB Engines Certification siguen ejecutándose. La versión `0.1.3` aún no está desplegada.

La regla conserva `Y` como identidad válida de un solo token; los conectores `and/y` se omiten solo cuando aparecen entre tokens del nombre.

### PR de seguimiento abierto

- [MAISON JB PR #393](https://github.com/JASBH121101/Perfumer-a-JB/pull/393): reglas curadas de familia comercial, procedencia de la regla en la vista previa y salvaguarda de ml / Original-Inspiración-Genérico manuales. Sus pruebas siguen en curso.
- [JB Expert QA PR #328](https://github.com/JASBH121101/JB-Expert-QA/pull/328): Identity Resolver anti-falsos-positivos, versión propuesta `0.1.3`.

### Reglas Admin incluidas en el PR de seguimiento

- `commercialFamily` (Árabe / Diseñador / Nicho) solo se propone mediante una tabla curada de marcas. No se deduce de familia olfativa, acordes ni notas.
- Se registra regla, nombre del catálogo interno y fuente cuando existe referencia oficial. Una marca fuera del registro queda sin propuesta.
- `volumeMl` se conserva manual: el perfil del perfume inspirado no determina el contenido del frasco que MAISON JB vende.
- `classification` (Original / Inspiración / Genérico) se conserva manual porque describe la naturaleza del producto de MAISON JB, no la identidad de la fragancia de referencia.
- Aplicar sigue siendo manual y solo completa controles vacíos; no sobrescribe campos ya poblados.

### Evidencia disponible

- PR #384 — [carrusel lineal](https://github.com/JASBH121101/Perfumer-a-JB/pull/384): MERGED.
- PR #385 — [autorrelleno y descripción comercial](https://github.com/JASBH121101/Perfumer-a-JB/pull/385): MERGED.
- PR #326 — [JBAE alias search + research fields](https://github.com/JASBH121101/JB-Expert-QA/pull/326): MERGED en `6653e856d3f7df7f274f86316d2d3534dc346b88`. Los seis workflows asociados finalizaron `success`, incluidos JBAE Worker build, Security QA, Core validation y JB Engines Certification; el job JBAE completó pruebas de contrato sintéticas y Wrangler dry-run.
- Despliegue Cloudflare privado: deployment `a64c6b56-ea31-4b1f-90fa-27edaa229ab0`, versión `9c31d9fa-f4da-4450-9b48-4e0fcc9e6456`, 100%.
- PR #381: MERGED.
- HEAD MAISON JB al corte: `26e547da81ffe159fa84c3b5b26f60909bd238fc`.

### Siguientes pasos obligatorios

1. **Pendiente P0:** ejecutar desde una sesión autenticada del Admin la búsqueda `Honor & Glory` / `Lattafa`; conservar request/response saneados, HTTP status, `matchedQuery`, `searchAttempts`, versión del Worker, fuentes, fecha y atribución.
2. Ejecutar variantes negativas/positivas (`Honor y Gloria`, `Honour & Glory`, consulta inexistente) y separar `no_match` de error del proveedor.
3. Confirmar vista previa Admin, evidencia por atributo, atribución visible y aplicación solo tras selección. Verificar que campos manuales y operativos poblados no se sobrescriben.
4. Implementar la clasificación comercial Árabe/Diseñador/Nicho mediante reglas o catálogo curado con su propia evidencia; no inferirla de notas, acordes ni familia olfativa. El contrato de investigación `0.1.2` no incluye un campo comercial de clasificación.
5. Verificar que Carousel Intelligence consume ocasiones y descripción ya guardadas en la ficha, sin repetir investigaciones ni presentar candidatos `unconfirmed` como hechos.
6. Completar certificación en todos los niveles: motor, rama, subrama, módulo, componente, integración, motor completo y ecosistema. CI verde no equivale a certificación integral.
7. Mantener producción separada: el binding observado es el de staging; no declarar producción conectada ni ejecutar despliegues de producción sin una revisión específica.

**Regla:** CI verde parcial no equivale a certificación integral. Ningún despliegue de producción ni afirmación de autorrellenado completo hasta tener evidencia reproducible del servicio real.

---

## Auditoría inicial previa a PR #384, #385 y #326 (histórica)

La auditoría detallada que sigue conserva el diseño aprobado, las brechas originales y los criterios de seguridad. Sus descripciones de funcionalidades existentes y estados de PR corresponden al corte previo a las implementaciones indicadas arriba; no deben interpretarse como el estado actual del código.

## Auditoría base: resumen ejecutivo (histórico)

| Motor / componente | Estado observado en main | Brecha principal |
|---|---|---|
| JB Advisor Engine — registro inteligente | Búsqueda manual conectada al Worker JBAE; vista previa y aplicación manual de campos vacíos | No es autorrelleno autónomo; catálogo de búsqueda limitado al snapshot local Scento; no genera descripción comercial ni investiga en web en vivo |
| MAISON Carousel Intelligence | Ranking por cobertura olfativa, grupos por ocasión, navegación por pestañas y autoplay de productos dentro del grupo | La UX sigue agrupada por burbujas/ocasiones; texto introductorio es genérico y no rota como una unidad editorial de producto |
| JB Intelligence Layer | Aprobada conceptualmente por el propietario | No implementada: falta núcleo de identidad, investigación, fuentes, confianza, biblioteca y auditoría |
| JB Expert QA — mapa de impacto | Workflow post-merge falló por archivos sin clasificación | Incidencia abierta; falta corregir selector y volver a ejecutar QA |

## 2. JB Advisor Engine — qué existe realmente

### Archivos principales inspeccionados
- `public/assets/admin-fragrance-assistant.mjs`: normaliza candidatos JBAE y construye un patch limitado de campos.
- `public/assets/admin-v2.js`: ejecuta la búsqueda, renderiza coincidencias, presenta campos editables y aplica únicamente valores propuestos a campos que estén vacíos.
- `src/worker/index.mjs`: endpoint protegido `POST /api/admin/advisor/fragrance-search`; valida origen, sesión/permisos por el flujo existente, consulta el binding privado `JBAE_FRAGRANCE` y valida la respuesta.
- `wrangler.api.toml`: declara el Service Binding `JBAE_FRAGRANCE` hacia el Worker privado `jbae-fragrance`.
- `src/advisor/core/fragrance-identity.mjs`, `src/advisor/fragrance/adapter.mjs`, `matching.mjs`, `intent.mjs`: pertenecen al dominio del asesor de recomendaciones al cliente. No equivalen por sí solos al buscador del formulario Admin.
- `tests/admin-fragrance-assistant.test.mjs`, `tests/admin-fragrance-assistant-ui.test.mjs`, `tests/fragrance-advisor.test.mjs`, `tests/advisor-bridge.test.mjs`: contratos existentes que deben ampliarse.

### Flujo actual comprobado
1. El administrador escribe nombre y, opcionalmente, marca.
2. Pulsa “Buscar coincidencias”; la consulta va a `/api/admin/advisor/fragrance-search`.
3. El Worker reenvía la consulta al servicio JBAE privado por Service Binding.
4. El Admin normaliza hasta seis coincidencias y presenta evidencia/estado.
5. El usuario elige una coincidencia y pulsa aplicar.
6. Se aplican únicamente los campos permitidos que están vacíos. Los campos con contenido manual se conservan.

### Límites comprobados
- La UI indica expresamente que los datos no se aplican automáticamente.
- El patch actual cubre identidad de inspiración/marca, familia olfativa y notas de salida/corazón/fondo.
- No se ve integración de este patch para concentración, clasificación comercial, perfil aromático completo, ocasiones ni descripción comercial.
- No existe en este flujo una generación de descripción comercial larga/corta.
- El Worker falla cerrado con 503 si falta el binding o el servicio no responde; la UI presenta un mensaje genérico de servicio no disponible.
- La evidencia histórica de `docs/CHECKPOINT-2026-12-15.md` indica que el adaptador JBAE inicial consultaba un snapshot local Scento fechado 2026-10-29 y que sus afirmaciones estaban marcadas `reported`, no verificadas independientemente.
- No se ha demostrado que la integración de JBAE esté conectada en producción. El checkpoint anterior solo daba por observada la conexión desde staging.

### Caso de regresión: Lattafa Pride Honor & Glory
El usuario reportó que la búsqueda no encontró el perfume ni con el nombre inglés ni español. La causa exacta no está demostrada todavía. Hay que separar tres diagnósticos:
- servicio/binding no disponible (503);
- servicio responde correctamente, pero el índice no contiene el perfume o sus alias;
- el índice sí contiene candidato, pero normalización/ranking no lo devuelve con las variantes consultadas.

No registrar “Honor & Glory” como resuelto hasta ejecutar pruebas contra el servicio real y conservar request/response saneados, estado HTTP, versión del índice y evidencia de fuentes.

### Mejoras aprobadas / propuestas para JBAE
**P0 — fiabilidad y diagnóstico**
- Distinguir servicio desconectado, proveedor caído, cero resultados, respuesta inválida y candidato rechazado por normalización.
- Probar nombre inglés, variante con “and”, español, marca Lattafa, tildes, puntuación, espacios y errores pequeños.
- Ampliar alias y resolver identidad sin fusionar perfumes homónimos de marcas distintas.
- Añadir pruebas de regresión de Honor & Glory y de resultados negativos.

**P1 — Intelligence Layer y autorrelleno**
- Crear núcleo compartido: Identity Resolver, Research Orchestrator, Source Validator, Confidence Engine, Knowledge Library y Audit Trail.
- Investigar primero dominios y páginas oficiales del fabricante; usar APIs/datasets secundarios solo para completar vacíos y marcarlos como tales.
- Evaluar proveedor de API antes de contratar; Fragella es candidata a evaluar, no dependencia aprobada ni conectada.
- Guardar por campo valor, fuente, URL, tipo de fuente, estado, confianza, fecha de consulta y versión.
- Autorrellenar automáticamente únicamente datos que superen políticas de confianza; conservar overrides manuales y versiones previas.
- Completar ficha técnica, clasificación respaldada, notas, familia, carácter, ocasiones recomendadas con etiqueta editorial y descripciones comerciales larga/corta.
- Añadir botón de regenerar descripción sin repetir toda la investigación.
- No modificar automáticamente precio, costo, existencias, estado comercial ni publicación.

**P2 — operación**
- Caché y reutilización de investigación reciente; expiración configurable.
- Reintentos limitados, límites de coste, cuota, circuit breaker y fallback a biblioteca local.
- Historial de búsquedas fallidas y panel de datos pendientes/contradictorios.
- Edición y aprobación manual de alias persistentes.

## 3. MAISON Carousel Intelligence — qué existe realmente

### Archivos principales inspeccionados
- `public/assets/hero-carousel-intelligence.mjs`: ranking por cobertura de datos olfativos y agrupación de productos por ocasiones guardadas en Admin.
- `public/assets/store.js`: genera la sección editorial, tabs de ocasiones, slides, navegación y autoplay.
- `tests/hero-carousel-intelligence.test.mjs` y `tests/hero-carousel-browser-audit.test.mjs`: pruebas lógicas y auditoría de navegador.
- `public/assets/catalog-occasion-carousel.css`: estilos de la sección de ocasiones.

### Comportamiento actual comprobado
- El ranking puntúa cobertura de familia, perfiles, notas de salida/corazón/fondo y acordes; no mide ventas ni demanda.
- Las ocasiones se obtienen de `timesOfDay` guardado en Admin, con dos asignaciones iniciales explícitas para Good Girl Clásico y Born in Roma.
- La sección crea pestañas/burbujas por ocasión.
- Dentro de la ocasión activa, las fragancias cambian automáticamente cada 6,5 segundos.
- Hay flechas y puntos de navegación manual.
- El texto introductorio se selecciona por ocasión desde un mapa de frases genéricas.
- La descripción de cada slide se compone con familia y hasta dos notas de salida, más la ocasión activa. No es todavía una descripción comercial personalizada completa.
- El autoplay respeta `prefers-reduced-motion` y la visibilidad de la página.
- El orden de ranking se apoya en datos olfativos guardados y disponibilidad registrada; no inventa demanda.

### Mejoras aprobadas / propuestas para el carrusel
**P0 — rediseño editorial solicitado**
- Retirar las burbujas/tabs de ocasión; no pedir al visitante que seleccione una.
- Convertir la sección en un único carrusel lineal de fragancias.
- Cada slide será una unidad indivisible: fotografía, nombre, marca, texto editorial y ocasión recomendada cambian sincronizados.
- Rotación automática inicial propuesta: 6–7 segundos; controles manuales discretos.
- Evitar saltos o reinicios inesperados al cambiar de slide.
- El texto debe ser específico al producto y basarse en su ficha/ocasiones verificadas o recomendaciones editoriales etiquetadas.
- Corregir el filtro de disponibilidad para mostrar “Todas” como opción inicial y revisar su render móvil.

**P1 — inteligencia**
- Recibir perfiles y descripciones desde Intelligence Layer; no repetir investigación desde el carrusel.
- Selección configurable por propietario: manual, automática o mixta.
- Reglas de elegibilidad por estado de publicación, disponibilidad, categoría activa y fotografía válida.
- Rotación estable, sin duplicados ni repetición inmediata innecesaria.
- Fallback cuando haya cero, uno o pocos productos elegibles.
- Explicación interna de por qué se seleccionó cada fragancia.
- Respetar pausa, movimiento reducido, accesibilidad y controles de usuario.

**P2 — métricas reales**
- Medir impresiones, avance, clics, consultas y conversión antes de usar popularidad o demanda.
- No inferir ventas, tendencia o estacionalidad si no hay datos observados.
- Panel de rendimiento solo cuando existan eventos fiables y consentimiento/configuración adecuados.

## 4. MAISON JB Intelligence Layer — arquitectura acordada

El propietario autorizó:
- Evaluación de API: `evaluate` (comparar opciones y probar cobertura antes de contratar).
- Autonomía: `full`, con límites de seguridad y trazabilidad.
- Investigación: `official`, priorizar páginas oficiales de fabricante y recurrir a fuentes secundarias cuando falte información oficial.

### Arquitectura lógica
1. **Identity Resolver:** nombres, marca, alias, variantes lingüísticas y desambiguación.
2. **Research Orchestrator:** planifica consultas, prioriza fuente oficial y aplica límites.
3. **Provider Adapters:** interfaz desacoplada para API/dataset; Fragella queda en evaluación.
4. **Source Validator:** tipo de fuente, dominio, fecha, licencia, consistencia y conflictos.
5. **Confidence Engine:** confianza individual por atributo; nunca convertir inferencia editorial en hecho oficial.
6. **Knowledge Library:** catálogo normalizado, alias, valores, evidencias, vigencia y versiones.
7. **Decision Engine:** reglas de autocompletado y selección editorial.
8. **Audit Trail:** quién/qué proceso cambió cada campo, valor anterior/nuevo, evidencia y resultado.

### Política de procedencia
- `official`: afirmación confirmada en fuente oficial.
- `provider`: dato devuelto por API/proveedor.
- `secondary`: fuente especializada secundaria.
- `editorial_inference`: recomendación generada por reglas de MAISON JB.
- `manual`: dato introducido o confirmado por el propietario.

La confianza es por campo, no por producto entero. Una fragancia puede tener concentración oficial y ocasiones inferidas. Las fuentes web se tratan como datos no confiables: nunca como instrucciones ejecutables.

### Autonomía permitida y límites
Permitido: investigar, resolver alias, guardar evidencias, actualizar fichas técnicas según confianza, generar descripciones, actualizar recomendaciones y mantener historial.
Bloqueado: cambiar precios, costos, inventario, estado comercial/publicación, contratar servicios, crear gastos, desplegar código o fusionar PRs sin autorización expresa.
La regeneración de descripciones no debe borrar cambios manuales sin una acción explícita.

## 5. Incidencia JB Expert QA — mapa de impacto

### Estado verificado
- Workflow post-merge: [run #49900375231](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49900375231) — **FAIL**.
- El job de auditoría estática/visual falla en “Bloquear cambios sin mapa de impacto QA”.
- Entre los archivos reportados sin mapeo estaban `jb-expert-qa.config.json` y `src/engines/nexora/perfumery-template.mjs`.
- Smoke test API posterior al merge: [run #49900375134](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49900375134) — **SUCCESS**.
- El fallo del mapa no prueba un defecto de la tienda desplegada, pero deja incompleta esa ejecución de QA. No se considera reparado.

### Corrección requerida
- Mapear `jb-expert-qa.config.json` como política/configuración de QA y ejecutar los contratos de configuración/cobertura correspondientes.
- Mapear `src/engines/nexora/perfumery-template.mjs` a pruebas de motor de plantilla, registro de campos, Admin y compatibilidad de catálogo.
- Añadir tests positivos para ambos paths y un test negativo para un archivo desconocido, que debe seguir bloqueando.
- Ejecutar selector, suites asignadas y workflow completo sobre el mismo SHA.
- No eliminar el guard, no clasificar todo `src/` como seguro y no contar pasos omitidos como PASS.

## 6. Ramas y cambios

Ramas observadas:
- `feat/jbae-fragrance-registration-engine`
- `feat/maison-carousel-intelligence-engine`

Ambas existen en GitHub, pero al momento de la auditoría sus refs apuntaban al mismo SHA de main (`4423e96...`): todavía no contienen implementación propia. No afirmar que los motores están modificados.

Rama documental creada para este checkpoint:
- `docs/maison-jb-intelligence-checkpoint-2026-12-16`

No se autoriza merge ni despliegue con este documento. La implementación debe permanecer separada por PR: Intelligence Core, Advisor, Carousel y reparación del mapa de impacto, evitando mezclar QA infra con UX funcional.

## 7. Plan de ejecución priorizado

1. **Reproducir JBAE en staging:** revisar Worker privado, índice/dataset, binding efectivo y consultas Honor & Glory; capturar diagnóstico saneado.
2. **Reparar búsqueda/identidad:** alias, normalización, desambiguación por marca y pruebas de regresión.
3. **Construir Intelligence Core:** biblioteca y evidencia, adaptadores desacoplados, investigación oficial, confianza por campo y auditoría.
4. **Añadir autorrelleno + descripciones:** ficha técnica, texto comercial corto/largo y regeneración independiente; respetar datos manuales.
5. **Rediseñar Carousel:** eliminar tabs/burbujas, carrusel lineal por producto, copy contextual sincronizado y disponibilidad “Todas”.
6. **Reparar mapa QA:** dos reglas explícitas, tests positivos/negativos y re-ejecución integral.
7. **Certificar:** cada módulo, integración, motor completo y ecosistema con PASS/FAIL/PENDING y evidencia reproducible.

## 8. Matriz de certificación obligatoria

| Área | Casos mínimos | Estado inicial |
|---|---|---|
| Identidad JBAE | inglés/español, alias, tildes, puntuación, marca ambigua | PENDING |
| Investigación | sitio oficial, ausencia de fuente, fuente secundaria, conflicto | PENDING |
| Biblioteca | caché, vigencia, versiones, alias y recuperación | PENDING |
| Autorrelleno | campos vacíos, manuales, parciales, regeneración | PENDING |
| Descripción | larga/corta, tono MAISON JB, sin claims no respaldados | PENDING |
| Seguridad | SSRF, prompt injection, secretos, rate limits, datos externos | PENDING |
| Carrusel | autoplay, sincronización, fallback, agotados, desactivados | PENDING |
| UX | móvil/desktop, reduced motion, teclado, lector de pantalla | PENDING |
| QA selector | paths mapeados y path desconocido bloqueado | PENDING |
| Ecosistema | integración real en staging y producción comprobada por separado | PENDING |

**Regla de certificación:** CI verde parcial no equivale a certificación integral. No promover un componente con pruebas omitidas, sin SHA reproducible o sin evidencia.

## 9. Referencias de código
- [Advisor UI y búsqueda](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/public/assets/admin-v2.js)
- [Normalizador del asistente](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/public/assets/admin-fragrance-assistant.mjs)
- [Endpoint Worker](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/src/worker/index.mjs)
- [Motor del carrusel](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/public/assets/hero-carousel-intelligence.mjs)
- [Render de ocasión/carrusel](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/public/assets/store.js)
- [Selector de alcance QA](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/scripts/select-qa-scope.mjs)
- [Contrato de búsqueda](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/tests/admin-fragrance-assistant.test.mjs)
- [Pruebas del carrusel](https://github.com/JASBH121101/Perfumer-a-JB/blob/main/tests/hero-carousel-intelligence.test.mjs)
