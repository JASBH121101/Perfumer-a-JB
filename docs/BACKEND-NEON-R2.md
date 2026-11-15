# Backend de Perfumería JB — Neon PostgreSQL + R2 + Cloudflare Pages

## Arquitectura principal

La aplicación se desarrolla en la rama GitHub `main`. El backend se ejecutará mediante Cloudflare Pages Functions y el contenido estático saldrá de `public/`.

- `functions/[[path]].js`: adapta las solicitudes Pages al Worker handler de la aplicación y delega los archivos estáticos a `context.next()`.
- `src/worker/index.mjs`: API HTTP, autenticación y entrega controlada de fotografías.
- `src/platform/neon-database.mjs`: adaptador PostgreSQL para Neon.
- `src/platform/postgres-catalog-repository.mjs`: persistencia del catálogo.
- `src/platform/admin-auth.mjs`: hash PBKDF2-SHA-256 y sesiones protegidas.
- `migrations/0001_initial_schema.sql`: esquema inicial completo para el alcance actual.
- `wrangler.toml`: directorio Pages y binding R2.

No se reutilizan bases ni buckets de ERP Perfume, JB Collections o NEXORA.

## Neon PostgreSQL

- Proyecto: `perfumeria-jb`.
- Base de datos: `perfumeria_jb`.
- Rama primaria y predeterminada: `main`.
- Rol de runtime: `perfumeria_jb_worker`, separado del rol propietario.
- Variable de conexión del backend: `DATABASE_URL`.

La migración `0001_initial_schema.sql` ya está aplicada en esta rama principal. Crea las tablas de propietario, sesiones, intentos de acceso, categorías, monedas, configuración, campos, productos, precios y contactos. La base está preparada para iniciar las pruebas del catálogo.

**No ejecutar nuevamente la migración 0001 en esta base.** Mantener el esquema del alcance actual durante las pruebas para evitar migraciones posteriores innecesarias. Si en el futuro se agregan módulos ajenos al catálogo, sus requisitos se deben definir antes de modificar el esquema.

Las monedas habilitadas son USD y NIO. Cada producto recibe un solo precio en la moneda elegida en el panel; no se hace conversión automática.

## Fotografías en R2

- Bucket: `perfumeria-jb-assets`.
- Clase: Standard.
- Región mostrada por Cloudflare: WNAM.
- Binding: `PHOTOS`.
- El dominio público administrado `r2.dev` está deshabilitado.

El bucket permanece privado. La API recibe archivos mediante la sesión de propietario y los escribe con el binding R2. Las imágenes públicas del catálogo se sirven a través de `GET /media/:key`, que valida que la clave esté bajo `products/`. Neon guarda las rutas; los bytes permanecen en R2.

No hace falta configurar CORS para la subida actual porque el navegador envía el archivo a la API de la misma aplicación y la API escribe en R2 desde el servidor. Tampoco se requiere token de acceso S3: el runtime usa el binding `PHOTOS`.

Límites de la aplicación: JPEG, PNG, WebP o AVIF; máximo 5 MB por imagen y seis imágenes por producto.

## API principal

- `GET /api/health`: verifica conectividad con Neon.
- `GET /api/auth/setup-status`: indica si falta el alta inicial.
- `POST /api/auth/setup`: registra el único propietario.
- `POST /api/auth/login` y `POST /api/auth/logout`: acceso y cierre de sesión.
- `GET /api/catalog` y `GET /api/catalog/:slug`: catálogo público.
- `POST /api/admin/products`, `PUT /api/admin/products/:id`, `DELETE /api/admin/products/:id`: productos.
- `POST /api/admin/photos`, `DELETE /api/admin/photos/:key`: fotografías.

Las operaciones administrativas requieren sesión válida y origen same-origin. Se aplican límites de tamaño, tipos permitidos y validación de claves de imagen.

## Prueba local

Requisitos: Node.js 24+ y dependencias instaladas.

1. Crear `.dev.vars` local con `DATABASE_URL` del rol de runtime de Neon. El archivo está excluido de Git.
2. Ejecutar `npm install`.
3. Ejecutar `npm run dev` para iniciar Wrangler Pages Functions en local.
4. Abrir `/admin/` y crear el acceso inicial del propietario.
5. Ejecutar `npm test` para las pruebas de contrato, autenticación, repositorio y API.

La conexión no debe copiarse a archivos públicos, al navegador ni al repositorio.

## Publicación a Cloudflare Pages — diferida

La configuración de repositorio ya apunta a Pages:

- Directorio estático: `public/`.
- Funciones: `functions/`.
- Binding R2: `PHOTOS`.
- Variable runtime: `DATABASE_URL`.

La publicación queda pendiente hasta terminar las pruebas en GitHub. En el momento autorizado, se conectará el proyecto Pages y se configurará `DATABASE_URL` como secreto de entorno, sin escribir su valor en el repositorio o en el chat. El binding R2 se configura como recurso; no requiere un token S3.

No se ha desplegado Pages en este cambio. El workflow de GitHub Pages anterior fue retirado para que los pushes se limiten a QA y no publiquen una vista previa. Los recursos de staging anteriores no se modificaron ni forman parte del flujo principal actual.

## Cuotas

Mantener Neon en el plan Free y compute en 0.25 CU con scale-to-zero. Mantener R2 en Standard. No habilitar planes, servicios de pago ni recursos nuevos sin aprobación explícita.
