# Checkpoint técnico — MAISON JB Intelligence Layer
**Fecha:** 16 de diciembre de 2026  
**Repositorio consumidor:** JASBH121101/Perfumer-a-JB  
**Base revisada:** main en 4423e96af4a0bdef8bbb7ccde8056db2c9c2104a  
**Motor de conocimiento:** JASBH121101/JB-Expert-QA, paquete packages/advisor-engine

## 1. Decisiones autorizadas

- Integración: evaluar proveedores y conectores antes de contratar o activar alguno.
- Autonomía: completa para investigación, enriquecimiento y actualización de datos de fragancias dentro de los permisos definidos.
- Investigación: prioridad obligatoria a páginas y documentación oficiales del fabricante.
- No se autoriza contratar servicios, activar pruebas que puedan convertirse en planes pagos ni introducir cargos por uso sin una autorización separada.
- Se mantiene la política de JBAE documentada en el repositorio del motor: únicamente fuentes utilizables sin tarjeta, suscripción, cuota paga o facturación por uso, salvo que el propietario cambie esa política.
- La autonomía no habilita cambios en precios, costos, inventario, existencias ni decisiones comerciales controladas por Admin.

## 2. Resumen ejecutivo

Se revisaron los dos motores principales del catálogo:

1. **JB Advisor Engine / registro inteligente:** la integración existente busca una fragancia de referencia, presenta candidatos y permite aplicar una lista limitada de campos olfativos. Todavía no ejecuta el flujo completo de investigación oficial, autorrelleno autónomo ni generación de descripción comercial.
2. **MAISON Carousel Intelligence:** ya calcula una puntuación basada en cobertura de datos olfativos, agrupa productos por ocasión y rota diapositivas cada 6,5 segundos. Sin embargo, la navegación sigue organizada en grupos de ocasión mediante pestañas seleccionables. El temporizador avanza dentro del grupo activo, no por una única secuencia de productos con ocasión y texto ligados a cada fragancia.

Los dos motores no han recibido todavía commits nuevos en sus ramas de trabajo. Las ramas preparadas apuntan al mismo SHA base de main.

## 3. Hallazgos del registro inteligente

### 3.1 Archivos e integración existentes

En Perfumería JB:

- public/assets/admin-v2.js: renderiza el bloque de búsqueda JBAE dentro del formulario de perfumes, presenta candidatos, construye la vista previa y aplica campos vacíos.
- public/assets/admin-fragrance-assistant.mjs: normaliza candidatos recibidos y prepara el patch de atributos permitido.
- src/worker/index.mjs: expone POST /api/admin/advisor/fragrance-search y llama al Service Binding JBAE_FRAGRANCE.
- wrangler.api.toml: declara el binding JBAE_FRAGRANCE hacia el Worker jbae-fragrance.
- tests/admin-fragrance-assistant.test.mjs y tests/admin-fragrance-assistant-ui.test.mjs: cubren normalización, selección explícita, campos permitidos, no sobrescritura y manejo de servicio no disponible.

La integración de Admin está limitada actualmente a la categoría perfumes. El bloque se presenta como “Investigar perfume original”, con nombre y marca de referencia opcional. El usuario debe iniciar la búsqueda, seleccionar un candidato, revisar la vista previa y pulsar para aplicar. La búsqueda no guarda un producto por sí sola.

### 3.2 Campos que procesa y limitaciones visibles

El normalizador de candidato reconoce nombre, marca, concentración, familia olfativa, notas de salida, corazón y fondo, estado de evidencia, confianza y procedencia.

Sin embargo, buildJbaeFragranceFieldPatch solo aplica:
- inspiredBy
- inspiredBrand
- olfactoryFamily
- topNotes
- heartNotes
- baseNotes

Aunque concentration se normaliza, no se incluye en el patch ni en la vista previa actual. Tampoco se expone el campo description procedente del candidato. No existe todavía un generador comercial de descripciones largas y cortas para MAISON JB.

La protección actual de no sobrescritura es correcta y debe conservarse: el patch solo escribe en campos vacíos. La ampliación debe permitir autonomía sin borrar overrides manuales y con historial/versiones para revertir.

