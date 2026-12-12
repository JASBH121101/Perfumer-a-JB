# MAISON JB — Luxury Hybrid / Fase 2: Hero principal

**Estado:** alcance funcional actualizado; implementación pendiente en rama aislada. No contiene todavía cambios de interfaz ni lógica de producción.  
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

## 4. Dependencia de recursos visuales

La decisión aprobada elimina la dependencia de crear tres fotografías editoriales nuevas: el carrusel reutilizará las fotografías de producto ya integradas. El activo actual del hero estático seguirá disponible como fallback.

Antes de integrar el carrusel se debe verificar la disponibilidad y calidad de las fotografías ya cargadas de tres imágenes originales:
- Formato horizontal de escritorio, composición con zona libre para texto.
- Recorte móvil alternativo o composición que soporte `object-position` por breakpoint.
- Paleta controlada: `#5A0D1C`, `#D4AF37`, `#1E1E1E`, `#30242A`, `#111114`, `#A8893A`.
- Sin fondos marfil, marcas de terceros, logotipos ajenos ni texto rasterizado.
- Exportación WebP/AVIF optimizada, dimensiones y peso medidos, y alt text definido.

**No se usarán placeholders, fotografías genéricas de banco ni imágenes de producto elegidas al azar para simular una campaña premium.** La selección/aprobación del arte es un gate de diseño. La creación de imágenes nuevas no forma parte de esta auditoría documental.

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

1. Cerrar la selección/aprobación de tres recursos visuales originales.
2. Confirmar titulares y CTAs editoriales.
3. Implementar el markup accesible y la navegación manual.
4. Añadir CSS responsive de la capa independiente.
5. Actualizar contratos y auditoría Chromium.
6. Ejecutar pruebas, JB Expert QA y Product Image Framing.
7. Revisar capturas móviles/escritorio, corregir y documentar.
8. Abrir PR solo cuando el diseño y QA estén listos para revisión.
