# Navegación del feed público

Resumen de la lectura del archivo de artículos (`/articulos`) y de la
navegación entre historias individuales.

## Orden del archivo

`app/articulos/page.tsx` ordena las historias con `publicationKey()` de
`lib/recent-articles.ts`, la misma clave que usa la sección "Publicado
recientemente" de la portada. El orden es del más reciente al más antiguo. Las
piezas sin fecha quedan al final y el slug desempata para que el listado sea
estable entre lecturas.

## Filtros que sobreviven

`components/ArticleExplorer.tsx` escribe la búsqueda y la categoría en la barra
de direcciones (`?q=` y `?tema=`) con `history.replaceState`. Compartir el
enlace o usar el botón de regresar conserva el filtro. La página del servidor
lee `?q=` y `?tema=` para montar el explorador con el estado correcto.

La barra de resultados muestra cuántas historias se ven de cuántas hay y ofrece
`Quitar filtro` cuando hay búsqueda o categoría activa.

## Avance del listado

El botón "Mostrar más artículos" guarda el número de tarjetas visibles en
`sessionStorage` a través de `lib/safe-storage.ts`. Al volver desde un artículo,
el explorador restaura ese avance. El almacenamiento bloqueado del navegador se
ignora sin romper la hidratación.

## Salto entre historias

`app/articulos/[slug]/page.tsx` calcula la secuencia cronológica del archivo y
muestra dos enlaces en `.article-pager`: `Más reciente` y `Historia anterior`.
El botón `Más de <categoría>` lleva a `/articulos?tema=<categoría>` con el
filtro ya aplicado.

Los estilos nuevos viven al final de `app/globals.css` bajo el comentario
`Navegación del archivo público`.

