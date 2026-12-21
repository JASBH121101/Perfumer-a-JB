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

Referencia comunicada: https://jb-collections.pages.dev/ . La página en vivo no respondió a la inspección web, pero se localizó y revisó su código fuente público en el repositorio `JASBH121101/Cat-logo`, particularmente `perfumeria/index.html`, `perfumeria.css` y `perfumeria.js`. Esto permite documentar sus patrones de interfaz; no equivale a una captura de pantalla del render actual.

### Patrones de JB Collections que sirven de referencia

- Hero editorial dividido: mensaje de marca y selección visual de fragancias con carrusel, título serif de alta jerarquía y texto corto.
- Accesos de categoría visuales, claros y clicables, no una lista de enlaces apretados.
- Catálogo organizado con búsqueda, filtros de marca/categoría/género/presentación, presupuesto, orden y resumen de resultados.
- Tarjeta de perfume estructurada: fotografía contenida como protagonista, familia/clasificación, nombre, marca, atributos olfativos, precio y acción clara.
- Ficha de producto con galería, datos técnicos, precio y notas separadas en salida, corazón y fondo.
- Asistente de descubrimiento/concierge que filtra por preferencias y presupuesto sin reemplazar los filtros normales.
- Responsive real: hero vertical en móvil, accesos apilados, filtros de dos columnas y tarjetas reducidas sin sacrificar la foto ni el precio.

### Adaptación a MAISON JB (sin copiar ni mezclar proyectos)

- Conservar el esquema propio de MAISON JB: carbón `#121212` / panel carbón, borgoña y oro plano, y su fotografía de producto actual.
- Reforzar la jerarquía editorial del hero y el carrusel de fragancias destacadas, respetando su activación configurable.
- Mantener los accesos a colecciones/familias como navegación visual; no convertirlos en nuevas categorías de base de datos.
- Unificar la información de cada tarjeta para que nombre, inspiración, perfil olfativo, disponibilidad y precio tengan orden y densidad consistentes.
- La ficha de producto debe seguir siendo la fuente de detalle (galería, notas, atributos, presentación y CTA), sin duplicar información operativa en la tarjeta.
- Reutilizar filtros y funciones existentes de MAISON JB; no trasladar su lógica Supabase ni código del proyecto Cat-logo.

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

- Implementación en progreso dentro de PR #446: consolidación visual, navegación lógica y jerarquía persistente de categorías en dos niveles.
- Añadidos: migración 0043, validación de dominio y DB, endpoint de categoría principal, selector Admin, proyección pública, filtros de catálogo/PDF y pruebas de regresión.
- Pendiente: aprobar y ejecutar la migración de base de datos; no se ha aplicado a Neon ni a producción.
- Pendiente: mapa fino de permisos por rol para las 13 secciones y auditoría de las vistas ambiguas.
- La navegación de 13 rutas existe; Seguridad y usuarios ya tiene un panel físico propio. Las rutas compartidas restantes (Compras/Catálogo, Inventario/Inicio, Reportes/Inicio, Logística/Pedidos, Clientes/Créditos y Finanzas/Gastos) todavía requieren migración física con sus controladores y permisos por subvista.
- No se han cambiado precios, costos, stock, ventas, créditos, compras ni pedidos.

## Auditoría detallada de vistas actuales y permisos (verificado en el HTML y scripts)

