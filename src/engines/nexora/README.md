# NEXORA Catalog Engine — adaptación para Perfumería JB

Este es el motor de catálogo de NEXORA adaptado e incorporado **dentro del proyecto privado Perfumería JB**. No constituye un producto NEXORA independiente.

## Procedencia verificada

- Repositorio fuente: JASBH121101/JB-Expert-QA
- Rama fuente: NEXORA-Core
- Commit fuente revisado: d5f4cf9f66255fd268c84478552d22655fc64ebd
- Snapshot del catálogo NEXORA en esa rama: c83f4297f12fc3f804d396b3d3e4203cc8d4e7ae
- Referencias: engines/nexora/application/docs/DYNAMIC-CATALOG-ENGINE.md, docs/architecture/template-engine.md y app/Modules/Setup/Services/TemplateCatalog.php

## Adaptación aplicada

- Plantillas de Perfumes, Body mist y Sets del motor fuente.
- Campos tipados, grupos de información, claves estables y rótulos ES/EN.
- Validación de producto según categoría; los atributos no compatibles se rechazan.
- Proyección pública mediante lista permitida; los campos internos/desconocidos no se exponen.
- Búsqueda con atributos públicos marcados como buscables.
- Extensión propia para Decants: relación obligatoria con un perfume existente y activo/publicado, más volumen positivo en mL.

## Límites deliberados

El repositorio fuente contiene una aplicación Laravel/PHP y una demo de navegador que almacena datos en localStorage. Perfumería JB conserva su runtime JavaScript/ESM, por lo que se portó la lógica de catálogo pertinente. No se importó la aplicación Laravel, su instalador, el panel multi-rubro, la demo localStorage ni sus dependencias Composer. El motor adaptado no implementa persistencia: usa la capa de almacenamiento propia de Perfumería JB.

## API

- getNexoraPerfumeryTemplate(locale)
- validateNexoraPerfumeryProduct(product, { products })
- projectNexoraPublicProduct(product, locale)
- searchNexoraPerfumeryCatalog(products, filters)
- getNexoraPerfumeryEngineInfo()

No llama servicios externos, no usa IA remota ni convierte divisas. Los precios conservan su moneda original.
