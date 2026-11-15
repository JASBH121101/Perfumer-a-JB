# Backend de Perfumería JB — Neon PostgreSQL + Cloudflare R2

## Arquitectura

El frontend estático y la API se sirven desde un Cloudflare Worker. Los datos viven en PostgreSQL de Neon y las fotografías de productos en un bucket privado de Cloudflare R2.

- `src/worker/index.mjs`: API HTTP y entrega de assets.
- `src/platform/neon-database.mjs`: adaptador de consultas PostgreSQL.
- `src/platform/postgres-catalog-repository.mjs`: persistencia para los contratos NEXORA Admin/Site.
- `src/platform/admin-auth.mjs`: hash PBKDF2-SHA-256, sesiones opacas y cookies protegidas.
- `migrations/0001_initial_schema.sql`: esquema PostgreSQL inicial.
- `wrangler.toml`: Worker, assets y binding R2.

No se reutilizan recursos de ERP Perfume, NEXORA o JB Collections.

## Acceso del propietario

La primera visita a `/admin/` consulta `GET /api/auth/setup-status`. Si todavía no hay propietario, muestra el formulario de registro inicial con el usuario `JaredBH` prellenado. El propietario introduce su nombre y elige una contraseña de 12 a 128 caracteres, confirmándola.

`POST /api/auth/setup` crea un único propietario. El índice parcial único en PostgreSQL evita que dos solicitudes simultáneas creen propietarios. Después del registro inicial, el formulario de alta ya no se muestra y el panel pide únicamente usuario y contraseña.

No se usa `BOOTSTRAP_TOKEN`, `ADMIN_ACCESS_KEY`, ni una clave que el propietario deba copiar desde otra pantalla.

Las contraseñas se procesan con PBKDF2-SHA-256, salt aleatorio individual de 16 bytes y 310.000 iteraciones. Se guarda solo el hash. La cookie de sesión es HttpOnly, Secure y SameSite=Strict; su identificador se genera aleatoriamente y solo se guarda su hash SHA-256 en Neon. La sesión dura 12 horas y seis intentos fallidos bloquean temporalmente el usuario durante 15 minutos.

## Neon PostgreSQL

- Proyecto dedicado: `perfumeria-jb`.
- Base de datos prevista: `perfumeria_jb`.
- Branch recomendada para validar: `development`.
- El Worker consume la conexión por la variable interna `DATABASE_URL`.

La migración es para una base vacía dedicada a este proyecto. Aplicarla una sola vez en el branch de desarrollo mediante Neon SQL Editor o el mecanismo de migraciones elegido. No apuntarla al proyecto `erp-perfume` ni a ninguna otra base existente.

El Worker crea una conexión Neon por solicitud y la cierra al terminar. Para optimizar la conexión en un despliegue de Cloudflare a escala, se puede migrar a Cloudflare Hyperdrive sin sustituir Neon como proveedor de PostgreSQL.

## Fotografías R2

- Bucket dedicado: `perfumeria-jb-assets`.
- Binding de Worker: `PHOTOS`.
- Acceso directo anónimo al bucket: deshabilitado.
- Rutas de objetos generadas por el servidor bajo `products/`.

Endpoints:
- `POST /api/admin/photos`: requiere sesión y acepta multipart/form-data, campo `file`.
- `DELETE /api/admin/photos/:key`: requiere sesión y solo elimina claves bajo `products/`.
- `GET /media/:key`: lectura pública controlada por el Worker para mostrar imágenes del catálogo.

Tipos admitidos: JPEG, PNG, WebP y AVIF. Máximo 5 MB por imagen y seis imágenes por producto. Neon guarda las rutas y metadatos; los bytes permanecen en R2.

## Cloudflare Access — entorno de pruebas

El Worker de integración usa el nombre `perfumeria-jb-stage` y el hostname `perfumeria-jb-stage.jaredblancoh19.workers.dev`. Cloudflare Access protege ese hostname antes de que la solicitud llegue al Worker. La organización de Zero Trust es `perfumeria-jb.cloudflareaccess.com`.

- Proveedor de identidad: Cloudflare, restringido a miembros de la cuenta.
- Política reusable: permite solo el correo de propietario configurado y exige membresía de esta cuenta Cloudflare.
- Duración de sesión Access: 1 hora.
- `workers_dev = true` para el hostname de staging protegido.
- `preview_urls = false` para no dejar Version/Preview URLs alternativos accesibles.
- No se crearon reglas globales de Access ni se modificó el acceso de otros Workers.

El hostname y la política ya están configurados en Cloudflare. El Worker todavía debe desplegarse en esta rama/entorno para completar la validación HTTP de extremo a extremo.

## Desarrollo local

1. Instalar Node.js 24 o superior y dependencias:
   `npm install`
2. Crear un archivo local `.dev.vars` (ignorado por Git) con la conexión del branch de desarrollo:
   ```ini
   DATABASE_URL=postgresql://...
   ```
3. Aplicar `migrations/0001_initial_schema.sql` en la base de desarrollo de Neon, una sola vez.
4. Ejecutar `npx wrangler dev`.
5. Abrir `http://localhost:8787/admin/` y crear el acceso inicial.

## Despliegue

El secreto interno `DATABASE_URL` debe configurarse en el Worker; no se guarda en el repositorio, HTML ni JavaScript del navegador. El binding `PHOTOS` debe apuntar al bucket `perfumeria-jb-assets`.

La configuración del Worker está en `wrangler.toml`. Antes de desplegar, completar la conexión del entorno, correr las pruebas, validar registro/login, alta de producto, upload de foto y vista pública. No desplegar a producción como parte de esta modificación.

El workflow de GitHub Pages sigue siendo una vista previa estática. GitHub Pages no ejecuta esta API; el backend requiere el Worker configurado aquí.

## Cuotas y control

Usar Neon en plan Free, compute mínimo y máximo de 0.25 CU con scale-to-zero. No habilitar cambios de plan, compute superior ni funciones de pago sin aprobación. Cloudflare R2 debe permanecer en el nivel Standard y el bucket independiente de los demás proyectos.
