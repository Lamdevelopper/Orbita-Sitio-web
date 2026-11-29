# Texto editorial, vista previa e importación

Cómo se convierte el cuerpo de un artículo (texto plano tipo Markdown guardado en
D1) en lo que ve el lector, y qué tolera el importador de `/admin/post`.

## Render del cuerpo

- `lib/submission.ts` → `articleSections()` divide el cuerpo en secciones:
  - `#` a `######` + espacio abre una sección con encabezado (`#etiqueta` sin
    espacio sigue siendo texto).
  - `> texto` es una cita; un `>` solo se ignora. Cada línea `>` es una cita propia.
  - `{{IMG:n}}` (importador) o `[IMAGEN url | pie]` (legado) insertan una imagen.
  - Cualquier otra línea no vacía es un párrafo.
- `inlineTokens()` reconoce dentro de párrafos y citas:
  `**negrita**`, `*cursiva*`, `[texto](url)` y URLs `http(s)://` sueltas.
  Solo enlaza `http(s)`, `mailto:` y rutas del sitio (`/...`); `javascript:` y
  `//host` quedan como texto. La puntuación final de una URL suelta no se enlaza.
- `components/ArticleText.tsx`:
  - `RichText` pinta esos tokens como nodos React (nunca HTML inyectado).
  - `ArticlePreview` es la vista previa compartida por el importador y el editor
    del CMS (`components/admin/ArticleEditor.tsx`, bloque "Vista previa de lectura").
- La página pública (`app/articulos/[slug]/page.tsx`) usa `RichText` con su propio
  marcado de secciones (anclas del índice).

## Importador

- `parseSubmission()` devuelve `warnings`: campos de metadatos no reconocidos
  (p. ej. `SUBTITLO`) y líneas sin `CAMPO:`. No bloquean; `PostEditor` los muestra
  antes de guardar para que no se pierdan datos en silencio.
- Los bloques de imagen aceptan etiquetas en negrita (`**RUTA:**`) y mayúsculas o
  minúsculas (`[Imagen 1]`).

## Estabilidad

- `lib/seo.ts` → `jsonLdHtml()` serializa JSON-LD escapando `<`; úsalo en todo
  `<script type="application/ld+json">`. Un título con `</script>` ya no rompe la página.
- Las lecturas de `lib/cms.ts` siguen cayendo al archivo estático si D1 falla, pero
  ahora registran el error con `logError`, que incluye `cause` (Drizzle guarda ahí el
  motivo real de D1, p. ej. `no such column`).

## Pruebas

`npm run test:editorial` cubre enlaces seguros, encabezados, etiquetas en negrita y avisos.

