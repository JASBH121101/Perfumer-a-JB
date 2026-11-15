# Perfumería JB

Aplicación de catálogo y administración para Perfumería JB. La rama `main` es la línea principal del proyecto y la base Neon principal se mantiene en una única rama llamada `main`.

## Arquitectura

- **Frontend:** HTML, CSS y JavaScript ESM.
- **Backend:** API protegida ejecutada por Cloudflare Pages Functions.
- **Base de datos:** Neon PostgreSQL, proyecto `perfumeria-jb`, base `perfumeria_jb`, rama principal `main`.
- **Fotografías:** Cloudflare R2, bucket privado `perfumeria-jb-assets`, binding `PHOTOS`.
- **Motores:** adaptaciones de NEXORA Catalog, Admin y Site; JB Expert QA; puente JB Advisor. Security Guard queda como línea de controles adicionales, sin introducir motores de malware al runtime de la tienda.

Cloudflare Pages es el destino de publicación posterior. **No se ha ejecutado ningún despliegue desde este cambio.** GitHub Actions ejecuta pruebas y auditoría; no publica el sitio.

## Funciones actuales

- Catálogo público con categorías, búsqueda, filtros, paginación y ficha de producto.
- Panel privado de propietario con alta inicial, inicio/cierre de sesión y bloqueo temporal ante intentos fallidos.
- Administración de productos, categorías, borradores y publicaciones.
- Plantillas de Perfumes, Body mist, Sets y Decants.
- Atributos tipados, etiquetas y fotografías múltiples.
- Precios con **una moneda seleccionable por producto**: Córdobas (NIO) o dólares estadounidenses (USD). El precio se conserva en la moneda elegida; no se convierte automáticamente.
- Exportación e importación de catálogo en JSON y CSV.

## Acceso administrativo

La primera visita a `/admin/` muestra el alta inicial del propietario si todavía no existe una cuenta. El usuario sugerido es `JaredBH`; se eligen el nombre y una contraseña de 12 a 128 caracteres. Después del alta, el panel solicita usuario y contraseña.

Las contraseñas se almacenan como PBKDF2-SHA-256 con salt aleatorio. Las sesiones son opacas, se almacena su hash y la cookie es HttpOnly, Secure y SameSite=Strict. No hay registro público ni contraseña predeterminada.

## Base de datos y migración

La migración inicial `migrations/0001_initial_schema.sql` ya está aplicada en Neon `main`. Incluye propietario, sesiones, intentos de acceso, categorías, monedas, configuración del negocio, definiciones de campos, productos, precios y contactos.

Para el alcance actual, la base está preparada para comenzar las pruebas de productos y persistencia. **No vuelvas a ejecutar la migración 0001** sobre esta base ya inicializada. La estructura se mantiene en esta migración inicial mientras validamos el catálogo; cualquier módulo futuro que amplíe el alcance se debe definir antes de introducir datos reales.

Monedas habilitadas: `USD` y `NIO`. Los importes se almacenan como enteros en unidades menores para evitar errores de punto flotante.

## Fotografías

Los bytes de las imágenes se guardan en el bucket privado R2. Neon conserva las rutas y los metadatos asociados al producto. La subida y lectura pasan por la API; no se habilita acceso anónimo directo al bucket ni se necesita un token S3 para el uso del binding R2.

Formatos admitidos: JPEG, PNG, WebP y AVIF. Límite por imagen: 5 MB. Máximo: seis fotografías por producto.

## Probar localmente

Requiere Node.js 24 o superior.

```bash
npm install
```

Crear un archivo local `.dev.vars` (ignorado por Git) con la conexión de Neon:

```ini
DATABASE_URL=postgresql://...
```

Luego:

```bash
npm run dev
npm test
```

El comando local usa Wrangler Pages y la función catch-all de `functions/[[path]].js`. Para pruebas locales con fotos se necesita el binding R2 remoto correspondiente; el bucket ya existe, pero no se ha desplegado la aplicación.

## Publicación posterior

Cuando el catálogo esté validado, se conectará el repositorio a Cloudflare Pages con directorio de salida `public`, la función de `functions/`, el binding R2 `PHOTOS` y la variable secreta `DATABASE_URL` en el entorno de Pages. La conexión de Neon nunca se escribe en el repositorio ni en el navegador.

El script `npm run deploy` está preparado, pero no se ha ejecutado. No se crean tokens, no se publican sitios ni se habilitan servicios de pago sin autorización.

## Verificación

```bash
npm test
```

El workflow **JB Expert QA** ejecuta Node.js 24, las pruebas automatizadas y la auditoría estática. No despliega la aplicación.
