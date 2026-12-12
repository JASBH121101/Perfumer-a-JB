# Backend de Perfumería JB — Cloudflare Pages + API Worker + Neon + R2

## Arquitectura acordada

Cloudflare Pages servirá el frontend estático desde `public/`. El proyecto `perfumeria-jb` está creado y conectado a `JASBH121101/Perfumer-a-JB`; el hostname reservado es `https://perfumeria-jb.pages.dev/`. Los despliegues automáticos siguen desactivados hasta que se complete la validación. GitHub Pages continúa siendo la publicación vigente durante esta transición.

El API Worker continúa separado para conservar las protecciones nativas de JB Security Guard y sus bindings de rate limiting. No se consolidará la API en Pages Functions: la lista vigente de bindings admitidos por Pages Functions no incluye el binding nativo de Rate Limiting que exige la política fail-closed de este Worker. El proxy experimental `functions/[[path]].js` se retiró para evitar que una publicación estática active una función sin sus bindings de seguridad.

La API independiente conecta Neon PostgreSQL y R2. Las credenciales `DATABASE_URL`, `AUTH_PEPPER` y los secretos de rate limiting permanecen exclusivamente como secretos del Worker.

## Frontend Cloudflare Pages

- Directorio publicado: `public/`.
- Comando de build: `exit 0`; directorio de salida: `public`.
- Configuración de API: `public/assets/runtime-config.js`.
- Proyecto Pages: `perfumeria-jb`.
- URL pública destino: `https://perfumeria-jb.pages.dev/`.
- URL del administrador: `https://perfumeria-jb.pages.dev/admin/`, protegida con Cloudflare Access `Owner Only`.
- La publicación automática de producción está desactivada hasta superar pruebas en la rama y verificar el acceso a API, catálogo y administrador.

El navegador usa Bearer tokens en `Authorization` para evitar depender de cookies de terceros entre el hostname Pages y el Worker. La opción **Recordar mi sesión** controla únicamente dónde se conserva el token opaco: `sessionStorage` para la pestaña o `localStorage` para el dispositivo. En ambos casos, el servidor exige una sesión activa con expiración deslizante de **10 minutos desde la última actividad autenticada**; cada petición administrativa válida actualiza `last_seen_at` y `expires_at`. Recordar el dispositivo ya no crea sesiones sin vencimiento ni omite el límite de inactividad. Neon conserva únicamente el hash SHA-256 del identificador de sesión; nunca se guarda la contraseña ni el nombre de usuario. El almacenamiento persistente sigue siendo opt-in porque un token disponible para JavaScript aumenta la exposición ante una eventual vulnerabilidad XSS; debe usarse solo en un dispositivo personal.

## API Worker independiente

- Código: `src/worker/index.mjs`.
- Configuración: `wrangler.api.toml`.
- Nombre previsto: `perfumeria-jb-api`.
- Orígenes permitidos: `https://jasbh121101.github.io`, `https://perfumeria-jb.pages.dev`, `http://localhost:8788` y `http://127.0.0.1:8788`.
- Endpoints: `/api/*`; fotografías en `/media/:key`.
- Binding R2: `PHOTOS`.
- Variable requerida en el runtime: `DATABASE_URL`, del rol limitado `perfumeria_jb_worker`.

El API Worker de staging ya está desplegado como `perfumeria-jb-stage` en `https://perfumeria-jb-stage.jaredblancoh19.workers.dev`. Se conservó el secreto de servidor `DATABASE_URL` existente y el binding R2 `PHOTOS`; no se consultó ni se mostró el valor del secreto. `runtime-config.js` apunta a este endpoint de staging. La prueba HTTP de salud desde este entorno de control quedó bloqueada por las restricciones de salida de red, así que aún falta confirmar `/api/health` desde un navegador real antes de declarar la integración extremo a extremo validada.

Cloudflare Access mantiene la política Owner Only para las rutas privadas del Worker. Las excepciones públicas se limitan a `/api/health`, `/api/auth/setup-status`, `/api/catalog*` y `/media/*`; alta, login, sesión y administración continúan detrás de Access y además exigen autenticación propia de la aplicación. Access permite los preflight OPTIONS, y el Worker acepta el origen GitHub Pages legado y el nuevo origen `https://perfumeria-jb.pages.dev` (además de localhost para desarrollo), con credenciales incluidas únicamente en las rutas privadas. Las operaciones que modifican datos validan también el origen en el backend.

## Neon PostgreSQL

- Proyecto: `perfumeria-jb`.
- Base: `perfumeria_jb`.
- Rama primaria: `main`.
- Rol runtime: `perfumeria_jb_worker`.
- Esquema inicial: diez tablas.

La migración `migrations/0001_initial_schema.sql` ya está aplicada. **No ejecutarla otra vez.** Hay cuatro categorías y dos monedas habilitadas; todavía no existe el usuario propietario ni hay productos.

Cada producto usa una moneda elegida entre NIO y USD, sin conversión automática.

## Fotografías R2

