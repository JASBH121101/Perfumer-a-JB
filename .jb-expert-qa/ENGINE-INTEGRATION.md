# Integración de motores — Perfumería JB

## Objetivo

Perfumería JB es una aplicación personal e independiente. Los motores se consumen como herramientas de desarrollo o mediante adaptadores; no se mezclan sus repositorios ni se copian sus fuentes al código de la perfumería.

## Motores

### 1. JB Expert QA — integración activa

- Repositorio: https://github.com/JASBH121101/JB-Expert-QA
- Revisión fijada: \`151f37d2fd786ac9692eae48e8c64c4ad900620e\`
- El workflow descarga esa revisión pública y ejecuta la auditoría estática de solo lectura.
- Antes de la auditoría ejecuta las pruebas locales de contratos de migración y puente Advisor.
- La política específica del proyecto está en \`jb-expert-qa.config.json\`.
- Cuando exista una URL pública, se podrá solicitar manualmente la auditoría visual, responsive y de accesibilidad. No se ejecuta contra una URL no indicada.

No se copian ni modifican archivos del repositorio de JB Expert QA. No se usan tokens, IA externa, bases de datos remotas, Cloudflare, Neon ni servicios de pago.

### 2. JB Advisor Engine — puente preparado

- Motor: paquete \`@jb/advisor-engine\`, dentro del repositorio público de motores.
- Dominio utilizado: \`fragrance\`.
- Adaptador del proyecto: \`src/engines/advisor-bridge.mjs\`.
- El adaptador transforma los productos del catálogo al contrato público del motor y llama a \`advisor.advise()\` mediante inyección de dependencia.
- El motor requiere entre 2 y 4 candidatos activos por solicitud.
- Solo se remiten atributos registrados. No se inventan notas, concentración, duración, proyección ni rendimiento.
- Los precios USD y NIO se conservan en sus campos respectivos. Otras monedas siguen como precio original del catálogo y no se convierten.

**Límite actual:** el paquete Advisor Engine está en desarrollo y no está publicado en npm. Este repositorio contiene el puente y sus pruebas, no una copia del motor ni una carga remota del motor en tiempo de ejecución. La aplicación deberá proporcionar una instancia real de \`AdvisorCore\` cuando exista una distribución estable/integrable.

### 3. JB Security Guard — reservado

No se instala como middleware en el frontend. Su incorporación se evaluará si Perfumería JB incorpora backend, endpoints, autenticación, sesiones o carga de archivos remota. Mientras tanto, JB Expert QA realiza revisión estática de seguridad en el código.

### 4. JB Malware Engine y JB Threat Lab — fuera del runtime

El motor de malware es una herramienta de análisis de archivos y Threat Lab es un laboratorio controlado. No deben desplegarse dentro de la aplicación de perfumería ni recibir archivos del catálogo como parte de su operación normal.

## Contrato de catálogo y migración a NEXORA

El contrato se mantiene independiente de cualquier base de datos concreta.

### JSON — formato principal

- Formato: \`com.jb.perfumeria.catalog-export\`
- Versión inicial: \`schemaVersion: 1\`
- Incluye productos, categorías, marcas, configuración, atributos, etiquetas, referencias de imágenes y precios con su código de moneda original.
- Conserva IDs para que el importador de NEXORA pueda reconstruir las relaciones.
- La definición formal está en \`schemas/perfumeria-catalog-export.v1.schema.json\`.

### CSV — formato tabular complementario

- Incluye los campos habituales del producto, precio y moneda, notas/familias, etiquetas y rutas de imágenes.
- Los atributos de lista se codifican como arreglos JSON dentro de la celda para evitar ambigüedad por comas o punto y coma.
- CSV no transporta categorías, marcas ni ajustes globales como colecciones completas; usar JSON para la migración integral.
- Las imágenes no se incrustan: se conservan sus rutas relativas. El traslado de los archivos físicos se realizará como una operación de medios separada.

### Reglas de integridad

- Los IDs de producto, marca y categoría deben ser estables y únicos dentro de cada colección.
- Las referencias a marcas/categorías se validan cuando la colección correspondiente viene incluida.
- Los decants requieren \`parentFragranceId\` y un volumen positivo en mL.
- Los precios no se convierten automáticamente entre USD, NIO ni otras monedas.
- Los campos desconocidos/atributos adicionales se conservan en JSON para facilitar una importación futura sin pérdida de extensión.

## Costos, permisos y límites

- Todo el trabajo se mantiene en \`integration/perfumeria-jb-qa-engines\`.
- \`main\` no se modifica ni se integra automáticamente.
- Los repositorios de los motores son solo dependencias de lectura.
- No se habilitan servicios de pago, proveedores externos de IA ni credenciales.
- Las auditorías de navegador y cualquier prueba contra un sitio público requieren activación deliberada.

## Ejecución local

\`\`\`bash
node --test tests/*.test.mjs
\`\`\`

El workflow de GitHub Actions realiza estas pruebas antes del análisis estático. Los reportes se guardan como artefactos con retención de 7 días.