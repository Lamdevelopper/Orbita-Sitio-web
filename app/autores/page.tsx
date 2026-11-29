import type { Metadata } from "next";
import { getArticles, getAuthors, staticAuthors } from "../../lib/content";
import { absoluteUrl, jsonLdHtml } from "../../lib/seo";

export const metadata: Metadata = { title: "Autores", description: "Las voces del equipo de Divulgación AAFI Aerospace que escriben Órbita.", alternates: { canonical: "/autores" } };
export const dynamic = "force-dynamic";

type AuthorProfile = { id?: number; slug: string; name: string; area: string; bio: string; avatarUrl?: string | null; articleCount: number };

function authorsJsonLd(authors: AuthorProfile[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: authors.map((author, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Person",
        name: author.name,
        jobTitle: author.area,
        description: author.bio,
        url: absoluteUrl(`/autores#${author.slug}`),
        worksFor: { "@type": "Organization", name: "Órbita · Aerospace AAFI" },
      },
    })),
  };
}

export default async function AuthorsPage() {
  const [roster, articles] = await Promise.all([getAuthors(), getArticles()]);
  const totals = new Map<string, number>();
  for (const { authorSlug } of articles) totals.set(authorSlug, (totals.get(authorSlug) ?? 0) + 1);
  const slugs = new Set(roster.map(({ slug }) => slug));
  const linkedProfiles = staticAuthors.filter(({ slug }) => totals.has(slug) && !slugs.has(slug));
  const all: AuthorProfile[] = [...roster, ...linkedProfiles].map((author) => ({
    ...author,
    articleCount: totals.get(author.slug) ?? 0,
  }));
  return <div className="page-shell listing-page">
    <div className="listing-intro">
      <span className="eyebrow">VOCES DE ÓRBITA</span>
      <h1>La ciencia también tiene rostro.</h1>
      <p>Personas del equipo de Divulgación AAFI Aerospace que convierten preguntas en historias.</p>
    </div>
    <div className="authors-grid">{all.map((author, index) => <article id={author.slug} key={author.slug}>
      <div className="author-number">{String(index + 1).padStart(2, "0")}</div>
      {author.avatarUrl
        ? <img className="author-profile-photo" src={author.avatarUrl} alt="" loading="lazy" decoding="async" />
        : <div className="author-initial" aria-hidden="true">{author.name.charAt(0)}</div>}
      <h2>{author.name}</h2><span>{author.area}</span><p>{author.bio}</p>
      <small>{author.articleCount === 1 ? "1 artículo publicado" : `${author.articleCount} artículos publicados`}</small>
    </article>)}</div>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(authorsJsonLd(all)) }} />
  </div>;
}