- Bucket privado: `perfumeria-jb-assets`.
- Clase Standard; región WNAM.
- Binding: `PHOTOS`.
- Dominio público `r2.dev`: deshabilitado.

La API sube las fotos mediante sesión autenticada. Neon guarda las rutas y metadatos; R2 conserva los bytes. Tipos JPEG/PNG/WebP/AVIF, máximo 5 MB y seis imágenes por producto. No hace falta token S3 para el binding R2.

## Pruebas locales

Node.js 24+:

```bash
npm install
npm run dev
npm run dev:api
npm test
```

El archivo `.dev.vars` puede contener `DATABASE_URL`; está excluido de Git. El binding R2 local de Wrangler puede simular el bucket. No se ejecuta escritura en bucket remoto durante estas pruebas.

## Publicación

- **Ahora:** GitHub Pages sigue siendo el sitio vigente; el proyecto Cloudflare Pages `perfumeria-jb` y el Access Owner Only para `/admin*` están preparados, pero aún no hay despliegue de Pages.
- **Pendiente:** habilitar un preview controlado, actualizar/desplegar el Worker con la lista de orígenes y rate limits verificada, probar catálogo, login, administración y fotografías; después habilitar la publicación de producción en Pages.
- **Privacidad:** cambiar el repositorio a privado únicamente después de que Pages despliegue correctamente desde GitHub y se compruebe que la integración conserva acceso al repositorio privado.

No se ha desplegado la nueva página Pages ni se ha desplegado una nueva versión del API Worker como parte de esta preparación. No se ha modificado Neon ni se ha repetido la migración.

## Autenticación de administrador con Passkeys (WebAuthn)

La implementación usa `@simplewebauthn/server` 14.2.0 para generar opciones y verificar las pruebas criptográficas en el Worker. Esta versión declara compatibilidad con Cloudflare Workers, Node.js, Deno y Bun. La ceremonia usa autenticadores de plataforma (`authenticatorAttachment: platform`), credenciales descubribles y verificación del usuario obligatoria; el navegador puede solicitar huella, rostro o PIN según las capacidades del dispositivo.

- Alta protegida: el propietario debe tener una sesión administrativa activa y registrar la credencial desde **Seguridad**.
- Login: el usuario puede iniciar una ceremonia descubrible sin enviar nombre de usuario ni contraseña; la respuesta se valida con challenge, origen, RP ID, firma, contador y verificación del usuario.
- RP IDs permitidos en el Worker desplegado: `jasbh121101.github.io` y `perfumeria-jb.pages.dev`. `localhost` se habilita únicamente en `.dev.vars` durante desarrollo local; no se incluye en la allowlist del Worker publicado. El Worker nunca confía en el hostname del propio API como RP ID.
- Los challenges se almacenan como hash SHA-256, expiran a los cinco minutos y solo pueden consumirse una vez. La respuesta registrada se valida contra el origen y RP ID exactos.
- Neon almacena identificador de credencial, clave pública, contador, transportes y metadatos del dispositivo. No se almacena plantilla biométrica ni clave privada.
- Una autenticación correcta emite la sesión administrativa existente, sujeta al mismo vencimiento deslizante de diez minutos por inactividad. La contraseña se conserva como vía alternativa.
- El propietario puede enumerar y revocar sus credenciales desde el panel; la revocación elimina únicamente la credencial de esa cuenta.
- Passkeys añade autenticación a nivel de MAISON JB; no sustituye Cloudflare Access ni elimina su política de acceso al panel y al Worker. Cuando venza la sesión de Access, su validación seguirá siendo necesaria antes de alcanzar la pantalla de acceso de la aplicación.

### Estado de migración y publicación

La migración aditiva `migrations/0039_admin_passkeys.sql` conserva o crea la tabla de credenciales con el esquema legado (`sign_count`, `credential_name`), le agrega el RP ID y crea la tabla de challenges. Si la tabla ya existe, `CREATE TABLE IF NOT EXISTS` no la reemplaza ni borra datos; en instalaciones limpias crea la estructura completa. La tabla de credenciales estaba vacía al auditar la rama principal. Las migraciones 0039 y 0040 se probaron juntas en una rama temporal Neon y se verificaron sus esquemas y permisos; la rama temporal se eliminó. No se modificó producción. La migración sigue versionada en el repositorio y **no se ha aplicado a Neon de producción**. Los endpoints y la interfaz todavía no deben publicarse como activos hasta que la migración se revise y aplique en el entorno de destino, y las pruebas de integración con un autenticador real se completen. El login por contraseña permanece habilitado y no depende de esta migración.

La configuración `WEBAUTHN_RP_IDS` se agregó a `wrangler.api.toml`; antes de publicar el Worker en cada entorno se debe confirmar que los RP IDs correspondan exactamente al hostname que presenta la PWA. Para probar localmente, se puede añadir `WEBAUTHN_RP_IDS=localhost` a `.dev.vars` (archivo ignorado por Git); nunca se debe añadir `localhost` a la allowlist del Worker desplegado. Las credenciales de WebAuthn no se comparten entre RP IDs distintos, aunque pertenezcan al mismo usuario.
