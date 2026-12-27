# MAISON JB Admin PWA — Notificaciones Push

## Objetivo

El Admin PWA es el destino principal de las notificaciones operativas. La PWA debe poder recibir alertas con el panel cerrado, sujeto a los permisos y capacidades del navegador/dispositivo. El centro de notificaciones mantiene el historial dentro del Admin.

## Alcance de la fase 1

- Registro y revocación de suscripciones Push por usuario administrativo.
- Persistencia del centro de notificaciones, contador de pendientes y estados leído/resuelto.
- Web Push estándar (VAPID + cifrado AES-128-GCM, codificación aes128gcm).
- Notificación de prueba desde el Admin.
- Click en la notificación abre el Admin PWA.
- El payload de bloqueo es deliberadamente genérico: no contiene nombre, teléfono, contenido del mensaje ni otros datos del cliente.
- Compatibilidad progresiva: si el navegador no admite Push, el centro de notificaciones sigue disponible al abrir el Admin.

## Configuración pendiente del Worker

Configurar como secretos/variables del Worker API, nunca en archivos del repositorio:

- WEB_PUSH_VAPID_PUBLIC_KEY: clave pública P-256 en Base64URL.
- WEB_PUSH_VAPID_PRIVATE_KEY: clave privada PKCS#8 en Base64URL; guardar como secreto.
- WEB_PUSH_SUBJECT: contacto mailto real o URL HTTPS de MAISON JB.

El endpoint GET /api/push/public-key expone exclusivamente la clave pública y el estado de configuración. La clave privada nunca se devuelve.

## Migración

0045_maison_jb_admin_push_notifications.sql crea tablas para suscripciones y notificaciones. La migración no se ejecuta automáticamente desde esta rama y no se aplica a Neon durante la fase de desarrollo.

## Validación manual cuando se habilite el entorno

1. Fusionar primero las ramas base requeridas y ejecutar la migración aprobada.
2. Configurar las tres variables VAPID en el Worker de API.
3. Abrir el Admin PWA en HTTPS e iniciar sesión.
4. Seleccionar Activar notificaciones y aceptar el permiso del navegador.
5. Enviar la notificación de prueba.
6. Confirmar recepción con la PWA en segundo plano y, si el sistema lo permite, cerrada.
7. Abrir la alerta, confirmar que dirige al Admin y verificar el historial y contador.
8. Revocar el permiso en el navegador y comprobar el comportamiento de recuperación.

## Contrato de avisos del Automation Engine

El módulo `src/platform/admin-notification-events.mjs` prepara el despacho de alertas operativas para el consumidor del Automation Engine:

- Solicitud explícita de asesor → `advisor_requested`.
- Reclamo → `complaint` (prioridad crítica).
- Pago informado/comprobante → `payment_proof`.
- Modo manual o automatización pausada → `manual_handoff`.
- Escalamiento por información faltante o excepción → `bot_escalation`.

Los mensajes automáticos normales y las preguntas de aclaración no generan alertas. El módulo resuelve destinatarios activos con permiso `orders.read` (incluido el propietario), guarda una notificación por cuenta y envía Push genérico a sus dispositivos registrados. Los errores o expiraciones de Push no eliminan el aviso persistido.

El webhook del Automation Engine registra una fila en `automation_admin_alert_events` después de pasar la validación de firma y la compuerta de idempotencia. El Worker programado consume el outbox cada minuto:

- Reserva cada alerta con un lease de cinco minutos y bloqueo `FOR UPDATE SKIP LOCKED`, para que dos ejecuciones solapadas no procesen la misma fila a la vez.
- Crea una notificación persistente por administrador usando `source_event_id` como clave idempotente.
- Envía Push genérico solo si hay una suscripción activa y VAPID está configurado.
- Reintenta fallos con backoff exponencial, hasta diez intentos; después deja el evento en `dead_letter`.
- Un fallo Push conserva la notificación del Admin y reintenta la entrega usando el mismo ID de evento y de notificación.

Los avisos no incorporan nombre, teléfono ni contenido del cliente. Los mensajes automáticos normales y las preguntas de aclaración no generan alertas.

## Cobertura de QA

- JB Expert QA está habilitado para pull requests que tengan como destino la rama consolidada MAISON JB y la rama del Automation Engine.
- La previsualización sintética devuelve Push deshabilitado y exige sesión Admin para leer la bandeja de notificaciones.
- Las pruebas incluyen contratos del webhook/outbox, idempotencia de notificaciones, reintentos, dead-letter y compilación Worker sin despliegue.

## Restricciones y activación pendiente

- La migración 0044 (Automation Engine) y la 0045 (Admin Push) son aditivas, pero ninguna se ha aplicado a Neon.
- No se han configurado `META_VERIFY_TOKEN`, `META_APP_SECRET`, claves VAPID ni `WEB_PUSH_SUBJECT` como secretos/variables del Worker.
- El cron de un minuto está declarado en `wrangler.api.toml`, pero no está activo en producción porque no se ha desplegado este Worker ni aplicado las migraciones.
- No se envían mensajes reales a WhatsApp o Messenger. El webhook solo persiste decisiones y respuestas salientes en el outbox; el adaptador Graph API todavía no está habilitado.
- WhatsApp y Messenger requieren una integración Meta autorizada y políticas de entrega propias antes de cualquier envío.
- La expiración HTTP 404/410 elimina la suscripción Push obsoleta.
- La notificación persistente del Admin es la fuente de registro; Push es solo un canal de aviso y no la sustituye.
