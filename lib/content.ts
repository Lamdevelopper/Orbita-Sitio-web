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
export type { CmsArticle, CmsSnapshot } from "./cms";

// Static data (kept in separate files to avoid bloating the main bundle)
import { articles as _staticArticles } from "../data/articles";
import { staticEditions as _staticEditions } from "../data/editions";
import { authors as _staticAuthors } from "../data/authors";
export const staticArticles = _staticArticles;
export const staticEditions = _staticEditions;
export const staticAuthors = _staticAuthors;

import { logError } from "./log";

/** Public archive, with a CMS row taking precedence over its static counterpart in any state. */
export async function getArticles() {
  const snapshot = await cmsSnapshot();
  return [...snapshot.articles, ..._staticArticles.filter((article) => !snapshot.managedSlugs.has(article.slug))];
}

// Metadata and the article page read the same result within one render.
export const getArticle = cache(async (slug: string) => {
  const managed = await cmsArticle(slug);
  return managed === undefined ? _staticArticles.find((article) => article.slug === slug) ?? null : managed;
});

export async function getEditions() {
  try {
    const managed = await cmsEditions();
    return managed.length ? managed : _staticEditions;
  }
  catch (error) { logError("getEditions", error); return _staticEditions; }
}

export async function getEdition(slug: string) {
  try { return await cmsEdition(slug) ?? _staticEditions.find(e => e.slug === slug) ?? null; }
  catch (error) { logError("getEdition", error); return _staticEditions.find(e => e.slug === slug) ?? null; }
}

/** Autores: CMS primero, fallback al roster estatico si la DB no responde o esta vacia. */
export async function getAuthors() {
  try {
    const managed = await cmsAuthors();
    return managed.length ? managed : _staticAuthors;
  }
  catch (error) { logError("getAuthors", error); return _staticAuthors; }
}
