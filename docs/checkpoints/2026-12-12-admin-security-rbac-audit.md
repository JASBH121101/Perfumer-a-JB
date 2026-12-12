# MAISON JB — Auditoría de autenticación, RBAC y finanzas

**Fecha:** 12 de diciembre de 2026  
**Base revisada:** `main` actualizado con PR #298, commit `66e90e4309f35d59b7de0438852166eea6a873ce`  
**Alcance:** autenticación administrativa, sesiones, roles/permisos, rutas de la API Admin, conciliación financiera, caja, ventas/pagos, persistencia PostgreSQL, Worker y PWA.  
**Método:** inspección estática del código y migraciones; lectura de solo consulta del esquema y permisos de roles en Neon; pruebas automatizadas de contrato. No se realizaron escrituras de datos comerciales ni cambios en producción durante la auditoría.

## Resultado ejecutivo

La arquitectura ya cuenta con controles importantes: credenciales PBKDF2 con pepper, sesiones opacas almacenadas como hash, vencimiento deslizante de diez minutos, autorización server-side, límites de tasa, registro de auditoría, persistencia PostgreSQL transaccional y libro bancario inmutable.

Se detectaron dos desajustes RBAC que sí requieren corrección:

1. **El rol Gerencia en Neon no tiene los permisos financieros que declara el código.** La lectura de solo consulta del branch principal confirmó que `admin_roles.permissions_json` para `manager` contiene `procurement.read/write`, pero no `finance.read/write`. Esto contradice `ADMIN_ROLE_DEFINITIONS` y las pruebas unitarias. La consecuencia es que colaboradores de Gerencia pueden quedar bloqueados de cuentas bancarias y conciliación financiera.
2. **Una ruta administrativa no clasificada recibía por defecto `admin.access`.** Todos los roles operativos tienen ese permiso base; por tanto, una ruta nueva o no mapeada podía quedar accesible sin una autorización específica. El cambio preparado en esta rama hace que las rutas desconocidas fallen cerradas y mapea explícitamente bootstrap, reseñas y el primer guard de seguridad. El guard adicional de auditoría y respaldos se conserva.

También se identificó una decisión de política pendiente: el filtro de costos de producto usa `sales.read OR finance.read`. Así, el rol Ventas puede recibir costos de adquisición e información derivada del inventario. No se cambió porque falta definir si Ventas debe conocer costos/márgenes.

## Hallazgos y acciones

| Área | Resultado | Acción |
|---|---|---|
| Password auth | PBKDF2-HMAC-SHA-256, salt aleatorio, pepper mínimo de 32 caracteres y 100.000 iteraciones. | Mantener AUTH_PEPPER fuera del repositorio. |
| Sesiones | Token aleatorio de 32 bytes; se almacena SHA-256, cookie HttpOnly/Secure/SameSite=Strict y expiración deslizante de 600 segundos. | PR #293 fusionada y desplegada; las sesiones antiguas sin expiración requieren volver a iniciar sesión. |
| Rate limiting | Setup/login de propietario y rutas públicas requieren bindings de Rate Limiting configurados. | Mantener modo fail-closed y revisar cobertura ante nuevas rutas de autenticación. |
| RBAC manager | Neon carece de `finance.read/write` aunque el código sí los declara. | Código de RBAC fusionado y desplegado en PR #297; migración `0040_manager_finance_permissions.sql` fusionada, validada en Neon temporal y pendiente de aplicar en `main`. |
| RBAC rutas desconocidas | Fallback anterior: `admin.access`. | Denegación por defecto con `admin.unknown` desplegada; rutas conocidas mapeadas explícitamente. |
| Datos financieros de producto | `sales.read` habilita los mismos campos de costo que `finance.read`. | Decisión pendiente; no se cambió la política de datos. |
| Roles de personal | Creación, asignación y activación usan transacciones; el repositorio impide editar/desactivar al propietario. | Mantener el control owner-only y revisar auditoría de cambios de personal. |
| Ventas e inventario | Las ventas usan CTEs con condición de stock suficiente; pagos a crédito actualizan saldo con guardas y registran pagos en transacciones atómicas. | No se modificó la lógica comercial. |
| Cuentas bancarias | Migración 0038 crea libro de movimientos append-only, protege UPDATE/DELETE y valida cuenta activa, moneda y fondos en triggers. | Mantener movimientos compensatorios, no editar el libro histórico. |
| Caja | Las sesiones, saldos, movimientos y arqueos están persistidos en tablas separadas; las lecturas consolidan ventas y movimientos de caja. | Requiere pruebas operativas de apertura/cierre con datos de prueba en entorno aislado; no se insertaron operaciones reales. |
| API / Worker | Guard de sesión y permiso server-side, validación de origen para operaciones mutables, CORS y rate limiting configurado. | Ejecutar smoke tests tras cada publicación; no se tocaron secrets ni bindings. |
| PWA | Service Worker cachea activos estáticos; API y documentos autenticados del Admin no se cachean. | PR #298 incorpora la UI Passkeys; Pages y Worker recibieron el commit `66e90e4`; JB Expert QA sigue en curso. |
| Neon | El adaptador convierte parámetros a placeholders PostgreSQL y ejecuta batches con BEGIN/COMMIT/ROLLBACK. | Sin migraciones ni escrituras de producción durante esta auditoría. |

## Estado de entregas asociadas

- **PR #293 — sesión inactiva de 10 minutos:** fusionada, desplegada y verificada por QA, build y smoke test.
- **PR #298 — Passkeys/WebAuthn:** fusionada en `66e90e4309f35d59b7de0438852166eea6a873ce`; Pages y Worker desplegados con éxito. La migración `0002_admin_passkeys.sql` está aplicada en Neon `main`; se verificó que `admin_passkey_credentials` y `admin_webauthn_challenges` existen y ambas tienen cero filas. La prueba con un dispositivo físico sigue pendiente. PR #296 quedó cerrada por duplicar la implementación.
- **PR #297 — RBAC fail-closed y finanzas de Gerencia:** corrección de código fusionada, desplegada y auditada; la migración `0040_manager_finance_permissions.sql` sigue sin aplicarse en Neon `main`.

## Verificaciones pendientes antes de certificar

1. Aplicar la migración `0040_manager_finance_permissions.sql` en Neon `main` tras aprobación expresa; fue validada en una rama temporal.
2. Verificar en ambiente aislado los permisos efectivos de manager, warehouse, sales, support y catalog; probar también una ruta no mapeada y rutas de seguridad.
3. Confirmar la política de acceso de Ventas a costo de adquisición, margen e inteligencia de inventario.
4. Ejecutar una prueba física de registro, inicio de sesión, revocación y recuperación con contraseña para Passkeys en `perfumeria-jb.pages.dev`.
5. Completar la suite JB Expert QA de PR #298 y revisar los resultados de CI posteriores a su fusión.

**Límites:** esta auditoría no equivale a una prueba de penetración externa ni a una certificación formal de cumplimiento. Las conclusiones se limitan al código, migraciones y consultas de solo lectura inspeccionadas.
