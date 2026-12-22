# MAISON JB — Luxury Hybrid / Fase 2: Hero principal

## Ampliación funcional — aprobación en dos momentos del flujo de producto (2026-12-12)

### Momento 1: revisión fotográfica en el editor
- Cuando hay un candidato transparente, el formulario muestra la fotografía original y el recorte propuesto lado a lado sobre el escenario Dark Luxury.
- La decisión se toma por fotografía, nunca en lote: «Aprobar recorte» selecciona la variante transparente; «Rechazar recorte · usar original» mantiene el archivo original.
- La decisión se muestra en texto visible y el original no se sobrescribe.

### Momento 2: confirmación integral antes de guardar
- El diálogo común de revisión admite contenido visual adicional sin alterar sus usos para ventas, abonos y clientes.
- Para producto muestra los campos del resumen, el subtipo y todos los atributos configurados en la plantilla activa (por ejemplo, marca, concentración, contenido, público, familia e información olfativa), además de la galería con las imágenes finales seleccionadas; la vista usa exactamente la variante que va a enviarse al almacenamiento.
- Identifica PORTADA para la primera fotografía y distingue «Recorte aprobado», «Original seleccionado» o «Transparencia guardada».
- El usuario confirma o cancela. La subida de fotografías y el POST/PUT del producto siguen ocurriendo únicamente después de confirmar; cancelar mantiene el comportamiento no destructivo ya existente.
- El estado de publicación del producto continúa siendo una elección explícita del formulario. Guardar y publicar no se mezclan en una acción nueva.

### Caché, pruebas y estado
- Admin CSS: admin-mobile-pwa.css?v=20261212-product-image-review-v1.
- Admin JS: admin-v2.js?v=20261212-product-image-review-v1.
- Prueba nueva: tests/product-confirmation-image-review.test.mjs.
- Los commits que introducen las dos revisiones son 4256813043a59e0843a5a6366d494ae615e8ec42, bb164d7cb9b3307836c04f8846f84d3cbcc42836 y c8f7f690ae9307efba245149443e3620923ae98a; el cache-busting y la actualización documental continúan en commits de seguimiento.
- El baseline previo de Fase 2 (HEAD fba39df) estaba certificado por JB Expert QA #4289, Product Image Framing #1504 y API smoke test #2096. Esas ejecuciones no certifican esta ampliación. La certificación debe ejecutarse de nuevo sobre el último HEAD de la rama.
- No se han realizado escrituras en Neon/R2 de producción, migraciones ni publicación de Pages/Worker.
**Estado:** implementación Fase 2 y revisión visual doble de imágenes en rama aislada; certificación del HEAD ampliado pendiente. Nada está fusionado ni desplegado.  
**Rama:** `feature/maison-jb-luxury-hybrid-phase2-20261212-sync`  
**Base:** `main`  
**Fase anterior:** Fase 1 fusionada y certificada post-merge.

## 1. Objetivo

Sustituir la portada estática actual por un carrusel editorial premium de perfumes seleccionados desde el catálogo existente, coherente con la identidad Luxury Hybrid de MAISON JB. El carrusel será administrable: alta/baja de perfumes desde el panel y activación/desactivación global desde Ajustes.

El hero debe comunicar marca, propuesta de valor y orientación al catálogo sin alterar compras, pedidos, cuenta de cliente, inventario, APIs, Worker, Neon ni PWA.

## 2. Auditoría de la implementación actual

