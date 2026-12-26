import type { MetadataRoute } from "next";
import { SITE_INFO_PAGES, SITE_SECTIONS, SITE_URL } from "../lib/site-config";
import { getArticles, getEditions } from "../lib/content";
import { monthYearToIso } from "../lib/seo";

/**
 * lastmod honesto: la fecha real de publicacion cuando existe (CMS) o el mes
 * visible del archivo estatico. Nunca la hora del request: un sitemap que dice
 * "todo cambio hoy" en cada rastreo pierde la confianza del buscador.
 */
function articleLastmod(article: { publishedAt?: string; published: string }): string | undefined {
  if (article.publishedAt) return article.publishedAt.slice(0, 10);
  return monthYearToIso(article.published);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, allEditions] = await Promise.all([getArticles(), getEditions()]);

  const contentDates = [
    ...articles.map(articleLastmod),
    ...allEditions.map((edition) => edition.publishedAt?.slice(0, 10) ?? edition.year),
  ].filter((date): date is string => Boolean(date));
  const sectionsLastmod = contentDates.sort().at(-1);

  const urls: MetadataRoute.Sitemap = [
    "", ...[...SITE_SECTIONS, ...SITE_INFO_PAGES].map(({ href }) => href),
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    ...(sectionsLastmod ? { lastModified: sectionsLastmod } : {}),
  }));

  for (const article of articles) {
    const lastModified = articleLastmod(article);
    urls.push({ url: `${SITE_URL}/articulos/${article.slug}`, ...(lastModified ? { lastModified } : {}) });
  }

  for (const edition of allEditions) {
    const lastModified = edition.publishedAt?.slice(0, 10) ?? (/^\d{4}$/.test(edition.year) ? edition.year : undefined);
    urls.push({ url: `${SITE_URL}/ediciones/${edition.slug}`, ...(lastModified ? { lastModified } : {}) });
  }

  return urls;
}
