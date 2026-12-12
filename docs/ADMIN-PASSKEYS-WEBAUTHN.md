# MAISON JB — diseño de autenticación Passkeys (WebAuthn)

## Objetivo y límites

Agregar autenticación de administrador con Passkeys/WebAuthn usando el autenticador de plataforma del dispositivo (por ejemplo, huella, rostro o PIN del sistema). El servidor almacena únicamente identificador de credencial, clave pública y metadatos de uso. No recibe ni almacena huellas, imágenes faciales ni plantillas biométricas.

La contraseña seguirá disponible como método alternativo y para recuperación. La sesión administrativa conserva el vencimiento deslizante de diez minutos ya desplegado.

## Estado de esta entrega

Esta rama añade únicamente el esquema aditivo y esta especificación. No contiene todavía endpoints WebAuthn, validación criptográfica ni interfaz de enrolamiento/login. La migración no se ha aplicado a Neon y no debe ejecutarse hasta que la implementación y las pruebas estén aprobadas.

## Modelo de datos

- admin_passkey_credentials: credencial WebAuthn, usuario propietario, clave pública codificada, contador de firma, transportes y metadatos del autenticador.
- admin_webauthn_challenges: challenge de un solo uso, propósito, asociación a usuario/sesión cuando aplique, expiración y huella del flujo. Nunca guardar el challenge en texto plano.

## Flujo requerido

### Registro de una Passkey

1. Exigir sesión de administrador válida y permiso de seguridad.
2. Generar challenge criptográficamente aleatorio, con expiración breve y ligado al usuario y a la sesión actual.
3. Validar origin y RP ID contra configuración explícita del entorno.
4. Verificar respuesta de registro (challenge, origin, RP ID, tipo de credencial, attestation y user verification).
5. Persistir credential ID, clave pública, contador y metadatos en una transacción.
6. Consumir el challenge incluso si la verificación falla; impedir replay.

### Inicio de sesión con Passkey

1. Generar challenge anónimo de corta duración y emitir identificador de flujo en cookie segura HttpOnly.
2. Verificar assertion con challenge, origin, RP ID, firma, user verification y contador.
3. Resolver el usuario únicamente desde la credencial registrada; exigir que esté activo.
4. Consumir challenge atómicamente, actualizar contador/último uso y crear sesión de diez minutos.
5. Mantener contraseña como fallback. No enumerar usuarios ni revelar si existe una credencial.

### Gestión y recuperación

- Listar y revocar credenciales desde Seguridad, requiriendo reautenticación para revocar la última credencial.
- No permitir enrolamiento anónimo ni de un usuario distinto al de la sesión.
- Registrar eventos de seguridad sin incluir challenge, assertion, clave pública completa ni secretos.
- Si una credencial no está disponible, ofrecer acceso por contraseña y enrolamiento posterior.

## Requisitos de seguridad y compatibilidad

- Usar una implementación WebAuthn mantenida y compatible con Cloudflare Workers; no escribir parser CBOR/COSE ni verificación de firmas propia.
- Fijar dependencias y lockfile; probar build real en el runtime Workers.
- RP ID y origins explícitos; no inferirlos de cabeceras Host no confiables.
- Challenges de un solo uso, TTL breve, asociación de flujo y protección contra replay.
- Exigir userVerification: required; no afirmar que se usó huella: el autenticador puede usar biometría o PIN del dispositivo.
- Mantener sesiones de servidor con TTL deslizante de 600 segundos.
- No migrar ni modificar datos de producción durante auditoría y desarrollo.

## Criterios de aceptación

- Registro solo con sesión autorizada.
- Login exitoso con credencial válida y usuario activo.
- Rechazo de challenge expirado, repetido, incorrecto o de otro origin/RP.
- Rechazo de firma inválida y credencial desconocida sin filtrar datos.
- Contador y último uso actualizados de forma segura.
- Contraseña y cierre de sesión continúan funcionando.
- Tests unitarios, integración Worker, QA responsive y prueba real en navegador/dispositivo.