| Panel actual | Vista / control actual | Contenido real | Destino lógico | Requisito actual observado |
|---|---|---|---|---|
| Créditos | `menu` | Menú titulado “Clientes”: alta, directorio, cartera, venta a crédito y moderación de opiniones | Dividir en Clientes y Créditos; quitar el menú mezclado | Panel completo hoy depende de `credits.read` en frontend. |
| Créditos | `customer-form`, `customer-directory`, `customer-profile` | Datos y ficha de cliente, búsqueda/estado/orden | Clientes | API `/api/admin/customers` está agrupada hoy con `credits.read/write` por el Worker. Reubicar visualmente no cambia esa regla sin migración RBAC explícita. |
| Créditos | `portfolio`, `credit-payment` | Ventas a crédito, saldo, pagos/abonos y vencimientos | Créditos y cartera | `credits.read/write`; conservar el historial de crédito como dueño de la deuda. |
| Créditos | `customer-reviews` | Moderación de reseñas de compras verificadas | Clientes | Frontend está dentro del panel Créditos; API `/api/admin/reviews` está protegida con `orders.read/write`. Requiere acceso por subvista, no conceder Clientes a todo rol de créditos automáticamente. |
| PDF | `menu`, `filters`, `design`, `design-options` | Exportación PDF, selección de productos y disponibilidad, vista previa, plantilla/campaña | Catálogo | PDF todavía es un panel independiente y se carga con su propio flujo. |
| Ventas | `menu`, `register`, `summary`, `history` | Registro, resumen y movimientos de ventas | Ventas | `sales.read/write`; selector estándar filtra a stock positivo en la implementación de PR #446. |
| Gastos | `menu`, `register`, `summary`, `history`, `expense-payment` | Gastos operativos y abonos | Finanzas | Frontend actual lo cuelga de Gastos y exige `sales.read`; endpoints de gastos se resuelven a `sales.read/write`. |
| Inicio | `analytics` | JB Analytics: visitas, sesiones, productos vistos, clics, conversión y señales comerciales | Reportes y analítica | `analytics.read`; datos por período de la API de analítica. |
| Inicio | `bank-accounts` | Cuentas, saldos por moneda, movimientos y transferencias | Finanzas | API bancaria exige `finance.read/write` salvo ruta de opciones. El botón de menú actual no está dentro del filtro `menuPermissions` usado para el rol con solo `inventory.read`; validar visibilidad y carga al migrar. |
| Inicio | `finance` | Resumen financiero, ventas, cobros, saldos, utilidad y acceso a cartera/ventas | Finanzas (con accesos a Ventas y Créditos) | Vista actual está dentro de Inicio; lectura financiera usa reglas `sales.read` / `finance.read` según endpoint. |
| Inicio | `cash` | Apertura, cierre y arqueo físico de caja | Finanzas | APIs de caja actuales se agrupan bajo `sales.read/write`; debe conservarse el permiso al reubicar. |
| Inicio | `inventory` | Alertas, disponibilidad, valor de inventario e inteligencia | Inventario | `inventory.read/write`; la parte de valor/costo está condicionada a permiso financiero. |
| Ajustes | `currency` | Moneda base contable y tasa de cambio; el texto indica que no modifica precios históricos | Finanzas | Actualmente está bajo `settings.read/write` y API de monedas/configuración. Cambio de permiso requiere una migración aparte. |
| Ajustes | `storefront` | Enlace público, abrir/compartir tienda, QR, presentación y colecciones curadas | Catálogo (presentación pública); dejar solo preferencias globales en Configuración | Combina controles de enlace/colecciones y por ello debe dividirse por responsabilidad antes de mover. |
| Ajustes | `contacts` | Contactos WhatsApp visibles en tienda (hasta cinco), etiqueta, número, principal y publicación | Configuración | Actualmente bajo `settings.read/write`; afecta botones de contacto públicos. |
| Ajustes | `data` | Exportación local de catálogo a JSON/CSV, verificación de archivo y preferencia “recordar sesión” | JSON/CSV y validación de catálogo a Catálogo; recordar sesión a Seguridad/Cuenta | No es el mismo respaldo cifrado de la base PostgreSQL. Separar claramente los conceptos. |
| Ajustes | `staff` | Crear colaboradores, cambiar rol/estado y revisar auditoría de personal | Seguridad y usuarios | API de personal exige `staff.manage`; los roles estándar no incluyen esa clave, lo que deja administración de personal en manos de propietario/usuarios autorizados por regla específica. |
| Ajustes / data | `admin-security-management` | Bitácora de seguridad, copias cifradas PostgreSQL en R2 y restauración confirmada | Seguridad y usuarios | El script solo carga para propietario; Worker añade guardas específicas `audit.read` y `backups.manage`. |
| Ajustes | `account` | Cerrar sesión y passkeys del dispositivo | Seguridad y usuarios / Cuenta | Passkeys usa `/api/auth/passkeys`; debe conservarse la separación entre sesión personal y gestión de colaboradores. |
| Transversal | `record-review` | Confirmación del operador antes de guardar un registro | No es módulo; servicio transversal | Se abre como operación inline desde formularios. |
| Transversal | `menu` y `history` | Los mismos nombres de vista se repiten en paneles diferentes; `history` existe para Ventas y Gastos | Conservar claves diferenciadas por módulo o migrarlas a IDs únicos | `admin-operations-navigation.js` resuelve vistas dentro del panel que contiene el evento; no puede usar solamente el nombre para encontrar un destino global. |

### Riesgos de autorización que se deben resolver en la migración (no cambiar en esta fase visual)

