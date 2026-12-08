# Portada del sitio e imágenes en el CMS

## Portada y destacados (`components/admin/HomepageBoard.tsx`)

Panel al inicio de la pestaña Artículos que refleja las dos zonas del inicio que
controla el equipo editorial:

- **Historia de portada** (`homepageSlot: hero`): una sola. "Portada" en
  cualquier historia la reemplaza; la anterior pasa a "Últimas historias".
- **Destacados** (`featured`): tira debajo de la portada, en el orden mostrado.
  Se reordenan con ↑/↓ y se retiran con "Quitar".
- **Agregar al inicio**: buscador de historias publicadas o programadas con
  botones "Portada" y "Destacar".

Las demás historias publicadas aparecen solas en "Últimas historias", ordenadas
por fecha (`lib/recent-articles.ts`). Por eso el campo de orden solo se edita
para destacados en el catálogo, el editor y el importador. Las etiquetas de
ubicación viven en `HOMEPAGE_SLOT_LABELS` (`lib/editorial-contract.ts`).

Todas las acciones usan `PATCH /api/articles/[slug]`; `placeArticle()` sigue
garantizando un solo héroe y ranks contiguos. Al destacar se envía el rank
explícito porque el PATCH conserva el rank anterior si se omite.

El catálogo agrega "Subir artículo" (abre `/admin/post`), "Redactar a mano" y
un botón "Publicar" en filas en borrador o revisión.

## Imágenes

### Problema que resuelve

Los campos de imagen eran inputs de URL con `maxLength=1000` y el API usaba
`boundedText()`. Una imagen copiada desde Docs/Drive se pegaba como
`data:image/...;base64` y quedaba recortada (imagen rota). También había
enlaces con sesión (`lh3.google.com/u/0/...`, Canva) que los lectores no
pueden cargar.

### Flujo actual

- `components/admin/ImageField.tsx`: campo único para portada de artículo,
  foto de autor y portada de edición. Permite subir archivo, pegar una imagen
  del portapapeles o un `data:` (se convierte en archivo y se sube a
  `/api/media`) o escribir un enlace https.
- `lib/media-store.ts`: `storeImage()` valida formato, tamaño y firma y guarda
  en R2. `importImageUrl()` normaliza lo que recibe el API: rutas del sitio se
  conservan, `data:` completos y enlaces https se copian a `/media/editorial/`.
  Un enlace que devuelve HTML (login) o un `data:` incompleto se rechaza con un
  mensaje para el editor.
- Rutas que lo usan: `POST /api/articles`, `PATCH /api/articles/[slug]`,
  `POST|PATCH /api/editions`, `POST /api/authors`, `PATCH /api/authors/[id]`.
  `/api/media` reutiliza `storeImage()`.
- `lib/cms.ts` solo entrega al sitio imágenes que `isRenderableImageUrl()`
  acepta (ruta del sitio o https). Si no, usa `/og.jpg`, la portada dibujada de
  la edición o la inicial del autor.

### Reparar registros existentes

`components/admin/ImageHealth.tsx` + `/api/admin/images`:

- `GET` lista portadas, imágenes interiores, portadas de edición y fotos de
  autor que no son rutas del sitio.
- `POST` (botón "Copiar a la biblioteca") intenta copiarlas a R2 y actualiza
  cada registro. Un `data:` recortado no se puede recuperar: se limpia y queda
  en la lista "Vuelve a subir estas imágenes".

