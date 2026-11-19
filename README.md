# Perfumería JB

Aplicación de catálogo público y administración privada para Perfumería JB. Este repositorio es independiente de `ERP-Perfume`: no contiene módulos de ventas, compras, contabilidad, nómina ni funciones de ERP.

## Arquitectura actual

- **Frontend actual:** GitHub Pages sigue siendo la publicación vigente mientras se completa la migración.
- **Frontend destino:** proyecto Cloudflare Pages `perfumeria-jb`, con el hostname reservado `https://perfumeria-jb.pages.dev/`. El proyecto está conectado al repositorio, pero sus despliegues automáticos permanecen desactivados hasta finalizar la certificación.
- **Administrador:** `/admin/` bajo la aplicación Cloudflare Access `Perfumería JB — Administrador`, con política `Owner Only` y sesión de una hora. Falta comprobar el flujo en navegador después del primer despliegue.
- **API de staging:** Cloudflare Worker independiente `perfumeria-jb-stage`, cuyo código fuente está en `src/worker/index.mjs` y se construye con `wrangler.api.toml`.
- **Base de datos:** Neon PostgreSQL, proyecto/base `perfumeria-jb` / `perfumeria_jb`, rama `main`.
- **Fotografías:** bucket privado Cloudflare R2 `perfumeria-jb-assets`, enlazado al Worker mediante el binding `PHOTOS`.
- **Configuración del frontend:** `public/assets/runtime-config.js` apunta a la API HTTPS de staging.

Cloudflare Pages publicará únicamente los archivos estáticos de `public/`; la API permanecerá en el Worker independiente para conservar los bindings nativos de JB Security Guard, incluido el rate limiting de Cloudflare. No se usará el proxy experimental de Pages Functions. El navegador llama al Worker por HTTPS; la API controla el acceso a Neon y R2. Las credenciales `DATABASE_URL`, `AUTH_PEPPER` y los secretos de identidad/rate limiting son secretos del Worker y nunca deben escribirse en archivos públicos o commits.

El repositorio GitHub permanecerá público durante la validación. Solo se cambiará a privado después de comprobar que Pages continúa desplegando desde la conexión GitHub y que el catálogo y el administrador funcionan desde el nuevo hostname.

## Funciones

- Catálogo público con búsqueda, filtros, categorías, paginación y fichas.
- Panel privado para el propietario, con alta inicial, inicio/cierre de sesión y bloqueo temporal tras intentos fallidos.
- Administración de productos y categorías, borradores, publicaciones y productos destacados.
- Plantillas de Perfumes, Body mist, Sets y Decants, con atributos específicos.
- Varias fotografías por producto y galería.
- Precios por producto en USD o NIO, sin conversión automática entre monedas.
- Hasta cinco contactos de WhatsApp, con contacto principal y visibilidad pública configurable.
- Respaldo JSON y exportación CSV del catálogo.

## Autenticación y seguridad

La contraseña se deriva con PBKDF2-SHA-256 y salt aleatorio; la implementación del Worker usa `AUTH_PEPPER` como secreto independiente. La política vigente es de 8 a 128 caracteres. No reutilices ni publiques contraseñas o tokens.

Las sesiones se almacenan en Neon como hashes. Desde el frontend, el token de sesión se envía como Bearer token por HTTPS y se conserva en `sessionStorage`. El Worker limita los orígenes autorizados y requiere autenticación para las rutas administrativas.

### Estado verificado de staging (15 de noviembre de 2026)

- El Worker de staging responde y `GET /api/health` confirmó `database: connected`.
- `GET /api/auth/setup-status` devolvió `setupRequired: false`: el propietario ya está registrado; para acceder se debe usar el formulario de inicio de sesión, no volver a ejecutar el alta inicial.
- El smoke test confirmó CORS desde GitHub Pages y que `/api/auth/me`, `/api/admin/bootstrap-data` y `/api/admin/contacts` devuelven `401` JSON cuando no hay sesión.
- El catálogo público respondió correctamente, pero en esa comprobación no había productos, categorías ni contactos cargados.
- El bucket R2 existe y está enlazado al Worker. En la inspección de esa fecha todavía no había objetos fotográficos; por eso el flujo real de subida/lectura con una fotografía de producto debe completarse desde una sesión autenticada.

