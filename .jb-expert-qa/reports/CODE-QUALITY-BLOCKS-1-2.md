# Code Quality — Bloques 1 y 2

## Bloque 1 — Diagnóstico inicial

Fuente: artefacto `perfumeria-jb-qa-reports`, workflow run `47444490298`, commit auditado `a0fa15e15cd00875c8205e3b016af68b0cdfd791`.

- JB Expert QA Project Auditor: 0.8.0
- Reglas ejecutadas: 35
- Errores de ejecución: 0
- Hallazgos totales: 37
- Puntuación general: 82/100 (mínimo 80; aprobado)
- Especialista Code Quality: 45/100

### Hallazgos de tamaño (700 líneas como umbral de revisión)

| Archivo | Líneas |
|---|---:|
| public/admin/index.html | 942 |
| public/assets/admin-mobile-pwa.css | 2796 |
| public/assets/admin-v2.js | 3539 |
| public/assets/store.js | 709 |
| public/assets/styles.css | 1482 |
| scripts/audit-admin-mobile-functional.mjs | 1330 |
| scripts/performance-preview-server.mjs | 1593 |
| src/application/catalog-application.mjs | 1342 |
| src/platform/postgres-catalog-repository.mjs | 2400 |
| src/worker/index.mjs | 840 |
| tests/sales-orders.test.mjs | 781 |

El tamaño es una señal para revisar responsabilidades, no prueba por sí sola de mala implementación ni autorización para dividir un archivo sin entender sus consumidores.

### Hallazgos estáticos adicionales

- Importaciones, bindings y declaraciones posiblemente sin uso.
- La cobertura de resolución de imports y ciclos es parcial por imports dinámicos no literales.
- El análisis de selectores CSS no pudo determinar alcanzabilidad debido a clases dinámicas.
- Los detectores de referencias no demuestran que una declaración sea segura de borrar; cada caso requiere revisar usos indirectos y pruebas.

## Bloque 2 — Refactorización estructural aplicada

Se mantuvo `PostgresCatalogRepository` como fachada compatible y se trasladó la lógica de persistencia a módulos por responsabilidad. Los métodos públicos conservan sus firmas y delegan en operaciones con el contexto del repositorio como `this`.

| Módulo | Líneas |
|---|---:|
| `postgres-catalog-repository.mjs` (fachada) | 539 |
| `postgres-catalog-mappers.mjs` | 111 |
| `postgres-catalog-operations.mjs` | 308 |
| `postgres-sales-operations.mjs` | 527 |
| `postgres-finance-operations.mjs` | 551 |
| `postgres-procurement-operations.mjs` | 344 |
| `postgres-inventory-operations.mjs` | 236 |

El archivo principal pasó de 2,400 a 539 líneas: 1,861 líneas menos (77.5 %). Todos los módulos nuevos quedan por debajo del umbral de revisión de 700 líneas.

Responsabilidades separadas:
- Mapeadores de filas, precios, normalización de catálogo y fragmentos SQL.
- Lecturas y escrituras del catálogo de productos.
- Ventas, pedidos, pagos de crédito e historial.
- Caja, conciliación financiera y gastos operativos.
- Proveedores, órdenes de compra, recepción y abonos.
- Inteligencia de inventario, rotación y movimientos de stock.

Se añadieron pruebas unitarias para los mapeadores y plantillas SQL. La batería existente de repositorio, ventas, caja, compras e inventario queda como cobertura de integración. No se alteró el esquema, no se ejecutaron migraciones y no se accedió a Neon.

## Validación final — aprobada

Ejecución: JB Expert QA workflow #2172, run `47451483136`, commit validado `3bfeef6d0666eab3f5a05f4f93466827fc6e65ad`.

- Suite automatizada: **705/705 aprobadas**, 0 fallos.
- Wrangler Worker bundle dry-run: aprobado; no se desplegó.
- JB Expert QA Project Auditor 0.8.0: 35 reglas, 0 errores de ejecución, 36 hallazgos.
- Puntuación general: **83/100** (mínimo 80, aprobado).
- Especialista Code Quality: **50/100**, frente a 45/100 en la línea base.
- Seguridad: 95/100; dependencias, base de datos e idioma: 100/100 cada uno.
- Auditorías de dependencias, rendimiento/accesibilidad Chromium, responsive de catálogo y Admin, módulos Admin, navegación, PWA, funcionalidad móvil y layout PDF A4: aprobadas.
- El hallazgo de tamaño del anterior `postgres-catalog-repository.mjs` desapareció; los seis módulos nuevos están por debajo de 700 líneas.
- Los archivos largos que siguen listados y los avisos conservadores de referencias no utilizadas quedan documentados para bloques posteriores.

Los cambios fueron validados sobre la rama de integración aislada. No se fusionaron a `main`, no se desplegaron en Cloudflare, no se ejecutaron migraciones ni se accedió a Neon. No se cambió ningún umbral o regla del auditor.
