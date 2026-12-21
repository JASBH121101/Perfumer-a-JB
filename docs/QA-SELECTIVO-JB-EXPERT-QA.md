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

La clasificación no reemplaza las pruebas específicas. Si un cambio afecta una dependencia compartida o no puede clasificarse con certeza, se amplía a QA completo. Los cambios a los workflows que definen los gates QA (`jb-expert-qa.yml` y `project-tests.yml`) o al selector/orquestador de alcance conservan el gate integral. Los workflows auxiliares de un dominio (por ejemplo, el bundle Worker) pueden mantener su perfil selectivo cuando su contrato y su matriz de impacto están explícitos.


## Actualización del motor — 2026-12-20

### Fuente certificada fijada por SHA

- Repositorio: `JASBH121101/JB-Expert-QA`.
- Fuente fijada: `415b67b0056fa641f93c47adb970f4927100f81c`.
- Release del monorepo: `0.8.1`.
- Compatibilidad del paquete autónomo usado por este workflow: `@jb/expert-qa@0.4.0`. Esta versión corresponde a `packages/expert-qa/package.json`; no debe confundirse con la versión del monorepo.
- El workflow verifica tanto el SHA exacto descargado como la versión declarada del monorepo antes de construir e instalar el paquete local. También verifica la versión del paquete instalado y sus exportaciones ESM/CLI.

La fuente nueva está 197 commits por delante de la referencia anterior y contiene el planificador de certificación incremental, mapa de impacto versionado, ledger de evidencias con validación de fingerprints, fallback conservador a perfil completo y controles de integridad visual. La CI del SHA fijado registró SUCCESS en Core validation, Security QA, Regression QA, Integration Certification, Engine Certification, package distribution, internacionalización y laboratorios de seguridad/contención.

### Política operativa

1. Los cambios de bajo riesgo y correctamente clasificados ejecutan únicamente sus pruebas de contrato y auditorías relacionadas.
2. Los cambios en autenticación, RBAC, sesiones, Worker/API, migraciones, dependencias, workflows que definen los gates QA, selector/orquestador de alcance o rutas sin clasificación requieren QA integral.
3. Un error al detectar el diff o una ruta sin mapa nunca se interpreta como “sin impacto”; debe cerrar el gate o activar el fallback integral.
4. La evidencia reutilizada debe coincidir con el fingerprint del código, configuración, perfil y herramientas. Evidencia antigua o incompleta no cuenta como PASS.
5. Las auditorías contra producción son exclusivamente de lectura. Las pruebas de backend usan datos sintéticos/locales; no se ejecutan migraciones ni escrituras de prueba en Neon, R2, Workers o Pages de producción.
6. La revisión visual con IA no es requisito para que pase el QA determinista. Si se incorpora en el futuro, será opcional, con credenciales explícitas, únicamente sobre capturas públicas y nunca sobre Admin, clientes, secretos o datos privados.
7. Un PASS de alcance selectivo es una certificación parcial del área afectada. Solo se declarará certificación integral cuando todas las capas obligatorias hayan corrido y pasado sobre el mismo HEAD.

### Condiciones de aceptación para la actualización

- [x] La descarga confirma el SHA fijado y la versión del monorepo.
- [ ] El paquete standalone se construye e instala sin alterar la versión declarada de su manifiesto.
- [ ] Las pruebas de contrato/migración pasan.
- [ ] El Worker se valida mediante dry-run, sin desplegar.
- [ ] JB Expert QA completa el perfil integral activado por el cambio del workflow.
- [ ] La evidencia identifica HEAD, suites ejecutadas, suites omitidas justificadamente y resultado final.
- [ ] No se fusiona ni despliega automáticamente como consecuencia de esta actualización.