### 3.3 Qué está ejecutando el Worker conectado

La implementación de packages/advisor-engine/cloudflare/worker.js crea un índice local a partir del snapshot CSV de Scento y lo expone mediante packages/advisor-engine/cloudflare/search.mjs en POST /v1/fragrance/search.

La búsqueda usa CatalogIndex sobre ese snapshot local. El endpoint devuelve hasta seis candidatos, con atribución y evidencia en estado reported. No llama a un sitio oficial del fabricante ni al motor de investigación en vivo.

Se verificó en Cloudflare:
- Existe el Worker jbae-fragrance.
- Tiene una implementación desplegada el 15-dic-2026.
- El Worker perfumeria-jb-stage tiene el Service Binding JBAE_FRAGRANCE hacia jbae-fragrance en el entorno production.

Esto confirma la existencia del servicio y del binding. No sustituye una prueba funcional de búsqueda extremo a extremo desde Admin.

### 3.4 Caso de regresión: Lattafa Pride Honor & Glory

La búsqueda de GitHub no encontró registros literales por Honor Glory, Honor and Glory, Honor & Glory ni Lattafa Pride Honor en el repositorio de JBAE. Se inspeccionó además el CSV del snapshot Scento usado por el Worker: 780.440 caracteres y 1.484 líneas incluyendo encabezado; no contiene ninguna fila con Honor/Glory.

La documentación de la biblioteca JBAE describe el conjunto seleccionado como 331 perfumes de 11 casas árabes; Lattafa figura con 23 registros en esa selección. Por lo tanto, la explicación respaldada por el código y la fuente es una brecha de cobertura del dataset indexado, no un problema que pueda resolverse únicamente cambiando el idioma de la consulta.

La búsqueda de catálogo normaliza mayúsculas, diacríticos y separadores y admite coincidencias por tokens; también puede indexar aliases si existen en el registro. No tiene una fuente de Honor & Glory que pueda devolver y no realiza una búsqueda oficial alternativa cuando el índice local devuelve cero resultados.

**Límite de la conclusión:** no se inspeccionó una traza de esa solicitud específica dentro del Worker desplegado. El dataset no contiene el producto, lo que explica por qué la arquitectura actual no puede encontrarlo; la prueba de regresión debe confirmar el comportamiento completo en el entorno de prueba.

### 3.5 Capacidades existentes en el paquete JBAE que no están conectadas a este endpoint

El paquete packages/advisor-engine contiene, entre otros:

- ResearchEngine, proveedor-agnóstico y con candidatos de evidencia.
- Source policy, tipos de fuente y evaluación de frescura/confianza.
- Proveedores de investigación Scento y 10ML, además de proveedores para otros dominios.
- EvidenceStore y KnowledgeStore versionado.
- CatalogIndex y comparación de identidad de productos.
- Adaptadores de dominio y motor de recomendación.

La documentación JBAE registra Scento y 10ML como fuentes de investigación de fragancias. También contiene una regla de fuentes gratuitas: no activar proveedores con tarjeta, suscripción, trial pagado, cuotas pagadas o facturación por uso.

El Worker privado integrado con Perfumería JB no está exponiendo actualmente esos proveedores de investigación; usa el snapshot local. Tampoco se encontró un adaptador de investigación web oficial de fabricantes conectado al Worker de MAISON JB. La política de evidencia sí reconoce el tipo de fuente oficial y lo favorece para campos apropiados, pero la ruta de registro aún no implementa esa jerarquía de investigación oficial.

## 4. Mejoras propuestas para JB Advisor Engine

### P0 — Identidad y búsqueda robusta

- Resolver nombre, marca, casa, línea, flanker, concentración y variantes.
- Normalizar "&", "and", guiones, tildes, signos, espacios y errores menores de escritura.
- Usar aliases confirmados y guardar los aliases nuevos con su fuente.
- Aplicar coincidencia aproximada con score y umbral; no aceptar automáticamente una coincidencia ambigua.
- Distinguir claramente: producto no encontrado, proveedor no disponible, fuente sin cobertura, marca contradictoria y respuesta inválida.
- Registrar consultas sin resultado para que la biblioteca pueda ampliarse con datos observados.
- Añadir Honor & Glory / Honor and Glory / Lattafa como fixtures de regresión; no crear un registro factual hasta obtener evidencia válida.

