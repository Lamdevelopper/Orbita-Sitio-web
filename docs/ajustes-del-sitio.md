# Ajustes del sitio y mesa editorial

## Textos y contacto sin tocar código

La pestaña **Sitio** de `/admin` edita el correo, Instagram, los textos del
encabezado y el pie, los títulos de la portada y de cada sección, la página
Acerca, el mensaje del boletín cerrado y la descripción para buscadores.

- El cambio se ve en cuanto se guarda. RSS y `/llms.txt` usan los mismos datos.
- Un campo vacío, o **Usar el texto original**, vuelve al valor de fábrica.
- Si D1 falla o falta la migración `0010_site_settings.sql`, el sitio usa los
  valores de fábrica y guardar responde 503.

Para volver editable otro texto: agrega un campo en `SITE_SETTING_FIELDS`
(`lib/site-settings-model.ts`) y úsalo en la página con `getSiteSettings()`.
El formulario, la validación y el API se generan de esa lista.

Lo que no es editorial (dominio, nombre de la revista, rutas del menú, imagen
neutra, guía en PDF) vive una sola vez en `lib/site-config.ts`.

## Cómo responde el panel

- Mover, destacar, publicar o archivar cambia la pantalla al instante. Las
  peticiones viajan en fila; si una falla, se avisa y se recarga lo real.
- Los destacados se ordenan arrastrando el asa de la tarjeta, o con sus flechas.
- Tras una acción rápida, el aviso ofrece **Deshacer**; pausar el puntero sobre
  él lo mantiene abierto. Publicar sí pide confirmación.
- El listado llega sin el texto de los artículos (`view=list`). El artículo
  completo se pide al abrir el editor.
- El editor ocupa toda la vista. Al cerrarlo, el catálogo conserva filtros,
  orden y posición. La URL (`?tab=`, `?articulo=`) permite recargar o compartir.
- **Guardar** (o Ctrl + S) sigue en el artículo; **Guardar y cerrar** vuelve.
- Lo no guardado se respalda en ese navegador y se ofrece al volver a abrir.
- Si otra persona guardó antes, el servidor responde 409 y el editor deja
  elegir entre conservar la versión propia o abrir la nueva.

## Errores del API

`lib/api-errors.ts` traduce los fallos: JSON inválido 400, duplicados y
registros en uso 409, base sin inicializar o lenta 503. Un 500 siempre queda en
el log con su causa.

## Pruebas

`npm run test:editorial` cubre ajustes, errores, fechas, categorías, la
actualización inmediata del catálogo y las escrituras masivas contra SQLite con
las migraciones del repositorio.
