import type { Metadata } from "next";
import { getArticles, getAuthors, staticAuthors } from "../../lib/content";
import Link from "next/link";
import { SafeImage } from "../../components/SafeImage";
import { absoluteUrl, authorArticlesHref, jsonLdHtml } from "../../lib/seo";
import { SITE_URL } from "../../lib/site-config";
import { getSiteSettings } from "../../lib/site-settings";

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
        worksFor: { "@id": `${SITE_URL}/#organization` },
      },
    })),
  };
}

export default async function AuthorsPage() {
  const [roster, articles, settings] = await Promise.all([getAuthors(), getArticles(), getSiteSettings()]);
  const totals = new Map<string, number>();
  for (const { authorSlug } of articles) totals.set(authorSlug, (totals.get(authorSlug) ?? 0) + 1);
  const slugs = new Set(roster.map(({ slug }) => slug));
  const linkedProfiles = staticAuthors.filter(({ slug }) => totals.has(slug) && !slugs.has(slug));
  const all: AuthorProfile[] = [...roster, ...linkedProfiles].map((author) => ({
    ...author,
    articleCount: totals.get(author.slug) ?? 0,
  })).sort((a, b) => Number(b.articleCount > 0) - Number(a.articleCount > 0));
  return <div className="page-shell listing-page">
    <div className="listing-intro">
      <h1>{settings.authorsTitle}</h1>
      <p>{settings.authorsIntro}</p>
    </div>
    <div className="authors-grid">{all.map((author) => <article id={author.slug} key={author.slug}>
      {author.avatarUrl
        ? <SafeImage className="author-profile-photo" src={author.avatarUrl} alt="" />
        : <div className="author-initial" aria-hidden="true">{author.name.charAt(0)}</div>}
      <h2>{author.name}</h2>{author.area && <span>{author.area}</span>}{author.bio && <p>{author.bio}</p>}
      {author.articleCount > 0 && <Link href={authorArticlesHref(author.name)}>{author.articleCount === 1 ? "Leer su artículo" : `Leer sus ${author.articleCount} artículos`}</Link>}
    </article>)}</div>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(authorsJsonLd(all)) }} />
  </div>;
}
