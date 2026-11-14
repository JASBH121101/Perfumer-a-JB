# Perfumería JB

Sistema personal para administrar el catálogo de mi perfumería. El proyecto se mantiene independiente de NEXORA y no requiere PHP, Laravel, servicios de IA ni servicios de pago para sus contratos de datos.

## Estado de la integración

- **JB Expert QA:** conectado al repositorio mediante GitHub Actions. Ejecuta pruebas locales de contrato y auditoría estática de solo lectura.
- **JB Advisor Engine:** puente de integración disponible para perfumes. La aplicación anfitriona deberá proporcionar una instancia real de \`AdvisorCore\`; el código del motor no se copia ni se modifica aquí.
- **JB Security Guard:** reservado para el momento en que se añadan backend, autenticación, API o carga remota de archivos.
- **JB Malware Engine / JB Threat Lab:** no se incorporan al catálogo web personal. Son herramientas separadas y no se ejecutan como parte de la tienda.

## Migración futura a NEXORA

El catálogo dispone de exportación JSON versionada (formato principal) y CSV (formato tabular). Se conservan IDs estables, relaciones, atributos, imágenes por ruta y precios en su moneda original. No existe conexión directa entre las bases de datos ni dependencia de NEXORA.

Contrato JSON: [schemas/perfumeria-catalog-export.v1.schema.json](schemas/perfumeria-catalog-export.v1.schema.json)

Implementación: [src/migration/catalog-transfer.mjs](src/migration/catalog-transfer.mjs)

## Verificación

Las pruebas de transferencia y del puente Advisor usan el test runner integrado de Node.js:

\`\`\`bash
node --test tests/*.test.mjs
\`\`\`

El workflow de JB Expert QA también audita el código fuente y conserva el reporte como artefacto de la ejecución.