1. La interfaz actual solo filtra ocho botones principales. Al migrar a 13, la matriz de navegación debe expresarse por subvista además del módulo, porque Clientes mezcla endpoints `credits.read` y `orders.read`.
2. `customers.read/write` existe en `ADMIN_PERMISSIONS` del control de acceso, pero no aparece en los permisos asignados por los roles del módulo `admin-rbac.mjs`; las rutas de clientes actuales se resuelven como `credits.read/write`. No se debe asumir que basta con mostrar un nuevo botón Clientes.
3. El módulo de compras tiene reglas separadas: proveedores/pagos usan `procurement.read/write`, mientras que la lista de compras y la recepción mantienen rutas con requisitos `inventory.read/write`. Un único botón “Compras” necesita una matriz de acciones más granular.
4. Cuentas bancarias requieren `finance.read/write`; caja y gastos permanecen agrupados bajo `sales.read/write` en las rutas actuales. La reorganización de Finanzas debe conservar esos límites o migrarlos explícitamente con pruebas de permisos por rol.
5. La seguridad del sitio usa dos guardas: `staff.manage` para personal y `audit.read` / `backups.manage` para las rutas de seguridad. No se debe exponer respaldo cifrado a un colaborador solo por otorgarle acceso a Configuración.
6. Las passkeys son de cuenta/sesión y usan `/api/auth/passkeys`, no los endpoints de acceso de personal ni los respaldos PostgreSQL.
## Categorías y subcategorías persistentes

Se implementó en la rama una jerarquía real de dos niveles:
- `catalog_categories.parent_category_id` establece una relación autorreferenciada; las categorías existentes se conservan como categorías principales (NULL).
- La migración `0043_catalog_category_hierarchy.sql` agrega FK, índice, restricción anti-autorreferencia y trigger que rechaza padres inexistentes, sub-subcategorías y convertir una categoría con hijos en subcategoría.
- El dominio Admin valida la misma regla y expone `PATCH /api/admin/categories/:id/parent`; el Worker mantiene la autorización existente `catalog.write`.
- El formulario Admin permite crear subcategorías; la lista permite reasignar o quitar el padre cuando la regla de dos niveles lo permite.
- Los productos conservan su `catalogCategoryId` actual. Sus selectores muestran la ruta `Categoría principal / Subcategoría` sin reasignar inventario ni registros.
- El catálogo público muestra la relación y permite que el filtro de una categoría principal incluya sus subcategorías directas. El PDF aplica el mismo criterio.

La migración está comprometida en el PR, pero **no se ha aplicado a Neon ni a producción**. El PR sigue sin merge y sin despliegue; la migración se aplicará únicamente mediante el proceso autorizado después de revisar y aprobar el PR.

## Estado real tras la primera implementación consolidada — actualización 21 dic 2026

- PR canónico: #446, abierto y sin merge.
- Rama: `fix/admin-sales-stock-expense-errors-mobile-20261221`.
- SHA verificado: `64fd0c1ee8f6d41a41da616323ccb64392326a07`.
- En este SHA finalizaron con conclusión `success`: JB Expert QA (run 6176), suite completa del proyecto (run 578), smoke test de API (run 3281) y pruebas de recorte/encuadre/imágenes/catálogo (run 2869).
- La auditoría independiente de dependencias ejecutó `npm audit --audit-level=high` y reportó **0 vulnerabilidades**.
- JB Expert QA ejecutó 40 reglas estáticas, sin errores de ejecución ni timeouts. El análisis estático cubrió 457 archivos (409 fuentes). La cobertura del escaneo figura completa, pero el estado de evaluación global es parcial por los límites descritos abajo.
- La puntuación ponderada fue 90/80 y el veredicto de esa puerta estática fue PASS. La puntuación absoluta fue 75/80 y **no alcanzó el mínimo**. El informe contiene 724 hallazgos: 118 clasificados como `failure` (la mayoría son heurísticas de severidad informativa) y 606 observaciones. No se debe presentar el PASS ponderado como certificación integral.
- La auditoría del Admin cubrió seis combinaciones de viewport/tema y no falló viewports; registró 14 hallazgos, incluidos seis avisos repetidos de DOM grande (2,509 nodos). La auditoría pública cubrió seis combinaciones y registró 36 avisos: texto pequeño y controles de tarjeta altos. Los viewports aprobados no significan que el informe esté libre de hallazgos.
- La matriz responsive registró 152 checks, 130 registros de viewport, 140 mediciones de vistas operativas y 38 del formulario de producto. La navegación fija registró 56 checks y 182 registros de viewport. La PWA registró 16 checks.
- La auditoría funcional móvil del Admin registró 79 checks sin fallos, pero declara explícitamente autenticación real del propietario y persistencia de ventas en producción como PENDING: sus credenciales, login y escrituras son fixtures locales sintéticos.
- Las pruebas específicas del catálogo/configuración, navegación de producto, visor de imágenes, foco del asesor y flujo comercial público terminaron sin fallos (25, 48, 21, 14 y 67 checks respectivamente). La matriz de plantillas/campañas completó 240/240 casos.
- La comparación de rendimiento contra `main` se hizo en previews locales con datos sintéticos. En Admin, el candidato aumentó DOM en 4.5% y transferencia en 4.2%; el LCP de escritorio fue 116 ms frente a 68 ms en baseline en esa medición. Son resultados de laboratorio, no una prueba de carga ni un SLA de producción.
- La prueba de extremo a extremo contra staging fue **solo GET**: leyó catálogo, detalle y medios desde el Worker/Neon/R2 de staging. No usó credenciales, no inició sesión y no realizó escrituras; la lectura de reseñas exclusiva del candidato utilizó un fixture sintético.
- La migración `0043_catalog_category_hierarchy.sql` sigue en el PR y no se ha aplicado a Neon ni a producción.
- La navegación expone 13 rutas lógicas y nueve paneles físicos. Seguridad y usuarios ya está separado de Configuración; las rutas compartidas restantes y la reasignación de vistas/controladores siguen pendientes.

