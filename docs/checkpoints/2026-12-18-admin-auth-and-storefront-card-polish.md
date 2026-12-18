# Checkpoint — 18-dic-2026: autenticación Admin unificada y presentación de tarjetas MAISON JB

## Criterio de trabajo

- Mantener una sola PR activa para el bloque de cierre Admin/autenticación y el ajuste visual del catálogo.
- La PR #414 se conserva como línea de trabajo. Los cambios útiles de #415 se incorporan sobre el main actualizado y #415 se cierra como supersedida después de comprobar la consolidación.
- No abrir PR separadas para arreglos de la misma entrega.

## Autenticación y Admin

- El alta inicial debe devolver el propietario y una sesión que el navegador pueda leer antes de abrir el panel.
- El bootstrap del Admin tiene timeout de 15 segundos.
- Si el alta se completa pero falla la carga del panel, la interfaz vuelve a mostrar el login y el mensaje de recuperación; no deja una pantalla vacía.
- La auditoría móvil arranca sin token precargado: prueba contraseña incorrecta, mantiene el login visible, prueba Mostrar/Ocultar y luego autentica con credenciales sintéticas del laboratorio.
- Las auditorías de configuración, navegación fija, responsive y PWA pasan también por el formulario visible.
- El laboratorio local ofrece el endpoint de login únicamente para el usuario y contraseña sintéticos de QA. El archivo de configuración runtime no siembra sesiones.
- La vista Registrar una venta se abre expandida al entrar al flujo.

## Catálogo público: fotografías, ancho y disponibilidad

- Mantener el encuadre inteligente y object-fit: contain; no recortar ni deformar las fotografías.
- Proporción del marco de escritorio: 4:4.5 para aprovechar mejor la superficie sin cortar el frasco.
- Densidad del grid principal: 4 columnas entre 1100 y 1279 px y 5 columnas desde 1280 px; se mantienen los breakpoints compactos de tablet y móvil.
- Las etiquetas Disponible, Por pedido, Agotado y estado desconocido se ubican en la esquina superior derecha del marco fotográfico, con contraste Dark Luxury.
- Si el producto no tiene fotografía, la disponibilidad permanece en el bloque de información.
- La auditoría Chromium comprueba posición absoluta, pertenencia al marco, límites de la foto y separación respecto de los bordes.

## Seguridad y datos

- Las credenciales de QA son sintéticas y solo válidas en el servidor local de preview.
- No se ejecutan escrituras de ventas/productos reales ni se modifican datos de Neon/R2 durante QA.

## Certificación y liberación

- La suite del proyecto y JB Expert QA deben ejecutarse sobre el HEAD consolidado de la PR #414.
- La verificación con la cuenta real del propietario y el guardado de un producto real desde la PWA Android siguen siendo validaciones manuales posteriores al despliegue.
- No declarar certificación integral como PASS por el solo hecho de que CI esté verde.