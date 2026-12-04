# Code Quality — diagnóstico inicial (Bloque 1)

**Repositorio:** JASBH121101/Perfumer-a-JB  
**Base:** main en `963a2105268567bc040a57b8ecd2dd52067f3a1f`  
**Fecha:** 2026-12-04  
**Auditor:** inspección estática del código fuente + referencia al último informe JB Expert QA.

## Hallazgos observados

| Archivo | Tamaño aproximado | Líneas | Funciones declaradas |
|---|---:|---:|---:|
| `public/assets/admin-v2.js` | 218,826 caracteres | 3,539 | 171 |
| `public/assets/admin.js` | 16,522 caracteres | 265 | 20 |
| `public/assets/store.js` | 29,303 caracteres | 709 | 25 |
| `public/assets/product-detail-page.mjs` | 11,031 caracteres | 180 | 1 |
| `src/engines/site-engine.mjs` | 13,493 caracteres | 321 | 14 |

### Prioridades

1. **Alta — concentración de responsabilidades:** `admin-v2.js` agrupa 171 funciones en un solo módulo y concentra flujos de catálogo, compras, inventario, finanzas, imágenes y navegación. Conviene extraer unidades cohesivas, preservando contratos y orden de inicialización.
2. **Media — legibilidad:** se detectaron líneas extensas de más de 400 caracteres dentro de `admin-v2.js`. Revisarlas al tocar cada área, evitando reformateos masivos sin beneficio funcional.
3. **Media — testabilidad:** las funciones puras mezcladas con el módulo de interfaz son más difíciles de probar aisladamente. Se inicia separación de utilidades puras con pruebas directas.
4. **Control — duplicación:** el escaneo de declaraciones de funciones no encontró nombres duplicados dentro de los cinco archivos inspeccionados. Esto no descarta duplicación lógica entre archivos.
5. **Control — seguridad:** el uso de `innerHTML` observado requiere revisión contextual de escape/sanitización, pero no se clasifica automáticamente como vulnerabilidad. No se modifica en estos bloques sin análisis de flujo de datos.

## Alcance ejecutado en Bloque 2

Se extraen tres funciones puras de `admin-v2.js` a `admin-formatting.mjs`:
- `formatFileSize`
- `toDateTimeLocal`
- `fromDateTimeLocal`

Se conserva la lógica de conversión existente y los mensajes de validación. El módulo nuevo se incorpora al precache del Service Worker y se incrementa la versión de caché para evitar servir una copia antigua.

## Límites del diagnóstico

- La cifra global de Code Quality de referencia fue 45/100 en el informe anterior. No se atribuye esa puntuación a un único archivo.
- Este inventario no sustituye el informe detallado del auditor con reglas y severidades.
- No se aplicaron cambios en Neon, Cloudflare Worker ni datos productivos.