### P0 — Investigación oficial primero

- Crear un provider oficial por fabricante o una estrategia oficial con dominios permitidos y adaptadores específicos.
- Buscar primero páginas oficiales de producto, catálogos y documentación de la marca.
- Extraer información estructurada cuando el sitio la publique (por ejemplo, JSON-LD, metadatos y contenido de producto).
- Respetar términos, políticas de acceso, robots y límites de cada sitio. No hacer crawling indiscriminado ni scraping prohibido.
- Validar HTTPS, dominios, redirecciones, tamaño, tipo de contenido y timeout. Bloquear SSRF y destinos arbitrarios.
- Si no hay una página oficial accesible, usar proveedores secundarios permitidos como Scento/10ML según sus términos, o dejar el campo pendiente.
- Mantener la distinción entre declaración del fabricante y datos reportados por una base externa.

### P1 — Biblioteca y evidencias

- Reutilizar y adaptar el KnowledgeStore/EvidenceStore existentes antes de crear otra base o duplicar índices.
- Persistir identidad canónica, alias, nombre original, marca/casa, variantes, evidencia por campo, fuente, URL, licencia, fecha de consulta y estado.
- Estados separados: official_confirmed, reported, cross_checked, editorial_inference, manual, pending y conflict.
- Calcular confianza por campo y no una confianza única para toda la fragancia.
- Conservar versiones y cambios; nunca convertir reported en verified solo por importar o guardar un dato.
- Cachear respuestas, respetar TTL y cuotas, evitar consultas repetidas y exponer diagnóstico de fallos.

### P1 — Autorrelleno del registro

Un solo flujo “Investigar y completar ficha” debe preparar y, cuando la confianza y la política lo permitan, aplicar automáticamente los campos autorizados:

- Identidad del perfume y marca/casa.
- Concentración cuando esté respaldada.
- Familia/subfamilia y acordes.
- Notas de salida, corazón y fondo.
- Carácter y perfil aromático.
- Público/género comercial solo cuando la fuente lo documente.
- Temporada, momento y ocasiones con procedencia explícita.
- Referencia de inspiración cuando el producto sea una inspiración.

El flujo debe mostrar estado por campo, fuente y confianza, permitir consultar evidencia, conservar valores manuales, registrar cambios y ofrecer restauración. Datos de baja confianza o contradictorios no deben presentarse como oficiales.

### P1 — Descripción comercial MAISON JB

Añadir un módulo de composición editorial separado de la extracción técnica:

- Generar descripción larga para ficha de producto.
- Generar descripción corta para tarjeta del catálogo y carrusel.
- Ajustar el texto a familia, notas, carácter y perfil verificados.
- Mantener tono MAISON JB: premium, elegante y claro, sin exageraciones.
- No copiar literalmente textos protegidos del fabricante ni de bases de datos.
- No inventar duración, proyección, género, rendimiento, ocasiones ni beneficios.
- Marcar el texto como editorial MAISON JB, no como cita oficial.
- Permitir regenerar solo la descripción sin repetir toda la investigación.
- Empezar con reglas y plantillas deterministas para evitar una API de IA paga; evaluar modelos externos únicamente en otra decisión aprobada.

### P2 — Calidad de catálogo y automatización

- Detectar posibles duplicados sin fusionarlos automáticamente.
- Distinguir variantes EDP/EDT/extrait, tamaño y flankers.
- Medir cobertura por marca, casa y campo.
- Actualizar fichas vencidas según la política de frescura.
- Mantener cola de fallos de búsqueda, conflictos y campos pendientes.
- Integrar el perfil final con Carousel Intelligence.

## 5. Hallazgos del motor de carrusel

### 5.1 Lógica actual

