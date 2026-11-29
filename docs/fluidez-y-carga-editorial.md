# Fluidez y carga editorial

## Lectura y navegación

- En móvil, el buscador y el pie se ajustan desde 320 px. El menú cierra con
  Escape y devuelve el foco al botón. «Buscar» lleva directamente al campo.
- El índice de lectura aparece en escritorio y móvil cuando hay subtítulos.
  Las imágenes interiores y relacionadas se cargan al acercarse a la pantalla.
- La portada muestra hasta ocho historias adicionales sin repetir el héroe
  ni los destacados. El catálogo renderiza 24 tarjetas por vez, busca en
  todas las historias y agrupa categorías que difieren en acentos o mayúsculas.
- El aviso inicial de cookies permite seguir navegando. «Configurar cookies»
  abre el diálogo de preferencias. La analítica sigue siendo optativa.

## Títulos, autoría y artículos históricos

`lib/content.ts` resuelve el archivo público para catálogo, páginas de edición,
relacionados, autores, RSS y sitemap. Una fila del CMS prevalece sobre el
respaldo local con el mismo slug. Si esa fila está archivada o en borrador y
D1 responde, tampoco se muestra la copia local. Si D1 falla, el sitio conserva
su archivo estático de respaldo. La portada aplica, además, su propia
selección de ubicaciones editoriales.

`drizzle/0008_editorial_title_erratum.sql` corrige «conquisto» por «conquistó»
en [El enjambre mexicano que conquistó el espacio profundo](https://orbitadivulgacion.com/articulos/el-enjambre-mexicano-que-conquisto-el-espacio-profundo).
La migración exige el título anterior exacto, conserva la URL y respeta un
título SEO personalizado. Está preparada para el siguiente despliegue.

El catálogo público contiene variantes web e impresas de [Toulouse](https://orbitadivulgacion.com/articulos/toulouse-ciudad-que-toca-las-estrellas)
y [Ma Chérie Toulouse](https://orbitadivulgacion.com/articulos/ma-cherie-toulouse-la-ciudad-que-toca-las-estrellas).
También hay firmas conjuntas con roles, como en [Ciencia con Tacos, capítulo 14](https://orbitadivulgacion.com/articulos/ciencia-con-tacos-capitulo-14-taquin-y-el-secreto-de-las-fases-de-la-luna).
La unificación de variantes requiere elegir qué versión queda como principal.
La corrección de firmas históricas requiere cotejar los créditos originales,
en especial cuando hay coautoría o ilustración.

## Importar una entrega

1. En el CMS, abre **Importación automática**. Pega la plantilla o carga el
   archivo `.txt` o `.md` en UTF-8. Cargar el archivo abre la vista previa.
2. Revisa título, slug, autor y edición. Un nombre que coincide exactamente
   tras normalizar tildes, mayúsculas y espacios selecciona su perfil. Si hay
   variantes o coincidencias múltiples, elige un perfil. Las altas se hacen
   desde **Autores**. Si el slug ya existe, el guardado pide cambiarlo o editar
   el artículo existente.
3. Adjunta las imágenes juntas para que coincidan por nombre con cada
   `RUTA:`, o selecciónalas una por una. El importador señala los archivos que
   faltan antes de subirlos. La portada es opcional.
4. Si corriges el texto, vuelve a previsualizar. Se conservan los archivos y
   los pies de foto editados cuando la referencia y el nombre siguen siendo
   los mismos. La vista previa y la página comparten el orden de párrafos,
   subtítulos, citas e imágenes.
5. Guarda el artículo como borrador o elige su estado. Si falla el guardado
   tras subir las imágenes, puedes reintentar en la misma pantalla. El
   importador reutiliza las URLs de las imágenes que ya llegaron al servidor.

El editor manual genera el slug con el título completo mientras se redacta
una entrada nueva. En artículos existentes, cambiar el título conserva el slug.

## Comprobación

`npm test` incluye las pruebas del parser, del orden del cuerpo y del
contrato editorial. `npm run test:a11y` escanea once rutas en Chromium.
El recorrido del importador se comprueba con un Worker local y bindings D1 y R2
separados. En Vinext, una ruta de artículo ausente puede enviar la pantalla de
«no encontrado» dentro de una respuesta HTTP 200 cuando el esqueleto de
carga ya inició el streaming.
