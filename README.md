# Perfumería JB

Aplicación privada para administrar el catálogo de mi perfumería. Este repositorio incorpora una adaptación del motor de catálogo NEXORA, tomada del repositorio de motores y ajustada al dominio de Perfumería JB.

## Motores integrados

- **NEXORA Catalog Engine:** lógica de catálogo dinámico y plantilla de perfumería portada a JavaScript ESM. Incluye Perfumes, Body mist, Sets y Decants, validación de campos, relaciones, búsqueda y proyección pública segura. Procedencia y límites en [src/engines/nexora/README.md](src/engines/nexora/README.md).
- **JB Expert QA:** conectado mediante GitHub Actions; ejecuta pruebas locales y auditoría estática de solo lectura.
- **JB Advisor Engine:** puente preparado para recomendaciones de fragancias. Requiere una instancia real de AdvisorCore suministrada por la aplicación; los sets y borradores no se envían como candidatos de perfume.
- **JB Security Guard:** reservado para cuando el proyecto incorpore backend, autenticación, API o carga remota de archivos.
- **JB Malware Engine / JB Threat Lab:** herramientas separadas, no se ejecutan dentro del catálogo de perfumes.

## Transferencia y respaldo de catálogo

El catálogo mantiene exportación JSON versionada como formato principal y CSV como formato tabular complementario. Se conservan identificadores, relaciones, atributos, etiquetas, rutas de imágenes y precios en su moneda original.

Contrato: [schemas/perfumeria-catalog-export.v1.schema.json](schemas/perfumeria-catalog-export.v1.schema.json)

Implementación: [src/migration/catalog-transfer.mjs](src/migration/catalog-transfer.mjs)

## Verificación

Ejecutar todas las pruebas con Node.js:

```bash
node --test tests/*.test.mjs
```

El workflow de JB Expert QA también audita el código fuente y conserva su reporte como artefacto de ejecución.

## Adaptaciones Admin y Site

- NEXORA Admin Engine: `src/engines/admin-engine.mjs`, con operaciones de catálogo, categorías, validación de atributos y precios multi-moneda mediante un repositorio anfitrión.
- NEXORA Site Engine: `src/engines/site-engine.mjs`, con catálogo público, búsqueda, filtros, paginación, fichas, precios y contactos.
- Punto de entrada: `src/engines/index.mjs`.
- Pruebas: `tests/admin-engine.test.mjs` y `tests/site-engine.test.mjs`.

Las adaptaciones no implementan por sí solas almacenamiento, autenticación, autorización ni la interfaz final; esos componentes corresponden a la aplicación anfitriona.
