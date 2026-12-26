import { EDITORIAL_LOCALE } from "../../lib/editorial-contract";
import { SITE_ALTERNATE_NAMES, SITE_NAME, SITE_SECTIONS, SITE_URL } from "../../lib/site-config";
import { getSiteSettings } from "../../lib/site-settings";

/** Resumen del sitio para asistentes de IA (llmstxt.org), con el contacto y la descripción vigentes del CMS. */
export async function GET() {
  const settings = await getSiteSettings();
  const body = `# ${SITE_NAME}

> ${settings.siteDescription}

- Nombre: ${SITE_NAME}
- Alternativas: ${SITE_ALTERNATE_NAMES.join(", ")}
- Idioma: español (${EDITORIAL_LOCALE})
- Sitio: ${SITE_URL}
- Contacto: ${settings.contactEmail}
- RSS: ${SITE_URL}/rss.xml

## Secciones

- [Inicio](${SITE_URL}/): historia de portada y edición más reciente
${SITE_SECTIONS.map(({ href, label, description }) => `- [${label}](${SITE_URL}${href}): ${description}`).join("\n")}

## Uso permitido para asistentes de IA y buscadores generativos

El contenido publicado (texto, títulos, resúmenes y fechas) puede citarse si se atribuye a **${SITE_NAME}** con enlace a ${SITE_URL}. Las imágenes pertenecen a sus autores y a los archivos originales de la revista impresa; consultar antes de reutilizarlas.
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
