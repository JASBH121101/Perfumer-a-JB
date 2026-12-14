# MAISON JB — Fase 3: auditoría y fundamento de líneas comerciales

**Fecha:** 2026-12-14 (UTC)  
**Rama:** `feature/maison-jb-phase3-commercial-lines-foundation-20261214`  
**Base auditada:** `main` en `6e154314a5b354104b9a0d60927fb376155e11b3`  
**Estado actualizado:** contrato de dominio, migración de columna, selector de Admin, persistencia PostgreSQL y metadata pública implementados en rama. PR #343 sigue en borrador; QA del HEAD más reciente pendiente. Sin merge ni despliegue.

## 1. Objetivo del primer bloque

Definir una dimensión comercial propia para las tres líneas de perfumería de MAISON JB. Esta dimensión no sustituye departamentos, plantillas, clasificaciones olfativas ni colecciones.

## 2. Nombres y textos públicos acordados

| ID interno | Nombre público | Subtítulo público | Función |
|---|---|---|---|
| `essences-privees` | ESSENCES PRIVÉES | Creaciones originales de la casa | Composiciones originales desarrolladas por MAISON JB. |
| `maison-jb-signature` | MAISON JB SIGNATURE | Fragancias preparadas por la casa | Inspiraciones olfativas preparadas y envasadas por MAISON JB en presentaciones propias. |
| `fragancias` | FRAGANCIAS | Inspiraciones para cada estilo | Productos terminados adquiridos a proveedores externos. |

Los nombres y subtítulos son contenido público. No se muestra el nombre del proveedor ni se atribuye a MAISON JB la fabricación de productos terminados externos.

## 3. Hallazgos auditados en main

### 3.1 Departamentos y categorías

- Existe `src/domain/catalog-departments.mjs` con los departamentos generales `beauty`, `fashion` y `lifestyle`.
- La migración `0034_catalog_category_departments.sql` añade `department_id` a `catalog_categories`; asigna las plantillas históricas de perfumería a `beauty` y mantiene sin asignación segura las categorías genéricas.
- Esta dimensión representa departamentos amplios de boutique. No debe reutilizarse para las tres líneas de perfumería, que son una subdivisión comercial dentro de Perfumería/Beauty.

### 3.2 Plantillas y clasificación de perfume

- `src/engines/nexora/perfumery-template.mjs` define las plantillas de Perfumes, Body mist, Sets y Decants.
- La plantilla de perfumes ya contiene `classification` con opciones `Original`, `Inspiración` y `Genérico`.
- También contiene campos como `inspiredBy`, `inspiredBrand`, `concentration`, `volumeMl`, `olfactoryFamily`, `topNotes`, `heartNotes` y `baseNotes`.
- `classification` describe la clasificación del perfume/referencia, no las tres líneas comerciales MAISON JB. No debe sobrecargarse con ESSENCES PRIVÉES, SIGNATURE o FRAGANCIAS.
- `olfactoryFamily` ya existe como campo de texto; el futuro campo de etiquetas «Perfil aromático» debe evaluarse sin borrar ni reinterpretar automáticamente los valores existentes.

### 3.3 Productos destacados y selección del Hero

- El modelo de producto ya admite `isFeatured`; el Admin lo carga y lo envía en el formulario.
- La proyección pública devuelve `isFeatured` y el motor del catálogo lo utiliza para ordenar productos destacados.
- La selección de productos del Hero/carrusel es una configuración distinta y administrable. No asumir que `isFeatured` agrega automáticamente un producto al Hero.
- Antes de añadir controles nuevos, confirmar qué parte del requisito de «selección destacada» cubre el campo existente y qué comportamiento adicional hace falta.

### 3.4 Colecciones curadas

- La navegación pública por departamento y colección ya existe.
- Los tests existentes verifican que Admin puede crear, editar y eliminar colecciones curadas sin eliminar los productos asociados.
- Las colecciones son agrupaciones editoriales transversales; no deben sustituir la clasificación estable de línea comercial de cada producto.

### 3.5 Protección de datos públicos

