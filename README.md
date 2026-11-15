# Perfumería JB

Aplicación privada para administrar el catálogo de Perfumería JB. Integra adaptaciones de los motores NEXORA y JB orientadas al catálogo de perfumes.

## Motores incorporados

- **NEXORA Catalog Engine:** plantillas de Perfumes, Body mist, Sets y Decants, atributos tipados y validación.
- **NEXORA Admin Engine:** administración de productos y categorías, estados de publicación, campos dinámicos y precios multi-moneda.
- **NEXORA Site Engine:** catálogo público, búsqueda, filtros, paginación y fichas de producto.
- **JB Expert QA:** pruebas automatizadas y auditoría estática.
- **JB Advisor bridge:** adaptador preparado para una instancia de AdvisorCore.
- **JB Security Guard:** reservado para controles adicionales del backend.
- **JB Malware Engine / JB Threat Lab:** herramientas independientes, fuera del runtime del catálogo.

## Backend

- Worker/API: `src/worker/index.mjs`
- Neon PostgreSQL adapter: `src/platform/neon-database.mjs`
- Repositorio PostgreSQL: `src/platform/postgres-catalog-repository.mjs`
- Autenticación por usuario y contraseña: `src/platform/admin-auth.mjs`
- Esquema inicial: `migrations/0001_initial_schema.sql`
- Arquitectura y configuración: [docs/BACKEND-NEON-R2.md](docs/BACKEND-NEON-R2.md)

Neon almacena usuarios, sesiones, productos, precios y configuración. Cloudflare R2 almacena las fotografías de productos. El bucket permanece privado y el Worker sirve las imágenes mediante rutas controladas.

El acceso de propietario usa usuario `JaredBH` y una contraseña elegida en el primer ingreso. No existe flujo de token de bootstrap ni clave privada de acceso que copiar. El Worker de staging usa el rol PostgreSQL `perfumeria_jb_worker`, limitado a lectura/escritura de datos del catálogo y sin privilegios de administración.

## Entorno protegido de pruebas

El Worker de integración `perfumeria-jb-stage` ya existe y usa `https://perfumeria-jb-stage.jaredblancoh19.workers.dev`. Ese hostname está protegido por Cloudflare Access: exige autenticación con Cloudflare, el correo de propietario autorizado y membresía de la cuenta. La sesión de Access dura una hora. Los Version/Preview URLs alternativos permanecen deshabilitados. El Worker tiene enlazado el bucket R2 y el secreto `DATABASE_URL`, que usa el rol PostgreSQL de runtime limitado. Hasta completar el primer build desde la rama de integración, responde con HTTP 503 deliberadamente; la aplicación aún no está publicada.

## Transferencia y respaldo

JSON es el respaldo integral versionado y CSV el formato tabular complementario. Ambos conservan precios por moneda, atributos y relaciones.

Contrato: [schemas/perfumeria-catalog-export.v1.schema.json](schemas/perfumeria-catalog-export.v1.schema.json)

Implementación: [src/migration/catalog-transfer.mjs](src/migration/catalog-transfer.mjs)

## Interfaz

- Tienda pública: `public/index.html`.
- Panel privado: `public/admin/index.html`.
- Estilos responsive: `public/assets/styles.css`.
- Clientes API: `public/assets/store.js` y `public/assets/admin.js`.

La pantalla administrativa permite registrar productos, precios, categorías y fotografías. Las imágenes se suben a R2 y el catálogo conserva sus rutas.

## Ejecución local

Requiere Node.js 24+, una base Neon de desarrollo con la migración inicial aplicada y un bucket R2 de desarrollo enlazado mediante `wrangler.toml`.

```bash
npm install
npm run dev
```

Configurar `DATABASE_URL` localmente en `.dev.vars`. Ese archivo está excluido de Git.

## Verificación

```bash
npm test
```

El workflow JB Expert QA instala las dependencias, ejecuta las pruebas del proyecto y genera su reporte de auditoría. Wrangler está fijado en `4.162.0` para builds reproducibles. El workflow GitHub Pages publica solo una vista previa estática; para API, login y fotos se necesita completar la conexión de Workers Builds descrita en [docs/BACKEND-NEON-R2.md](docs/BACKEND-NEON-R2.md).
