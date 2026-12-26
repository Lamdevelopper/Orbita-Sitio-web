import { monthNumber } from "./dates.ts";
import { DISPLAY_LIMITS } from "./editorial-contract.ts";

type Publication = { publishedAt?: string; published: string };

/** Sortable ISO-like key ("2026-07", "2026-07-12" or a full ISO instant); empty when undated. */
export function publicationKey(article: Publication) {
  if (article.publishedAt) return article.publishedAt;

  // The static archive has both month-only labels and full calendar dates.
  const match = /^(?:(\d{1,2})(?: de)? )?([a-z]+)(?: de)? (\d{4})$/i.exec(article.published.trim());
  if (!match) return "";
  const [, day, monthName, year] = match;
  const month = monthNumber(monthName);
  if (!month) return "";
  const yearMonth = `${year}-${String(month).padStart(2, "0")}`;
  return day ? `${yearMonth}-${day.padStart(2, "0")}` : yearMonth;
}

/** Accepts the homepage's public articles and sorts independently of editorial placement. */
export function recentArticles<T extends Publication>(articles: readonly T[], limit: number = DISPLAY_LIMITS.homepageFeed): T[] {
  return articles
    .map((article) => ({ article, date: publicationKey(article) }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map(({ article }) => article);
}

/** Orden del archivo público: lo más reciente primero, sin fecha al final y slug como desempate estable. */
export function newestFirst<T extends Publication & { slug: string }>(articles: readonly T[]): T[] {
  return articles
    .map((article) => ({ article, date: publicationKey(article) }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.article.slug.localeCompare(b.article.slug))
    .map(({ article }) => article);
}
