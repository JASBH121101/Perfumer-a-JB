# Backend de Perfumería JB — GitHub Pages + API Worker + Neon + R2

## Arquitectura acordada

GitHub Pages sirve el frontend estático durante las pruebas. Un API Worker independiente ejecuta el backend y conecta Neon PostgreSQL + R2. Más adelante se podrá consolidar frontend y API en Cloudflare Pages Functions cuando se autorice la publicación final.

**GitHub Pages no ejecuta código de servidor.** Por sí solo no puede consultar Neon ni escribir en R2. Por eso el login y el alta permanecen deshabilitados en la vista Pages hasta que el API Worker esté activado.

## Frontend GitHub Pages

- Directorio publicado: `public/`.
- Configuración de API: `public/assets/runtime-config.js`.
- Workflow: `.github/workflows/github-pages.yml`, publica el frontend al actualizar `main`.
- URL frontend: `https://jasbh121101.github.io/Perfumer-a-JB/`.
- La base de API se configura como una URL HTTPS terminada en `/api/`.

El navegador usa Bearer tokens en `Authorization` para evitar depender de cookies de terceros entre `github.io` y el host Worker. El token se guarda en `sessionStorage`; Neon conserva únicamente el hash del identificador de sesión.

## API Worker independiente

- Código: `src/worker/index.mjs`.
- Configuración: `wrangler.api.toml`.
- Nombre previsto: `perfumeria-jb-api`.
- Orígenes permitidos: `https://jasbh121101.github.io`, `http://localhost:8788` y `http://127.0.0.1:8788`.
- Endpoints: `/api/*`; fotografías en `/media/:key`.
- Binding R2: `PHOTOS`.
- Variable requerida en el runtime: `DATABASE_URL`, del rol limitado `perfumeria_jb_worker`.

El API Worker de staging ya está desplegado como `perfumeria-jb-stage` en `https://perfumeria-jb-stage.jaredblancoh19.workers.dev`. Se conservó el secreto de servidor `DATABASE_URL` existente y el binding R2 `PHOTOS`; no se consultó ni se mostró el valor del secreto. `runtime-config.js` apunta a este endpoint de staging. La prueba HTTP de salud desde este entorno de control quedó bloqueada por las restricciones de salida de red, así que aún falta confirmar `/api/health` desde un navegador real antes de declarar la integración extremo a extremo validada.

Cloudflare Access mantiene la política Owner Only para las rutas privadas del Worker. Las excepciones públicas se limitan a `/api/health`, `/api/auth/setup-status`, `/api/catalog*` y `/media/*`; alta, login, sesión y administración continúan detrás de Access y además exigen autenticación propia de la aplicación. Access permite los preflight OPTIONS, y el Worker solo acepta el origen `https://jasbh121101.github.io` (además de localhost para desarrollo), con credenciales incluidas únicamente en las rutas privadas. Las operaciones que modifican datos validan también el origen en el backend.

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

- **Ahora:** GitHub Pages publica interfaz; GitHub Actions ejecuta QA.
- **Pendiente:** activar API Worker y definir `apiBaseUrl` para permitir alta/login, CRUD de Neon y fotografías R2.
- **Después:** mover frontend y backend a Cloudflare Pages cuando el catálogo esté validado.

No se ejecutó Cloudflare Pages deploy, no se desplegó el API Worker y no se repitió la migración Neon.
