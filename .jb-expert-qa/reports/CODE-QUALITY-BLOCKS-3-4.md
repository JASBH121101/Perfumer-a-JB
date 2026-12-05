# Code Quality — Bloques 3 y 4

## Bloque 3 — Estándares y consistencia

- Se movieron las constantes de infraestructura HTTP y autenticación del Worker a `src/worker/config.mjs`, con nombres por dominio y valores compartidos: cabeceras JSON, límite del cuerpo, hash dummy de autenticación, umbrales de intentos de login, patrón de usuario y orígenes permitidos.
- Las cabeceras y la lista base de orígenes quedan congeladas para evitar mutaciones accidentales durante una solicitud.
- Se retiró una duplicación confirmada en el fixture de `tests/catalog-application.test.mjs`: los métodos `saveBusinessContact` y `deleteBusinessContact` estaban declarados dos veces de forma idéntica; se conserva una sola implementación.
- No se eliminaron declaraciones cuya falta de uso solo estuviera sugerida por heurísticas. Esos casos requieren revisar referencias indirectas antes de borrarse.

## Bloque 4 — Manejo de errores y robustez

- Se centralizó la decodificación de parámetros de ruta. Una secuencia porcentual inválida produce un error HTTP 400 explícito, no un error interno 500.
- Se normalizó el mapeo de errores de validación: solo los `TypeError` esperados se convierten en respuestas 400; los errores inesperados se propagan al manejador global y conservan la respuesta 500.
- Se preservaron los conflictos de recepción y abonos de compras como respuestas 409 específicas.
- Los fallos secundarios al ejecutar `ROLLBACK` ahora se registran estructuradamente, sin reemplazar la excepción original que hizo fallar la transacción.
- Los fallos al cerrar una conexión Neon creada para la solicitud se registran como advertencia, en lugar de descartarse silenciosamente.
- Se añadieron pruebas para rutas con codificación inválida y para conservar el error original cuando también falla el rollback.

## Límites de seguridad y alcance

- Sin cambios de lógica comercial, contratos públicos, esquemas o migraciones.
- Sin consultas ni escrituras a Neon.
- Sin cambios en Supabase, R2, secretos, recursos Cloudflare o despliegues.
- No se cambiaron reglas ni umbrales de JB Expert QA.

## Certificación

La implementación queda pendiente de la ejecución completa de pruebas y JB Expert QA sobre esta rama. No se considera certificada hasta que las validaciones automáticas obligatorias terminen correctamente.
