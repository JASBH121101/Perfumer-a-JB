# MAISON JB — Fase 4: Luxury Storefront Experience

**Fecha:** 2026-12-14 (UTC)  
**Repositorio:** `JASBH121101/Perfumer-a-JB`  
**Rama:** `feature/maison-jb-phase4-luxury-storefront-20261214`  
**Base:** `main` en `5bb385c3600e9e024d28c9a54aeeb3602c9b8536`  
**Estado:** EN PROGRESO — Bloque 1 implementado; Bloque 2 con corrección de tarjetas/fotografía móvil en rama.

## Decisión confirmada por el usuario

La reducción del encabezado y del Hero es **exclusivamente para celular**. El Hero móvil debe ocupar aproximadamente **160–200 px de alto** (no una caja fija de 160×200 px); el encabezado compacto aplica únicamente al viewport móvil. La composición desktop debe conservar su tamaño y libertad para aprovechar pantallas grandes. No trasladar los límites móviles a escritorio.

## Guardrails

- Mantener la paleta Dark Luxury aprobada y el tratamiento fotográfico de Fase 2.
- No alterar lógica comercial, contratos, APIs, filtros, carrito, pedidos, autenticación, sesiones, inventario ni base de datos.
- Mantener las tres líneas comerciales independientes de categorías/departamentos.
- No introducir Bootstrap, dependencias ni servicios pagados.
- No hacer merge ni deploy hasta completar QA, revisión funcional y aprobación explícita.
- No modificar `main`; todo el trabajo vive en esta rama.

## Bloques de Fase 4

1. **Primera pantalla móvil:** header compacto y Hero 160–200 px alto solo en móvil; escritorio sin reducción.
2. **Catálogo móvil:** buscador/filtros, cuadrícula de dos columnas, tarjetas verticales e imágenes 4:5 con ajuste al sujeto sin deformación ni recorte inseguro.
3. **Tarjetas premium y tipografía:** jerarquía, contraste, precios, disponibilidad y perfiles aromáticos.
4. **Navegación y footer:** coherencia visual, áreas táctiles y responsive.
5. **Certificación:** Chromium en móvil/tablet/desktop, accesibilidad, contraste, overflow, regresión funcional y rendimiento.
6. **Release:** PR, revisión, merge y despliegue solo tras certificación y autorización.

## Implementación de este primer commit

- Se añade `public/assets/maison-jb-phase4-mobile-storefront.css`.
- Se carga después de las hojas visuales anteriores para limitar la cascada al scope de Fase 4.
- En móvil (≤650 px): header compacto; Hero estático entre 160 y 200 px de alto; carrusel compacto con imagen, título y controles; cuadrícula de dos columnas.
- En escritorio (>650 px): no se aplican estas reglas móviles.
- Sin cambios de JavaScript, datos, API ni migraciones.

## Bloque 2 — catálogo móvil y calidad fotográfica

- Se confirmó que `catalog-sharing.css` aplicaba `object-fit: cover` en móvil con mayor especificidad que la primera regla de Fase 4. Esa colisión podía recortar el frasco aunque la intención del bloque fuera conservarlo completo.
- Se añadió una sobreescritura con especificidad equivalente/superior y cargada después: la cuadrícula móvil organiza cada tarjeta en vertical (foto arriba, información abajo); el área de imagen usa proporción 4:5 y `object-fit: contain`.
- Se mantiene el encuadre inteligente `frameProductImages`: solo amplía cuando la detección del sujeto y del fondo es segura; en escenarios ambiguos conserva la imagen completa.
- El optimizador existente para nuevas cargas acepta JPG/PNG/WebP/AVIF, conserva proporción, no amplía fuentes pequeñas, limita el lado mayor a 2200 px y usa WebP calidad 0.90 cuando la conversión reduce peso. La nitidez final también depende de la resolución real de la fotografía de origen; no se inventa detalle por escalado.
- No se han modificado assets originales, procesamiento del estudio ni JavaScript del catálogo.

## Estado de QA

