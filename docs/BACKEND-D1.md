# Backend de Perfumería JB — Cloudflare Worker + D1

## Estado

Esta carpeta contiene el backend y el esquema de persistencia preparados para Perfumería JB. **No se creó una base D1, no se aplicó la migración a una cuenta remota ni se publicó el Worker.** El repositorio fuente continúa siendo independiente y no se tocó `main`.

## Componentes

- `src/worker/index.mjs`: API HTTP del Worker y entrega de assets estáticos mediante el binding `ASSETS`.
- `src/platform/d1-catalog-repository.mjs`: adapta Cloudflare D1 al contrato compartido por NEXORA Admin y Site.
- `src/platform/admin-auth.mjs`: clave privada aleatoria de alta entropía, sesiones opacas y cookies HttpOnly/Secure/SameSite.
- `src/application/catalog-application.mjs`: conecta Admin, Catalog y Site sobre el mismo repositorio.
- `migrations/0001_initial_schema.sql`: tablas, índices y datos iniciales.

## Flujo de datos

```
HTTP API / futura interfaz HTML
          |
          v
Catalog Application
     |          |
     v          v
NEXORA Admin   NEXORA Site
     \          /
      \        /
       v      v
   D1CatalogRepository
          |
          v
   Cloudflare D1 (DB)
```

Admin guarda productos y precios en el repositorio. Site consulta ese mismo repositorio y solo publica productos `published`, categorías activas y atributos expresamente públicos. Los precios se almacenan por moneda sin conversión automática.

## Tablas iniciales

- `admin_users`, `auth_sessions`, `auth_login_attempts`: propietario con nombre de usuario único, sesiones y bloqueo temporal después de seis intentos fallidos por usuario.
- `catalog_categories`: categorías comerciales.
- `products`: ficha principal, categoría de plantilla, estado, atributos JSON, imágenes por ruta y etiquetas.
- `product_prices`: una fila por producto y moneda; el importe se guarda en unidades menores enteras (`amount_minor`) y la precisión decimal se define por moneda en `currencies.minor_unit`.
- `product_field_definitions`: campos dinámicos definidos por el propietario.
- `currencies`, `business_settings`, `business_contacts`: configuración, monedas y contactos públicos.

La migración inicial crea las categorías Perfumes, Body mist, Sets y Decants; habilita USD y NIO con dos decimales; deja USD como moneda principal. Los importes se guardan en centavos enteros y se reconstruyen al leerlos. Ambos precios deben ingresarse manualmente: **no se realiza conversión de divisas**.

## Binding y secreto requeridos al desplegar

El Worker espera los siguientes recursos, que se deben configurar solo después de crear una base dedicada a Perfumería JB:

- Binding D1 llamado `DB`.
- Secreto de Worker `BOOTSTRAP_TOKEN` (solo para el alta inicial).
- Secreto de Worker `ADMIN_ACCESS_KEY` con al menos 32 caracteres aleatorios (clave privada de acceso permanente).
- Binding de assets `ASSETS` apuntando a `./public`, donde ya se encuentra la primera versión de la interfaz.

No incluir ninguno de los secretos en Git, HTML, JS del navegador ni variables públicas. La API de bootstrap solo funciona si no existe todavía ningún propietario y requiere `BOOTSTRAP_TOKEN` en el encabezado `X-Bootstrap-Token`. El cuerpo de bootstrap contiene `displayName` y `username`; `email` es opcional y se conserva solo como dato de contacto. El nombre de usuario se normaliza a minúsculas y debe tener entre 3 y 32 caracteres (`a-z`, `0-9`, punto, guion o guion bajo). Tras crear el primer propietario, retirar `BOOTSTRAP_TOKEN`. El formulario de acceso envía `username` y `accessKey`; el Worker compara la clave en tiempo constante y nunca la devuelve.

El propietario inicia sesión con su nombre de usuario y la clave privada aleatoria `ADMIN_ACCESS_KEY` (mínimo 32 caracteres). El correo no se utiliza como identificador de acceso. No es una contraseña memorizable; se guarda solo como secreto del Worker y no se almacena en D1. La clave se compara en tiempo constante. El secreto `BOOTSTRAP_TOKEN` sirve solo para crear el primer registro de propietario y se retira después. La sesión utiliza un token aleatorio cuyo hash queda en D1. La cookie es HttpOnly, Secure y SameSite=Strict. Las operaciones que modifican información exigen origen same-origin y JSON.

## Endpoints preparados

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/api/auth/bootstrap` | Secreto de instalación; solo primer propietario |
| POST | `/api/auth/login` | Público, limitado por intentos |
| GET | `/api/auth/me` | Propietario |
| POST | `/api/auth/logout` | Propietario |
| GET | `/api/health` | Público |
| GET | `/api/catalog` | Público |
| GET | `/api/catalog/:slug` | Público |
| GET | `/api/admin/bootstrap-data` | Propietario |
| GET/POST | `/api/admin/products` | Propietario |
| PUT/DELETE | `/api/admin/products/:id` | Propietario |
| GET/POST | `/api/admin/categories` | Propietario |
| PATCH | `/api/admin/categories/:id/status` | Propietario |

## Aplicación de la migración

La migración debe ejecutarse **una sola vez en una base D1 nueva y dedicada a Perfumería JB**. No apuntarla a otra base (incluyendo ERP) ni ejecutarla en una cuenta remota hasta revisar el identificador, binding y entorno. Las migraciones locales y remotas son independientes; primero se debe validar en una base de desarrollo.

## Límites gratuitos vigentes consultados el 14-nov-2026

La documentación de Cloudflare publica para D1 en Workers Free: 10 bases por cuenta, 500 MB por base, 5 GB de almacenamiento agregado, 5 millones de filas leídas/día, 100.000 filas escritas/día y hasta 50 subconsultas de lectura por invocación de Worker. Al alcanzar los límites diarios, las consultas pueden fallar hasta el reinicio UTC; no se debe actualizar automáticamente a un plan de pago.

Fuente: https://developers.cloudflare.com/d1/platform/pricing/ y https://developers.cloudflare.com/d1/platform/limits/

## Lo que todavía no está hecho

- Crear la base de datos remota y aplicar la migración.
- Configurar el binding y el secreto en Cloudflare.
- Revisar y probar en navegador la primera versión HTML/CSS/JS pública y administrativa (`public/`); pulir UX con datos reales.
- Integrar carga segura de imágenes (R2 se evaluará por separado; no se ha creado ni conectado).
- Validar el flujo con una D1 de desarrollo y luego desplegar.

## Pruebas

```bash
npm test
```

Las pruebas actuales cubren los contratos de repositorio, los servicios Admin/Site, la capa de autenticación y las respuestas iniciales del Worker. No sustituyen una prueba contra D1 real; esa validación requiere una base de desarrollo separada.