- `public/index.html` contiene una sola sección `.hero.hero-image.hero-brand#inicio`.
- La sección actual renderiza como arte principal `public/assets/maison-jb-logo-principal-borgona.svg`; no existe todavía un carrusel de tres diapositivas.
- El diseño y el tamaño del hero actual están controlados principalmente por reglas de `public/assets/styles.css`; el bloque `.hero.hero-image.hero-brand` limita el logo a 820 px en escritorio y conserva una presentación fluida en móvil.
- `public/assets/hero-buttons.css` era un stylesheet heredado de puntos de interacción de un hero anterior; se eliminó porque no tenía consumidores. La portada actual utiliza el hero de marca sin hotspots.
- El banner dinámico `#storefront-campaign-banner` está separado del hero y es gestionado por el sistema de campañas. **No debe reutilizarse como carrusel:** campaña y portada son componentes distintos.
- Los destinos existentes y compatibles son `#inicio`, `#catalogo` y `#nosotros`. La asesoría vive en su botón flotante y diálogo propios; no se debe duplicar su lógica.
- Hay pruebas de geometría del hero actual en `tests/maison-jb-hero-centering.test.mjs` y `scripts/audit-maison-jb-hero-centering.mjs`. Deben evolucionar para validar el nuevo carrusel, manteniendo cobertura geométrica responsive.

## 3. Dirección editorial aprobada

El hero utiliza una narrativa dinámica basada en perfumes existentes, no tres campañas editoriales fijas. Cada slide se genera con la fotografía principal aprobada del producto, nombre, marca/tipo, familia olfativa o descripción breve y un CTA hacia su ficha. El orden de los slides es el orden de selección en Administración.

- Superficie oscura de carbón/ciruela con halo borgoña y acentos dorados discretos.
- Fotografía con contención completa del frasco, sin deformar ni cortar tapa/etiqueta.
- Tipografía serif editorial para el nombre del perfume y sans-serif para metadatos y CTA.
- El producto es protagonista; no se insertan marcas, logotipos ni arte de terceros.
- En escritorio, composición de imagen + texto; en móvil, imagen arriba y texto debajo.
- Si no hay fotos válidas o el carrusel está apagado, se mantiene el hero estático del logo.
- Controles manuales y sin autoplay. La selección no controla stock, precio, visibilidad ni categoría del producto.
## 3.1 Alcance funcional aprobado — carrusel administrable

La decisión funcional sustituye las diapositivas editoriales fijas por un carrusel alimentado exclusivamente por perfumes/productos que ya existen en el catálogo y reutiliza sus fotografías actuales (sin duplicar archivos, crear productos ni inventar imágenes).

### Administración de productos

- En la ficha/listado de productos del Admin, incorporar una acción accesible para «Añadir al carrusel» o «Quitar del carrusel».
- Mostrar estado claro de selección y evitar IDs duplicados.
- Mantener el orden de selección como orden de presentación. La acción no cambia disponibilidad, stock, precio, categoría ni visibilidad del producto en el catálogo.
- Al quitar un producto, solo se elimina de la selección del carrusel; nunca se elimina el producto.
- El carrusel debe limitarse a un máximo razonable de 8 productos, con validación en cliente y servidor.

### Configuración global

- En Ajustes, añadir control «Carrusel principal» Activado/Desactivado.
- Desactivar oculta el carrusel público, pero conserva la selección y el orden para reactivarlo después.
- Si está activado sin productos seleccionados, el hero debe degradar con elegancia al hero estático actual (sin espacio vacío ni error).
- Persistir selección, orden y estado con el mecanismo existente de storefront-settings / business_settings; no crear tablas ni migraciones nuevas.

### Presentación pública

- Leer la configuración pública resuelta por el Worker y asociar los IDs seleccionados con los productos reales devueltos por el catálogo.
- Reutilizar la fotografía principal existente de cada producto y su URL pública ya validada; no construir URLs de medios ni aceptar dominios externos.
- Mostrar imagen, nombre y CTA de cada perfume. El CTA navega a la ficha real del producto cuando tenga ruta disponible, o al catálogo filtrado como fallback.
- Navegación manual con controles anterior/siguiente e indicadores; sin autoplay. Teclado, foco visible, nombres accesibles, prefers-reduced-motion, imagen principal prioritaria y demás imágenes diferidas.
- Si un producto deja de estar publicado/disponible o su foto no puede resolverse, excluirlo del carrusel sin romper la portada. El estado de inventario no se modifica.