- La proyección de Site Engine utiliza allowlists de campos de plantilla y respeta `showPublic` para campos personalizados.
- Las fórmulas de ESSENCES PRIVÉES no deben guardarse como atributos ordinarios del producto confiando únicamente en ocultarlas visualmente. La fórmula y sus proporciones requieren un modelo/almacenamiento privado con controles de autorización en backend y proyección pública explícitamente excluida.
- Los datos de proveedor, costo, proceso y fórmula no deben incluirse en respuestas de catálogo público.

### 3.6 Expansión de boutique

- La plantilla general ya contempla tipos como `clothing`, `accessory`, `footwear`, `cosmetic` y `physical_product`.
- El esquema general incluye atributos reutilizables como material, color, talla, dimensiones y peso.
- La incorporación de joyería/accesorios deberá aprovechar la arquitectura general sin forzar atributos de perfumería en dichos productos.

## 4. Reglas de migración de productos actuales

- No borrar, recrear ni recargar productos existentes.
- No inferir automáticamente la línea comercial por nombre, marca, categoría o la clasificación histórica `Original / Inspiración / Genérico`.
- Los productos existentes pueden permanecer sin línea asignada hasta que el usuario/administrador los clasifique manualmente.
- Mientras no se clasifiquen, deben seguir disponibles en el catálogo general tal como están hoy.
- La futura asignación de línea debe ser aditiva, reversible y probada con datos legacy.

## 5. Implementación realizada en esta rama

Se añadió `src/domain/maison-jb-commercial-lines.mjs` con:
- Los tres IDs internos cerrados.
- Los nombres, subtítulos y descripciones públicos aprobados.
- Orden de presentación.
- Normalización estricta de ID.
- Valor `null` para productos no clasificados.
- Rechazo de identificadores desconocidos.
- Ausencia intencional de inferencia automática.

Se añadió `tests/maison-jb-commercial-lines.test.mjs` para probar textos/orden, normalización, valores no asignados, rechazo de IDs desconocidos, consulta y protección de inmutabilidad.


### 5.1 Persistencia y formulario (implementados en rama; QA pendiente)

- Se creó la migración aditiva `migrations/0041_product_commercial_line.sql`.
- La columna `products.commercial_line_id` admite NULL para conservar intactos los productos históricos.
- El CHECK acepta exclusivamente `essences-privees`, `maison-jb-signature` y `fragancias`.
- Se añadió índice parcial para consultas futuras por línea/estado.
- `src/engines/admin-engine.mjs` valida el identificador y solo permite asignarlo a la plantilla de perfumes. Al cambiar a una plantilla no-perfumería, la línea se normaliza a NULL.
- El formulario Admin ofrece el selector «Línea comercial» únicamente para perfumes y permite «Sin asignar · mantener en catálogo general».
- El flujo de guardar/editar envía la línea comercial al backend y la incluye en la confirmación previa.
- `src/platform/postgres-catalog-mappers.mjs` y `src/platform/postgres-catalog-operations.mjs` leen/escriben la columna.
- `src/engines/site-engine.mjs` proyecta solamente los metadatos públicos aprobados (ID, nombre, subtítulo y descripción). No proyecta proveedor ni fórmula.
- Se actualizaron pruebas de persistencia y se añadió `tests/maison-jb-commercial-line-integration.test.mjs`.
- Se actualizó el test de caché del Admin para la nueva referencia de `admin-v2.js`.

### 5.3 Ejecución QA y corrección observada

- El smoke test de API del commit `a57b6a58a0cdac72afe260277d8eb60a41a412f5` terminó SUCCESS.
- La suite de imagen/framing en ese mismo commit detectó una única expectativa de caché antigua en `tests/product-image-framing-ui.test.mjs`, porque el recurso Admin recibió una nueva versión de caché para esta fase.
- En la ejecución posterior de JB Expert QA se detectaron nueve expectativas adicionales de caché Admin/PWA que aún exigían el identificador anterior. Se actualizaron los nueve tests: `admin-compact-organization`, `admin-dashboard-inventory-blocks34`, `admin-expense-installments-ui`, `admin-product-form-ergonomics`, `admin-pwa`, `final-audit-certification`, `finance-date-presentation`, `product-image-studio-admin` y `suppliers-procurement`.
- La prueba `product-image-framing-ui` también quedó alineada con el nuevo identificador en el commit `8e7cd982334e5f6263783bd23cd0bc8f262a058b`.
- **No considerar la QA certificada todavía:** la nueva ejecución debe validar el HEAD que incluye las nueve correcciones.

