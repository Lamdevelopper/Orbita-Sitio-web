import { EDITORIAL_LOCALE, editorialTextKey } from "./editorial-contract.ts";

export type Topic = { key: string; label: string; count: number };

/**
 * Categorías reales del archivo, de la más usada a la menos. Agrupa variantes
 * que solo cambian en mayúsculas, acentos o espacios y conserva la primera forma.
 */
export function countTopics(articles: readonly { category: string }[]): Topic[] {
  const topics = new Map<string, Topic>();
  for (const { category } of articles) {
    const label = category.trim();
    const key = editorialTextKey(label);
    if (!key) continue;
    const topic = topics.get(key);
    if (topic) topic.count += 1;
    else topics.set(key, { key, label, count: 1 });
  }
  return [...topics.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, EDITORIAL_LOCALE));
}

/** Las categorías que conviene sugerir a quien escribe; sin archivo queda una general. */
export function suggestedCategories(articles: readonly { category: string }[], limit: number): string[] {
  const labels = countTopics(articles).slice(0, limit).map(({ label }) => label);
  return labels.length ? labels : ["Ciencia"];
}
