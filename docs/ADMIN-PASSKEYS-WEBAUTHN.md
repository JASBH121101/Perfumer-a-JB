# Passkeys / WebAuthn — MAISON JB

## Estado del diseño

La autenticación con passkeys usa WebAuthn real. El navegador solicita la autenticación al sistema operativo o al autenticador disponible (huella, reconocimiento facial, PIN o bloqueo de pantalla). MAISON JB no recibe ni guarda datos biométricos ni claves privadas.

El servidor conserva exclusivamente:
- Identificador de la credencial.
- Clave pública WebAuthn.
- Contador de firma, transportes y tipo de credencial.
- Nombre legible asignado por el propietario y marcas de tiempo.
- Un identificador opaco de usuario WebAuthn.

## Ceremonias y controles

1. Registro: requiere una sesión activa del propietario y volver a confirmar su contraseña.
2. El Worker genera un challenge aleatorio y lo almacena con vencimiento de cinco minutos, ceremonia, usuario, origen y RP ID.
3. El autenticador crea la credencial en el dispositivo. El servidor valida challenge, origen, RP ID y verificación de usuario antes de guardar la clave pública.
4. Inicio de sesión: genera un challenge independiente y de un solo uso. El servidor localiza la credencial, comprueba el user handle, verifica firma, challenge, origen, RP ID y verificación de usuario.
5. Tras verificar la firma, actualiza el contador y crea una sesión administrativa normal con vencimiento deslizante de diez minutos.
6. Revocar una passkey requiere sesión del propietario y confirmación de contraseña. El registro se conserva con marca de revocación y evento de auditoría.

Los challenges se consumen mediante una actualización condicional en PostgreSQL; un challenge vencido o ya consumido no se puede reutilizar. Los endpoints sensibles pasan por JB Security Guard y por la validación de origen del Worker.

## Origen y dominio de confianza

Una passkey queda vinculada al dominio que la registró. El sitio de producción debe registrar credenciales desde `https://perfumeria-jb.pages.dev`. El hostname heredado de GitHub Pages es otro RP ID y sus passkeys son independientes. No registrar passkeys usando previews temporales.

El Worker valida que el encabezado Origin coincida con un origen permitido en `ALLOWED_ORIGINS` y deriva el RP ID del hostname de ese mismo origen. HTTPS es obligatorio salvo localhost para desarrollo.

## Dependencias y runtime

Se fija `@simplewebauthn/server@14.2.0`. Su documentación declara compatibilidad con Cloudflare Workers. Las opciones limitan algoritmos a ES256 y RS256 (`-7`, `-257`) para evitar depender de EdDSA en runtimes que no lo soporten. El Worker usa `nodejs_compat`.

## Despliegue y migración

La migración `0039_admin_passkeys_webauthn.sql` es aditiva. No se aplicó a Neon de producción durante la preparación de este cambio. No desplegar los endpoints ni habilitar los botones hasta aplicar y verificar la migración sobre la base correspondiente.

La funcionalidad mantiene la contraseña como método de recuperación. La caducidad de sesión de diez minutos se aplica también a los accesos realizados con passkey; recordar el dispositivo solo cambia el almacenamiento local del token.

## Verificación pendiente antes de producción

- Ejecutar la migración en una rama/entorno de Neon de prueba y verificar restricciones e índices.
- Probar registro y autenticación en Android Chrome y en la PWA instalada; probar también cancelación, passkey revocada, challenge vencido/reutilizado, origen no permitido y firma inválida.
- Confirmar en el dominio de producción con una passkey del dispositivo del propietario.
- Verificar recuperación con contraseña y expiración de inactividad.
- Solo después planificar la migración productiva y el despliegue coordinado del Worker y Pages.
