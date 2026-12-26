/** Plantilla que siguen los escritores. El importador (lib/submission.ts) entiende exactamente este formato. */
export const BLANK_WRITER_TEMPLATE = `TÍTULO:
AUTOR:
CATEGORÍA:
SUBTÍTULO:
EDICIÓN:

---

## Primer subtítulo

Tu primer párrafo aquí.

> Una cita destacada.

## Segundo subtítulo

Continúa desarrollando tu historia.

[IMAGEN 1]
RUTA: tu-imagen.webp
PIE DE FOTO: Pie de foto

## Conclusión

Cierra con una idea que quieras dejar en tus lectores.`;

export function exampleWriterTemplate({ category, edition }: { category: string; edition: string }) {
  return `TÍTULO: Mi experiencia en el CanSat Competition
AUTOR: Tu nombre completo
CATEGORÍA: ${category}
SUBTÍTULO: Un resumen breve de una o dos frases que enganche al lector.
EDICIÓN: ${edition}

---

## Cómo empezó todo

El primer párrafo introduce el tema y ubica al lector. Aquí puedes contar
el contexto de tu historia: cómo surgió la idea o qué te motivó.

> Una cita que resuma el corazón de tu artículo.

## El desarrollo

Continúa con los detalles. Explica lo que aprendiste, los retos que
enfrentaste y cómo los resolviste. Sé específico: menciona nombres,
lugares, tecnologías y resultados concretos.

[IMAGEN 1]
RUTA: foto-del-evento.webp
PIE DE FOTO: Pie de foto descriptivo

## Conclusión

Cierra con una reflexión, una lección aprendida o una idea que quieras
dejar en quienes te leen.`;
}
