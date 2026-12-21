# Adaptaciones de JB Collection al Admin de MAISON JB

## Auditoría de arquitectura

**Origen de referencia:** JASBH121101/Cat-logo (JB Manager / JB Collection).  
**Destino:** JASBH121101/Perfumer-a-JB (MAISON JB).

JB Collection utiliza un shell administrativo con navegación lateral y módulos auxiliares separados para flujos especializados, accesibilidad, mensajería y herramientas de catálogo. Su lista administrativa también demuestra dos patrones reutilizables: filtros por taxonomía y un detector de posibles coincidencias que ofrece revisión manual sin bloquear el registro.

MAISON JB ya tiene una arquitectura de Admin más específica para el negocio: navegación de 13 rutas, sub-vistas por operación, wizard de producto en tres pasos, módulos de analítica, inventario, compras, clientes, créditos, seguridad y herramientas de fotografía. Por eso no conviene sustituir su shell ni copiar el admin.js de JB Collection. La adaptación debe respetar los modelos de MAISON JB, su API segura y sus módulos existentes.

## Adaptaciones incluidas en esta rama

1. **Búsqueda de catálogo enriquecida:** incorpora a la búsqueda los atributos de perfumería (referencia, marca original y comercial, clasificación, familia comercial, concentración, volumen, público, familia olfativa, perfiles aromáticos y notas).
2. **Filtro dinámico por familia olfativa:** construye sus opciones a partir de los productos cargados, sin imponer una lista fija ni cambiar los datos existentes.
3. **Asesor de posibles duplicados:** adapta el algoritmo de JB Collection a categoryId y attributes de MAISON JB. Compara nombre, perfume de referencia, marcas, concentración, volumen y familia olfativa. Muestra hasta cuatro sugerencias para revisión manual.
4. **Integración modular y PWA:** el asesor vive en un módulo propio, con estilos Dark Luxury y recursos añadidos al shell offline del Admin.

## Límites deliberados

- No se copia la autenticación, configuración de Supabase, sesiones ni permisos de JB Collection.
- No se reemplaza la navegación, el wizard ni el tema Dark Luxury de MAISON JB.
- Las coincidencias son orientativas: no bloquean el guardado, no fusionan ni editan productos y no escriben en la API.
- La rama no cambia precios, inventario, ventas, compras, clientes, credenciales, esquema de base de datos ni despliegues de producción.
