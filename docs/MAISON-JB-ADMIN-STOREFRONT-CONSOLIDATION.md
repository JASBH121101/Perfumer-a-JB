# MAISON JB — consolidación Admin + catálogo (21 dic 2026)

## Propósito

Este documento concentra en un único alcance las mejoras aprobadas para Perfumería JB. La implementación visual inicial vive en el PR #446; la reestructuración funcional de módulos y rutas debe seguir el inventario de este documento y conservar los contratos DOM/API existentes hasta migrarlos con pruebas.

## Principios no negociables

- Una única navegación principal; ningún módulo duplicado ni sección antigua que compita con la nueva.
- Cada función tiene un módulo propietario. Las llamadas desde otro módulo serán accesos directos, no pantallas duplicadas.
- Admin compacto, claro, consistente y responsive; compacto no significa texto ilegible ni controles imposibles de tocar.
- MAISON JB conserva su dirección visual Dark Luxury: carbón, borgoña y oro plano, fotografía protagonista, sin efectos metálicos ni halos dorados en campos.
- Catálogo PDF vive dentro de Catálogo.
- Logística y posventa y Seguridad y usuarios son módulos independientes.
- Las gráficas se construyen solo con métricas reales. No se inventan datos para completar visualizaciones.
- No tocar lógica comercial, precios, costos, stock, créditos, ventas, compras, pedidos, API, Worker, Neon, R2, sesiones ni persistencia como parte de la compactación visual.

## Inventario verificado en main

La navegación actual tiene ocho paneles: `home`, `sales`, `orders`, `catalog`, `credits`, `expenses`, `pdf` y `settings`.

Hay 26 vistas registradas por `data-operation-view`:
`account`, `analytics`, `bank-accounts`, `cash`, `contacts`, `credit-payment`, `currency`, `customer-directory`, `customer-form`, `customer-profile`, `customer-reviews`, `design`, `design-options`, `data`, `expense-payment`, `filters`, `finance`, `history`, `inventory`, `menu`, `portfolio`, `record-review`, `register`, `staff`, `storefront` y `summary`.

Catálogo tiene dos subrutas registradas: `products` y `suppliers`. La navegación de proveedores/compras expone `directory`, `history`, `menu`, `purchase`, `purchase-payment`, `purchase-receive`, `register` y `supplier-profile`.

Los paneles y vistas anteriores están conectados a IDs, eventos `jb:admin-module-change` / `jb:admin-operation-view-change`, módulos JS y llamadas API. No se pueden mover cambiando solamente el texto o el atributo `data-admin-nav`.

## Mapa destino propuesto

| Módulo principal | Submódulos que pasan a ser de su propiedad | Regla de ubicación |
|---|---|---|
| Inicio | Resumen, indicadores de operación y accesos rápidos | No duplica reportes ni vistas financieras completas. |
| Catálogo | Productos, alta/edición, categorías, subcategorías, clasificación, perfil olfativo, colecciones, carrusel, presentación pública, exportación PDF, filtros y diseño del PDF | PDF deja de ser módulo principal independiente. Los ajustes exclusivamente visuales del catálogo pertenecen aquí. |
| Compras y reabastecimiento | Proveedores, alta/edición, directorio, perfil, compras, recepción, historial, cuentas y pagos a proveedores | Un solo propietario de proveedores y órdenes de compra. |
| Inventario | Existencias, disponibilidad, alertas, movimientos, rotación, inteligencia de reposición, sucursales, bodegas y transferencias entre ubicaciones | Los indicadores de stock pueden aparecer como resumen en Inicio, pero la operación vive aquí. |
| Ventas | Registro, historial, detalle comercial y combos/paquetes comerciales | El registro de venta conserva un único formulario y validación de stock. |
| Pedidos | Pedidos públicos, reservas, estados y seguimiento del pedido | No absorbe entregas ni casos posventa. |
| Logística y posventa | Cobertura, operadores, entregas, estados logísticos, devoluciones, cambios, garantías, casos y política posventa | Módulo separado e independiente, como se aprobó. |
| Clientes | Directorio, alta, perfil, historial de compras y opiniones/reseñas con moderación | `customer-reviews` deja de estar dentro de Créditos. |
| Créditos y cartera | Cartera, ventas a crédito, saldos por cobrar, abonos, cuotas y vencimientos | El cliente es propietario de la ficha personal; Créditos es propietario de la deuda. |
| Finanzas | Gastos operativos, pagos de gastos, caja, cierres, cuentas bancarias, movimientos, transferencias, conciliación de pagos y flujo de caja | La conciliación tendrá una sola pantalla propietaria; Ventas podrá enlazar hacia ella. |
| Reportes y analítica | Analítica web, rendimiento comercial, ventas, productos, inventario, compras y conversión | Gráficas dentro de esta sección, usando únicamente métricas verificables. |
| Configuración | Datos generales de tienda, contactos, preferencias y ajustes globales | Separar los ajustes generales de los controles específicos del catálogo. |
| Seguridad y usuarios | Colaboradores, roles, permisos, acceso, passkeys, sesiones, auditoría y copias de seguridad | Módulo independiente; conservar el segundo control de autorización de seguridad. |

