# Integración de motores — Perfumería JB

## Objetivo

Mantener la página de Perfumería JB ligera y separada de los motores que la revisan o aportan lógica de recomendación. Los motores se consumen desde el repositorio público `JASBH121101/JB-Expert-QA`; no se copian sus fuentes al código de la tienda.

## Motores seleccionados

### 1. JB Expert QA — integración activa

Se ejecutará como control de calidad en GitHub Actions, usando una revisión fijada del repositorio de motores:

- Repositorio: https://github.com/JASBH121101/JB-Expert-QA
- Revisión fijada: `151f37d2fd786ac9692eae48e8c64c4ad900620e`
- Alcance: estructura y calidad del código, posibles líneas/exports sin uso, revisión estática de seguridad, archivos de configuración/dependencias y recursos de idioma.
- Cuando exista una URL pública de la tienda, se podrá lanzar la auditoría de navegador en matriz para revisar responsive, accesibilidad, interacción y capturas visuales.
- Los reportes quedan como artefactos de la ejecución de CI.

La auditoría estática no instala ni ejecuta la aplicación y no conecta a bases de datos. La búsqueda de advisories externos permanece desactivada. No se habilita revisión mediante IA ni se envían fuentes a proveedores externos.

### 2. JB Advisor Engine — reservado para la experiencia de perfumes

El motor incluye lógica específica de fragancias: normalización, perfiles, interpretación de preferencias y recomendaciones entre productos candidatos. Es apropiado para una futura función como «Encuentra tu aroma» o recomendaciones por notas, ocasión y preferencias.

No se conecta todavía al sitio público: primero debe existir un catálogo de productos con campos consistentes y debe decidirse cómo se mostrará la recomendación. El paquete está en desarrollo y su documentación indica que todavía no se ha publicado en npm. No se inventarán datos de perfumes ni se tratarán afirmaciones importadas como verificadas.

## Motores que no se incorporan al frontend

- **JB Security Guard:** se reservará para el caso de añadir un backend, Cloudflare Worker, autenticación, endpoints o recepción de archivos. No se necesita como middleware en una página estática.
- **JB Malware Engine:** no forma parte de una tienda web de perfumes; es un motor de análisis local de archivos.
- **JB Threat Lab:** es un laboratorio de pruebas controladas, no un componente que deba desplegarse con la tienda.
- **Auditoría de base de datos:** JB Expert QA podrá revisar archivos SQL/Prisma estáticamente si se agrega una base de datos. No se conecta a una base real ni modifica datos.

## Política de cambios y costos

- Esta integración vive en una rama independiente; `main` no se modifica.
- El workflow no necesita tokens, claves de IA, credenciales Cloudflare, Neon ni servicios de pago.
- El checkout del motor utiliza el repositorio público y un commit fijado para que las auditorías sean reproducibles.
- La auditoría de navegador será manual y solo contra una URL que se indique expresamente.
- No se ejecutan automáticamente cambios correctivos ni se permite que el motor modifique el código de la tienda.

## Ejecución

El workflow `.github/workflows/jb-expert-qa.yml` detecta si ya existe código fuente. Mientras el repositorio solo contenga documentación, omite el análisis de aplicación en vez de reportar falsamente un fallo de calidad. En cuanto se agreguen archivos HTML, CSS o JavaScript, corre la auditoría estática y guarda el reporte durante 7 días.

Para la inspección visual, se ejecuta manualmente el mismo workflow indicando la URL pública de la página. La revisión con IA permanece deshabilitada.

## Contrato de datos para JB Advisor Engine

La normalización del motor requiere que cada candidato tenga `id`, `name`, `productType` y un objeto `attributes`. El tipo de producto debe ser explícito, por ejemplo `perfume`, `body_mist`, `body_spray`, `traditional_attar`, `concentrated_perfume_oil`, `body_oil`, `lotion_cream` o `decant`.

Para obtener recomendaciones con más cobertura, el catálogo podrá registrar —solo cuando se conozca— familias olfativas, notas de salida/corazón/fondo, acordes, concentración, volumen en mL, precio, intensidad, proyección, estela y duración. El motor acepta campos parciales, pero los criterios sin datos no deben rellenarse por suposición y pueden reducir la cobertura de la recomendación.

Cuando se integren fichas de productos reales, cada perfume conservará su propio ID y los decants deberán apuntar al perfume original. Los datos de terceros o importados mantendrán su estado de evidencia; no se presentarán como verificados sin respaldo suficiente.