### Seguridad y persistencia

- Extender el normalizador actual de storefront settings con heroCarouselEnabled y heroProductIds, validando boolean, lista, longitud máxima, IDs únicos y formato permitido.
- Guardar mediante el endpoint autenticado existente PUT /api/admin/storefront-settings; mantener same-origin y autorización/roles actuales.
- El endpoint público solo entrega estado público y datos de productos ya publicables; nunca expone configuración administrativa completa.
- Sin writes directos a Neon, sin migraciones y sin operaciones sobre datos de producción durante desarrollo/QA.

### Pruebas nuevas

- Normalización: defaults, límites, duplicados, tipos inválidos y preservación de campañas/colecciones existentes.
- Admin: añadir/quitar, orden estable, persistencia, activar/desactivar y retención de selección al desactivar.
- Storefront: productos reales, fotos existentes, fallback sin selección, exclusión de producto no publicable/foto inválida, CTA y accesibilidad.
- Regresión: campañas, colecciones curadas, catálogo, detalle, cuenta, pedidos, inventario y responsive 320–1440 px.

## 4. Recursos visuales y tratamiento no destructivo de fotografías — alcance aprobado

El carrusel reutiliza las fotografías ya integradas en los productos. Además, por decisión expresa del usuario, esta misma fase incorpora una mejora transversal para el hero y el catálogo: reducir el efecto de fondos blancos mediante una variante transparente del frasco cuando el procesamiento sea fiable.

**Hallazgo de auditoría del flujo actual:** `product-image-optimizer.js` reduce tamaño y convierte a WebP, pero no segmenta ni elimina fondos. `uploadPhoto()` envía el archivo optimizado al Worker y el endpoint actual guarda un solo objeto en R2; si se genera WebP, el archivo fuente no queda conservado como original separado. Este comportamiento debe corregirse/diseñarse antes de activar el procesamiento automático. La especificación de “original siempre conservado” es un requisito nuevo, no una capacidad existente.

### Reglas del tratamiento de imagen

- Conservar siempre el archivo original y su URL/registro actual; nunca sobrescribirlo ni eliminarlo.
- Evaluar un flujo de segmentación de fondo sin coste recurrente. No se ha seleccionado todavía una librería ni un modelo: antes hay que revisar licencia, tamaño de descarga, rendimiento móvil, compatibilidad con el entorno de carga, privacidad y mantenimiento.
- Generar una variante derivada PNG o WebP con transparencia únicamente cuando la segmentación supere validaciones de calidad.
- No asumir que todo fondo blanco puede eliminarse sin riesgo: vidrio transparente, reflejos, líquidos claros, tapas brillantes y bordes finos requieren controles específicos.
- Incluir previsualización y aceptación/rechazo en el flujo administrativo. Si el resultado no es fiable, conservar/mostrar la fotografía original sin bloquear la carga del producto.
- Aplicar una superficie visual CSS Dark Luxury (carbón/borgoña, luz dorada sutil y sombra moderada) por separado de la imagen. No incrustar fondos decorativos en los derivados.
- Reutilizar el derivado aprobado tanto en tarjetas del catálogo como en el carrusel, siempre que la variante exista; el fallback será la imagen original.
- No realizar procesamiento masivo de fotografías existentes ni escrituras en R2/producción durante esta fase sin un plan de migración/rollback y autorización específica. La primera integración debe cubrir el flujo de nuevas cargas y una prueba controlada no productiva.

### Criterios de aceptación visual

- El frasco permanece completo, sin halos blancos, recortes de tapa, bordes dentados ni pérdida de etiqueta.
- La transparencia del vidrio y los reflejos esenciales no se convierten en huecos.
- El objeto conserva proporción y nitidez en móvil y escritorio.
- El fondo de presentación mantiene la paleta oficial y no usa marfil.
- La imagen original continúa disponible y recuperable en todo momento.

### Hallazgo técnico inicial — fotografías de producto (2026-12-12)

