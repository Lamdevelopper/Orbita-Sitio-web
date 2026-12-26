/**
 * Identidad técnica y valores de fábrica de Órbita / Aerospace AAFI.
 *
 * Lo que el equipo editorial puede cambiar (contacto, redes, textos de la
 * portada y de las secciones) se edita en el CMS, pestaña «Sitio»: los valores
 * de aquí solo se usan mientras nadie los haya cambiado o si D1 no responde
 * (ver lib/site-settings-model.ts).
 */
export const SITE_CONTACT = {
  contactEmail: "divulgacion.aafi@gmail.com",
  instagramUrl: "https://www.instagram.com/aerospaceaafi/",
  /** Dominio publico; base para resolver URLs relativas fuera de un request. */
  siteUrl: "https://orbitadivulgacion.com",
} as const;

/**
 * Identidad de marca para metadatos y datos estructurados. Los nombres
 * alternativos cubren las variantes con las que la audiencia busca la revista
 * ("Órbita divulgación", "Órbita AAFI"); se exponen en Organization/WebSite
 * JSON-LD para que los motores las asocien al dominio canónico.
 */
export const SITE_SHORT_NAME = "Órbita";
export const SITE_NAME = "Órbita · Aerospace AAFI";
export const SITE_KIND = "Revista de divulgación científica";
export const SITE_ALTERNATE_NAMES = [
  "Órbita Divulgación",
  "Órbita AAFI",
  "Revista Órbita",
  "Órbita Aerospace AAFI",
] as const;
export const SITE_DESCRIPTION =
  "Revista universitaria de divulgación científica: ciencia, ingeniería y espacio contados desde la comunidad universitaria.";
/** Unica base absoluta para canonical, OG, sitemap, RSS y robots. */
export const SITE_URL = SITE_CONTACT.siteUrl;
/** Host sin protocolo; worker/index.ts consolida aquí cualquier subdominio. */
export const SITE_HOST = new URL(SITE_URL).hostname;

/** Imagen neutra para artículos sin portada, tarjetas sociales y fotos que no cargan. */
export const DEFAULT_SOCIAL_IMAGE = { path: "/og.jpg", width: 1200, height: 675 } as const;
export const BRAND_LOGO_PATH = "/brand/aafi-logo.svg";
export const WRITER_GUIDE_PATH = "/docs/Guia_entrega_articulos_Orbita.pdf";

/** Rutas públicas en un solo lugar: encabezado, pie y sitemap se derivan de aquí. */
export const SITE_SECTIONS = [
  { href: "/articulos", label: "Artículos", description: "archivo completo de historias web" },
  { href: "/ediciones", label: "Ediciones", description: "archivo por número de la revista" },
  { href: "/autores", label: "Autores", description: "equipo de divulgación con perfiles y biografías" },
  { href: "/acerca", label: "Acerca", description: "qué es Órbita y quién la publica" },
] as const;
export const SITE_INFO_PAGES = [
  { href: "/enviar", label: "Colabora con Órbita" },
  { href: "/privacidad", label: "Privacidad y cookies" },
  { href: "/accesibilidad", label: "Accesibilidad" },
] as const;
/** El hash enfoca el buscador del listado. */
export const SEARCH_HREF = "/articulos#article-query";
