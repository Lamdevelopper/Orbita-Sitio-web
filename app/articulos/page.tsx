import type { Metadata } from "next";
import { getArticles } from "../../lib/content";
import { ARTICLE_LIMITS, DISPLAY_LIMITS } from "../../lib/editorial-contract";
import { ArticleExplorer } from "../../components/ArticleExplorer";
import { newestFirst } from "../../lib/recent-articles";
import { getSiteSettings } from "../../lib/site-settings";

export const metadata: Metadata = {
  title: "Artículos",
  description: "Historias de ciencia, ingeniería, tecnología y espacio.",
  alternates: { canonical: "/articulos" },
};
export const dynamic = "force-dynamic";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, articles, settings] = await Promise.all([searchParams, getArticles(), getSiteSettings()]);
  const topic = Array.isArray(params.tema) ? params.tema[0] : params.tema;
  const category = topic?.trim().slice(0, ARTICLE_LIMITS.category);
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim().slice(0, DISPLAY_LIMITS.searchQuery);
  // El archivo se lee como feed: la historia más reciente primero.
  const ordered = newestFirst(articles);
  // Only send card fields across the server-to-client boundary.
  const cards = ordered.map(({ slug, category, title, dek, author, readingMinutes, image, published }) => ({
    slug, category, title, dek, author, readingMinutes, image, published,
  }));

  return <div className="page-shell listing-page">
    <div className="listing-intro">
      <h1>{settings.articlesTitle}</h1>
      <p>{settings.articlesIntro}</p>
    </div>
    <ArticleExplorer key={`${category ?? ""}|${query ?? ""}`} articles={cards} initialCategory={category} initialQuery={query} />
  </div>;
}
