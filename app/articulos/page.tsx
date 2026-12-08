import type { Metadata } from "next";
import { getArticles } from "../../lib/content";
import { ARTICLE_LIMITS } from "../../lib/editorial-contract";
import { ArticleExplorer } from "../../components/ArticleExplorer";
import { publicationKey } from "../../lib/recent-articles";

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
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim().slice(0, 80);
  // El archivo se lee como feed: la historia más reciente primero. Las piezas
  // sin fecha quedan al final y el slug desempata para un orden estable.
  const ordered = [...articles].sort((a, b) =>
    publicationKey(b).localeCompare(publicationKey(a)) || a.slug.localeCompare(b.slug),
  );
  // Only send card fields across the server-to-client boundary.
  const cards = ordered.map(({ slug, category, title, dek, author, readingMinutes, image, published }) => ({
    slug, category, title, dek, author, readingMinutes, image, published,
  }));

  return <div className="page-shell listing-page">
    <div className="listing-intro">
      <span className="eyebrow">ARCHIVO EDITORIAL</span>
      <h1>Historias para seguir preguntando.</h1>
      <p>Explora entrevistas, investigaciones y explicaciones creadas desde la comunidad universitaria.</p>
    </div>
    <ArticleExplorer key={`${category ?? ""}|${query ?? ""}`} articles={cards} initialCategory={category} initialQuery={query} />
  </div>;
}