La auditoría inicial encontró que el optimizador solo convertía a WebP y que el Worker almacenaba un único archivo. **Ese era el estado anterior a la implementación de esta fase.**

La revisión posterior de la rama confirma:

- Optimización local WebP con límite de 2200 px y calidad 0.90.
- Si la optimización crea otro archivo, la fuente se envía en el campo `original`; si no cambia el archivo, el objeto principal conserva los bytes fuente y evita duplicar el mismo archivo en R2.
- El Worker valida los bytes de las variantes `file`, `original` y `transparent`; puede guardar los tres objetos con un ID común y limpiar los objetos relacionados cuando se descarta una carga.
- El módulo `product-image-background-removal.js` es un algoritmo local por umbral de luminosidad/uniformidad y conectividad desde el perímetro. **No es segmentación IA.**
- El recorte requiere aprobación manual y el original sigue siendo la variante de respaldo. El algoritmo puede borrar o debilitar partes de vidrio transparente, líquido, reflejos, bordes claros y etiquetas blancas; el aviso del Admin ahora exige comparar ambas versiones y conservar el original ante cualquier duda.
- No se han ejecutado operaciones masivas ni escrituras en R2/Neon de producción.

## 5. Arquitectura de implementación prevista

- Mantener `#inicio` como ancla de navegación.
- Sustituir únicamente el contenido estático del hero; conservar el resto del documento y el banner de campañas fuera del carrusel.
- Extraer estilos a `public/assets/maison-jb-luxury-hybrid-phase2.css`, cargado después de la capa de Fase 1.
- El montaje del carrusel y su delegación de eventos viven en `public/assets/store.js`; el estilo se aísla en `public/assets/maison-jb-luxury-hybrid-phase2.css`.
- `src/domain/storefront-settings.mjs` guarda el toggle y los IDs ordenados mediante el contrato existente `PUT /api/admin/storefront-settings`; no hay migración.
- `src/application/catalog-application.mjs` proyecta los productos públicos seleccionados; `src/platform/postgres-catalog-operations.mjs` implementa una consulta acotada a un máximo de ocho IDs, con validación de publicación/categoría activa.
- El Worker mantiene el endpoint de carga de fotos y ahora acepta variantes optimizada, original y transparente; cada objeto se valida por MIME y firma antes de guardarse en R2.
- El procesador `public/assets/product-image-background-removal.js` trabaja en el navegador, sin servicio externo: analiza uniformidad de fondo claro, genera máscara de conectividad desde los bordes y produce una vista previa. No es un modelo IA ni garantiza separar vidrio transparente; cualquier variante requiere decisión manual.
- El Admin conserva la fuente original, permite comparar original/recorte y solo manda la variante transparente si el operador la aprueba.
- Si la optimización devuelve el mismo archivo de entrada, no se crea una segunda copia idéntica en R2.
- El hero usa imagen prioritaria para el primer slide y lazy-loading para los restantes; el render de cards públicas prefiere `transparentPath` y cae a `path`.
- Fallback al hero de marca estático ante carrusel apagado, vacío o sin imagen. Respetar `prefers-reduced-motion`, foco visible, orden de teclado y estados accesibles.

### Pruebas de regresión añadidas — ejecución pendiente

- `tests/product-image-background-removal.test.mjs`: genera un WebP transparente simulado y verifica que el fondo conectado al borde pierda alfa mientras el cuerpo y una etiqueta clara aislada permanecen opacos.
- `tests/worker-photo-upload.test.mjs`: verifica que Worker guarde los objetos optimizado/original/transparente con sus MIME y metadatos, devuelva las rutas y elimine las tres variantes asociadas cuando se descarta una carga.
- `tests/public-storefront-experience.test.mjs`: mantiene contratos para carrusel, selección de productos, fallback de imágenes y el aviso del Admin sobre los límites del recorte.
- Estos casos se añadieron a la rama; no se debe declarar éxito hasta que la suite y los workflows de CI terminen.


