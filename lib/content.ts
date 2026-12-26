import { cache } from "react";

export type Article = {
  slug: string;
  category: string;
  title: string;
  dek: string;
  author: string;
  authorSlug: string;
  readingMinutes: number;
  published: string;
  /** Fecha de publicacion real del CMS en ISO; ausente en el archivo estatico. */
  publishedAt?: string;
  image: string;
  imageCaption?: string;
  edition: string;
  sourceLabel?: string;
  featured?: boolean;
  body: Array<{ heading?: string; paragraphs: string[]; quote?: string; image?: { url: string; caption?: string } }>;
};

/** Everything a card, feed or sitemap needs. Bodies are only read on the article page. */
export type ArticleSummary = Omit<Article, "body">;

export type Edition = {
  slug: string;
  number: string;
  year: string;
  title: string;
  summary: string;
  color: string;
  articleSlugs: string[];
  externalUrl?: string;
  coverImage?: string;
  /** Texto alternativo escrito en el CMS para la portada. */
  coverAlt?: string;
  /** Fecha de publicacion real del CMS en ISO; ausente en ediciones estaticas. */
  publishedAt?: string;
};

export type Author = {
  slug: string;
  name: string;
  area: string;
  bio: string;
  avatarUrl?: string | null;
  articleCount?: number;
};

// Import locally for the resilient helpers below, then expose the same API.
import { cmsArticle, cmsArticles, cmsAuthors, cmsEditions, cmsEdition, cmsSnapshot } from "./cms";
export { cmsArticle, cmsArticles, cmsAuthors, cmsEditions, cmsEdition, cmsSnapshot };
export type { CmsArticle, CmsArticleSummary, CmsSnapshot } from "./cms";

// Static data (kept in separate files to avoid bloating the main bundle)
import { articles as _staticArticles } from "../data/articles";
import { staticEditions as _staticEditions } from "../data/editions";
import { authors as _staticAuthors } from "../data/authors";
export const staticArticles = _staticArticles;
export const staticEditions = _staticEditions;
export const staticAuthors = _staticAuthors;

/** Public archive, with a CMS row taking precedence over its static counterpart in any state. */
export async function getArticles(): Promise<ArticleSummary[]> {
  const snapshot = await cmsSnapshot();
  return [...snapshot.articles, ..._staticArticles.filter((article) => !snapshot.managedSlugs.has(article.slug))];
}

// Metadata and the article page read the same result within one render.
export const getArticle = cache(async (slug: string): Promise<(Article & { seoTitle?: string; seoDescription?: string }) | null> => {
  const managed = await cmsArticle(slug);
  return managed === undefined ? _staticArticles.find((article) => article.slug === slug) ?? null : managed;
});

/** The CMS readers log and absorb D1 failures, so an empty list means "use the static archive". */
export async function getEditions(): Promise<Edition[]> {
  const managed = await cmsEditions();
  return managed.length ? managed : _staticEditions;
}

/**
 * Editions typed in the CMS often got a different slug than the static archive
 * (`junio-2026` vs `j`). An old link resolves to the CMS edition with the same
 * printed number, so readers do not land on a stale copy without stories; the
 * page redirects when the returned slug differs from the requested one.
 */
export const getEdition = cache(async (slug: string): Promise<Edition | null> => {
  const managed = await cmsEdition({ slug });
  if (managed) return managed;
  const archived = _staticEditions.find((edition) => edition.slug === slug) ?? null;
  if (!archived || managed === undefined) return archived;
  return await cmsEdition({ number: Number(archived.number) }) ?? archived;
});

/** Autores: CMS primero, fallback al roster estatico si la DB no responde o esta vacia. */
export async function getAuthors(): Promise<Author[]> {
  const managed = await cmsAuthors();
  return managed.length ? managed : _staticAuthors;
}
