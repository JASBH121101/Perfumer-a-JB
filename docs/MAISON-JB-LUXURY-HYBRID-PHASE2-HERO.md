# MAISON JB — Luxury Hybrid / Fase 2: Hero principal

**Estado:** alcance ampliado aprobado; implementación en curso en rama aislada. La lógica de selección del carrusel ya tiene cambios iniciales en dominio/pruebas; la interfaz Admin, el render público y el procesador de fotografías siguen pendientes. Nada está fusionado ni desplegado.  
**Rama:** `feature/maison-jb-luxury-hybrid-phase2-hero-20261212`  
**Base:** `3f20bc7c360dccea7446e62e033bd9021363b0df`  
**Fase anterior:** Fase 1 fusionada y certificada post-merge.

## 1. Objetivo

Sustituir la portada estática actual por un carrusel editorial premium de perfumes seleccionados desde el catálogo existente, coherente con la identidad Luxury Hybrid de MAISON JB. El carrusel será administrable: alta/baja de perfumes desde el panel y activación/desactivación global desde Ajustes.

El hero debe comunicar marca, propuesta de valor y orientación al catálogo sin alterar compras, pedidos, cuenta de cliente, inventario, APIs, Worker, Neon ni PWA.

## 2. Auditoría de la implementación actual

- `public/index.html` contiene una sola sección `.hero.hero-image.hero-brand#inicio`.
- La sección actual renderiza como arte principal `public/assets/maison-jb-logo-principal-borgona.svg`; no existe todavía un carrusel de tres diapositivas.
- El diseño y el tamaño del hero actual están controlados principalmente por reglas de `public/assets/styles.css`; el bloque `.hero.hero-image.hero-brand` limita el logo a 820 px en escritorio y conserva una presentación fluida en móvil.
- `public/assets/hero-buttons.css` define puntos de interacción de un hero anterior, pero la portada actual no carga ese stylesheet y las pruebas existentes verifican que no se recuperen esos hotspots.
- El banner dinámico `#storefront-campaign-banner` está separado del hero y es gestionado por el sistema de campañas. **No debe reutilizarse como carrusel:** campaña y portada son componentes distintos.
- Los destinos existentes y compatibles son `#inicio`, `#catalogo` y `#nosotros`. La asesoría vive en su botón flotante y diálogo propios; no se debe duplicar su lógica.
- Hay pruebas de geometría del hero actual en `tests/maison-jb-hero-centering.test.mjs` y `scripts/audit-maison-jb-hero-centering.mjs`. Deben evolucionar para validar el nuevo carrusel, manteniendo cobertura geométrica responsive.

## 3. Dirección editorial propuesta

Tres diapositivas con una narrativa progresiva y una misma gramática visual:

### Slide 1 — Identidad de la casa

- **Eyebrow:** MAISON JB
- **Titular:** Tu estilo, tu esencia.
- **Texto:** Fragancias que dejan huella. Esencias para cada ocasión.
- **CTA principal:** Explorar la colección → `#catalogo`
- **Dirección visual:** bodegón editorial de perfumería con superficie de piedra oscura, fondo carbón, acento borgoña y reflejo dorado controlado. El isotipo JB se usa como firma, no como sustituto de una fotografía de producto.

### Slide 2 — Descubrimiento

- **Eyebrow:** UNA ESENCIA PARA CADA MOMENTO
- **Titular:** Encontrá la fragancia que habla de vos.
- **Texto:** Una colección para acompañar tu estilo, tus momentos y tu personalidad.
- **CTA principal:** Descubrir fragancias → `#catalogo`
- **Dirección visual:** composición editorial de frasco y luz lateral cálida sobre una atmósfera borgoña/carbón; foco en el vidrio, las sombras y el acabado premium, sin marcas de terceros ni envases falsos identificables.

### Slide 3 — Atención personalizada