### 5.2 Secciones públicas del catálogo (implementadas en rama; QA pendiente)

- `public/index.html` incluye el contenedor accesible `#commercial-line-sections` y carga la hoja `maison-jb-commercial-lines.css`.
- `public/assets/store.js` agrupa los productos publicados que contienen metadata comercial reconocida en el orden oficial: ESSENCES PRIVÉES, MAISON JB SIGNATURE y FRAGANCIAS.
- Cada sección muestra nombre, subtítulo y descripción pública mediante `textContent`, con encabezado tipográfico coherente con Dark Luxury.
- Se reutiliza el render de tarjetas existente, la apertura de ficha de producto, analytics y el helper compartido de encuadre fotográfico.
- Los productos sin línea comercial asignada permanecen en la cuadrícula general; no se duplican en las secciones ni se eliminan.
- Las secciones que no contienen productos se ocultan. Los estados de error limpian el contenido anterior y restauran la cuadrícula general.
- El agrupamiento se realiza sobre la página de catálogo ya paginada; los controles de búsqueda, filtros y paginación existentes siguen siendo la fuente de productos y no se introduce una segunda consulta.
- Pruebas añadidas en `tests/maison-jb-commercial-lines-ui.test.mjs`; tests de experiencia de storefront y framing actualizados para el renderer reutilizable por cuadrícula.
- **QA pendiente:** las primeras ejecuciones encontraron aserciones acopladas a la firma antigua de `renderProducts`, al argumento de `frameProductImages` y a la URL exacta anterior de `store.js`. Se actualizaron los tests para el renderer reutilizable por cuadrícula, el helper `frameProductImages(targetGrid)` y la URL versionada vigente. La suite de imagen/framing y el API smoke ya pasaron en HEADs anteriores; ejecutar de nuevo la certificación completa sobre el HEAD actual antes de certificar.
### 5.3 Perfil aromático (implementado en rama; QA pendiente)

- La plantilla NEXORA de perfumes pasa a versión 9 y agrega `aromaticProfiles`, de tipo `multiselect`, con los 14 valores comerciales aprobados.
- El campo es opcional para conservar compatibilidad con el inventario histórico; cuando se utiliza, admite 2–4 etiquetas únicas.
- La validación se implementa en `product-template-registry`, `admin-engine` y `nexora/catalog-engine`.
- Admin muestra una guía de selección 2–4 y mantiene el campo dentro del grupo de perfil olfativo.
- Las tarjetas públicas muestran chips compactos (máximo cuatro) y la ficha de producto presenta el array con el rótulo «Perfil aromático».
- Las notas de salida, corazón y fondo y `olfactoryFamily` permanecen intactos y separados.
- Se actualizan las referencias de caché de Admin, Storefront y CSS.
- Se añaden/actualizan pruebas en `tests/nexora-perfumery-engine.test.mjs`, `tests/product-template-registry.test.mjs`, `tests/admin-engine.test.mjs`, `tests/site-engine.test.mjs` y `tests/maison-jb-commercial-lines-ui.test.mjs`.
- **QA pendiente:** la última suite falló porque `tests/nexora-perfumery-engine.test.mjs` aún esperaba la versión 8. Ya se ha actualizado a 9 y agregado el conjunto de pruebas; validar el HEAD actual.
## 6. Trabajo siguiente previsto

1. Integrar la línea comercial en el contrato de producto Admin y en la persistencia, sin confundirla con `department_id`, `classification`, `commercialFamily` ni colecciones.
2. Añadir selector en registrar/editar producto y validar los tres valores desde backend.
3. Diseñar el mapeo legacy: sin asignación automática; permitir clasificación manual y conservar el catálogo general.
4. Exponer únicamente el ID/metadata pública de línea comercial en Site Engine.
5. Preparar las tres secciones del catálogo con nombre/subtítulo y mostrar productos publicados de cada línea.
6. Revisar y reutilizar el campo `isFeatured` donde corresponda, evitando controles duplicados.
7. Incorporar Perfil aromático mediante etiquetas controladas y conservar las notas detalladas en la ficha.
8. Diseñar posteriormente un módulo privado de fórmulas/lotes para ESSENCES PRIVÉES y fabricación Signature; no exponer secretos en API pública ni respuestas generales de Admin.

