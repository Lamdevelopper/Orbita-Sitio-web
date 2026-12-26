import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getArticles, getEdition } from "../../../lib/content";
import { SITE_URL } from "../../../lib/site-config";
import { EditionCover } from "../../../components/EditionCover";
import { SafeImage } from "../../../components/SafeImage";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const edition = await getEdition(slug);
  if (!edition) return { title: "Edición no encontrada" };
  const canonical = `/ediciones/${edition.slug}`;
  return {
    title: `${edition.title} · Número ${edition.number}`,
    description: edition.summary || `Órbita, número ${edition.number}: ${edition.title}.`,
    alternates: { canonical },
    openGraph: {
      title: `${edition.title} · Número ${edition.number}`,
      description: edition.summary || `Órbita, número ${edition.number}: ${edition.title}.`,
      url: `${SITE_URL}${canonical}`,
      ...(edition.coverImage ? { images: [{ url: edition.coverImage, alt: edition.coverAlt ?? `Portada de Órbita ${edition.number}, ${edition.title}` }] } : {}),
    },
  };
}

export default async function EditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [edition, articles] = await Promise.all([getEdition(slug), getArticles()]);
  if (!edition) notFound();
  // Enlace antiguo a una edición que el CMS guarda con otro slug.
  if (edition.slug !== slug) permanentRedirect(`/ediciones/${edition.slug}`);
  const stories = articles.filter((article) => article.edition === edition.slug);

  return (
    <div className="edition-page">
      <section className="edition-mast">
        <div className="page-shell">
          <div className="edition-mast-cover"><EditionCover edition={edition} priority /></div>
          <div>
            <span className="eyebrow light">Número {edition.number}{edition.year ? `, ${edition.year}` : ""}</span>
            <h1>{edition.title}</h1>
            {edition.summary ? <p>{edition.summary}</p> : null}
            {edition.externalUrl && <a className="white-outline" href={edition.externalUrl} target="_blank" rel="noopener noreferrer">Abrir revista completa <span aria-hidden="true">↗</span><span className="sr-only">(se abre en una pestaña nueva)</span></a>}
          </div>
        </div>
      </section>
      <section className="page-shell edition-index">
        <h2>Historias de esta edición</h2>
        {stories.length ? stories.map((article) => (
          <Link href={`/articulos/${article.slug}`} key={article.slug}>
            <SafeImage src={article.image} alt="" />
            <div><small>{article.category}</small><h3>{article.title}</h3><p>{article.dek}</p></div>
            <b>{article.readingMinutes} min</b>
          </Link>
        )) : <p className="empty-note">Esta edición se conserva en su visor original. Sus artículos se incorporarán progresivamente al archivo web.</p>}
      </section>
    </div>
  );
}