El estado anterior es una fotografía de la verificación de esa fecha y puede cambiar al registrar datos. No compartas credenciales por chat ni agregues datos de prueba a producción.

## Optimización de fotografías

El frontend optimiza las imágenes en el navegador antes de subirlas:

- Acepta JPEG, PNG, WebP y AVIF; máximo 5 MB por archivo.
- Genera WebP con calidad 0.90 y limita el lado mayor a 2200 px, manteniendo proporciones y sin recortar.
- Mantiene el original cuando WebP no está disponible, el resultado no reduce el tamaño o falla la optimización.
- Evita una nueva compresión con pérdida para archivos WebP/AVIF pequeños ya optimizados.
- Se permiten hasta seis imágenes por producto.

Las pruebas automatizadas cubren la transformación, dimensiones, calidad, transparencia y rutas de fallback. La prueba de extremo a extremo de subir una imagen real y volver a leerla desde R2 requiere una sesión válida y debe hacerse con una fotografía real del catálogo.

## Neon y migraciones

La migración inicial `migrations/0001_initial_schema.sql` ya está aplicada en Neon `main`. **No vuelvas a ejecutar la migración 0001** sobre esa base. Antes de agregar migraciones, revisa el historial y valida primero en una rama/base de desarrollo.

## GitHub Pages y Worker

- El frontend se sirve desde `public/`.
- La URL base del Worker de staging está configurada en `public/assets/runtime-config.js`.
- El Worker se construye sin desplegar con `npx wrangler deploy --dry-run --outdir .worker-build --config wrangler.api.toml`.
- El workflow `.github/workflows/build-worker-bundle.yml` ejecuta las pruebas y genera el artefacto del Worker; también publica el bundle en la rama de distribución `worker-bundle-dist`.
- El workflow `.github/workflows/github-pages.yml` publica los archivos estáticos de `public/`.
- El workflow `.github/workflows/api-smoke-diagnostics.yml` comprueba salud, CORS, rutas públicas y rechazo de acceso no autenticado.
- JB Expert QA ejecuta `node --test tests/*.test.mjs` y la auditoría estática. La auditoría visual/responsive de navegador es opcional y requiere ejecutar manualmente el workflow con `target_url`.

No despliegues producción ni cambies secretos, bindings o bases de datos como parte de una revisión de documentación.

## Desarrollo local

Requiere Node.js 24 o superior.

```bash
npm install
npm test
```

Para levantar la vista local:

```bash
npm run dev
```

Para levantar el Worker con Wrangler:

```bash
npm run dev:api
```

Las credenciales locales deben residir en un archivo `.dev.vars` ignorado por Git; nunca las agregues al repositorio. Usa una URL de base de datos de desarrollo y el secreto de autenticación correspondiente.

## Alcance

Perfumería JB se mantiene como una tienda pública y un administrador de catálogo. El proyecto ERP continúa por separado en `JASBH121101/ERP-Perfume`.


## Asesor de fragancias JB

Integración aislada del dominio Fragrance de JB Advisor Engine. Interpreta mensajes en español y consulta únicamente productos publicados desde el repositorio existente conectado a Neon.

- Interfaz pública: sección “Asesor de fragancias JB”.
- API de solo lectura: `POST /api/advisor/fragrance`.
- No usa modelos externos ni APIs de IA de pago.
- No requiere migraciones, nuevas tablas, secretos ni bindings.
- Filtra por clasificación comercial y presupuesto explícito cuando se indican.
- No convierte USD/NIO automáticamente ni compara formatos de fragancia diferentes.
- No genera afirmaciones de duración/proyección sin evidencia registrada.

Ver `docs/fragrance-advisor.md` para arquitectura y limitaciones.
