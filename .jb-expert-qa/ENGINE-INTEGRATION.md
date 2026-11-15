# Integración de motores — Perfumería JB

## Alcance

Perfumería JB es una aplicación privada de catálogo de perfumes. Se reutiliza código de motores NEXORA en JavaScript/ESM dentro de este repositorio; no se está creando un producto NEXORA independiente ni una solución multiempresa.

## Procedencia NEXORA

- Repositorio fuente: `JASBH121101/JB-Expert-QA`.
- Rama: `NEXORA-Core`; commit: `d5f4cf9f66255fd268c84478552d22655fc64ebd`.
- Se revisaron las responsabilidades especializadas de NEXORA-Admin y NEXORA-Site-Engine; son módulos de la aplicación Laravel compartida en el origen.
- Perfumería JB mantiene JavaScript ESM. No se importaron Laravel/PHP, Composer, instalador ni demo multi-rubro.

## Motores adaptados

- **Catalog:** Perfumes, Body mist, Sets y Decants; validación, campos tipados, relación de decants, búsqueda y proyección pública.
- **Admin:** altas, ediciones y bajas de productos; categorías; borrador/publicado; campos dinámicos y precios multi-moneda.
- **Site:** catálogo público, categorías activas, búsqueda, filtros, paginación, fichas y contactos públicos.
- **Advisor:** puente por inyección de dependencia; aún requiere instancia real de AdvisorCore.

## Backend y persistencia preparados

- Worker HTTP: `src/worker/index.mjs`.
- Capa de aplicación: `src/application/catalog-application.mjs`.
- Adaptador Cloudflare D1: `src/platform/d1-catalog-repository.mjs`.
- Autenticación de propietario: `src/platform/admin-auth.mjs`.
- Migración: `migrations/0001_initial_schema.sql`.
- Guía: `docs/BACKEND-D1.md`.

Admin y Site consumen el mismo repositorio. Los cambios en productos y sus precios usan `D1Database.batch()` para mantener la escritura agrupada; los valores externos se transmiten mediante prepared statements con parámetros. Los precios se guardan en unidades menores enteras según `currencies.minor_unit` (dos decimales para USD y NIO), no como `REAL`. La API pública solo proyecta productos publicados y atributos permitidos.

La autenticación crea un único propietario mediante bootstrap protegido por secreto. El acceso posterior utiliza una clave privada aleatoria de al menos 32 caracteres en el secreto Worker `ADMIN_ACCESS_KEY`, comparada en tiempo constante; la clave no se almacena en D1 ni se expone al navegador. Las sesiones guardan solo el hash del token y usan cookie HttpOnly/Secure/SameSite. No hay registro público ni contraseña por defecto.

**Límite operativo:** el código espera un binding `DB` y los secretos `BOOTSTRAP_TOKEN` y `ADMIN_ACCESS_KEY`, pero no se creó una base remota, no se configuraron bindings/secrets y no se ejecutó una migración en Cloudflare. La conexión real debe probarse contra una D1 de desarrollo separada antes de producción.

## Seguridad, costos y cambios

- No se usan PHP ni Laravel en Perfumería JB.
- No se han creado recursos Cloudflare, no se aplicó D1 remoto ni se hizo despliegue.
- No se activó un plan pago ni proveedor externo.
- Los repositorios de motores permanecen como fuente de solo lectura.
- `main` no se modifica; el trabajo sigue en `integration/perfumeria-jb-qa-engines`.

## Imágenes

El esquema conserva rutas relativas. No se ha conectado R2 ni la carga de imágenes. Se añadirá después de validar la base y el contrato de archivos.

## Interfaz

La tienda y el panel HTML/CSS/JS todavía no están construidos. Los endpoints están preparados para que ambas interfaces consuman el mismo catálogo.

## Transferencia

JSON es el respaldo integral versionado y CSV el formato tabular complementario. Ambos conservan los precios por moneda, atributos y relaciones.

## Verificación

```bash
npm test
```
