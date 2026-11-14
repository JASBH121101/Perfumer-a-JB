# Perfumería JB

Aplicación privada para administrar el catálogo de mi perfumería. Este repositorio incorpora adaptaciones JavaScript/ESM de los motores útiles de NEXORA y los motores JB, orientadas exclusivamente a Perfumería JB.

## Motores incorporados

- **NEXORA Catalog Engine:** plantilla dinámica de Perfumes, Body mist, Sets y Decants, validación, atributos tipados, relaciones y proyección pública segura. Procedencia en [src/engines/nexora/README.md](src/engines/nexora/README.md).
- **NEXORA Admin Engine:** operaciones de producto y categoría, estados borrador/publicado, validación de campos dinámicos, precios multi-moneda y configuración de fotografías. Usa un adaptador de repositorio.
- **NEXORA Site Engine:** catálogo público, categorías activas, búsqueda, filtros, paginación, fichas públicas, contactos y precios por moneda.
- **JB Expert QA:** workflow automatizado de pruebas y auditoría estática.
- **JB Advisor bridge:** adaptador preparado; requiere una instancia real de AdvisorCore.
- **JB Security Guard:** reservado para el backend y futuros controles adicionales.
- **JB Malware Engine / JB Threat Lab:** herramientas independientes, fuera del runtime del catálogo.

## Backend y persistencia

Se añadió una API JavaScript para Cloudflare Workers, una capa de aplicación compartida y un adaptador para Cloudflare D1:

- API: [src/worker/index.mjs](src/worker/index.mjs)
- Repositorio D1: [src/platform/d1-catalog-repository.mjs](src/platform/d1-catalog-repository.mjs)
- Autenticación por clave privada: [src/platform/admin-auth.mjs](src/platform/admin-auth.mjs)
- Integración Admin/Site: [src/application/catalog-application.mjs](src/application/catalog-application.mjs)
- Esquema inicial: [migrations/0001_initial_schema.sql](migrations/0001_initial_schema.sql)
- Guía operativa: [docs/BACKEND-D1.md](docs/BACKEND-D1.md)

**La base remota aún no se ha creado ni configurado.** No se aplicó ninguna migración a Cloudflare ni se activó un plan de pago. El Worker requiere un binding D1 `DB` y los secretos `BOOTSTRAP_TOKEN` (solo alta inicial) y `ADMIN_ACCESS_KEY` (acceso del propietario), que nunca se almacenan en Git ni se exponen al navegador.

## Transferencia y respaldo de catálogo

JSON es el respaldo integral versionado y CSV el formato tabular complementario. Ambos conservan precios por moneda, atributos y relaciones. En D1, USD y NIO se guardan como importes de centavos enteros para evitar imprecisiones del tipo `REAL`.

Contrato: [schemas/perfumeria-catalog-export.v1.schema.json](schemas/perfumeria-catalog-export.v1.schema.json)

Implementación: [src/migration/catalog-transfer.mjs](src/migration/catalog-transfer.mjs)

## Interfaz

Primera versión HTML/CSS/JS creada en `public/`:

- Tienda pública: `public/index.html` con búsqueda, filtro por categoría, paginación y ficha de producto.
- Panel privado: `public/admin/index.html` con acceso del propietario, resumen, alta/edición/eliminación de productos y gestión de categorías.
- Estilos responsive compartidos: `public/assets/styles.css`.
- Clientes API: `public/assets/store.js` y `public/assets/admin.js`.

La interfaz consume la API del Worker en el mismo origen. Aún no está publicada ni conectada a una D1 real; tampoco hay carga de imágenes. La vista utiliza una composición visual provisional para los productos hasta integrar almacenamiento de imágenes.

## Verificación

```bash
npm test
```
