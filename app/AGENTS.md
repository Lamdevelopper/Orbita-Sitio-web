# Rutas publicas de la aplicacion

`page.tsx` usa la instantanea del CMS y el archivo editorial estatico como
respaldo. La portada respeta un `hero` configurado; si falta, elige de forma
determinista el articulo publico de menor slot/rank y deja el slug como
desempate, antes de usar un articulo estatico marcado `featured`. No dependas
del orden incidental de los arrays para elegir la historia principal.

Las rutas `/ediciones` y `/ediciones/[slug]` usan `getEditions`, `getEdition` y
`getArticles` para conservar el fallback estático cuando D1 no responde; no
deben importar las consultas CMS directas para renderizado público.

# Textos, imágenes y estados

- Las páginas leen textos de `getSiteSettings()`; el layout es dinámico porque
  el encabezado y el pie también dependen de esos ajustes.
- `components/EditionCover.tsx` y `components/SafeImage.tsx` son la única forma
  de pintar portadas e imágenes editoriales (caen a una imagen neutra).
- Una edición estática antigua redirige (308) a la del CMS con el mismo número.
- Carga, error y 404 usan las clases `skeleton-*` y `status-page`.
- Movimiento: lo que se arrastra usa resortes (`lib/spring.ts`); lo que solo
  entra y sale usa transiciones con `data-open`, de modo que salga por donde
  entró. Con movimiento reducido se funde, no se desplaza.
- Tipografía: `--track-display`, `--track-heading` y `--track-title` ajustan el
  espaciado al tamaño; ningún texto baja de 11 px (.6875rem).
- Un mensaje que responde a una acción usa `.feedback-in`. Toda animación nueva
  necesita su versión fundida en el bloque `prefers-reduced-motion` del final de
  `globals.css`; la regla general no alcanza `::backdrop` ni `::details-content`.
