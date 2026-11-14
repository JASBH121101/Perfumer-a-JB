# Integración de motores — Perfumería JB

## Alcance

Perfumería JB es una aplicación privada de catálogo de perfumes. El motor NEXORA se incorpora como código adaptado dentro de este repositorio; no se está creando ni desplegando un producto NEXORA independiente.

## NEXORA Catalog Engine — integrado como adaptación ESM

- Origen: `JASBH121101/JB-Expert-QA`, rama `NEXORA-Core`.
- Commit fuente revisado: `d5f4cf9f66255fd268c84478552d22655fc64ebd`.
- La rama fuente contiene una aplicación Laravel/PHP. Perfumería JB conserva su runtime JavaScript/ESM; se portó la lógica y el contrato de catálogo pertinentes, no la aplicación PHP.
- Plantilla adaptada: Perfumes, Body mist, Sets y Decants.
- Incluye claves estables, etiquetas ES/EN, campos tipados, reglas de categoría, búsqueda de campos públicos y proyección pública con allowlist.
- Decants es una extensión de Perfumería JB: exige un perfume de origen existente y activo/publicado, y volumen positivo en mL.
- Implementación en `src/engines/nexora/`; pruebas en `tests/nexora-perfumery-engine.test.mjs`.

No se copiaron el backend Laravel, el instalador VPS, el panel multi-rubro, la demo que persiste en localStorage ni dependencias Composer. El motor adaptado no implementa persistencia ni crea una base de datos; la capa de almacenamiento propia de Perfumería JB será quien guarde los productos. No usa servicios externos, IA remota ni conversión cambiaria.

## JB Expert QA — integración activa

- Repositorio: https://github.com/JASBH121101/JB-Expert-QA
- Revisión fijada: `151f37d2fd786ac9692eae48e8c64c4ad900620e`
- GitHub Actions ejecuta pruebas locales y auditoría estática de solo lectura.
- La política del proyecto está en `jb-expert-qa.config.json`.
- La auditoría visual/browser requiere una URL pública y activación deliberada; no se declara superada en esta integración.

No se modifican archivos del repositorio de motores. No se usan tokens, proveedor externo de IA, bases de datos remotas ni servicios de pago.

## JB Advisor Engine — puente preparado

- Adaptador: `src/engines/advisor-bridge.mjs`.
- Dominio: `fragrance`; transforma registros del catálogo y llama a `advisor.advise()` mediante inyección de dependencia.
- Solo envía productos activos/publicados compatibles con recomendaciones individuales. Los Sets y borradores no se envían como candidatos de perfume.
- Requiere entre 2 y 4 candidatos válidos.
- No inventa notas, concentración, duración, proyección ni rendimiento.
- USD y NIO se conservan en sus campos respectivos; no hay conversión.

**Límite actual:** el paquete Advisor Engine todavía no está publicado como dependencia consumible. El puente y sus pruebas están preparados, pero la aplicación debe proporcionar una instancia real de `AdvisorCore` cuando exista una distribución estable.

## JB Security Guard — reservado

No se instala como middleware en el frontend. Se evaluará si Perfumería JB incorpora backend, endpoints, autenticación, sesiones o cargas remotas. Mientras tanto, JB Expert QA realiza revisión estática de seguridad.

## JB Malware Engine y JB Threat Lab — fuera del runtime

Son herramientas de análisis independientes. No se despliegan dentro del catálogo de perfumes.

## Respaldo e intercambio de catálogo

### JSON — formato principal

- Formato: `com.jb.perfumeria.catalog-export`
- Versión inicial: `schemaVersion: 1`
- Incluye productos, categorías, marcas, configuración, atributos, etiquetas, imágenes por ruta y precios con su moneda original.
- Preserva los atributos dinámicos de las plantillas y las relaciones de decants.

### CSV — formato tabular complementario

- Transporta columnas habituales del catálogo, propiedades de perfumería, sets, decants, moneda, etiquetas y rutas de imágenes.
- Los atributos de lista se codifican como arreglos JSON dentro de cada celda.
- CSV es complementario; JSON es el respaldo integral y conserva atributos adicionales no incluidos como columnas CSV.
- Las imágenes no se incrustan: se conservan sus rutas relativas y los archivos físicos se respaldan por separado.

## Seguridad, costos y ramas

- Los cambios permanecen en `integration/perfumeria-jb-qa-engines`.
- `main` no se modifica ni se integra automáticamente.
- Los repositorios de motores son solo fuente de lectura.
- No se activan servicios de pago, credenciales ni proveedores externos.
- Las pruebas visuales remotas requieren autorización y URL explícita.

## Ejecución local

```bash
node --test tests/*.test.mjs
```

El workflow ejecuta pruebas antes del análisis estático; los reportes se guardan como artefactos.

## Adaptación nueva: Admin y Site

Se incorporan dos módulos JavaScript ESM basados en las responsabilidades documentadas por las ramas NEXORA-Admin y NEXORA-Site-Engine, que comparten la aplicación Laravel dentro del repositorio de motores:

- `src/engines/admin-engine.mjs`: prepara y valida formularios; crea/actualiza/elimina productos; crea categorías y cambia su estado; conserva borrador/publicado, campos tipados y precios de monedas habilitadas. Utiliza un contrato de repositorio inyectado.
- `src/engines/site-engine.mjs`: proyecta únicamente productos activos/publicados, categorías activas, atributos autorizados, búsqueda, filtros, orden, paginación, detalles y contactos WhatsApp.
- `src/engines/index.mjs`: punto de entrada común para Catalog, Admin, Site y Advisor.
- `tests/admin-engine.test.mjs` y `tests/site-engine.test.mjs`: pruebas de reglas administrativas y proyección pública.

Estos módulos son lógica de dominio ESM, no una aplicación terminada. La capa anfitriona todavía debe implementar persistencia real, autenticación, autorización, carga/almacenamiento de imágenes e interfaz. Los motores fuente y `main` permanecen sin modificar.
