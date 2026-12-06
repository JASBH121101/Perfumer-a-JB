# Checkpoint — Bloques G1, G2 y G3 — JB Analytics

Fecha: 2026-12-06

## G1 — Captura de visitas y procedencia

- Cliente first-party servido desde Cloudflare Pages; los eventos llegan al Worker existente.
- Registra page views y sesiones mediante un identificador aleatorio de sesión en sessionStorage, sin cuenta ni identidad personal.
- Clasifica dispositivo como móvil, tableta, escritorio o desconocido.
- Clasifica fuente como directo, interno, buscadores, redes sociales, WhatsApp, campaña o referido.
- Usa metadatos de ubicación aproximada que Cloudflare entrega al Worker (país, región y ciudad cuando están disponibles).
- No solicita ni lee GPS; no guarda IP, User-Agent completo, URL completa de referencia ni coordenadas.

## G2 — Seguimiento comercial

- Registra vistas y clics de producto, adiciones al pedido y clics en WhatsApp.
- Distingue WhatsApp Claro, Tigo y otros contactos.
- Un clic de WhatsApp se clasifica como consulta, nunca como una venta.
- Las ventas confirmadas y unidades se obtienen de los registros existentes de `sales`, `sales_orders` y `sales_order_items`; no se crean ventas desde el catálogo ni desde la analítica.

## G3 — Dashboard administrativo

- Incluye período de 7, 30 o 90 días.
- Muestra visitas, sesiones, vistas, clics, adiciones al pedido, consultas por WhatsApp, ventas confirmadas y unidades.
- Incluye embudo de actividad, productos con más interés, fuentes, dispositivos, procedencia aproximada y WhatsApp por operador.
- Los datos se agregan al consultar el dashboard; el panel está protegido por la sesión existente de Admin.

## Seguridad y límites

- La captura utiliza el Worker existente y el rate-limit binding existente de catálogo con un scope independiente.
- Se valida el tipo de evento, la sesión y la referencia de producto; el servidor genera el timestamp y clasifica metadatos.
- No se agregaron servicios externos, proveedores de analítica ni recursos de Cloudflare de pago.
- La migración `0019_jb_analytics_events.sql` se añadió al repositorio como propuesta pendiente. No se aplicó a Neon.
- No se escribieron datos reales de producción, no se desplegó Pages ni Worker y no se integró la rama G en `main`.
- La certificación depende de los tests, JB Expert QA, accesibilidad, responsive y revisión del PR.