### Vistas que requieren una decisión técnica antes de mover

- `data`: confirmar qué cubre realmente además de respaldo/exportación antes de asignarla definitivamente.
- `storefront`, `design` y `design-options`: separar ajustes de apariencia del catálogo de ajustes generales de tienda, sin duplicar una pantalla.
- `currency`: ubicar en Finanzas si altera tasas/operaciones monetarias; cualquier preferencia no transaccional permanece en Configuración.
- `register`, `summary` e `history`: su destino se determina por el formulario padre/función propietaria, no solo por el nombre repetido.
- `account`: distinguir administración de credenciales/seguridad de los datos generales del negocio.
- `record-review`: mantener como flujo transversal de confirmación; no convertirlo en un módulo comercial.
- `menu`: identificar el propietario real (catálogo público o configuración) antes de cambiar su ruta.

## Contratos y dependencias que se deben preservar

### Navegación y eventos

- Navegación actual: `public/assets/admin-navigation.js`.
- Navegación de vistas operativas: `public/assets/admin-operations-navigation.js`.
- Navegación de catálogo/proveedores: `public/assets/admin-catalog-navigation.js`.
- Coordinación de formularios y operaciones: `public/assets/admin-v2.js`.
- Subvistas actuales usan atributos `data-operation-view`, `data-operation-open`, `data-catalog-view`, `data-catalog-open`, `data-supplier-view` y `data-admin-inline-module`.
- Mantener compatibilidad temporal para hashes antiguos y deep links al migrar. Los alias no deben generar un segundo panel.

### APIs principales observadas

| Área | Dependencias existentes |
|---|---|
| Pedidos | `/api/admin/public-orders`, `/api/admin/public-orders/:id`, pagos, estado y entrega; reservas de inventario; estados de entregas. |
| Logística/posventa | `/api/admin/deliveries/:id/status`, `/api/admin/after-sales`, liquidaciones posventa, zonas/ubicaciones que se confirmen en el inventario. |
| Compras | `/api/admin/suppliers`, `/api/admin/purchases`, recepción, pagos, inteligencia y rotación de inventario. |
| Inventario | `/api/admin/products`, `/api/admin/locations/stock`, sucursales, bodegas, transferencias y movimientos de stock. |
| Finanzas | cuentas bancarias, movimientos/transferencias, gastos operativos, caja y conciliación de pagos. |
| Clientes/Créditos | `/api/admin/customers`, `/api/admin/reviews`, créditos, pagos y perfiles de clientes. |
| Seguridad | `/api/admin/staff`, auditoría, passkeys y `/api/admin/security/*` para auditoría y respaldos. |
| Catálogo | productos, categorías, configuración pública, fotos, plantillas y exportación PDF. |

Las rutas mostradas son dependencias observadas en los módulos existentes; el movimiento visual no autoriza a cambiar su contrato.

## Permisos y autorización

Hay dos niveles que se deben auditar conjuntamente:

