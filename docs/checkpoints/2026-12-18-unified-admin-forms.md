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

## Seguimiento de auditoría — 18-12-2026

- El primer ciclo de CI encontró expectativas antiguas en pruebas de versiones de assets, textos del resumen JBAE y ayudas de notas olfativas. Se actualizaron para validar el contrato vigente, no el texto/versionado anterior.
- Se eliminó el último placeholder dinámico detectado en la recepción de transferencias (admin-locations.js). La orientación ahora aparece fuera del cuadro de texto.
- Se limpiaron expresiones residuales en los controles dinámicos de liquidación de casos comerciales (admin-commerce-operations.js) que quedaron después de retirar placeholders.
- Se ajustaron las pruebas de JB Fragrance al resumen español actual y se conservaron las comprobaciones de selección explícita y de no sobrescritura de campos ya completados.
- Los workflows de suite completa y JB Expert QA agregaron como destino permitido la rama base de esta PR apilada: fix/maison-jb-carousel-admin-visual-20261217. La configuración anterior solo contemplaba main y otros destinos, por lo que no disparaba esos workflows para esta PR.
- En el commit de aplicación bbb6e39, las pruebas de fotografías/catálogo y el smoke test de API terminaron en SUCCESS. Después se modificaron únicamente los filtros de workflows; todavía no se observa una ejecución de la suite completa ni de JB Expert QA sobre el HEAD final 19ac963.
- No se ejecutó el Worker dry-run, no se hicieron pruebas visuales reales Android/escritorio y no se certifican todavía los contratos transaccionales de ventas, pagos, compras, entradas y gastos.

## Estado de certificación

**PENDING** — Los cambios de código y las correcciones de pruebas están en la rama aislada, pero la PR sigue en borrador. La certificación completa requiere una ejecución válida de npm test, el Worker dry-run y la auditoría funcional/visual. No fusionar ni desplegar mientras esos puntos sigan pendientes.
