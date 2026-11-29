# Publicación de artículos

Cómo un artículo del CMS llega al sitio público y cómo saber de dónde lee el sitio.

## Cuándo es público un artículo

- `published` es público en cuanto se guarda.
- `scheduled` (Programado) guarda en `publishedAt` la fecha y hora en que debe
  salir. Se vuelve público cuando llega esa hora, sin cron ni redeploy. La regla
  vive en `isPubliclyVisible()` (`lib/editorial-contract.ts`) y su versión SQL en
  `publicArticleFilter()` (`lib/cms.ts`). La usan la portada, `/articulos`, las
  ediciones, la API pública y el detalle.
- Al abrir el catálogo del admin (`GET /api/articles?scope=all`), los programados
  vencidos se guardan como `published` para que el estado del admin coincida
  con lo que ve el lector.
- Los editores (`components/admin/ArticleEditor.tsx` y `app/admin/post/PostEditor.tsx`)
  piden “Publicar el” cuando el estado es Programado. El navegador envía la hora
  local del editor como ISO con zona horaria. Las rutas devuelven 400 si falta.
- La sección “Publicado recientemente” de la portada ordena por `publishedAt`
  (ver `docs/publicado-recientemente.md`), así que un artículo nuevo aparece
  arriba aunque su posición de feed esté al final.

## Estado del CMS y archivo histórico

`components/admin/CmsHealth.tsx` aparece arriba de las pestañas del admin.

- Si D1 no responde, avisa que el sitio público está mostrando el archivo
  estático (`data/*.ts`) y que los cambios no se verán hasta que vuelva.
- Si quedan artículos o ediciones que solo existen en `data/*.ts`, muestra
  cuántos son y el botón “Migrar al CMS”. Ese botón llama a `PUT` y luego a
  `POST /api/admin/seed`.

La migración (`app/api/admin/seed/route.ts`) omite los slugs que ya existen, así
que se puede repetir. Además:

- conserva la fecha original del archivo (`publicationKey()` de
  `lib/recent-articles.ts`), así que el historial no aparece como recién publicado;
- conserva las imágenes interiores con la sintaxis `[IMAGEN url | pie]`;
- enlaza cada artículo con su edición impresa (por eso migra las ediciones primero);
- coloca cada fila con `placeArticle()` al final de su slot, sin chocar con las
  posiciones que ya fijaron los editores.

Producción ya tiene en D1 todo el archivo estático. `lib/content.ts` conserva la mezcla con
`data/articles.ts` solo como respaldo cuando D1 no responde. Los dos artículos
recompuestos (corazón y mecánica cuántica) se corrigieron en D1 el 29 de noviembre
de 2026 y `repairedEditorialSlugs` se retiró de `lib/cms.ts`.

## Créditos y fecha

- `source_label` (migración `0009`) guarda el texto del recuadro de créditos,
  por ejemplo la edición impresa y páginas de origen. Vacío muestra el crédito
  genérico del archivo web.
- En un artículo publicado, “Fecha de publicación” corrige `publishedAt` (útil para
  piezas históricas importadas después). Vacío conserva la fecha automática.