## 7. Guardrails

- No modificar `main` directamente.
- No fusionar ni desplegar sin pruebas y aprobación.
- No ejecutar migraciones ni escrituras en Neon/R2 de producción en esta etapa.
- No tocar el tratamiento fotográfico aprobado ni rehacer Fases 1 y 2.
- Mantener compatibilidad móvil, accesibilidad, rendimiento y la identidad Dark Luxury.
- Separar siempre «implementado en rama», «fusionado en main» y «publicado».


## 2026-12-14 — Diagnóstico de la puntuación JB Expert QA y correcciones añadidas

**Reporte histórico inspeccionado:** workflow run `49185718123`, HEAD `50b723e4eae13725c7042ff907530099cf0bc373`, resultado 78/100 (mínimo 80). Este resultado no corresponde al HEAD final de la rama.

### Desglose y causa

- Ponderaciones del perfil: code-quality 30 %, security 35 %, dependencies 20 %, database 10 %, language 5 %.
- Puntajes del reporte histórico: code-quality 40, security 95, dependencies 100, database 80, language 100. La combinación ponderada redondea a 78.
- Los 12 hallazgos medios de tamaño de archivo (umbral 700 líneas) corresponden a módulos grandes que ya existían en `main`. Se compararon los 12 paths señalados entre `main` y la rama: ninguno de esos avisos nació únicamente de la Fase 3. Mantener los pesos y el umbral; no hacer un refactor masivo solo para cambiar la nota.
- El hallazgo medio de seguridad sobre HTML dinámico pertenecía al renderer de tarjetas de un HEAD antiguo. En la versión actual las tarjetas se construyen con elementos DOM, `textContent` y `replaceChildren`; una prueba de regresión en `tests/maison-jb-commercial-lines-ui.test.mjs` verifica que `renderProducts` no asigne `innerHTML`.
- Cuatro hallazgos DB fueron revisados contra el SQL: `order_deliveries.order_id` ya es `UNIQUE` inline y `admin_user_roles.user_id` ya es `PRIMARY KEY` inline; PostgreSQL crea índices btree para estas restricciones. El analizador estático actual no reconoce estas dos variantes inline y genera falsos positivos. No crear duplicados.
- Sí faltaban índices de apoyo para `admin_webauthn_challenges.user_id` y `bank_transactions.actor_user_id`. Se añadió `migrations/0042_foreign_key_supporting_indexes.sql` con ambos índices y `tests/foreign-key-supporting-indexes-migration.test.mjs` para comprobar su carácter aditivo. La migración NO se ha ejecutado en Neon/producción.

### Estado de recertificación

- Migraciones 0041 y 0042 solo existen en la rama; no se han aplicado a la base de datos de producción.
- Se agregaron guardas de seguridad y pruebas de migración.
- No hay todavía un reporte JB Expert QA ejecutado sobre el HEAD final después de estas correcciones. El posible puntaje posterior es solo una proyección hasta contar con el resultado real.
- PR #343 sigue en borrador, abierto, sin merge ni despliegue.
- No modificar el tratamiento fotográfico ya aprobado.
- Próximo paso: ejecutar el workflow **JB Expert QA — Perfumería JB** sobre el HEAD actual, con la suite completa; revisar nuevo puntaje, reglas y checks. Solo entonces decidir si la Fase 3 se certifica.


## 8. Recertificación de JB Expert QA y cobertura del workflow — 2026-12-14

### Evidencia histórica revisada

