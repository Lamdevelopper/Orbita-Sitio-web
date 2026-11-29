const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, index, 1))),
);

type Publication = { publishedAt?: string; published: string };

/** Sortable ISO-like key ("2026-07", "2026-07-12" or a full ISO instant); empty when undated. */
export function publicationKey(article: Publication) {
  if (article.publishedAt) return article.publishedAt;

  // The static archive has both month-only labels and full calendar dates.
  const match = /^(?:(\d{1,2})(?: de)? )?([a-z]+)(?: de)? (\d{4})$/i.exec(article.published.trim());
  if (!match) return "";
  const [, day, monthName, year] = match;
  const month = monthNames.indexOf(monthName.toLowerCase().replace(/^setiembre$/, "septiembre")) + 1;
  if (!month) return "";
  const yearMonth = `${year}-${String(month).padStart(2, "0")}`;
  return day ? `${yearMonth}-${day.padStart(2, "0")}` : yearMonth;
}

/** Accepts the homepage's public articles and sorts independently of editorial placement. */
export function recentArticles<T extends Publication>(articles: readonly T[], limit = 8): T[] {
  return articles
    .map((article) => ({ article, date: publicationKey(article) }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map(({ article }) => article);
}