- PR #344 abierto en borrador; no está fusionado.
- JB Expert QA #4599 y #4600 no certificaron la rama (ejecuciones canceladas).
- JB Expert QA #4602 quedó pendiente al actualizarse el HEAD a `ca8316cb081bbfb48c776d1aa6e7d0140a9101d8`.
- No hay certificación visual manual ni despliegue de esta fase.

## QA pendiente

- Ejecutar la suite existente de CSS/HTML y JB Expert QA sobre el HEAD de esta rama (#4602).
- Verificar visualmente tamaños 320/360/390/430 px y escritorio 768/1024/1440 px.
- Comprobar que el carrusel conserva navegación y que no se ocultan acciones esenciales.
- Verificar que el CSS base no sobreescribe la cuadrícula de dos columnas ni `object-fit: contain` en móviles.
- Corregir cualquier overflow/contraste/target táctil antes de cerrar el bloque.

**No declarar el bloque certificado hasta tener resultados de ejecución sobre el HEAD exacto.**


## Revisión de perfiles aromáticos (hallazgo previo, no cambio de código)

- `aromaticProfiles` ya está implementado desde Fase 3: selección opcional de 2–4 valores de un vocabulario cerrado de 14 perfiles y chips públicos de hasta cuatro.
- Los perfiles se diferencian de las notas de salida, corazón y fondo. Esas notas se presentan por separado en la ficha individual.
- Aún no hay una explicación comercial en lenguaje cotidiano que traduzca los términos técnicos a cómo se percibe el perfume. La posible mejora se deja como decisión funcional posterior; no se inventan descripciones olfativas por inferencia.


## Bloque 3 — jerarquía premium de tarjetas (implementado en rama)

- Se añadió acabado Dark Luxury a las tarjetas: superficie carbón, borde ciruela discreto, radio refinado y sombra contenida.
- Se reforzó la jerarquía de tipo de producto, marca, nombre, perfiles aromáticos, disponibilidad, precio y acción.
- Los chips aromáticos mantienen texto claro sobre ciruela; el precio usa dorado de alto contraste; inspiración y textos secundarios usan gris claro legible.
- La acción «Ver detalles» conserva un área táctil mínima de 34 px en móvil; los botones primarios de disponibilidad/orden mantienen sus estados semánticos.
- El ajuste se aplica únicamente al storefront Dark Luxury y conserva el layout desktop existente. La reducción de tamaños se limita a móvil.
- No se cambian datos, JavaScript, inventario, precios, contratos ni tratamiento de imágenes.
- Cache busting actualizado a `20261214-phase4-mobile-b3-v1`.
- **QA visual pendiente:** validar densidad real de tarjetas con datos y fotografías de catálogo en 320/360/390/430 px, además de desktop 768/1024/1440 px; revisar que nombres largos, chips y precio/CTA no se desborden.


## Bloque 4 — navegación, filtros y footer (implementado en rama)

- Se refinó el menú móvil desplegable, el orden táctil y su nivel de superposición, conservando la composición desktop.
- Buscador y selectores móviles tienen un área de interacción de al menos 44 px; el texto del buscador usa 16 px para evitar el zoom automático del navegador móvil.
- Grupos de filtros en superficies carbón y chips Dark Luxury con estados normal, hover/pressed y focus visibles.
- Navegación horizontal de departamentos/colecciones conserva desplazamiento táctil sin forzar el ancho de la página.
- Paginación se adapta a tres columnas en móvil y mantiene los controles con altura mínima de 44 px.
- Footer móvil pasa a composición vertical centrada; botones/contactos y enlace posventa conservan áreas táctiles de 44 px y respetan el área segura inferior.
- Ajustes de layout compactos limitados a ≤650 px; escritorio conserva su distribución amplia.
- CSS cache busting actualizado a `20261214-phase4-mobile-b4-v1`.
- **QA pendiente:** comprobar solapamientos de header/menu, scroll horizontal controlado, filtros, paginación, targets táctiles, contraste y footer en viewports 320/360/390/430 px y 768/1024/1440 px. No certificar hasta que la suite final sobre el HEAD actual termine SUCCESS.


## Bloque 4.1 — legibilidad de texto (ajuste previo a QA)

- Se eliminaron los tamaños menores a 12 px en perfiles aromáticos, categorías, disponibilidad, acciones, filtros, navegación, paginación y footer.
- El buscador conserva 16 px para evitar zoom automático en navegadores móviles.
- Títulos de tarjeta mantienen un mínimo de 14 px en móvil.
- Se preservaron los targets táctiles de 44 px de los controles principales.
- Cache busting actualizado a `20261214-phase4-mobile-b4-readable-v2`.
- Requiere nueva certificación completa sobre el HEAD posterior a este ajuste.


## Bloque 2–3 — cobertura de las tres líneas comerciales

- La implementación original de las tarjetas se limitaba a `#product-grid`, pero las líneas comerciales renderizan sus productos en `.commercial-line-section__grid`.
- Se extendieron las reglas de cuadrícula móvil 2-columnas, tarjeta vertical 4:5, `object-fit: contain` y acabado premium a ambas superficies.
- Los estilos siguen limitados al scope Dark Luxury y no cambian el orden comercial, los datos ni el contrato de producto.
- El ajuste de legibilidad mínima de 12 px se aplica también a las tarjetas de las tres líneas.
- Asset versionado como `20261214-phase4-mobile-commercial-v3`.
- La certificación #4612 quedó cancelada por este nuevo cambio; ejecutar la nueva revisión sobre el HEAD congelado final.


## Auditoría y correcciones tras QA — 14 dic 2026

- HEAD auditado: `9a6901b2404881be7b516d4392f49153914e6f2e`.
- Contratos/migraciones, Worker bundle, motor QA, Chromium comparación, medición GET de tienda, hero, escenarios de estudio y responsive/accesibilidad de catálogo y Admin simulado finalizaron en SUCCESS.
- La matriz responsive de ocho módulos detectó que el editor de producto quedaba por detrás de la capa del dashboard al intentar cerrar la ficha. El resultado fue timeout del botón «Cerrar» en `scripts/audit-admin-responsive-modules.mjs:165`. Se sube el editor a z-index 140, por encima de navegación fija (z-index 90), y se agrega regresión.
- El visor tenía implementada la nueva interacción, pero el HTML público y el import de `store.js` conservaban URLs versionadas anteriores. Se actualizan el cache-bust del CSS público, `store.js`, el módulo del visor y el CSS referenciado en Admin; se cubre con test de regresión.
- QA #49202919890: FAIL únicamente en la matriz de ocho módulos; los pasos siguientes quedaron skipped por dependencia. No desplegar ni fusionar ese HEAD.
- Ejecutar nuevamente la certificación completa sobre el HEAD posterior a estas correcciones. Solo con todos los controles positivos, dejar PR #344 listo, fusionar por squash y comprobar el deploy automático de Pages.


## Reparación posterior a QA #4622 — botón Guardar móvil

- Certificación #4622: FAIL en el paso «Auditoría funcional móvil Admin — navegación, formularios, exportaciones y sesión».
- Hallazgo exacto: `scripts/audit-admin-mobile-functional.mjs:270` — `Save action must remain visible inside the editor`. El scroll independiente de campos sí estaba presente; el footer no quedaba dentro del rectángulo visible del editor en la simulación móvil.
- Corrección aislada: la barra `.product-form-actions` se ancla absolutamente al borde inferior del panel del editor, que a su vez permanece fijo al visual viewport móvil; se conserva el safe-area inferior y el espacio reservado al final del scroll de campos.
- Se actualizó el cache-busting del CSS Admin a `fixed-save-viewport=20261214-v2`.
- No se modificó el submit handler, API, cargas de imágenes ni lógica comercial.
- Rama de reparación: `fix/admin-product-save-viewport-qa-20261214`, basada en HEAD combinado `d06abff2ac35de333b0db6ea821bfd50a02d6207`.
- Pendiente: ejecutar pruebas específicas, crear PR hacia Fase 4 y repetir JB Expert QA completo sobre el HEAD reparado. No fusionar Fase 4 en main ni desplegar hasta obtener SUCCESS integral.

- Se habilitó la rama Fase 4 como destino de `pull_request` en `.github/workflows/jb-expert-qa.yml`; el PR de reparación se actualizará para activar la auditoría Admin móvil en el workflow real. Esta habilitación no altera `main` ni producción.