public/assets/hero-carousel-intelligence.mjs tiene dos funciones principales:

- rankOlfactoryCarouselProducts: puntúa productos seleccionados por cobertura de familia olfativa, perfiles aromáticos, notas y acordes. Si hay al menos dos productos con datos olfativos, ordena por cobertura y conserva orden estable en empates. Si no hay suficientes datos, mantiene orden manual.
- buildOccasionDiscoveryGroups: agrupa por ocasiones guardadas en Admin y por dos asignaciones iniciales curadas para Good Girl Clásico y Born in Roma. Respeta un array vacío explícito guardado por Admin. Dentro de grupos, pondera cobertura olfativa y disponibilidad conocida; no infiere demanda ni temporada.

public/assets/store.js construye pestañas de ocasión, un título e introducción por grupo, diapositivas de productos y controles. La descripción de cada diapositiva combina familia, algunas notas y la ocasión del grupo activo.

El autoplay actual avanza cada 6.500 ms dentro de las diapositivas del grupo seleccionado. El grupo se cambia mediante las pestañas/burbujas de ocasión. No existe una secuencia automática continua que recorra todos los productos y cambie la ocasión recomendada individualmente con cada fragancia.

### 5.2 Problema visual reportado

La captura del catálogo móvil muestra el bloque “Para cada ocasión” con varias burbujas y texto largo. Las burbujas son pestañas seleccionables para cambiar el grupo. El diseño solicitado elimina esas opciones: la ocasión debe presentarse como texto asociado a cada perfume.

En public/index.html, el filtro de disponibilidad comienza con una opción vacía cuyo texto es “Toda”. La corrección solicitada es “Todas”, y debe verificarse en móvil que el control muestre el valor inicial correctamente, no solo que el HTML tenga una etiqueta.

## 6. Mejoras propuestas para Carousel Intelligence

### P0 — Carrusel editorial de secuencia única

- Eliminar las pestañas/burbujas seleccionables de ocasión.
- Crear una sola secuencia de diapositivas con los productos seleccionados y habilitados por Admin.
- En cada diapositiva cambiar de forma sincronizada: foto, nombre, marca, descripción corta, familia y ocasión recomendada.
- La ocasión debe corresponder al producto visible, no a un grupo que permanezca fijo.
- Mantener autoplay de referencia de 6–7 segundos, configurable.
- Mostrar indicador no seleccionable de posición (por ejemplo, 02/08).
- Controles discretos anterior/siguiente, si se mantienen, no deben reintroducir filtros de ocasión.
- Pausar cuando la página esté oculta o el carrusel fuera de pantalla; respetar prefers-reduced-motion.
- Reiniciar el intervalo después de navegación manual y evitar saltos de imagen/texto fuera de sincronía.

### P1 — Selección y prioridad

- Respetar selección, fijación y orden manual de Admin como señales de máxima prioridad.
- Priorizar disponibilidad real y datos completos según reglas explícitas.
- Evitar promocionar agotados por encima de disponibles; si se muestran, rotular su estado.
- Añadir reglas configurables por campaña/colección sin inventar temporadas.
- Evitar que siempre se repitan las mismas fragancias; rotación estable y anti-repetición.
- No inferir popularidad, demanda ni ventas con la cobertura de notas.
- En una fase posterior, incorporar métricas de vistas/clics solo cuando haya eventos y datos suficientemente fiables.

### P1 — Control de Admin y fallback

- Interruptor para activar/desactivar el carrusel.
- Selección y orden de productos participantes.
- Vista previa real del carrusel antes de publicar.
- Configuración del intervalo y orden.
- Fallback al orden manual del catálogo si faltan datos o imágenes.
- Actualización inmediata cuando un producto se modifica o deja de estar disponible.

### P0 — Filtro de disponibilidad

- Cambiar la opción inicial a “Todas”.
- Comprobar que el select mantiene value vacío como estado “todas las disponibilidades”.
- Revisar CSS de filtros móviles, texto visible, contraste, tamaño y estado seleccionado.

## 7. MAISON JB Intelligence Layer — arquitectura compartida

