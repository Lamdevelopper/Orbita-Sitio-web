import type { Metadata } from "next";
import { getArticles } from "../../lib/content";
import { ARTICLE_LIMITS } from "../../lib/editorial-contract";
import { ArticleExplorer } from "../../components/ArticleExplorer";

export const metadata: Metadata = {
  title: "Artículos",
  description: "Historias de ciencia, ingeniería, tecnología y espacio.",
  alternates: { canonical: "/articulos" },
};
export const dynamic = "force-dynamic";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, articles] = await Promise.all([searchParams, getArticles()]);
  const topic = Array.isArray(params.tema) ? params.tema[0] : params.tema;
  const category = topic?.trim().slice(0, ARTICLE_LIMITS.category);
  // Only send card fields across the server-to-client boundary.
  const cards = articles.map(({ slug, category, title, dek, author, readingMinutes, image }) => ({
    slug, category, title, dek, author, readingMinutes, image,
  }));

  return <div className="page-shell listing-page">
    <div className="listing-intro">
      <span className="eyebrow">ARCHIVO EDITORIAL</span>
      <h1>Historias para seguir preguntando.</h1>
      <p>Explora entrevistas, investigaciones y explicaciones creadas desde la comunidad universitaria.</p>
    </div>
    <ArticleExplorer key={category} articles={cards} initialCategory={category} />
  </div>;
}
