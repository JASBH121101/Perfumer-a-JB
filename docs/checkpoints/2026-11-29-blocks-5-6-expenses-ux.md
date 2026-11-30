# Checkpoint — Blocks 5 & 6 (Cierre)

- Repository: JASBH121101/Perfumer-a-JB
- Base integrada: `main` @ `0972c7eca83635ad8d7f471f78686cacf8759b67`
- Branch: `feature/blocks-5-6-expenses-ux` — merged
- Pull request: [#121 — Bloques 5–6](https://github.com/JASBH121101/Perfumer-a-JB/pull/121) — merged 2026-11-29.
- Scope: Block 5 — gastos operativos, rentabilidad y rotación de inventario; Block 6 — UX Admin móvil y QA.
- Guardrails: no inventar historial/ventas, preservar bindings y secretos, y no modificar recursos del ERP independiente.

## Implementación integrada

### Block 5
- Libro independiente de gastos operativos con categoría, moneda, monto, fecha y notas.
- API autenticada para listar, registrar y eliminar gastos operativos.
- Resúmenes mensuales y acumulados por moneda.
- Separación entre gastos vinculados a ventas y gastos operativos para evitar doble contabilización.
- Rotación de inventario general y por producto para períodos de 30, 60 y 90 días.
- Cálculo de unidades vendidas, stock actual/promedio ponderado, tasa de rotación y días por vuelta.
- Calidad del historial explícita: no estima stock inicial ni cuenta ventas que no descontaron inventario.

### Block 6
- Sección Admin "Gastos" con filtro mensual, resumen, formulario e historial.
- Navegación de siete módulos, estilos compactos, objetivos táctiles y PWA shell/cache `v42`.
- En tablet (701–900 px), la tabla de rotación se presenta como tarjetas etiquetadas de dos columnas.
- Tipografía secundaria Admin de al menos 12 px en el rango tablet.
- Dashboard y resúmenes exponen ganancia bruta, gastos de venta, gastos operativos y utilidad neta.

## QA y CI del commit integrado
- GitHub Actions sobre el SHA `0972c7e`: JB Expert QA, smoke test CORS/Access y build/dry-run del Worker finalizaron correctamente.
- PR #121 fue integrado a `main`; no queda una rama de implementación pendiente.
- [JB Expert QA](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/46319529616)
- [API CORS/Access smoke test](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/46319529626)
- [Worker build / dry-run](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/46319529718)

## Base de datos — aplicada
- Proyecto Neon: `perfumeria-jb`; base: `perfumeria_jb`; branch principal.
- Migración `0010_operating_expenses.sql`: aplicada y comprobada; tabla e índices presentes.
- Migración `0011_inventory_movement_integrity.sql`: aplicada y comprobada; la restricción de movimientos acepta `purchase`.
- Ambas migraciones se probaron antes en una rama temporal; la rama temporal fue eliminada tras aplicar los cambios al branch principal.
- No se crearon gastos, ventas ni movimientos ficticios.

## Cloudflare — activación
- Pages project `perfumeria-jb`, branch de producción `main`; deployment de producción `663fb85a-d97b-4403-81ca-c145dfe053a9` finalizó correctamente.
- `public/assets/runtime-config.js` conecta la web pública con `perfumeria-jb-stage`; por eso ese es el Worker actualizado para la aplicación publicada, aunque conserva el sufijo `stage`.
- Worker version `66c56d79-80b8-4290-bf34-0dfce0f679e8` (v30) desplegada al 100% mediante deployment `1416c1b7-7ab3-4e82-8f25-fe4cef105710`.
- Confirmada la presencia de las rutas `/api/admin/inventory/rotation` y `/api/admin/operating-expenses` en el script activo.
- Se preservaron los bindings existentes: `DATABASE_URL`, `AUTH_PEPPER`, `JB_RATE_LIMIT_IDENTITY_SECRET`, bucket R2 `perfumeria-jb-assets`, `ALLOWED_ORIGINS` y los cuatro rate limits (10/40/20/120 por minuto).
- El Worker separado `jb-parfums-erp-api-production` y los recursos del ERP `erp-perfume` no se modificaron.
- Verificación HTTP externa posterior al despliegue ejecutada desde GitHub Actions run `#1475` (commit `19d66dc1a05ab357188b2a7673e19a90888d29e6`): CORS preflight `204`, health `200` con Neon `connected`, setup-status `200`, catálogo `200` y autorización `401` JSON para sesión, bootstrap, contactos, rotación 30 días, gastos operativos y resumen mensual. Pasó para `https://jasbh121101.github.io` y `https://perfumeria-jb.pages.dev`.
- JB Expert QA run `#1475` sobre el mismo commit terminó `success`: dependencias, tests de contrato/migración, Worker dry-run, auditoría JB Expert QA y responsive/accesibilidad en verde. Las auditorías de PR y medición visual de storefront en vivo se omitieron por ser un evento push, no PR/dispatch.

## Estado real de rotación al cierre
- La base contiene 3 productos, todos con `stock_quantity = 0`.
- `inventory_stock_movements` tiene 0 movimientos y no hay gastos registrados todavía.
- Hay 2 pedidos con `stock_deducted = 0`; por diseño no se cuentan como unidades descontadas del inventario.
- Por tanto, el informe de rotación debe mostrar historial insuficiente hasta que se registren compras/entradas de stock y posteriores ventas con descuento de inventario. No se fabricó stock promedio ni historial retrospectivo.

## Resultado
- Bloques 5–6: implementados, integrados, certificados por los workflows de CI disponibles, migrados y activados en la aplicación publicada.
- Única limitación de verificación: no fue posible ejecutar una petición HTTP externa nueva desde este entorno después del despliegue por el bloqueo de egress a `workers.dev`; la activación y configuración del Worker sí fueron confirmadas en Cloudflare.
