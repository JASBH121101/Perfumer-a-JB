# MAISON JB — autenticación de administrador con Passkeys (WebAuthn)

## Objetivo y límites

Habilitar el acceso de administrador mediante Passkeys usando el autenticador de plataforma del dispositivo (por ejemplo, huella, rostro o PIN del sistema). El servidor almacena únicamente identificador de credencial, clave pública y metadatos de uso. No recibe ni almacena huellas, imágenes faciales ni plantillas biométricas.

La contraseña continúa disponible como método alternativo y recuperación. Las sesiones de servidor conservan el vencimiento deslizante de 10 minutos.

## Estado de implementación

La rama incorpora:
- Endpoints de registro, autenticación, listado y revocación.
- UI de login con Passkey y administración de dispositivos en Ajustes > Cuenta.
- Verificación criptográfica con `@simplewebauthn/server@14.2.0`.
- Exigencia de verificación del usuario del autenticador.
- Challenges de un solo uso, con vida de cinco minutos; el servidor almacena hashes del challenge y del identificador de flujo.
- Configuración explícita de RP ID `perfumeria-jb.pages.dev` y origin `https://perfumeria-jb.pages.dev`.

## Estado de la base de datos

La migración aditiva `0002_admin_passkeys.sql` se probó en una rama temporal de Neon y se aplicó a `perfumeria_jb`, rama principal `main`, el 12 de diciembre de 2026. Las tablas `admin_passkey_credentials` y `admin_webauthn_challenges` están creadas y ambas quedaron con cero filas tras la migración. No se modificaron ventas, compras, pagos, inventario ni registros históricos.

## Flujos

### Registro de una Passkey

1. Exigir una sesión administrativa válida.
2. Generar challenge criptográficamente aleatorio, de cinco minutos, ligado al usuario y al hash de la sesión actual.
3. Validar origin y RP ID contra configuración explícita del entorno.
4. Solicitar un autenticador de plataforma con `residentKey: required` y `userVerification: required`.
5. Verificar la respuesta de registro con SimpleWebAuthn y almacenar credential ID, clave pública, contador y metadatos.
6. Consumir el challenge antes de verificar y no permitir reutilización.

### Inicio de sesión con Passkey

1. Generar un challenge anónimo y de corta duración; devolver al navegador un identificador de flujo aleatorio y guardar solo sus hashes en el servidor.
2. Verificar assertion, challenge, origin, RP ID, firma, user verification y contador.
3. Resolver el usuario desde la credencial registrada y exigir que la cuenta esté activa.
4. Consumir el challenge una sola vez, actualizar contador y último uso, y crear una sesión administrativa de 10 minutos.
5. Mantener la contraseña como alternativa.

### Gestión y recuperación

- Listar y revocar credenciales desde Ajustes > Cuenta.
- Exigir la contraseña actual antes de revocar la última Passkey.
- Restringir registro y revocación al usuario de la sesión actual.
- La autenticación puede utilizar huella, rostro o PIN del dispositivo; MAISON JB no determina cuál de esos métodos eligió el autenticador.

## Seguridad y compatibilidad

- No implementar parser CBOR/COSE ni verificación criptográfica propia.
- Fijar la versión exacta de SimpleWebAuthn y validar el bundle de Wrangler/Workers.
- No inferir RP ID u origin de cabeceras Host no confiables.
- Exigir `userVerification: required`.
- Aplicar rate limit a las ceremonias públicas de login.
- No guardar desafíos en texto plano ni aceptar desafíos vencidos o repetidos.
- No modificar registros comerciales para validar la función.

## Certificación pendiente

- Las pruebas de contrato, la suite general, el bundle Worker, el smoke test API y JB Expert QA se ejecutan en CI.
- Sigue siendo necesaria una prueba final desde un navegador y dispositivo real para registrar una Passkey y confirmar la experiencia del autenticador del teléfono. Las pruebas automatizadas no pueden certificar el sensor biométrico físico del dispositivo.
