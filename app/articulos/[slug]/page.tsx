import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle, getArticles } from "../../../lib/content";
import { DISPLAY_LIMITS } from "../../../lib/editorial-contract";
import { ShareButton } from "../../../components/ShareButton";
import { RichText } from "../../../components/ArticleText";
import { SITE_URL } from "../../../lib/site-config";
import { articleIsoDate, newsArticleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "../../../lib/seo";
import { publicationKey } from "../../../lib/recent-articles";


export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  // Resolve through the resilient CMS facade so published CMS stories do not
  // fall back to a generic title or stale static Open Graph image.
  const article = await getArticle(slug);
  if (!article) return { title: "Artículo no encontrado" };
  const seoTitle = "seoTitle" in article && typeof article.seoTitle === "string" && article.seoTitle.trim() ? article.seoTitle : article.title;
  const seoDescription = "seoDescription" in article && typeof article.seoDescription === "string" && article.seoDescription.trim()
    ? article.seoDescription
    : article.dek;
  const canonical = `/articulos/${article.slug}`;
  const isoDate = articleIsoDate(article);
  return {
    title: seoTitle,
    description: seoDescription,
    alternates: { canonical },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: `${SITE_URL}${canonical}`,
      images: [{ url: article.image, alt: article.imageCaption ?? article.title }],
      type: "article",
      ...(isoDate ? { publishedTime: isoDate } : {}),
      ...(article.author ? { authors: [article.author] } : {}),
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();

  const archive = await getArticles();
  const allArticles = archive.filter((item) => item.slug !== article.slug);
  // Secuencia de lectura por fecha con la misma clave que usa el feed público.
  const chronological = [...archive].sort((a, b) =>
    publicationKey(b).localeCompare(publicationKey(a)) || a.slug.localeCompare(b.slug),
  );
  const position = chronological.findIndex((item) => item.slug === article.slug);
  const newer = position > 0 ? chronological[position - 1] : null;
  const older = position >= 0 && position < chronological.length - 1 ? chronological[position + 1] : null;
  // An empty edition is unknown, not a shared bucket; only use edition
  // affinity for stories with a real linked edition slug.
  const sameEdition = article.edition
    ? allArticles.filter((item) => item.edition === article.edition)
    : [];
  const related = [...sameEdition, ...allArticles.filter((item) => !article.edition || item.edition !== article.edition)]
    .slice(0, DISPLAY_LIMITS.relatedArticles);
  const headings = article.body.flatMap(({ heading }, index) => heading ? [{ heading, index }] : []);
  // Empty edition slugs mean the CMS row has no linked edition.  Do not
  // render a link to `/ediciones/` or the old placeholder route in that case.
  const hasEditionPage = Boolean(article.edition && article.edition !== "en-preparacion");
  const isoDate = articleIsoDate(article);
  const canonicalPath = `/articulos/${article.slug}`;

  return (
    <article className="article-page" data-article-slug={article.slug}>
      <header className="article-header page-shell">
        <span className="eyebrow">{article.category}</span>
        <h1>{article.title}</h1>
        <p>{article.dek}</p>
        <div className="article-header-meta">
          <div>
            Por {article.authorSlug ? <Link href={`/autores#${article.authorSlug}`}>{article.author}</Link> : article.author}
            <br />
            {isoDate
              ? <time dateTime={isoDate}>{article.published} · {article.readingMinutes} min de lectura</time>
              : <span>{article.published} · {article.readingMinutes} min de lectura</span>}
          </div>
          <ShareButton title={article.title} />
        </div>
      </header>

      <figure className="article-hero">
        <img src={article.image} alt={article.imageCaption ?? article.title} fetchPriority="high" />
        {article.imageCaption && <figcaption>{article.imageCaption}</figcaption>}
      </figure>

      <div className="reading-layout page-shell">
        {headings.length > 0 && <nav className="article-toc" aria-label="Secciones de esta historia">
          <p>En esta historia</p>
          {headings.map(({ heading, index }) => <a href={`#seccion-${index}`} key={index}>{heading}</a>)}
        </nav>}
        <div className="article-body">
          {article.body.map((section, index) => (
            <section id={`seccion-${index}`} key={index}>
              {section.heading && <h2>{section.heading}</h2>}
              {section.image && (
                <figure className="article-inline-image">
                  <img src={section.image.url} alt={section.image.caption || ""} loading="lazy" decoding="async" />
                  {section.image.caption && <figcaption>{section.image.caption}</figcaption>}
                </figure>
              )}
              {section.paragraphs.map((paragraph, index) => <p key={index}><RichText text={paragraph} /></p>)}
              {section.quote && <blockquote><RichText text={section.quote} /></blockquote>}
            </section>
          ))}
          <div className="references">
            <span className="eyebrow">ARCHIVO EDITORIAL</span>
            <h2>Origen de esta historia</h2>
            <p>{article.sourceLabel ?? "Pieza desarrollada para el archivo web de Órbita y revisada por el equipo editorial."}</p>
            {hasEditionPage && <Link href={`/ediciones/${article.edition}`}>Explorar la edición original <span aria-hidden="true">→</span></Link>}
          </div>
          <div className="author-card">
            <div className="author-initial">{article.author.charAt(0)}</div>
            <div><span>ESCRITO POR</span><h3>{article.authorSlug ? <Link href={`/autores#${article.authorSlug}`}>{article.author}</Link> : article.author}</h3></div>
          </div>
        </div>
      </div>

      {(newer || older) && (
        <nav className="article-pager page-shell" aria-label="Recorrer el archivo">
          <div className="article-pager-links">
            {newer
              ? <Link className="article-pager-link" href={`/articulos/${newer.slug}`}><span>Más reciente</span><strong>{newer.title}</strong></Link>
              : <span />}
            {older
              ? <Link className="article-pager-link article-pager-link--next" href={`/articulos/${older.slug}`}><span>Historia anterior</span><strong>{older.title}</strong></Link>
              : <span />}
          </div>
          {article.category && <Link className="article-pager-topic" href={`/articulos?tema=${encodeURIComponent(article.category)}`}>Más de {article.category}</Link>}
        </nav>
      )}

      <section className="related page-shell">
        <div className="section-heading"><h2>Continúa en esta órbita</h2></div>
        <div className="related-grid">
          {related.map((item) => (
            <Link href={`/articulos/${item.slug}`} key={item.slug}>
              <img src={item.image} alt="" loading="lazy" decoding="async" />
              <span className="eyebrow">{item.category}</span>
              <h3>{item.title}</h3>
              <small>{item.readingMinutes} min <span aria-hidden="true">→</span></small>
            </Link>
          ))}
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(newsArticleJsonLd(article, canonicalPath)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(breadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Artículos", path: "/articulos" },
          { name: article.title, path: canonicalPath },
        ])) }}
      />
    </article>
  );
}
