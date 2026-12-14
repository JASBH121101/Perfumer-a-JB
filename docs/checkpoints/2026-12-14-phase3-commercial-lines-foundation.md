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

### 5.4 Perfil aromático controlado (implementado en rama; QA funcional incluida)

- La plantilla de Perfumes define `aromaticProfiles` como multiselección controlada con 14 etiquetas, mínimo 2 y máximo 4.
- El registro de plantillas valida que las selecciones sean opciones permitidas, únicas y dentro de los límites.
- El Admin renderiza el campo multiselect y muestra ayuda contextual «Elegí entre 2 y 4 perfiles».
- La tarjeta pública muestra hasta cuatro etiquetas compactas y escapadas; las notas de salida, corazón y fondo permanecen como información detallada de la ficha.
- La ficha individual etiqueta el campo como «Perfil aromático» y serializa la lista como texto legible.
- No se reemplaza ni se infiere la familia olfativa existente; los perfiles son una dimensión resumida separada.
- Tests: `tests/maison-jb-commercial-lines-ui.test.mjs`, `tests/product-template-registry.test.mjs` y suites de ficha/storefront.

### 5.5 Secciones comerciales públicas (implementadas en rama; QA funcional incluida)

- `public/index.html` contiene el host accesible `#commercial-line-sections`.
- El renderer agrupa por los IDs aprobados y respeta el orden ESSENCES PRIVÉES → MAISON JB SIGNATURE → FRAGANCIAS.
- Cada sección usa nodos DOM y `textContent` para título, subtítulo y descripción; no inserta texto comercial remoto con `innerHTML`.
- Reutiliza el renderer de tarjetas, navegación a ficha y encuadre de imágenes existentes.
- Los productos legacy sin línea asignada permanecen en la cuadrícula general.
- Las secciones sin productos se ocultan; al fallar la carga, se limpia el contenido anterior y se restaura la cuadrícula general.
- La clasificación se limita a los productos de la página actual devuelta por la API. La paginación, búsqueda y filtros siguen gobernados por la API existente; revisar en QA visual que este comportamiento sea coherente al navegar páginas.
- Tests: `tests/maison-jb-commercial-lines-ui.test.mjs` y `tests/public-storefront-experience.test.mjs`.

### 5.6 Resultado de auditoría integral del commit 50b723e4

- JB Expert QA ejecutó 1,179 pruebas Node: 1,179 SUCCESS, 0 fallos.
- El dry-run de Wrangler validó el bundle del Worker sin desplegar.
- El auditor de proyecto generó 60 hallazgos, 0 errores de reglas y puntuación 78/100 frente al mínimo configurado de 80; por ello el job terminó FAILURE.
- No hubo bloqueo por hallazgos críticos ni errores de ejecución. Los 12 hallazgos de severidad media en code-quality corresponden a umbrales de tamaño de archivos ya grandes (Admin, Store, CSS y scripts); también existen hallazgos informativos y heurísticos de DB. No asumir que son falsos positivos ni suprimirlos para forzar un verde.
- Dependencias SUCCESS, suite de imagen/framing/storefront/PDF SUCCESS y API smoke SUCCESS.
- No se considera certificada la auditoría integral hasta comparar el baseline de `main`, identificar deuda preexistente frente a regresiones de esta rama y decidir correcciones justificadas.

## 6. Trabajo siguiente previsto

1. Comparar la auditoría JB Expert QA de esta rama con `main`; separar deuda de tamaño de archivos preexistente de cambios introducidos en Fase 3. No bajar umbrales ni silenciar reglas para forzar SUCCESS.
2. Ejecutar QA completa sobre el HEAD más reciente y revisar navegación/paginación de las secciones comerciales con datos sintéticos.
3. Revisar manualmente la clasificación de productos legacy desde Admin; no asignar líneas en masa ni ejecutar la migración de Neon sin aprobación.
4. Revisar la ficha individual para asegurar presentación de perfiles aromáticos y notas detalladas sin duplicación.
5. Diseñar posteriormente el almacenamiento privado de fórmulas/lotes para ESSENCES PRIVÉES y MAISON JB SIGNATURE; excluir secretos de API pública y respuestas generales de Admin.

## 7. Guardrails

- No modificar `main` directamente.
- No fusionar ni desplegar sin pruebas y aprobación.
- No ejecutar migraciones ni escrituras en Neon/R2 de producción en esta etapa.
- No tocar el tratamiento fotográfico aprobado ni rehacer Fases 1 y 2.
- Mantener compatibilidad móvil, accesibilidad, rendimiento y la identidad Dark Luxury.
- Separar siempre «implementado en rama», «fusionado en main» y «publicado».

**Siguiente checkpoint:** completar la integración del contrato de línea comercial en producto/persistencia, tras auditar todos los límites del repositorio y sus pruebas.
