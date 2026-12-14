# MAISON JB — Fase 4: Luxury Storefront Experience

**Fecha:** 2026-12-14 (UTC)  
**Repositorio:** `JASBH121101/Perfumer-a-JB`  
**Rama:** `feature/maison-jb-phase4-luxury-storefront-20261214`  
**Base:** `main` en `5bb385c3600e9e024d28c9a54aeeb3602c9b8536`  
**Estado:** EN PROGRESO — Bloque 1 (fundación responsive móvil).

## Decisión confirmada por el usuario

La reducción del encabezado y del Hero es **exclusivamente para celular**. El Hero móvil debe ocupar aproximadamente **160–200 px de alto** (no una caja fija de 160×200 px); el encabezado compacto aplica únicamente al viewport móvil. La composición desktop debe conservar su tamaño y libertad para aprovechar pantallas grandes. No trasladar los límites móviles a escritorio.

## Guardrails

- Mantener la paleta Dark Luxury aprobada y el tratamiento fotográfico de Fase 2.
- No alterar lógica comercial, contratos, APIs, filtros, carrito, pedidos, autenticación, sesiones, inventario ni base de datos.
- Mantener las tres líneas comerciales independientes de categorías/departamentos.
- No introducir Bootstrap, dependencias ni servicios pagados.
- No hacer merge ni deploy hasta completar QA, revisión funcional y aprobación explícita.
- No modificar `main`; todo el trabajo vive en esta rama.

## Bloques de Fase 4

1. **Primera pantalla móvil:** header compacto y Hero 160–200 px alto solo en móvil; escritorio sin reducción.
2. **Catálogo móvil:** buscador/filtros, cuadrícula de dos columnas, imágenes 4:5 y densidad de tarjetas.
3. **Tarjetas premium y tipografía:** jerarquía, contraste, precios, disponibilidad y perfiles aromáticos.
4. **Navegación y footer:** coherencia visual, áreas táctiles y responsive.
5. **Certificación:** Chromium en móvil/tablet/desktop, accesibilidad, contraste, overflow, regresión funcional y rendimiento.
6. **Release:** PR, revisión, merge y despliegue solo tras certificación y autorización.

## Implementación de este primer commit

- Se añade `public/assets/maison-jb-phase4-mobile-storefront.css`.
- Se carga después de las hojas visuales anteriores para limitar la cascada al scope de Fase 4.
- En móvil (≤650 px): header compacto; Hero estático entre 160 y 200 px de alto; carrusel compacto con imagen, título y controles; cuadrícula de dos columnas.
- En escritorio (>650 px): no se aplican estas reglas móviles.
- Sin cambios de JavaScript, datos, API ni migraciones.

## Estado de QA

- PR #344 abierto en borrador; no está fusionado.
- JB Expert QA #4599 se canceló al recibir el nuevo commit.
- JB Expert QA #4600 está en progreso sobre HEAD `11bf269edc7925b63ba1c9dcad19841eb96a7846`.
- No hay certificación visual manual ni despliegue de esta fase.

## QA pendiente

- Ejecutar la suite existente de CSS/HTML y JB Expert QA sobre el HEAD de esta rama.
- Verificar visualmente tamaños 320/360/390/430 px y escritorio 768/1024/1440 px.
- Comprobar que el carrusel conserva navegación y que no se ocultan acciones esenciales.
- Verificar que el CSS base no sobreescribe la cuadrícula de dos columnas en móviles.
- Corregir cualquier overflow/contraste/target táctil antes de cerrar el bloque.

**No declarar el bloque certificado hasta tener resultados de ejecución sobre el HEAD exacto.**