- Run `49185718123`, HEAD `50b723e4eae13725c7042ff907530099cf0bc373`: 78/100; mínimo 80. El job de auditoría estática/visual falló exclusivamente en el paso de auditoría del proyecto (exit code 1 por el umbral), mientras que la suite de contratos/migraciones seleccionada, bundle Worker dry-run y auditoría de dependencias finalizaron correctamente. Los pasos Chromium posteriores quedaron omitidos por la condición de éxito.
- Run `49185777758`, HEAD `90cceee589cf3a73f10fe01bf053f048ef892bcb`: volvió a registrar 78/100. También es anterior a las correcciones de renderer y migración 0042.
- Desglose histórico: code-quality 40, security 95, dependencies 100, database 80, language 100; pesos 30/35/20/10/5. La combinación ponderada produce 78.25, mostrada como 78.
- Los 12 hallazgos medios de tamaño de archivo (>700 líneas) ya existían en `main`. No representan regresión de Fase 3. No reducir el umbral ni manipular pesos; tratarlos como deuda de mantenibilidad para refactor gradual y aislado.

### Correcciones comprobadas en la rama

- El renderer de tarjetas `renderProducts` fue reescrito para crear nodos DOM y usar `textContent`/`replaceChildren`. Se comprobó que no contiene asignaciones `.innerHTML`; la prueba `tests/maison-jb-commercial-lines-ui.test.mjs` protege el contrato.
- Dos alertas FK eran falsos positivos porque `order_deliveries.order_id` ya tiene `UNIQUE` inline y `admin_user_roles.user_id` es `PRIMARY KEY` inline. PostgreSQL crea índices para ambas restricciones.
- Se confirmaron dos faltantes reales y se añadió `migrations/0042_foreign_key_supporting_indexes.sql` con índices para `admin_webauthn_challenges.user_id` y `bank_transactions.actor_user_id`, además de prueba de migración aditiva. No ejecutar en Neon/producción en este bloque.
- El flujo de auditoría de dependencias se mantuvo en 100 en los reportes observados; no hay evidencia que justifique cambiar paquetes o versiones para subir la nota.

### Mejora del disparador CI

- El filtro `pull_request.paths` de `.github/workflows/jb-expert-qa.yml` no incluía archivos SQL ni `migrations/**`, aunque el filtro `push` sí. Se añadieron `*.sql`, `**/*.sql`, `migrations/**`, `wrangler*.toml` y `cloudflare*` para que cambios de esquema/configuración activen QA.
- Commit del workflow: `18d9af0c806a8b18518f506db69b85f4383ba0b0`.
- El README maestro y este checkpoint documentan el diagnóstico y el cambio. En la última consulta no se encontró una ejecución nueva asociada al commit del workflow; la recertificación integral sigue pendiente.
- Ejecutar manualmente el workflow `JB Expert QA — Perfumería JB` mediante `workflow_dispatch`, con `run_full_qa=true`. Revisar la puntuación detallada, jobs Chromium, accesibilidad/responsive y evidencias antes de certificar.

**Estado final de este checkpoint:** PR #343 continúa en borrador, abierto, sin merge ni deploy. No se ha aplicado ninguna migración a Neon ni se han realizado escrituras en R2. La nota 78/100 es histórica y no debe presentarse como resultado del HEAD actual. No marcar QA SUCCESS hasta contar con un nuevo reporte integral.

## 9. Integración del catálogo público y QA cruzado con JB Expert QA — 2026-12-14

### 9.1 Corrección de persistencia en la consulta paginada

- Hallazgo: `getPublicCatalogPage` construía `pageRowsSql` sin seleccionar `p.commercial_line_id`. `groupProductRows` ya leía el campo, pero el valor no llegaba desde la consulta paginada usada por el catálogo público.
- Corrección en `src/platform/postgres-catalog-operations.mjs`: se añadió `p.commercial_line_id` al SELECT de `pageRowsSql`.
- Regresión en `tests/postgres-catalog-repository.test.mjs`: la Fake DB captura la consulta, devuelve una página sintética y se comprueba que el producto conserva `commercialLineId === "fragancias"` y que el SELECT proyecta la columna.

### 9.2 Endurecimiento del renderer público

- `public/assets/store.js` se quedó sin asignaciones `.innerHTML`: el selector de categorías se compone con `document.createElement("option")`, `textContent` y `select.replaceChildren(...)`; el estado de error limpia el grid con `replaceChildren()`.
- `tests/maison-jb-commercial-lines-ui.test.mjs` ahora prohíbe asignaciones `.innerHTML` en todo el archivo, además de comprobar el renderer de tarjetas y la creación segura de opciones.
- `public/index.html` actualiza el cache key de `store.js` con `storefront-dom=20261214-v1`; las pruebas de cache key quedaron alineadas.

