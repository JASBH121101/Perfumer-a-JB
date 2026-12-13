# Política de QA selectivo — JB Expert QA

## Objetivo

Evitar auditorías funcionales repetidas de módulos que no fueron afectados por un cambio, sin debilitar las comprobaciones de regresión relacionadas ni los controles de alto riesgo.

## Selección automática por archivos modificados

El workflow ejecuta el selector de alcance sobre la diferencia entre el commit base y el commit evaluado. El selector produce salidas que gobiernan pruebas unitarias, auditorías de navegador, medición de rendimiento, PDF y bundle Worker.

| Cambio identificado | Comprobación activada |
|---|---|
| Recorte, eliminación de fondo y framing de fotografías de producto | Tests de imágenes + responsive/accesibilidad del catálogo + comparación de rendimiento |
| Catálogo público, tarjetas, filtros, navegación y estilos del storefront | Tests de catálogo + responsive/accesibilidad del catálogo + navegación, variantes y flujo comercial correspondiente |
| Admin, formularios, navegación, sesión o PWA | Tests Admin + auditorías responsive y funcionales de Admin |
| Inventario, ventas, finanzas y autenticación | Suite de tests de la categoría detectada; los módulos sin auditoría de navegador dedicada no activan otras áreas |
| PDF de catálogo | Tests PDF y auditoría visual A4 |
| Tests aislados modificados | Solo esos tests, sin abrir Chromium ni auditar formularios no relacionados |

## Cuándo se ejecuta la auditoría completa

El selector falla de forma conservadora a QA completo cuando cambian workflows, scripts de automatización, dependencias, código compartido en `src/`, migraciones, esquemas, configuración del Worker o rutas no reconocidas. La ejecución manual también puede solicitar QA completo. Un error al calcular la diferencia entre commits activa igualmente QA completo.

## Ejemplo: refinamiento de bordes de imágenes

Un cambio limitado al algoritmo de imágenes, sus pruebas y el cache key relacionado activa las pruebas de recorte y la comprobación visual del catálogo. No ejecuta la auditoría funcional móvil del Admin, formularios, navegación fija, exportaciones, pagos, inventario ni sesiones.

## Seguridad de regresión

La clasificación no reemplaza las pruebas específicas. Si un cambio afecta una dependencia compartida o no puede clasificarse con certeza, se amplía a QA completo. Los cambios de arquitectura y del propio workflow siempre conservan el gate completo.
