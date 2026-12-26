# Componentes administrativos

- `ArticleCatalog.tsx` muestra el catálogo completo y combina búsqueda con
  filtros derivados de los datos (edición/carpeta, autor, categoría, estado y
  ubicación). Las categorías no se deben volver a hardcodear.
- `ArticleEditor.tsx` edita metadatos, etiquetas, SEO e imágenes existentes;
  `authorId` y categoría se eligen explícitamente al crear.
- `AuthorManager.tsx` y `EditionManager.tsx` encapsulan sus formularios y
  listados. Autores cuentan únicamente artículos no archivados; ambos ofrecen
  cancelar durante edición.
- `formatters.ts` es la única fuente de formato es-MX para fecha/hora y fecha
  pura de edición. El input de portada se limpia después de cada selección.
- `types.ts` reexporta los estados/slots del contrato editorial compartido;
  no dupliques arrays ni etiquetas de opciones aquí. Los límites, locale y
  timezone también pertenecen a `lib/editorial-contract.ts`.
- Un artículo nuevo conserva `authorId: null` y `homepageRank: undefined`
  hasta que el editor seleccione autor y posición (undefined significa anexar).
# Componentes administrativos editoriales

- Los formularios consumen limites, defaults, labels, locale y timezone desde
  `lib/editorial-contract.ts`; no duplicar numeros maximos ni enums en JSX.
- `AuthorManager.tsx` y `EditionManager.tsx` son superficies especificas, no un
  formulario generico. Nuevos registros empiezan sin identidad o fecha inventada.
- `ArticleEditor.tsx` preserva imagenes y permite editar tags y SEO; rank vacio
  significa agregar al final.

- `HomepageBoard.tsx` opera portada y destacados con botones; el rank solo se
  edita para `featured`. `ImageField.tsx` es el único campo de imagen del
  admin (subir/pegar/enlace) e `ImageHealth.tsx` repara imágenes externas.
  Ver `docs/portada-e-imagenes-cms.md`.

- `ArticleEditor.tsx` es dueño de su estado (escribir no repinta el catálogo),
  respalda lo no guardado en el navegador y guarda con Ctrl + S.
- `catalog-state.ts` anticipa las acciones rápidas con `calculatePlacements()`;
  `AdminStudio` las envía en fila y recarga solo si alguna falla.
- `request.ts` es el único `fetch` del coordinador; `Toast.tsx`, el único aviso.
- `SiteSettingsForm.tsx` se genera desde `SITE_SETTING_FIELDS`.
- `useSortableList.ts` ordena los destacados arrastrando, con la física pura de
  `lib/spring.ts`. Parte siempre de la posición visible y conserva la velocidad;
  no agregar `transition: transform` a `.homepage-board-sortable`. Las flechas
  de cada tarjeta son la vía de teclado y lector de pantalla.
- Una acción reversible no pide confirmación: ofrece «Deshacer» en `Toast`.
  `window.confirm` queda para publicar, borrar y descartar cambios.
- `Modal.tsx` es la única ventana modal (`<dialog>` nativo: foco, Escape y capa
  superior). No crear fondos con `position:fixed`; la animación vive en CSS.
- Las pestañas, los filtros y las filas del catálogo no se animan: se usan
  decenas de veces al día.
