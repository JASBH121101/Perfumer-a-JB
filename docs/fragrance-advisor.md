# Asesor de fragancias JB

## Alcance

Esta integración extrae del JB Advisor Engine únicamente los componentes del dominio Fragrance: normalización de fragancias, interpretación determinista de mensajes, coincidencia de preferencias y explicación al cliente. No incluye el adaptador de tecnología, el Tech Advisor ni el orquestador compartido que importa ambos dominios.

La lógica es determinista y local. No se llama a modelos externos ni a servicios de IA de pago.

## Flujo

1. El navegador envía el mensaje a `POST /api/advisor/fragrance`.
2. El Worker carga productos, categorías y definiciones de campos desde Neon mediante el repositorio existente.
3. Cada producto candidato pasa primero por `getPublicProductDetail()` de Site Engine; así se respetan el estado publicado, las categorías activas, la lista permitida de atributos públicos, el idioma y la configuración de fotografías.
4. El asesor filtra productos publicados dentro de la categoría/formato solicitado y evita mezclar tipos incompatibles.
5. Aplica filtros explícitos de clasificación comercial y presupuesto, si fueron expresados.
6. Normaliza los atributos públicos de Perfumería JB al contrato del motor Fragrance y calcula coincidencias.
7. Devuelve hasta tres alternativas, con razones, compatibilidad y limitaciones.

## Datos que alimentan las recomendaciones

El Admin incluye campos opcionales para completar el perfil olfativo y de uso: carácter del aroma, intensidad, proyección, estela, ocasión/momento y clima recomendado. Para que el asesor pueda evaluar restricciones como “suave” o “no hostigoso”, esos datos deben registrarse en los productos. Los registros existentes siguen siendo válidos; los campos nuevos no son obligatorios y se almacenan dentro de los atributos del producto, sin migraciones.

## Seguridad y límites

- El endpoint es de solo lectura: no modifica productos, precios, categorías, sesiones ni tablas.
- Los candidatos se obtienen mediante la misma proyección pública que utiliza el catálogo; no se usan campos privados del Admin.
- No requiere migraciones de Neon, nuevos secretos, bindings ni APIs de pago.
- La moneda del presupuesto debe coincidir con la moneda del precio almacenado; no se hacen conversiones implícitas.
- No se comparan formatos diferentes (por ejemplo, perfume frente a attar/body mist/decant).
- Si hay empate, datos insuficientes o un formato ambiguo, no se fuerza un ganador.
- El catálogo actual no dispone de un almacén de evidencia de rendimiento: duración, proyección y estela no se inventan ni se muestran como verificadas.
- Los datos olfativos del catálogo no se verifican independientemente; la puntuación es ajuste relativo a preferencias, no calidad universal.

## Fuente

Extracción interna del repositorio `JASBH121101/JB-Expert-QA`, paquete `packages/advisor-engine`, dominio Fragrance. Se conserva separado del proyecto central; las futuras mejoras del motor original deberán incorporarse mediante revisiones explícitas.