Este apartado sustituye el estado de sondeo anterior que indicaba que JB Expert QA aún estaba ejecutándose.

## Matriz de certificación por niveles — snapshot `64fd0c1ee8f6d41a41da616323ccb64392326a07`

| Nivel | Estado | Evidencia disponible | Pendiente para certificar |
|---|---|---|---|
| Pantallas y componentes | PASS parcial | Matrices responsive, accesibilidad automatizada, pruebas del formulario, visor, filtros y catálogo. | Resolver/revisar los hallazgos de tipografía, tamaños de controles, DOM y confirmar componentes no cubiertos por escenarios. |
| Submódulos | PASS parcial | Flujos de catálogo, categorías, PDF, imágenes, contactos, navegación, PWA y pedido público con fixtures. | Completar recorridos cruzados y casos límite para cada subvista, sin asumir que un test puntual cubre todo el submódulo. |
| Módulos principales | PARCIAL | Existen 13 rutas lógicas y nueve paneles físicos, con Seguridad y usuarios ya independiente. | Falta separar físicamente los módulos restantes que todavía comparten panel y validar cada área de punta a punta. |
| Autorización y seguridad | PARCIAL | Tests RBAC por roles/permisos, guardas del Worker, pruebas de sesión, origen y seguridad; `npm audit` encontró 0 vulnerabilidades. | Revisar manualmente sinks HTML marcados por heurística, validar rutas y vistas bajo cada rol en navegador y probar con identidad real. |
| Base de datos e integraciones | PARCIAL | Pruebas de dominio/repositorio/SQL y lecturas GET de staging a Worker, Neon y R2. | Aplicar y verificar la migración 0043 mediante proceso autorizado; probar persistencia real y escrituras seguras en entorno de staging controlado. |
| Admin completo | PENDING | Flujos locales aislados y fixtures sintéticos; varios checks automatizados PASS. | Autenticación real del propietario, permisos efectivos y persistencia real de ventas/compras/inventario/finanzas. |
| Ecosistema | PENDING | Pages/Worker/R2/Neon observados en lecturas staging; auditoría npm independiente PASS. | Certificar contratos y operaciones entre todos los motores, servicios y módulos; completar auditorías de dependencias/CVE y localización no ejecutadas por el perfil estático. |

### Límites explícitos del informe estático y de seguridad

- El score ponderado `90/80` aprueba la puerta configurada, pero `absoluteScoring` informa `75/80` y `passed: false`. No se aumentará ni reducirá el umbral para convertirlo artificialmente en PASS.
- El informe marca 46 usos de sinks HTML como revisión manual; varios ejemplos usan `escapeHtml`, por lo que la alerta es heurística y no confirma por sí sola una vulnerabilidad. También detecta dos cadenas de credenciales de prueba y dos URLs HTTP en pruebas de origen negativo; son fixtures/casos de prueba, no credenciales de producción ni tráfico real confirmado.
- El lookup OSV del análisis estático está desactivado. La comprobación de dependencias que sí se ejecutó fue `npm audit --audit-level=high`, con cero vulnerabilidades en esa ejecución.
- La auditoría de idiomas se omitió porque no encontró directorios de localización compatibles. No se considera certificada la cobertura de traducciones por ese resultado.
- El informe de navegador contiene hallazgos aunque todos los viewports figuren aprobados; los resultados no se deben resumir como “cero problemas”.

