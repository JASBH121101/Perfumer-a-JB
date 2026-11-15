# Perfumería JB

Aplicación de catálogo y administración para Perfumería JB. La rama `main` es la línea principal del proyecto y Neon mantiene su rama principal `main`.

## Arquitectura de pruebas y publicación

- **GitHub Pages:** sirve la interfaz estática desde `public/` para revisar diseño, responsive y navegación.
- **API independiente:** `src/worker/index.mjs`, con configuración `wrangler.api.toml`. Es el backend que conecta Neon y R2 cuando se active.
- **Neon PostgreSQL:** proyecto `perfumeria-jb`, base `perfumeria_jb`, rama principal `main`.
- **Cloudflare R2:** bucket privado `perfumeria-jb-assets`, binding `PHOTOS`.
- **Cloudflare Pages:** publicación conjunta definitiva, diferida hasta completar las pruebas en GitHub.

GitHub Pages solo sirve archivos estáticos; no ejecuta la API ni puede conectarse directamente a PostgreSQL o al bucket privado. La vista de GitHub Pages mantiene deshabilitados login y alta mientras `apiBaseUrl` esté vacío, para evitar que ingreses tu contraseña en una pantalla sin backend.

El workflow `github-pages.yml` publica únicamente `public/`. JB Expert QA valida el código por separado. Ninguno despliega el API Worker ni Cloudflare Pages.

## Funciones

- Catálogo público con categorías, búsqueda, filtros, paginación y fichas.
- Panel privado de propietario con alta inicial, inicio/cierre de sesión y bloqueo temporal.
- Administración de productos y categorías, borradores y publicaciones.
- Plantillas de Perfumes, Body mist, Sets y Decants.
- Atributos tipados, etiquetas y fotografías múltiples.
- Precios por producto en USD o NIO, conservando cada moneda sin conversión automática.
- Respaldo JSON del catálogo y exportación CSV de productos.
- Hasta cinco contactos de WhatsApp, con un contacto principal y control de visibilidad pública.
- Imágenes reales de producto servidas desde R2 en tarjetas y fichas públicas.

## Autenticación

La primera visita al panel permite el alta inicial cuando la API está conectada y confirma que no existe propietario. El usuario sugerido es `JaredBH`; se eligen el nombre y una contraseña de 12 a 128 caracteres.

Las contraseñas se almacenan como PBKDF2-SHA-256 con salt individual. Las sesiones opacas se guardan en Neon como hash. Desde GitHub Pages el frontend envía el token de sesión como Bearer token por HTTPS y lo conserva en `sessionStorage`. El backend restringe los orígenes autorizados. La conexión a la base nunca va al navegador.

## Neon y migración

La migración inicial `migrations/0001_initial_schema.sql` ya está aplicada en Neon `main`. Incluye las diez tablas del alcance actual.

**No vuelvas a ejecutar la migración 0001.** USD y NIO están habilitados. Todavía no hay propietario ni productos registrados.

## R2

Los bytes de las fotografías se almacenan en el bucket privado R2. Neon conserva las rutas y los metadatos. Las subidas pasan por la API autenticada; las imágenes se sirven mediante `GET /media/:key`.

Formatos JPEG, PNG, WebP y AVIF; máximo 5 MB por imagen y seis fotos por producto. No se habilita acceso público directo al bucket ni se requiere token S3 para el binding `PHOTOS`.

## GitHub Pages

El sitio se publica desde `public/`. La configuración del endpoint vive en `public/assets/runtime-config.js`. Su propiedad `apiBaseUrl` está vacía mientras el API Worker no se haya activado. Una vez disponible, se configurará con la URL HTTPS terminada en `/api/`.

Con `apiBaseUrl` vacío, el panel deshabilita los campos de acceso y explica que el backend está pendiente. **No ingresés tu contraseña en la vista previa todavía.**

## Alcance del producto

Perfumería JB se mantiene como tienda pública y administrador de catálogo. No incorpora compras, ventas, contabilidad, nómina ni módulos ERP. El sistema ERP Perfums permanece como proyecto independiente para una futura etapa.

## Backend local

Node.js 24+:

```bash
npm install
```

Crear un archivo local `.dev.vars` (ignorado por Git) con la conexión del rol de runtime Neon:

```ini
DATABASE_URL=postgresql://...
```

Para Pages Functions localmente: `npm run dev`.

Para API Worker independiente: `npm run dev:api`.

El API Worker usa `wrangler.api.toml`, binding R2 `PHOTOS` y variable de entorno servidor `DATABASE_URL`. La conexión Neon no se escribe en HTML, JavaScript de navegador ni GitHub. El API Worker de staging `perfumeria-jb-stage` ya está desplegado; GitHub Pages apunta a él para las pruebas. La verificación final de `/api/health` y del flujo de acceso debe realizarse desde el navegador antes de habilitar la operación real del catálogo.

## Verificación

```bash
npm test
```

JB Expert QA ejecuta pruebas automatizadas y auditoría estática. GitHub Pages publica solo frontend. Cloudflare Pages queda para la publicación definitiva.