- **Eyebrow:** ASESORÍA MAISON JB
- **Titular:** El aroma indicado cambia cómo se siente cada momento.
- **Texto:** Te acompañamos a encontrar una esencia que encaje con vos y con cada ocasión.
- **CTA principal:** Conocer la casa → `#nosotros`
- **Dirección visual:** composición de varios frascos/siluetas a distintas profundidades, fondo carbón con luz borgoña tenue y un detalle dorado; sensación de selección y asesoría, sin saturar la escena.

Los textos son la propuesta de partida para la revisión editorial. Se deben mantener breves, con contraste alto y sin incrustarlos dentro de las imágenes.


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

La auditoría del flujo existente encontró `public/assets/product-image-optimizer.js` y `uploadPhoto()` en `public/assets/admin-v2.js`:

- Ya existe optimización local a WebP, límite de 2200 px y calidad 0.90; el canvas usa canal alfa y puede conservar transparencia cuando el archivo de entrada ya la contiene.
- **No elimina fondos blancos.** Optimizar/comprimir una fotografía con fondo blanco conserva ese fondo.
- **Riesgo de conservación del original:** `uploadPhoto()` envía `optimized.file` a `POST /api/admin/photos`; el Worker almacena ese único archivo en R2. En el flujo actual, cuando la optimización produce WebP, el archivo fuente no se conserva como original independiente.
- Por tanto, antes de implementar segmentación, hay que corregir/diseñar explícitamente la conservación del original y el vínculo con el derivado. No se debe afirmar que el sistema actual ya conserva el original.
- No se ha seleccionado modelo ni librería de eliminación de fondo. La evaluación sigue pendiente; no introducir una dependencia hasta revisar licencia, peso, rendimiento móvil y calidad real en frascos de vidrio.

## 5. Arquitectura de implementación prevista

- Mantener `#inicio` como ancla de navegación.
- Sustituir únicamente el contenido estático del hero; conservar el resto del documento y el banner de campañas fuera del carrusel.
- Extraer estilos a `public/assets/maison-jb-luxury-hybrid-phase2.css`, cargado después de la capa de Fase 1.
- Encapsular la interacción en un módulo pequeño e independiente, por ejemplo `public/assets/maison-jb-hero-carousel.mjs`; no alterar `store.js` ni la lógica comercial.
- Fallback progresivo: la primera diapositiva permanece legible si JavaScript no carga.
- Navegación manual con botones anterior/siguiente e indicadores accesibles; sin autoplay. El usuario mantiene control del cambio de diapositiva.
- Gestos táctiles opcionales solo si no interfieren con scroll vertical ni controles del navegador.
- Los CTAs usan anchors existentes. No se introducen endpoints ni nuevas llamadas API.
- Carga prioritaria del arte de la primera diapositiva; recursos de las otras diapositivas diferidos cuando sea apropiado.
- Respetar `prefers-reduced-motion`, foco visible, orden de teclado y estados de controles.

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

1. Auditar las rutas y variantes actuales de imágenes de producto, así como el flujo de carga y almacenamiento, sin escrituras en producción.
2. Verificar viabilidad de segmentación sin coste; documentar licencia, peso, rendimiento, calidad con frascos de vidrio y fallback antes de elegir tecnología.
3. Completar el selector Admin de productos del carrusel y el toggle de Ajustes, manteniendo orden y selección.
4. Resolver productos seleccionados con los productos públicos existentes y renderizar el hero accesible, manual y sin autoplay.
5. Implementar el flujo no destructivo de imagen original + derivado transparente validado + fallback, y la superficie visual CSS compartida por hero y catálogo.
6. Añadir pruebas unitarias, integración, accesibilidad, regresión comercial y responsive; actualizar las auditorías de centrado/imagen.
7. Ejecutar suite completa, JB Expert QA y Product Image Framing; revisar capturas y corregir todos los hallazgos.
8. Abrir PR cuando implementación y QA estén listos; esperar autorización expresa antes de merge y deploy.