**Estado global: CI aprobado en el SHA indicado; certificación integral aún PENDING.** No se ha hecho merge, despliegue ni migración a Neon.

## Consolidación de PR anteriores revisada (21 dic 2026)

Se compararon los cambios de los PR relacionados que quedaron cerrados sin merge:

| PR anterior | Contenido útil | Tratamiento en #446 |
|---|---|---|
| #438 — accesibilidad del login | Contraste, campos, teclado y checkbox de recordar sesión | Incorporado y adaptado en la capa Admin y sus pruebas de accesibilidad. Se conserva el contorno neutro de foco; no se recupera el halo dorado en inputs. |
| #440 — dimensiones de filtros | Auditoría de geometría de los cuatro filtros y controles responsivos | Se conserva la medición de geometría y la regresión visual. El CSS de controles grandes se sustituye por el contrato compacto de #446 para no sacrificar densidad ni legibilidad. |
| #442 — auditoría visual del formulario | Medición de dimensiones, tipografía y desbordamiento en los tres pasos del alta de producto | Incorporado en el script de auditoría y pruebas del formulario. Sus cambios de filtros se reconciliaron con el contrato responsive final. |

No se reabren ni se fusionan ramas antiguas. #446 permanece como único PR canónico de esta línea de consolidación.

## Corrección responsive de filtros incluida en el último ajuste

La primera pasada de compactación provocó una colisión con reglas de filtros anteriores. La auditoría de navegador detectó tamaños no consistentes en los puntos de quiebre. Se añadió un contrato final explícito que prevalece sobre las reglas históricas:

- Escritorio y tablet: filtros de ancho suficiente, etiquetas de 14 px y controles de 42 px.
- Móvil de 341–650 px: cuadrícula 2×2 con contenedores de 60 px y selectores de 40 px.
- Móvil de hasta 340 px: contenedores de 58 px y selectores de 39 px.
- Disponibilidad conserva una posición de filtro uniforme, sin expandirse arbitrariamente a una fila completa.

La corrección de filtros fue cubierta por JB Expert QA en el snapshot de código `64fd0c1ee8f6d41a41da616323ccb64392326a07` (run 6176, conclusión success). Los hallazgos de navegador que permanecen abiertos están enumerados en la matriz de certificación anterior.

## Iteración 2 — separación física de Seguridad y usuarios (21 dic 2026)

- Se creó el panel físico `#admin-panel-security`, independiente de `#admin-panel-settings`, y se actualizó `aria-controls` en la ruta principal.
- Se trasladaron sin duplicar IDs ni formularios las vistas `security-menu`, `audit-backups`, `staff` y `account`; incluyen personal/roles, bitácora y respaldos cifrados de PostgreSQL, cierre de sesión y passkeys.
- La preferencia «Recordar sesión» quedó dentro de Cuenta y sesión, dentro de Seguridad.
- La exportación y verificación local JSON/CSV del catálogo permanece en Configuración → Exportación y verificación local; el mensaje UI diferencia esta exportación de una copia cifrada PostgreSQL en R2.
- `admin-route-access.mjs` mantiene la matriz de trece rutas y ahora asigna Seguridad al panel físico `security`. La ruta Configuración conserva su panel y permiso separado. No se modificaron roles ni permisos del Worker, endpoints, API, tablas ni migraciones.
- `admin-operations-navigation.js`, `admin-navigation.js`, `admin-staff-management.js` y `admin-security-management.js` quedaron conectados al módulo físico nuevo. El Service Worker ya precarga el módulo de matriz de permisos.
- Se añadieron/actualizaron pruebas de navegación, operación, RBAC, paneles físicos y acceso por rol para distinguir Configuración de Seguridad.
- Validación del último SHA funcional antes de documentación: suite, Worker dry-run, smoke y JB Expert QA pendientes de resultado final en el SHA vigente. No se presenta el cambio como aprobado hasta que terminen.

**Pendiente:** la separación física de las rutas compartidas restantes y la verificación real de sesión/persistencia en staging. Sin merge, sin despliegue y sin migraciones a Neon.