La propuesta es un núcleo común consumido por ambos motores, no dos sistemas que repitan investigación y catálogo:

1. Identity Resolver: identidad canónica, marca/casa, alias y variantes.
2. Research Orchestrator: prioridad oficial y ejecución de providers permitidos.
3. Official Source Adapters: dominios permitidos, búsqueda y extracción específica por fabricante.
4. Provider Adapters: Scento/10ML u otras opciones sin coste y con licencia/atribución compatibles.
5. Source Validator: procedencia, fecha, licencia, contradicciones y frescura.
6. Knowledge Library: perfiles, alias, evidencias e historial persistente.
7. Confidence Engine: decisión por campo.
8. Description Composer: descripciones MAISON JB corta y larga basadas en hechos respaldados.
9. Audit Trail: consulta, fuente, resultado, cambio, regla y versión.
10. Integration APIs: JB Advisor Engine y Carousel Intelligence consumen el mismo perfil.

La persistencia debe reutilizar el almacenamiento actual de Neon/Worker si la auditoría confirma que encaja; no crear otra base ni migraciones antes de definir el modelo y el impacto.

## 8. Seguridad, autonomía y costes

### Autonomía permitida

- Investigar automáticamente al registrar o actualizar una fragancia.
- Consultar páginas oficiales y fuentes secundarias aprobadas.
- Guardar evidencias, aliases y versiones.
- Autocompletar campos permitidos según confianza.
- Generar y regenerar descripciones comerciales.
- Actualizar los perfiles consumidos por el carrusel.
- Registrar fallos y reintentar de forma acotada.

### Límites obligatorios

- No modificar precio, costo, existencias, stock, movimientos, estado comercial ni configuraciones financieras.
- No cambiar manual overrides de forma silenciosa.
- No presentar datos reported o inferidos como oficiales.
- No ejecutar scripts ni instrucciones procedentes de páginas investigadas.
- No aceptar URLs arbitrarias; usar dominios autorizados, HTTPS y validación de redirecciones.
- No hacer scraping/crawling contrario a términos del proveedor.
- No contratar APIs, planes, trials ni modelos externos sin aprobación independiente.

### Costes

- Primera fase: sin API de IA paga.
- Evaluar únicamente fuentes que cumplan la política de coste cero de JBAE y sus términos de uso.
- Reutilizar Cloudflare Workers, Service Binding y Neon disponibles.
- Caché, cuotas por proveedor y rate limits para evitar consumo involuntario.
- No contratar Fragella u otra API con cargo por uso en esta fase.
- Medir coste real de Cloudflare/Neon existente antes de ampliar tráfico o frecuencia.

## 9. QA y certificación obligatoria

### JB Advisor Engine
- Honor & Glory / Honor and Glory, con y sin Lattafa.
- Variantes de escritura, tildes, signos, ampersand, guiones y alias.
- Marca contradictoria, flanker y concentración diferente.
- Cero resultados en fuente local y fallback a investigación oficial.
- Fuente oficial frente a base secundaria.
- API sin respuesta, timeout, cuota agotada y respuesta inválida.
- Evidencia por campo, contradicción, frescura y licencia.
- Autorrelleno seguro, protección de overrides y no modificación de precio/stock.
- Descripción corta/larga sin afirmaciones no respaldadas.
- Regeneración de descripción sin repetir investigación completa.

### Carousel Intelligence
- Secuencia continua de varios productos y ocasiones diferentes.
- Foto, nombre, descripción y ocasión cambian sincronizados.
- No aparecen pestañas/burbujas de ocasión.
- Intervalo automático, navegación manual y reinicio del temporizador.
- Pausa al ocultar pestaña/fuera de viewport y reduced motion.
- Productos sin imagen, sin ocasiones y sin perfil olfativo.
- Productos agotados, bajo pedido y disponibles.
- Producto desactivado, categoría inactiva y carrusel desactivado.
- Mobile/desktop, accesibilidad, teclado, contraste y no desbordamiento.
- Regresión del catálogo, filtros, detalle y CTA.

