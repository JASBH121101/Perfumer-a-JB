# Checkpoint — Bloque F, F3 y F4

Fecha: 2026-12-06

## F3 — Disponibilidad automática con excepción manual

- Los productos nuevos trabajan en modo `automatic` por defecto.
- En modo automático, el estado público se deriva de existencias: cantidad mayor que cero = `Disponible`; cero = `Bajo pedido`.
- Los movimientos de stock de ventas, ventas en lote, anulaciones/reversiones y recepción de compras recalculan el estado dentro del mismo SQL que modifica el inventario.
- El modo manual conserva `Bajo pedido` y `Agotado` ante movimientos y reposiciones. Si una venta agota la última unidad de un estado manual `Disponible`, el estado efectivo pasa a `Bajo pedido` por seguridad; el Admin puede volver a marcar `Disponible` después de reponer stock.
- Los productos heredados con `Bajo pedido` o `Agotado` explícito y sin modo se tratan como manuales para evitar cambiar decisiones previas silenciosamente.
- El Admin expone los dos controles y actualiza el estado de la disponibilidad manual en función del modo elegido.

## F4 — Validación atómica y protección contra sobreventa

- La aplicación valida disponibilidad y stock antes de registrar una venta.
- La escritura PostgreSQL vuelve a comprobar `stock_quantity >= cantidad` dentro de la transacción que inserta la venta y sus movimientos.
- Si el stock cambió entre la lectura y el descuento, la transacción hace rollback completo y no conserva ni venta ni movimiento parcial.
- La API responde HTTP 409 con el código `inventory_stock_conflict` para que el Admin recargue inventario y vuelva a intentar.
- Los renglones `Bajo pedido` con stock insuficiente continúan con `stock_deducted = 0`; no se fabrican existencias ni se descuenta stock que no existe.
- El carrito público sigue enviando solicitudes no vinculantes por WhatsApp: no reserva inventario ni registra una venta hasta que se confirme por el flujo comercial existente.

## Datos y despliegue

- No requiere migraciones: el modo se almacena en el JSONB `attributes_json` existente.
- No se ejecutaron consultas de escritura ni migraciones contra Neon de producción.
- No se publicaron Worker ni Pages desde esta rama; el cambio queda sujeto a CI y revisión del PR.
- Las pruebas añadidas cubren modo automático/manual, reposición, ventas bajo pedido sin descuento y rollback al perder la condición de stock.
