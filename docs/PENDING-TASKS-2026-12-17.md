# Pendientes técnicos y certificación — 17 de diciembre de 2026

**Repositorio:** `JASBH121101/Perfumer-a-JB`  
**Corte:** 2026-12-17  
**Objetivo inmediato:** estabilizar el acceso Admin, certificar el registro de ventas y ampliar JB Expert QA con controles de runtime Node.js sin cambiar la arquitectura de producción ni introducir servicios de pago.

## Estado confirmado

- **PR #417 — autenticación por passkey:** fusionado en `main` mediante squash. Commit: `6c5ac5b165654cf34b32d9700fec7e00aa3ac38c`.
- La corrección comprueba que el token de sesión se haya persistido en el navegador y consulta `/api/auth/me` antes de recargar el Admin. Si la sesión no es reconocida, informa el error y evita presentar el acceso como exitoso.
- Se añadió el módulo `public/assets/admin-passkeys.js` al mapa de impacto de QA como cambio de seguridad/autenticación, con prueba de regresión en `tests/qa-scope-selector.test.mjs`.
- En el HEAD del PR #417 terminaron en **SUCCESS**: suite completa Node.js + Worker dry-run, JB Expert QA, auditoría de dependencias y smoke test API/CORS/Access.
- En el merge a `main`, el build del Worker, su despliegue y el smoke test de API reportaron **SUCCESS**.
- **No equivale a certificación de acceso real:** falta el recorrido manual del propietario en el teléfono/PWA y la comprobación del panel después de autenticarse.
- No se han cambiado contraseñas ni revocado llaves de acceso. No se han creado ni alterado ventas reales.

## Prioridad P0 — Administración y ventas

### 1. Autenticación real del propietario
Estado: **PENDING — validación de campo**

- [ ] Probar inicio de sesión por contraseña desde el navegador móvil y desde la PWA instalada.
- [ ] Probar inicio de sesión por passkey/huella y confirmar que la sesión guardada es reconocida por `/api/auth/me`.
- [ ] Comprobar persistencia de sesión en modo temporal y en «Recordar mi sesión».
- [ ] Validar expiración, cierre de sesión, rechazo de token y recuperación después de una pérdida de conectividad.
- [ ] Capturar evidencia reproducible sin registrar credenciales ni tokens.
- [ ] No declarar PASS hasta comprobar la entrada real del propietario y la carga del dashboard.

### 2. Registro de ventas end-to-end
Estado: **PENDING — no certificado en producción**

- [ ] Preparar un entorno de prueba realmente aislado (Worker y base de datos de prueba); no usar la base de datos real para ventas ficticias.
- [ ] Probar alta de venta en efectivo, transferencia y pagos mixtos.
- [ ] Verificar cálculo de subtotal, descuentos, total, saldo pendiente y abonos.
- [ ] Verificar movimiento de inventario, disponibilidad y consistencia de existencias.
- [ ] Verificar ventas a crédito, cliente, abonos y saldo de cartera.
- [ ] Probar validación de stock, cantidades inválidas, doble envío/idempotencia y fallos entre escritura de venta y pago.
- [ ] Comprobar recibo/comprobante, historial, permisos y auditoría.
- [ ] Confirmar que una venta de prueba no pueda contaminar datos reales.
- [ ] Reproducir el flujo desde un dispositivo móvil y guardar evidencia.

## Prioridad P1 — JB Runtime QA integrado en JB Expert QA

Estado: **PENDING — tarea aprobada para implementación**

**Decisión de arquitectura:** JB Runtime QA será una capacidad interna de JB Expert QA, no un motor independiente. Node.js se conserva como runtime de desarrollo, scripts y pruebas; Cloudflare Workers continúa siendo el runtime de producción. No se migrará el backend a un servidor Node.js dedicado.

### Alcance funcional

- [ ] Verificar versión de Node.js 24 en CI y compatibilidad con el requisito declarado en `package.json`.
- [ ] Validar instalación reproducible desde el lockfile y detectar dependencias fuera de versión.
- [ ] Ejecutar comprobación sintáctica y de resolución de imports para módulos JavaScript/MJS del proyecto.
- [ ] Verificar APIs Node usadas por scripts, separándolas de las APIs permitidas en Cloudflare Workers.
- [ ] Comprobar el bundle Worker con Wrangler y la configuración `nodejs_compat`.
- [ ] Ejecutar pruebas contractuales en Node y pruebas de compatibilidad/dry-run del Worker.
- [ ] Detectar rechazos de promesas no controlados, excepciones y errores de inicialización en los puntos de entrada probados.
- [ ] Validar timeouts, cancelación de peticiones y manejo de errores de red en operaciones críticas.
- [ ] Mantener secretos, credenciales, tokens y datos personales fuera de logs y artefactos.
- [ ] Publicar evidencia compacta por módulo y resultado `PASS / FAIL / PENDING`.
- [ ] Integrar el alcance del módulo en el selector de impacto de JB Expert QA para evitar auditorías omitidas o excesivas.
- [ ] Añadir pruebas de regresión para la propia política de selección y los criterios de certificación.

### Criterios de aceptación

- Runtime declarado y runtime de CI alineados.
- Lockfile respetado; ninguna dependencia nueva de pago.
- Bundle Worker validado sin confundir compatibilidad Node con un servidor Node en producción.
- Errores de arranque, imports y compatibilidad detectados antes del despliegue.
- Evidencia reproducible y alcance trazable por archivo/módulo.
- Un CI verde por sí solo no certifica autenticación real ni procesos comerciales de producción.

## Prioridad P1 — Cobertura de motores y ecosistema

- [ ] Certificar motor principal, ramas, subramas, módulos, componentes e integraciones.
- [ ] Certificar motor completo y ecosistema integrado.
- [ ] Separar pruebas funcionales, seguridad, regresión, compatibilidad y edge cases.
- [ ] Mantener estados explícitos PASS / FAIL / PENDING y evidencia reproducible.
- [ ] Evitar que una prueba sintética certifique autenticación real o ventas reales.

## Restricciones técnicas y de costo

- Mantener el plan gratuito: Node.js, GitHub Actions disponible, Cloudflare Free y herramientas locales/CI ya integradas.
- No agregar APIs pagas, suscripciones, servicios de monitoreo comerciales ni servidores dedicados.
- No cambiar credenciales, borrar datos o registrar ventas reales durante pruebas automatizadas.
- No desplegar cambios de autenticación/ventas si los checks obligatorios están fallando.
- Toda ampliación del alcance debe mapearse en JB Expert QA antes de considerarse certificada.

## Próximo orden de trabajo

1. Confirmar que Pages y Worker de `main` están publicados con el commit fusionado.
2. Completar verificación manual de acceso del propietario en móvil/PWA.
3. Certificar ventas en un entorno de datos aislado.
4. Diseñar e implementar JB Runtime QA dentro de JB Expert QA.
5. Ejecutar certificación integral y actualizar este checkpoint con evidencia y resultados reales.
