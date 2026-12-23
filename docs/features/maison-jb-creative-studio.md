# MAISON JB Creative Studio

## Ubicación
Creative Studio es una sección privada dentro de /admin/, independiente del catálogo público. Usa la ruta lógica creative del administrador.

## Funcionalidades iniciales
- Lectura autenticada del inventario mediante GET /api/admin/products.
- Precarga nombre, perfume de inspiración, marca de referencia, concentración, volumen, perfil olfativo y precio.
- Plantillas Dark Amber, Midnight Glamour, Golden Elegance, Fresh Energy y Burgundy Luxury.
- Editor visual por capas con selección, arrastre, escala, rotación, visibilidad, bloqueo y orden.
- Nombre y precio dentro de la imagen en anuncios individuales y colecciones de hasta cinco perfumes.
- Exportación PNG/JPG en 1080×1080, 1080×1350 y 1080×1920.
- Diseños guardados en localStorage e imágenes personalizadas en IndexedDB del navegador.
- No altera productos, precios, stock, ventas ni datos del catálogo público.

## Límites actuales
- Los diseños se guardan localmente en el navegador/dispositivo y todavía no se sincronizan en la nube.
- Los fondos predeterminados se generan localmente con gradientes y recursos Canvas; no se llama a una API de IA ni se generan cargos de servicio.
- La foto del inventario debe permitir lectura CORS para exportar el lienzo. Si el servidor de imágenes lo impide, el editor permite cargar la foto desde el dispositivo.
- La edición de fondo aquí consiste en seleccionar un fondo prediseñado o cargar uno propio; no incluye eliminación automática de fondos en esta primera entrega.
- Los nombres de marcas de inspiración identifican el estilo de referencia; el producto no se presenta como original ni como colaboración oficial.