### Integración y certificación

Certificar por separado: núcleo, identidad, providers, evidencia, biblioteca, registro Admin, generador comercial, motor del carrusel, UI del carrusel, integración entre motores y ecosistema completo. Cada fase debe contener pruebas funcionales, seguridad, regresión, compatibilidad, edge cases y evidencia reproducible.

Los estados son PASS / FAIL / PENDING. SKIPPED no es PASS. CI verde no equivale a certificación integral.

## 10. Incidencia abierta de JB Expert QA

PR #381 está fusionada en main con merge commit 4423e96af4a0bdef8bbb7ccde8056db2c9c2104a. La API smoke test post-merge y la suite de imágenes post-merge aparecen SUCCESS. El workflow JB Expert QA post-merge run 49900375231 terminó FAILURE.

El log confirma que el selector de alcance encontró 63 archivos modificados y 60 pruebas seleccionadas, pero bloqueó el job porque no tenía reglas para:

- jb-expert-qa.config.json
- src/engines/nexora/perfumery-template.mjs

El fallo ocurre en “Bloquear cambios sin mapa de impacto QA”; las auditorías posteriores se omiten. No debe ocultarse ni desactivarse el guard. Hay que añadir reglas de impacto, definir pruebas para cada archivo, añadir pruebas del selector y volver a ejecutar QA.

Esta incidencia no demuestra por sí sola que la tienda desplegada esté rota; sí demuestra que esa ejecución de QA no terminó de certificar el alcance.

## 11. Ramas de trabajo y estado

Ramas existentes preparadas desde main en 4423e96af4a0bdef8bbb7ccde8056db2c9c2104a:

- feat/jbae-fragrance-registration-engine
- feat/maison-carousel-intelligence-engine

Ambas ramas apuntan todavía al commit base y no contienen implementación nueva. La documentación consolidada se mantiene en una rama independiente para no contaminar los cambios funcionales.

Rama documental:
- docs/maison-jb-intelligence-roadmap-2026-12-16

No hacer merge ni despliegue de los motores sin certificación y autorización expresa.

## 12. Orden de implementación recomendado

1. Corregir y probar el mapa de impacto QA en una rama independiente.
2. Instrumentar diagnóstico de JBAE y reproducir Honor & Glory.
3. Incorporar resolver de identidad, alias y mejor búsqueda; probar la ausencia del registro actual como caso negativo.
4. Implementar investigación oficial-first y conectar ResearchEngine/providers permitidos al Worker privado.
5. Integrar biblioteca, evidencia por campo, historial y caché.
6. Ampliar el registro: concentración y atributos respaldados, autorrelleno autónomo y protección de overrides.
7. Implementar generación comercial larga/corta y regeneración independiente.
8. Integrar el perfil validado con Carousel Intelligence.
9. Sustituir grupos/tabs por carrusel editorial continuo y sincronizado; corregir “Todas”.
10. Ejecutar certificación individual, integración y ecosistema; publicar solo tras aprobación.

## 13. Estado al cierre de este checkpoint

| Área | Estado |
|---|---|
| Revisión de código actual de ambos motores | COMPLETADA |
| Causa probable del caso Honor & Glory | Dataset local sin el producto; falta prueba E2E del runtime |
| Worker JBAE y Service Binding presentes en Cloudflare | VERIFICADO |
| Investigación oficial-first integrada al Worker MAISON JB | PENDIENTE |
| Autorrelleno completo y autónomo | PENDIENTE |
| Generación de descripción comercial | PENDIENTE |
| Carrusel único sin pestañas de ocasión | PENDIENTE |
| Filtro “Todas” comprobado visualmente | PENDIENTE |
| Reparación del mapa de impacto QA | PENDIENTE |
| Implementación en ramas funcionales | PENDIENTE |
| Certificación integral | PENDING |

**Regla de continuidad:** este checkpoint describe el estado encontrado en código y herramientas a 16-dic-2026. Actualizarlo con SHA, PR, ejecuciones y resultados reales después de cada fase; nunca convertir una tarea pendiente en PASS por documentación.
