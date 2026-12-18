# Checkpoint — formularios unificados MAISON JB (18-12-2026)

## Objetivo
Mejorar la experiencia móvil y de escritorio de todos los formularios del Admin, priorizando facilidad de captura, claridad visual, validaciones coherentes y persistencia correcta.

## Decisiones confirmadas
- Todos los campos de texto comienzan vacíos. No se usan ejemplos dentro de inputs o textareas; la orientación se coloca fuera del campo.
- La búsqueda de JB Fragrance no hereda el nombre ni la marca del producto y comienza vacía.
- El selector de frasco claro/oscuro se elimina: no es un dato comercial necesario ni debe condicionar el registro o la fotografía.
- Los perfiles aromáticos deben coincidir exactamente con el contrato de la plantilla de Perfumes.
- JB Fragrance debe presentar etiquetas, notas y estados en español; los valores sin información válida no se aplican ni se muestran como campos rellenados.
- La interfaz conserva la identidad Dark Luxury de MAISON JB: carbón, borgoña y dorado plano.

## Implementación inicial en PR #428
- Eliminado `bottleModel` del formulario, del payload y del resumen de confirmación.
- Eliminados placeholders de `public/admin/index.html`, `admin-v2.js` y formularios dinámicos de operaciones, pedidos públicos, seguridad y fecha.
- Campos de búsqueda JBAE renderizados vacíos incluso al editar un producto.
- El acorde externo `Gourmand` se normaliza a la opción de plantilla `Dulce`; se retira `Gourmand` como valor independiente del selector para evitar el rechazo del backend.
- Se agregan traducciones de notas frecuentes (lavanda, pimienta rosa, cacao, nuez moscada, vainilla, canela, etc.) y se filtran marcadores de ausencia como `Not available`, `Unknown` y `No data`.
- El resumen de investigación JBAE se simplifica: se mantienen estado general y fuentes consultables, pero se ocultan listados técnicos de alternativas, vigencia y mensajes crudos del proveedor.
- El selector aromático tiene un check visible, contraste reforzado y menor altura.
- Se compactan los grids y controles de los formularios Admin mediante reglas compartidas.
- Se eliminó el valor precargado del país del proveedor y del nombre del dispositivo Passkey para respetar la regla de campos vacíos.

## Formularios auditados en el HTML Admin
35 formularios identificados, incluyendo:
- Clientes, ventas, pagos, gastos y abonos.
- Productos, categorías, proveedores, compras, recepción y pagos de compra.
- Sucursales, bodegas y transferencias.
- Cuentas bancarias, movimientos y caja.
- Zonas y operadores de entrega, conciliación, postventa, personal y seguridad.

## Pendiente antes de cerrar
1. Ejecutar la suite completa de pruebas Node y dry-run del Worker en CI.
2. Auditoría visual real en Android y escritorio de cada flujo.
3. Validar creación, edición, cancelación y conservación de datos ante errores.
4. Confirmar que ventas, pagos, entradas de inventario y gastos conservan exactamente sus contratos y reglas contables.
5. Completar la revisión de formularios que generan componentes dinámicamente y ajustar los controles compactos donde sea necesario.
6. No desplegar ni fusionar hasta que las pruebas estén verdes y el usuario autorice el siguiente paso.

## Estado de Git
- Rama: `feat/maison-jb-unified-admin-forms-20261218`.
- PR: [#428](https://github.com/JASBH121101/Perfumer-a-JB/pull/428).
- La PR se mantiene en borrador y apilada sobre la PR #426.
- Sin cambios en `main`, Cloudflare Pages, Worker, Neon o R2.
- No se realizaron escrituras de ventas, pagos ni inventario.