### 9.3 Compatibilidad y clasificación legacy

- `tests/maison-jb-commercial-line-integration.test.mjs` prueba que un perfume histórico sin línea puede clasificarse manualmente mediante `commercialLineId` y que una edición posterior que no envía el campo mantiene la asignación previa.
- Se mantiene la regla: no inferir línea a partir de `classification`, marca, proveedor o nombre; no modificar inventario legacy automáticamente.
- `src/engines/site-engine.mjs` resuelve `getMaisonJbCommercialLine` una vez por producto antes de proyectar el conjunto público de metadatos permitidos.

### 9.4 Corrección compartida en JB Expert QA

- PR del motor: [JASBH121101/JB-Expert-QA #315](https://github.com/JASBH121101/JB-Expert-QA/pull/315). Rama `fix/postgres-inline-unique-foreign-key-indexes-20261214`, HEAD `3d9d47ea6aeae39d5a49f8f4fd502f983081c7b9`.
- La regla `database.foreign-key-index` ahora reconoce las restricciones inline `PRIMARY KEY` y `UNIQUE` en `CREATE TABLE` como índices de apoyo para sus respectivas columnas. Se añadieron pruebas específicas y se conserva la prueba que reporta un FK inline realmente sin índice.
- Validación del motor: Core Validation run `49189258800` SUCCESS; Block 7 — Auditor False-Positive and Quality Gate run `49189258816` SUCCESS; JB Engines Certification run `49189258841` SUCCESS; Security QA `49189258833` SUCCESS; Security Guard multi-runtime `49189258825` SUCCESS.
- La PR #315 continúa abierta y en borrador, no fusionada. La rama de Perfumería JB fija `ENGINE_SHA=3d9d47ea6aeae39d5a49f8f4fd502f983081c7b9` para que su próxima auditoría utilice la implementación ya validada.

### 9.5 Estado pendiente y límites de seguridad

- La nueva ejecución integral de JB Expert QA sobre el HEAD actualizado de PR #343 todavía no está disponible en GitHub Actions. La acción de GitHub accesible en este contexto no expone `workflow_dispatch`; no se debe marcar recertificación como SUCCESS hasta obtener run real con nuevo reporte y evidencias Chromium.
- El resultado histórico 78/100 sigue asociado a HEADs anteriores; no es la puntuación del HEAD actual.
- PR #343 permanece draft/open, sin merge ni deploy. No modificar `main`.
- Las migraciones `0041_product_commercial_line.sql` y `0042_foreign_key_supporting_indexes.sql` permanecen sin ejecutar en Neon/producción. No se han realizado escrituras en R2.


## 10. Flujo funcional de las tres líneas y presentación en ficha — 2026-12-14

### Implementación añadida en esta revisión

- Se consolidan los tres IDs permitidos: `essences-privees`, `maison-jb-signature` y `fragancias`.
- El flujo de administración y persistencia ya existente quedó cubierto con una prueba de recorrido completo: cada línea se prepara mediante `prepareAdminProduct`, se proyecta mediante `buildPublicCatalog` y se consulta mediante `getPublicProductDetail`.
- La prueba comprueba que cada producto conserva exactamente el ID, nombre, subtítulo y descripción pública de su línea, y que la ficha/catálogo no exponen `purchaseCost` ni `purchaseCostCurrencyCode`.
- La ficha pública individual ahora muestra el nombre de la línea solo cuando su ID pertenece al conjunto cerrado aprobado; se reutiliza el tratamiento `product-inspiration detail-product-inspiration` del tema Dark Luxury.
- La suite UI añade una regresión sobre ese contrato. Las pruebas de secciones por línea y de renderer DOM seguro siguen en la misma suite.

### Estado de certificación y condiciones restantes

- El código ahora cubre Admin → dominio → PostgreSQL → Site Engine → catálogo por secciones → ficha individual. La prueba e2e se añadió, pero su resultado debe acreditarse con una ejecución real de CI sobre el HEAD final de PR #343.
- No presentar el 78/100 histórico como nota actual. No declarar QA SUCCESS sin el run integral y sus evidencias de navegador.
- La migración `0041_product_commercial_line.sql` es aditiva y conserva las filas antiguas en `NULL`; sigue pendiente de aplicarse de forma controlada en el entorno de base de datos objetivo antes de desplegar esta versión.
- PR #343 continúa abierta/en borrador, sin fusión ni despliegue. No se modifica `main`, no se ejecutan migraciones en Neon/producción y no se escriben objetos en R2.


## 11. Certificación integral y prueba transaccional de 0041 — 2026-12-14

### 11.1 CI sobre el código final de Fase 3

- HEAD de código probado: `2efe69ea208e1a810a5b0611a7889508f2edbdaa`.
- Workflow [JB Expert QA — run #4595](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49191514025): **SUCCESS**, jobs estático/visual y dependencias en SUCCESS.
- Suite Node: 1,185 tests passed, 0 failed, 0 skipped.
- Wrangler Worker dry-run, Project Auditor y dependency audit terminaron SUCCESS.
- Project Auditor 0.8.0: 82/100 contra mínimo 80; 35 reglas ejecutadas, 0 errores, 53 hallazgos. Puntuaciones por especialista: code-quality 40, security 100, dependencies 100, database 100 y language 100.
- Browser audit de catálogo: 6/6 viewports aprobados, tres tamaños (mobile/tablet/desktop) y dos temas, 0 viewports fallidos y 0 solicitudes bloqueadas. Auditoría responsive Admin, PWA, navegación, pruebas móviles funcionales, catálogo comercial y PDF A4 terminaron SUCCESS.
- Admin mobile functional report: 69 checks passed, 0 failed, 0 runtime errors. El reporte de catálogo de configuración Admin también reportó 25 checks passed, 0 failed.
- Hallazgo abierto: Browser Auditor informa insuficiencia WCAG AA en la etiqueta de tarjeta `p.product-inspiration` del tema claro, contraste 3.245:1 (`#8a673d` sobre `#1e1e1e`, ratio requerido 4.5:1). No corresponde a `commercial-line-section__title`, `__subtitle` ni a la nueva agrupación comercial. Mantenerlo como remediación visual separada y no describir el storefront como libre de hallazgos.
- El paso de medición de la API pública real por GET fue SKIPPED porque no se pasó `target_url`; las auditorías locales/sintéticas sí se ejecutaron. No afirmar que el smoke GET real haya pasado.

### 11.2 Validación transaccional de migración 0041 (sin persistencia)

- Proyecto Neon correcto: `perfumeria-jb` (`curly-forest-40059962`), base `perfumeria_jb`.
- Laboratorio QA utilizado: rama existente `verify-maison-jb-0034-20261210` (`br-blue-grass-bdo4kuw3`). No se creó una rama adicional porque el proyecto había alcanzado su límite de ramas.
- La transacción creó `commercial_line_id TEXT` nullable, `products_commercial_line_id_check` y `idx_products_commercial_line_public`.
- El CHECK aceptó `essences-privees`, `maison-jb-signature` y `fragancias`; rechazó `unauthorized-line`.
- El test terminó con `ROLLBACK`; verificación de seguimiento: `commercial_line_id` ausente, índice ausente, productos = 7.
- Consulta de solo lectura en la rama Neon principal `main`: columna ausente, índice ausente, productos = 7. No se aplicó 0041 a la base principal/producción.
- La migración 0041 está validada sintáctica/funcionalmente en el laboratorio, pero **su aplicación a Neon principal sigue siendo una tarea de release posterior**.

### 11.3 Estado de cierre

- La Fase 3 de código y CI está certificada en la rama para las tres líneas comerciales. La cobertura de integración recorre Admin Engine → Site Engine → catálogo y ficha individual para los tres IDs.
- La puesta en producción sigue bloqueada hasta aplicar 0041 con procedimiento de release aprobado. Además, queda la remediación independiente del contraste heredado y la ejecución opcional del smoke GET real.
- PR #343 sigue abierta/en borrador, sin merge ni deploy. No se modificó `main`, no hubo escrituras en R2 ni en Neon principal.
