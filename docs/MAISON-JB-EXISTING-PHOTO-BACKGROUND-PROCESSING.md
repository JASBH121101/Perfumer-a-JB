# MAISON JB — procesamiento de fotografías ya almacenadas

Fecha: 12 de diciembre de 2026

## Objetivo

Cerrar la brecha detectada después de la fase 2: el editor ya proponía recortes transparentes para fotografías nuevas, pero no permitía ejecutar ese mismo proceso sobre fotografías que ya estaban guardadas en R2.

## Flujo para fotografías existentes

1. El Admin lee la fotografía original mediante su ruta pública `/media/` del Worker. No pide volver a seleccionarla ni altera el objeto fuente.
2. El botón **Preparar transparencia** ejecuta en el navegador el procesador local ya aprobado. Solo genera una propuesta para fondos claros y uniformes.
3. El editor presenta original y propuesta sobre la superficie Dark Luxury. El operador puede alternar la vista y aceptar o rechazar el recorte.
4. La propuesta solo se carga después de la confirmación final del producto. La ruta original permanece como respaldo.
5. El Worker agrega un objeto hermano `products/<uuid>.transparent.webp`, únicamente si el original existe y todavía no tiene una variante transparente. No reescribe la imagen fuente.
6. Si falla el guardado del producto, el editor elimina la variante nueva no confirmada. El endpoint de limpieza elimina solo el derivado y nunca el original.

## Contratos y protecciones

- Rutas nuevas: `POST /api/admin/photos/:sourceKey/transparent` y `DELETE /api/admin/photos/:sourceKey/transparent`.
- Requieren la sesión Admin y validación de origen ya aplicada por `handleAdmin`.
- Solo aceptan un único archivo WebP inspeccionado por firma binaria. No admiten campos extra.
- La clave fuente se valida contra el patrón de objetos de producto; se comprueba que el objeto fuente exista.
- Una variante ya existente no se sobrescribe. Se responde conflicto para evitar reemplazos bajo una URL con caché inmutable.
- La edición normal del producto incorpora `transparentKey` y `transparentPath` únicamente después de aprobar y confirmar. El catálogo público ya prioriza `transparentPath` y conserva `path` como fallback.
- No se modifican precios, costo, existencias, estado comercial, pedidos ni otros atributos del producto.

## Limitaciones de calidad

El algoritmo es local y heurístico, no IA. Detecta solo fondos muy claros y uniformes conectados al borde. Vidrio transparente, líquidos claros, reflejos, bordes plateados, tapas claras y etiquetas blancas pueden verse afectados. Cada propuesta requiere inspección humana y se rechaza ante cualquier pérdida de detalle.

## Alcance de validación

Las pruebas automatizadas validan el contrato del Worker, la preservación de la fuente, rechazo de formatos no WebP, conflictos y limpieza del derivado. La aprobación visual de Born in Roma debe hacerse sobre el archivo completo desde el Admin; la captura de pantalla no sustituye la resolución de la fotografía original.

No se ejecutan escrituras de R2 o de productos de producción durante el trabajo de desarrollo de esta extensión.
