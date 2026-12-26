import { SITE_URL, SITE_NAME, SITE_ALTERNATE_NAMES, SITE_DESCRIPTION } from "./site-config";
import type { Article } from "./content";
import { monthNumber } from "./dates";
import { EDITORIAL_LOCALE } from "./editorial-contract";

/**
 * Convierte la fecha visible ("marzo 2026") a precision de mes ISO 8601
 * ("2026-03"). Devuelve undefined si no hay mes reconocible; nunca inventa
 * un dia.
 */
export function monthYearToIso(published: string | undefined | null): string | undefined {
  if (!published) return undefined;
  const match = published.trim().match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\.?(?:\s+de)?\s+(\d{4})$/);
  if (!match) return undefined;
  const month = monthNumber(match[1]);
  return month ? `${match[2]}-${String(month).padStart(2, "0")}` : undefined;
}

/** Fecha ISO mas precisa disponible para un articulo (CMS real o mes visible). */
export function articleIsoDate(article: Pick<Article, "publishedAt" | "published">): string | undefined {
  if (article.publishedAt) return article.publishedAt.slice(0, 10);
  return monthYearToIso(article.published);
}

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Nodo Organization compartido por el layout global y las paginas de articulo. */
function organizationNode() {
  return {
    "@type": "NewsMediaOrganization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: [...SITE_ALTERNATE_NAMES],
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      "@id": `${SITE_URL}/#logo`,
      url: absoluteUrl("/brand/aerospace-aafi.png"),
    },
  };
}

/** @graph global: identidad de marca para consultas tipo "orbita divulgacion". */
export function siteJsonLd(description: string = SITE_DESCRIPTION) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationNode(),
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: [...SITE_ALTERNATE_NAMES],
        description,
        inLanguage: EDITORIAL_LOCALE,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

export function newsArticleJsonLd(article: Article, canonicalPath: string) {
  const isoDate = articleIsoDate(article);
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.dek,
    image: [new URL(article.image, SITE_URL).toString()],
    ...(isoDate ? { datePublished: isoDate, dateModified: isoDate } : {}),
    inLanguage: EDITORIAL_LOCALE,
    author: {
      "@type": "Person",
      name: article.author,
      ...(article.authorSlug ? { url: absoluteUrl(`/autores#${article.authorSlug}`) } : {}),
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(canonicalPath) },
  };
}

/**
 * Serialize JSON-LD for an inline <script>. Escaping "<" keeps editorial text
 * such as "</script>" from closing the tag and breaking (or injecting into) the page.
 */
export function jsonLdHtml(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** El buscador del archivo también compara la firma, así que sirve como página de artículos de una persona. */
export function authorArticlesHref(author: string) {
  return `/articulos?q=${encodeURIComponent(author)}`;
}
