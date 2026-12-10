# Release MAISON JB — 2026-12-10

## Código integrado

- PR #265 — navegación y filtros de catálogo. Merge: `3fd18b215fa2cef2932e13ee49a4ad1ce8949cbf`. Recertificación post-merge JB Expert QA: SUCCESS.
- PR #266 — centrado del hero MAISON JB en escritorio. Merge: `00a2f37f9b485c55203c331f6f1526c290baa1e7`. Recertificación post-merge JB Expert QA: 37/37 pasos SUCCESS; Product Image Framing/PDF: SUCCESS.
- SVG maestro conservado. Trazado dentro del viewBox; la corrección modifica únicamente el grid CSS del hero.

## Worker de producción

- Script: `perfumeria-jb-stage`.
- Versión activa: `be00dc63-2c30-4e5b-9be1-d3ded45e5ac5`.
- Deployment: `50820044-fa2f-414e-b864-8edba82ded0d`.
- Tráfico activo: 100 %.
- Bundle de Worker creado por el workflow de GitHub Actions desde el merge #265 y publicado mediante Cloudflare.
- Se conservaron los tres bindings `secret_text`, el bucket R2 `perfumeria-jb-assets`, los cuatro rate limits y las variables públicas. No se leyeron ni rotaron secretos.

## Pages y política de publicación

- Pages project: `perfumeria-jb`, producción desde `main`.
- `production_deployments_enabled=true`; `preview_deployment_setting=none`.
- Este commit dispara el deployment del catálogo con los cambios ya fusionados.
- PR #267 formaliza el deploy automático del Worker después de merges que cambien `src/**`, dependencias o el propio workflow. Conserva el deploy manual alternativo.
- No se ejecutaron migraciones Neon, escrituras de datos en Neon/R2 ni cambios de secretos/bindings.

Este archivo registra el release y sirve como evidencia de la publicación; no forma parte del directorio estático `public/` servido al cliente.

## Activación del deploy automático Pages

- Se habilitaron tanto el indicador heredado `deployments_enabled=true` como `production_deployments_enabled=true` para compatibilidad del proyecto Pages.
- `preview_deployment_setting=none`; no se activan previews.
- Este cambio documental en `main` genera un nuevo evento de push después de habilitar ambos indicadores.