1. La navegación de frontend aplica permisos en `admin-staff-management.js`. El mapa actual relaciona Inicio con `analytics.read`, Ventas con `sales.read`, Pedidos con `orders.read`, Catálogo/PDF con `catalog.read`, Créditos con `credits.read`, Gastos con `sales.read` y Ajustes con `settings.read`. Propietario obtiene acceso completo; algunos accesos de Inicio y ajustes tienen reglas especiales.
2. El Worker valida `canAccessAdminRoute(session, pathname, method)` a través de `permissionForAdminRoute` en `src/domain/admin-rbac.mjs`. Las rutas `/api/admin/security/*` pasan además por `canAccessAdminSecurityRoute` en `src/domain/admin-access-control.mjs`, con permisos más específicos para auditoría y respaldos.

La estructura nueva requiere mapear cada pantalla a una permission key existente y probar cada rol. No se debe resolver una pantalla oculta en el frontend eliminando o relajando la protección del Worker. Tampoco se debe asumir que los permisos de interfaz y API son idénticos.

## Analítica: reutilizar antes de ampliar

El módulo existente `public/assets/jb-analytics-admin.js` ya renderiza KPI, barras comparativas, embudo, productos y bloques de compras/pedidos. El repositorio de analítica PostgreSQL calcula métricas agregadas reales, incluidas ventas registradas/pagadas/por cobrar, unidades, pedidos y rendimiento de compras.

La compactación visual debe mejorar tarjetas, etiquetas, barras, espaciado y lectura en móvil. Una nueva gráfica temporal de ventas/ingresos solo se añade cuando exista una serie temporal real en el repositorio/API; no se deben interpolar valores ni convertir totales en una tendencia ficticia.

## Catálogo público y referencia JB Collections

El objetivo es trasladar principios de presentación que el usuario valora en JB Collections: jerarquía clara, catálogo visual, navegación sencilla, tarjetas cuidadas y fotografía protagonista. No se copia código ni se mezclan repositorios. MAISON JB mantiene su identidad propia Dark Luxury y su sistema de catálogo actual.

Referencia comunicada: https://jb-collections.pages.dev/ . Durante esta auditoría la URL no fue accesible desde la herramienta de inspección; una comparación visual exacta de esa página queda pendiente de acceso verificable. Los cambios de compactación actuales se apoyan en los estilos y componentes existentes de MAISON JB, no en una inspección inventada del sitio de referencia.

## Consolidación de PR

PR #446 es el PR canónico para reunir esta línea de trabajo. Los PR #438, #440 y #442 contienen trabajo relacionado y no deben seguir actuando como implementaciones paralelas. Sus cambios útiles se incorporarán o se marcarán como sustituidos únicamente después de comparar cada diff y verificar la integración en #446; no se cierran ni se fusionan a ciegas.

## Secuencia de implementación y certificación

1. Consolidar los estilos compartidos y corregir los contratos de tests obsoletos.
2. Completar inventario de vistas, permisos por rol, API y rutas/hash antes de mover paneles.
3. Reorganizar la navegación en una sola estructura de 13 módulos, con compatibilidad temporal para las rutas antiguas.
4. Migrar las vistas conservando IDs/eventos o actualizando en conjunto cada consumidor y sus pruebas.
5. Validar Admin y catálogo público en móvil/tablet/escritorio; revisar formularios, categorías/subcategorías, tablas, filtros, carruseles y gráficas.
6. Ejecutar pruebas funcionales, seguridad, regresión, accesibilidad, compatibilidad y pruebas de casos límite con evidencia reproducible.
7. Certificar por niveles (pantalla, submódulo, módulo, integraciones, Admin completo y ecosistema) con estado PASS/FAIL/PENDING. CI verde por sí solo no equivale a certificación integral.
8. El merge y el despliegue quedan fuera de este PR hasta autorización explícita.

## Estado de esta iteración

- En progreso: consolidación visual y corrección de tests de contratos obsoletos.
- Pendiente: mapa fino de permisos por rol para las 13 secciones y auditoría de las vistas ambiguas.
- Pendiente: inspección verificable de la referencia JB Collections.
- Sin cambios: Worker, RBAC, base de datos, API, precios, ventas, stock, créditos, compras, pedidos, autenticación y persistencia.