## Evidencia de CI — 2026-12-12

Commit probado: `589334cfd9409d898bc87e7e64e4fa42f88228ed`.

- JB Expert QA #4284: contratos/migraciones, bundle Worker sin deploy y auditoría del motor pasaron; comparación Chromium, GET público y geometría del hero también pasaron.
- Las auditorías responsive del storefront y Admin simulado, matriz de ocho módulos, navegación fija, PWA offline y configuración sintética pasaron.
- Product Image Framing #1499: SUCCESS.
- API smoke test #2091: SUCCESS.
- En la última consulta el workflow #4284 seguía activo en la auditoría funcional móvil del Admin; no se debe declarar certificación final hasta que termine y cierre todos sus pasos restantes.
- PR #304 sigue en Draft. No merge, deploy, migración ni escritura de datos productivos.

## 6. Accesibilidad y QA de aceptación

- Una sola estructura de encabezado principal coherente; no repetir H1 en diapositivas ocultas.
- Cada slide inactivo debe quedar fuera del árbol de accesibilidad y del orden de tabulación.
- Controles con nombres accesibles: «Diapositiva anterior», «Diapositiva siguiente» y «Mostrar diapositiva N».
- No mover el foco automáticamente al cambiar de diapositiva.
- Sin reproducción automática ni parpadeo.
- Contraste AA para texto y controles; objetivos táctiles adecuados en móvil.
- Probar 320, 360, 390, 430, 768, 1024, 1365 y 1440 px; orientación vertical/horizontal cuando aplique.
- Verificar sin overflow horizontal, recorte de titulares, CLS evitable, imagen rota, consola con errores o solicitudes externas inesperadas.
- Probar los tres anchors de CTA y comprobar que el banner de campañas, catálogo, detalle de producto, cuenta y pedido permanecen funcionales.
- Actualizar las pruebas de contrato del hero y ejecutar suite completa, JB Expert QA y Product Image Framing antes del PR.
- Repetir QA post-merge y verificar Pages después de la integración autorizada.

## 7. Guardrails

- Paleta Dark Luxury oficial; el marfil `#F6F2E9` continúa excluido como fondo y de los nuevos estilos.
- No copiar diseños, fotografías, logos ni identidades de Xerjoff, Chanel, Sephora, Gucci o Dolce & Gabbana; solo tomar referencias generales de dirección editorial.
- No cambiar las funciones comerciales ni la API.
- No escribir en Neon/R2, no ejecutar migraciones ni modificar datos productivos.
- Sin servicios, dependencias ni costes pagados.
- Desarrollo en esta rama; PR y autorización antes de merge/deploy.
- No iniciar Fase 3 hasta certificar Fase 2.

## 8. Próximas tareas

1. Ejecutar la suite completa y corregir cualquier error de contrato/sintaxis.
2. Verificar las variantes de imagen en Admin, su persistencia en `images_json`, el fallback y su representación pública.
3. Actualizar la auditoría de centrado/hero para cubrir 320, 360, 390, 430, 768, 1024, 1365 y 1440 px.
4. Ejecutar JB Expert QA y Product Image Framing; revisar capturas móviles/escritorio, consola, accesibilidad y rendimiento.
5. Inspeccionar manualmente fotos representativas con fondos blancos, frascos transparentes, reflejos y etiquetas claras. La aprobación del recorte debe ser individual.
6. Sincronizar la rama con los últimos commits de `main` y resolver cualquier conflicto antes de abrir/actualizar un PR.
7. Actualizar README y este documento con hashes y evidencia final de CI.
8. Abrir/actualizar PR cuando pase la certificación pre-merge. Esperar autorización expresa antes de merge y deploy; después ejecutar QA post-merge y verificar Pages.

## Ampliación Fase 2 — fotografías históricas del catálogo (2026-12-13)

