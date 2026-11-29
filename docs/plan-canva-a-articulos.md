# Plan de extracción editorial de Canva a Órbita

El resultado por edición será un ZIP con un archivo de texto UTF-8 y los
archivos gráficos de cada artículo. El editor revisará el lote antes de
guardarlo como borradores. La misma entrada sirve para una crónica de una
página, un artículo a varias columnas y un reportaje que continúa varias
páginas más adelante.

## 1. Cerrar la fuente de la edición

1. Descargar desde Canva la versión final en **PDF con «Aplanar PDF»
   desactivado**. Conservar ese PDF en el archivo editorial y registrar la
   edición, la versión y el enlace de Canva. Usar los originales de las
   imágenes cuando estén disponibles. [Exportación de PDF en Canva](https://www.canva.com/help/pdf-accessibility-features/)
2. Si el conector tiene acceso al diseño, probar su lectura por páginas para
   recuperar texto directamente de Canva. Verificar la integridad y el orden
   en una página compleja antes de adoptarlo. Una consulta a la edición
   histórica No. 13 desde la conexión disponible devolvió un error de permiso.
   El PDF descargado permite avanzar con independencia de ese acceso.
3. Fijar una copia del PDF para todo el lote. Si el diseño cambia después,
   comparar solo las páginas afectadas antes de regenerar los artículos.

## 2. Dibujar el mapa de artículos

Usar el índice como punto de partida y revisar las miniaturas de toda la
edición. Generar una tabla editable con una fila por artículo.

| Campo | Qué se confirma |
| --- | --- |
| Páginas | Número de página del PDF y, cuando exista, número impreso. Se pueden listar páginas no consecutivas. |
| Región | Página completa o rectángulo cuando dos historias comparten página. |
| Título y bajada | Texto que se ve en el encabezado. El nombre de una sección de la revista puede servir de categoría. |
| Firma y créditos | Firma tal como aparece y perfiles del CMS, con roles cuando se distingan redacción, ilustración o fotografía. |
| Imagen principal | Archivo elegido y su página de origen. Confirmar pie, crédito y permiso de uso web. |
| Estado | Listo para extraer, pendiente de una decisión o material que se conserva solo en la edición. |

Para cada edición se confirma este mapa. La herramienta puede proponer inicios
por encabezados, firmas e índice. La persona que revisa puede ajustar páginas
y regiones sin cambiar código.

## 3. Reconstruir el contenido con evidencia

- **Texto.** Reutilizar los renders y el inventario gráfico del extractor
  anterior. Sustituir su lectura en texto plano por bloques con coordenadas
  y atributos tipográficos. En páginas con varias columnas se ordena por
  región y se revisan los saltos entre columnas y páginas. Aplicar OCR a
  páginas o recortes donde falte texto utilizable. Marcar lecturas dudosas,
  especialmente en nombres propios, cifras y enlaces. [Extracción por bloques en PyMuPDF](https://pymupdf.readthedocs.io/en/latest/recipes-text.html)
- **Formato.** Reconstruir la jerarquía de títulos, subtítulos, párrafos,
  citas, listas y énfasis. Guardar el aspecto tipográfico original en el PDF
  de referencia. El texto de entrega conserva la estructura editorial con
  marcas Markdown. El CMS actual ya interpreta subtítulos, citas y bloques de
  imagen. Para mostrar listas, énfasis y enlaces como se espera, comprobar la
  vista previa y ampliar el soporte del lector donde haga falta.
- **Fuentes y referencias.** Copiar citas, bibliografía y enlaces visibles o
  incrustados. Conservar el orden y la página de origen. Marcar como pendiente
  cualquier enlace o dato bibliográfico que la edición no permita recuperar.
  En el texto de entrega, las referencias pueden vivir bajo
  `## Referencias` con sus URL completas.
- **Imágenes.** Priorizar el archivo original. Si falta, extraer la imagen
  incrustada o recortar la figura tal como se ve en la página cuando el encuadre,
  el color o las etiquetas sean parte de su significado. Revisar que el recorte
  contenga el gráfico completo. Guardar por separado pie, texto alternativo,
  crédito y origen. Crear una versión para web conservando una copia del original.
- **Autoría.** Conservar la firma publicada como evidencia. Relacionarla con
  perfiles confirmados. Las firmas conjuntas se conservan completas en el
  manifiesto. Si el modelo actual de un solo autor resulta insuficiente para
  el crédito de una pieza, dejarla pendiente hasta que el editor resuelva cómo
  mostrarlo.

El reporte de la edición No. 13 documenta títulos repetidos y pies de foto
mezclados con el cuerpo. Sirve para probar que el orden reconstruido coincide
con la página visible, especialmente en el reportaje del SR-71 y en la sección
Bitácora Espacial. El reporte de trabajo está en
`tmp/pdf_aerospace/extractor_report.md`.

## 4. Armar el ZIP y validar antes de subir

```text
edicion-XX.zip
  manifest.json
  slug-del-articulo/
    articulo.txt
    portada.webp
    figura-01.webp
```

- `articulo.txt` usa la plantilla vigente con título, firma, categoría,
  separador `---`, cuerpo y bloques `[IMAGEN N]` con su `RUTA:` y pie.
- `manifest.json` lo genera el extractor. Registra la edición, el slug, el
  mapa de páginas, los créditos, la imagen principal, las fuentes de los
  archivos y los pendientes. El editor revisa una tabla, sin rellenar JSON.
- Validar cada TXT con `parseSubmission()`. Comprobar que los nombres de las
  imágenes resuelvan dentro de su carpeta y que título, firma, inicio, cierre,
  referencias e imagen principal coincidan con la evidencia. Mostrar fallos
  por artículo, página o archivo.
- Probar primero la importación como borradores con datos y almacenamiento
  locales. El flujo final valida el tamaño descomprimido y el tipo real de los
  archivos, conserva los adjuntos en privado durante la revisión y recupera
  los borradores del mismo lote al reintentar.

## 5. Hacer un piloto que mida el ahorro

1. Elegir de la edición actual una nota sencilla y un artículo con varias
   columnas, referencias o continuidad. Usar como tercera muestra un artículo
   de otra edición con una maqueta distinta.
2. Preparar las tres fichas sin subirlas. Cotejar título y firma íntegros,
   orden y cierre del cuerpo, referencias, portada, pie y crédito, en cada caso.
3. Medir los minutos de trabajo activo y las correcciones por artículo frente
   al método manual. El piloto se acepta cuando los tres archivos pasan el
   parser, todos los campos críticos tienen evidencia y la revisión toma menos
   tiempo que la preparación manual. Resolver o marcar cada diferencia.
4. Con el formato probado, automatizar la creación de los TXT y el ZIP.
   Integrar el guardado por lote después de que la extracción funcione con
   ambas maquetas.

Para próximas ediciones, pedir también el texto final y los originales de las
imágenes antes de maquetar ahorra reconstrucción. El Canva o PDF final permite
cotejar los cambios hechos durante el diseño.
