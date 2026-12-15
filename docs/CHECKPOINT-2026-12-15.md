# CHECKPOINT — MAISON JB + JB Expert QA
**Fecha de corte:** 15-dic-2026 21:10 UTC  
**Repositorio de aplicación:** [Perfumería JB](https://github.com/JASBH121101/Perfumer-a-JB)  
**Repositorio del motor:** [JB Expert QA](https://github.com/JASBH121101/JB-Expert-QA)  
**PR de mantenimiento:** [#368 — retirar artefactos PDF A4 y actualizar QA](https://github.com/JASBH121101/Perfumer-a-JB/pull/368)  
**Rama:** `maintenance/qa-checkpoint-disable-pdf-a4-artifacts-v2-20261215`  
**Base de la PR:** `main` · `1e6267d2480474af809240711934a336e657ba17`  
**HEAD de código y workflow validado:** `47355dc882417c68d9e596a1a1515f452348b842`  
**Estado:** Draft · abierta · mergeable · sin merge · sin despliegue. 9 archivos cambiados; consultar el HEAD y conteo de commits vivo en GitHub.

> Este documento es el checkpoint vigente. Las secciones antiguas de este README y los estados históricos de PR/run no deben interpretarse como estado actual.

## 1. Fusiones verificadas

| Repositorio | PR | Estado real | Merge commit |
|---|---|---|---|
| Perfumería JB | [#359 — MAISON JB](https://github.com/JASBH121101/Perfumer-a-JB/pull/359) | **Merged** · 15-dic-2026 18:48 UTC | `11c18fcc48ab37fb2d2c3d3ef9275eaf346717c1` |
| JB Expert QA | [#318 — JBAE private Cloudflare Worker](https://github.com/JASBH121101/JB-Expert-QA/pull/318) | **Merged** · 15-dic-2026 18:48 UTC | `4c6c75db9e96f3afe17c211b730c08949c3a6c29` |

PR #359 incorporó navegación integrada, Admin compacto, operaciones inline, visor de producto y zoom, flujo comercial desde ficha, carrusel inicial y UI/API protegida del asesor. La conversión visual de ocho flujos Admin a vistas integradas está en código; eso no certifica que cada operación guarde, confirme y respete permisos correctamente.

## 2. Estado JBAE y conexión Cloudflare

- Worker: `jbae-fragrance`.
- Despliegue Cloudflare observado: deployment `6ddeff3b-99c3-499d-b99e-046b71f619da`, versión activa al 100%.
- Binding observado: `JBAE_FRAGRANCE`, entrada desde Worker `perfumeria-jb-stage`.
- Hostname público workers.dev deshabilitado.
- La conexión comprobada es desde el Worker de staging; no asumir que el Worker de producción está conectado sin comprobarlo por separado.
- El adaptador inicial busca en el snapshot local Scento fechado 2026-10-29. Sus afirmaciones conservan estado `reported`; no equivalen a investigación en vivo ni a datos verificados independientemente.
- No publica `@jb/advisor-engine` en npm y mantiene metadata `UNLICENSED`. El uso interno del propietario no se bloquea por ello.

### CI posterior al merge de JBAE

En el commit de merge #318: Core validation, Security QA y JB Engines Certification terminaron SUCCESS. El dry-run de Wrangler también pasó. El workflow de bundle terminó FAILURE en el paso de publicación de la rama `jbae-worker-dist`: el comando `find -exec` tiene sintaxis inválida. La etapa de deploy de GitHub Actions no desplegó porque no había `CLOUDFLARE_API_TOKEN`; el despliegue activo se verificó aparte en Cloudflare. Corregir el publicador del bundle como trabajo separado.

## 3. Estado CI de Perfumería JB

En el commit de merge #359, los workflows de smoke test de API, pruebas de imágenes y JB Expert QA terminaron SUCCESS.

En el push posterior a main, el workflow `Build Perfumería JB API bundle` falló en dos contratos de `tests/main-branch-qa-completeness.test.mjs`: 1.310 pruebas pasaron y 2 fallaron. Los asserts estaban acoplados a una forma anterior del selector y a una expectativa genérica de `src/`. PR #368 actualiza esos contratos para comprobar el mapa explícito vigente. El resultado aún debe confirmarse en CI sobre el HEAD nuevo.

- [Ejecución fallida de build/API](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49617125819).
- [Ejecución post-merge JBAE](https://github.com/JASBH121101/JB-Expert-QA/actions/runs/49619332717).

## 4. Retirada de artefactos PDF A4 en PR #368

**Alcance deliberadamente limitado:** retirar la auditoría visual PDF A4 de GitHub Actions y sus artefactos. No eliminar la función comercial que genera el catálogo PDF.

Cambios incluidos en la PR:
- Se elimina el paso Chromium que generaba el PDF A4 sintético y sus capturas.
- Se elimina el upload `product-image-pdf-a4-evidence`.
- Se quita la ruta de evidencias PDF A4 del artefacto general de QA.
- Se retira `.github/workflows/pdf-a4-focused.yml`.
- Se retiran `scripts/audit-catalog-pdf-layout.mjs` y su prueba contractual exclusiva.
- Se elimina `pdfLayout` y `run_pdf_layout` del mapa de impacto.
- Cambios de catálogo PDF conservan los contratos comerciales, incluido `tests/catalog-pdf.test.mjs`, sin disparar la generación visual A4.

**No tocar:** generador comercial, diseño/campañas PDF del Admin, descarga/exportación del catálogo y distribución por WhatsApp/Facebook.

### Artefactos históricos comprobados

- Run [49612427113](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49612427113): artefacto general `perfumeria-jb-qa-reports`, ID `16915985255`, 28.261.227 bytes, con expiración 16-dic-2026 18:18:40 UTC. En ese run la auditoría visual A4 estaba omitida; no se debe describir este artefacto como un paquete A4 confirmado.
- Run [49617125819](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49617125819): la consulta de artefactos no devolvió artefactos.
- En los runs inspeccionados no apareció ningún artefacto A4 específico: el artefacto general de QA no debe borrarse porque contiene reportes no-A4 y la auditoría A4 estaba omitida. El run 49648178141 y el run 49648178168 no publicaron artefactos. No se borró el paquete general histórico. La conexión GitHub disponible permite enumerar/descargar artefactos, pero no expone el endpoint de borrado; ese paquete general expira automáticamente el 16-dic-2026 18:18:40 UTC. PR #368 impide nuevas generaciones una vez fusionada.

### Validación de PR #368 — último sondeo

- Primer run [49647746043](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49647746043), JB Expert QA: **FAIL** en el guard de alcance, antes de ejecutar las suites. El selector marcó como no mapeadas las tres rutas eliminadas (workflow A4, auditor A4 y test de contrato A4). No fue un fallo de funcionalidad comercial ni de las pruebas unitarias.
- Run [49647746236](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49647746236), Product Image Cutout, Framing, Storefront and PDF tests: **SUCCESS**. Esto confirma que los contratos del PDF comercial siguen pasando en ese workflow.
- Corrección verificada: el selector clasifica esas tres rutas retiradas como cambios de política QA y ejecuta los contratos afectados, sin activar auditorías de navegador ni permitir que otras rutas desconocidas pasen inadvertidas.
- Run [49648178141](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49648178141), JB Expert QA: **SUCCESS** sobre `47355dc`. El guard de alcance pasó; dos pruebas contractuales seleccionadas pasaron; las auditorías no afectadas se omitieron.
- Run [49648178168](https://github.com/JASBH121101/Perfumer-a-JB/actions/runs/49648178168), Product Image Cutout, Framing, Storefront and PDF tests: **SUCCESS** sobre `47355dc`. Incluye los contratos del PDF comercial.
- Auditoría independiente de dependencias: **SUCCESS**; instalación y npm audit se omitieron correctamente porque no hubo cambios en manifiestos/lockfiles.
- Auditoría independiente de dependencias: **SUCCESS**, correctamente omitida porque no cambiaron manifiestos/lockfiles.

## 5. Estado funcional y pendientes

| Área | Estado actual | Próxima validación |
|---|---|---|
| Admin compacto y navegación integrada | Implementado en código | E2E móvil/desktop sobre el HEAD final |
| Ocho operaciones Admin inline | UI integrada | Confirmar formularios, cierre, abonos, persistencia, permisos y retorno |
| Visor de fotografías | Implementado | Pinch/pan móvil, rueda hacia cursor en PC y restauración del scroll |
| Flujo comercial desde ficha | Implementado en código | E2E de pedido, stock, validaciones, WhatsApp y retorno |
| Carrusel manual/automático/inteligencia inicial | Implementado | Pausa, movimiento reducido, fallback y orden explicable |
| Segunda etapa inteligente del carrusel | Pendiente | Ocasiones, demanda y temporada solo con señales disponibles |
| JBAE | Worker desplegado y binding de staging observado | E2E de búsqueda desde Admin; sin auto-guardado |
| JBAE búsqueda externa en vivo | No incluida en el Worker inicial | Diseñar providers separados, evidencia y revisión humana |
| PDF comercial | Se conserva | Regresión funcional; sin render A4 en CI |
| Artefactos A4 de QA | Retirada en PR #368, pendiente de merge | Confirmar que CI no publica ni genera evidencia A4 |
| Certificación integral | Pendiente | Todos los niveles y componentes sobre un único SHA |

**Incidencia Admin reportada:** botón cerrar en Gestionar y ausencia de confirmación de abono. Debe auditarse y reproducirse en un entorno de prueba; no marcar como corregido por la conversión a vistas inline.

## 6. PRs de MAISON JB aún abiertos

Revisar solapamientos antes de integrar; no fusionar en bloque:
- [#354](https://github.com/JASBH121101/Perfumer-a-JB/pull/354) — buscador oscuro.
- [#339](https://github.com/JASBH121101/Perfumer-a-JB/pull/339) — detalle de bordes/recorte.
- [#333](https://github.com/JASBH121101/Perfumer-a-JB/pull/333) y [#332](https://github.com/JASBH121101/Perfumer-a-JB/pull/332) — selector de escenarios fotográficos; revisar duplicidad.
- [#320](https://github.com/JASBH121101/Perfumer-a-JB/pull/320) — encuadre.
- [#305](https://github.com/JASBH121101/Perfumer-a-JB/pull/305) — procesamiento de transparencias.
- [#303](https://github.com/JASBH121101/Perfumer-a-JB/pull/303) — Luxury Hybrid / hero.
- [#264](https://github.com/JASBH121101/Perfumer-a-JB/pull/264) y [#262](https://github.com/JASBH121101/Perfumer-a-JB/pull/262) — filtros; revisar solapamiento.

## 7. Política de certificación obligatoria

1. Certificar motor principal, ramas, subramas, módulos, componentes e integraciones según el impacto real.
2. Ejecutar pruebas funcionales, seguridad, regresión, compatibilidad y casos límite aplicables.
3. Cada resultado debe registrar PASS / FAIL / PENDING con SHA reproducible y evidencia.
4. CI verde de una selección parcial no equivale a certificación integral.
5. No fusionar ni desplegar por inferencia: todos los checks requeridos deben corresponder al HEAD exacto y debe existir aprobación del propietario.
6. No usar datos reales de Neon/R2 para pruebas destructivas; fixtures o entornos aislados.

## 8. Siguiente secuencia

1. Esperar y revisar CI de PR #368 sobre el SHA exacto.
2. Corregir cualquier fallo sin ampliar suites ajenas al impacto.
3. Confirmar en el diff que el PDF comercial sigue intacto y no queda ningún productor/upload A4.
4. Fusionar PR #368 solo con checks requeridos en SUCCESS y autorización expresa.
5. Auditar el fallo Admin de cerrar/abono en lectura primero; después corregir y certificar el flujo afectado.
6. Corregir el publicador de bundle JBAE.
7. Probar JBAE end-to-end desde Admin en staging y después comprobar por separado producción.
8. Reconciliar PRs fotográficos/filtros duplicados y completar la certificación integral.

---
**Regla de checkpoint:** actualizar este documento con fecha, SHA, run IDs y estados verificables después de cada bloque. No reutilizar estados históricos como evidencia del HEAD actual.