La fusión de PR #304 (merge SHA `99a6bf32d4a2c01a1e81fcb9c99c872dbca63829`) puso en producción la base de Fase 2, pero no procesó retrospectivamente las imágenes históricas. La ampliación de esta rama incorpora:

- Acción explícita «Preparar recorte» en cada fotografía guardada de la ficha del producto.
- Descarga de la imagen desde su ruta existente y generación de la propuesta transparente en el navegador.
- Comparación ORIGINAL / RECORTE PROPUESTO en el escenario Dark Luxury. La decisión queda por imagen.
- Persistencia de la variante como objeto R2 independiente `products/<photo-id>.transparent.webp` únicamente después de aprobar y confirmar el guardado del producto.
- El Worker valida que el ID corresponda a una fotografía existente, acepta solo WebP para la variante y no sobrescribe la fuente. La variante se puede limpiar sin eliminar la fotografía principal.
- Si el usuario cancela antes del guardado, no se realiza ninguna subida. Si la escritura R2 ya ocurrió pero el guardado del producto falla y el usuario cancela, se elimina únicamente la variante recién creada.

### Límites y QA

- Se sigue usando el algoritmo local heurístico; no es IA ni promete segmentar vidrio, líquido transparente o reflejos. La propuesta puede no ser elegible y el sistema conserva la original.
- Las fotos existentes deben cumplir el límite actual de 5 MB y ser accesibles desde el Admin mediante la ruta de medios. Un error de lectura/procesamiento se informa sin modificar el archivo.
- No hay procesamiento masivo. La primera validación manual debe ser Born in Roma; comprobar que el vidrio y la silueta se conserven sobre carbón con luz borgoña/dorada.
- Sin escrituras en Neon, migraciones ni cambios comerciales. R2 solo recibe un archivo derivado tras la confirmación explícita del producto.
- Cache: Admin query `saved-photo-review=20261213-v1`; el service worker precarga el módulo de eliminación de fondo.
- Pruebas: `tests/worker-photo-upload.test.mjs` y `tests/admin-existing-image-background-review.test.mjs`.
- Rama: `feature/maison-jb-existing-photo-review-20261213`; HEAD actual aún requiere pasar CI/JB Expert QA antes de abrir revisión/merge. No se ha desplegado esta ampliación.



### Revisión visual de fotografías históricas — 2026-12-13

CI del PR #306 aprobado: JB Expert QA `49046167225`, Product Image Framing `49046167243` y Production API smoke test `49046167212` terminaron SUCCESS. En la muestra Born in Roma disponible, el analizador heurístico rechazó la imagen al detectar un perímetro no uniforme; por seguridad conserva la foto original y no persiste un recorte. Esta prueba no certifica el objeto exacto almacenado en R2, ya que no se ha abierto una sesión Admin autenticada contra esa fotografía. La ampliación permanece en borrador, sin merge, deploy ni escrituras productivas. Se eliminó además un parámetro de caché duplicado en `public/admin/index.html`.


### Validación de la fotografía original Born in Roma adjuntada por el usuario — 2026-12-13

La observación anterior sobre el perímetro no uniforme correspondía a un recorte aproximado de una captura de pantalla y queda sustituida por esta prueba con el archivo original adjuntado directamente en el chat. El archivo se decodificó como WebP de 1152×1536 px. Se reprodujeron localmente los umbrales del módulo `product-image-background-removal.js` tras reducir a 900×1200 px: color medio del perímetro RGB 254/254/254, brillo 254.02, spread 0.02, uniformidad 100%, desviación estándar 0.44 y cobertura de fondo conectada 53.8%. La propuesta conservó el frasco negro, tapa dorada, logotipo y degradado borgoña al componerlo sobre el escenario carbón/borgoña. Se generaron una comparación JPG y un PNG transparente para revisión. Estos artefactos no se subieron a R2 y no reemplazan la fotografía original. El cotejo definitivo del objeto exacto almacenado en R2 debe realizarse desde el Admin autenticado después del despliegue del PR #306. La ampliación sigue sin fusionar ni desplegar.
