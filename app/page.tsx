import Link from "next/link";
import { NewsletterForm } from "../components/NewsletterForm";
import { SafeImage } from "../components/SafeImage";
import { EditionCover } from "../components/EditionCover";
import { getEditions, cmsSnapshot, type CmsArticleSummary, staticArticles } from "../lib/content";
import { DISPLAY_LIMITS } from "../lib/editorial-contract";

import { recentArticles } from "../lib/recent-articles";
import { countTopics } from "../lib/topics";
import { getSiteSettings } from "../lib/site-settings";
import { isSignupEnabled } from "../lib/newsletter-service";

export const dynamic = "force-dynamic";

const slotWeight: Record<string, number> = { hero: 0, featured: 1, feed: 2, hidden: 3 };

function sortManaged(items: CmsArticleSummary[]) {
  return [...items].sort((a, b) =>
    (slotWeight[a.homepageSlot] ?? 9) - (slotWeight[b.homepageSlot] ?? 9)
    || a.homepageRank - b.homepageRank,
  );
}

/**
 * Choose a hero deterministically when the CMS has no explicit hero. A
 * configured featured/feed rank wins over static archive order; the slug is a
 * stable final tie-breaker for malformed or duplicate ranks.
 */
function fallbackHero(managed: CmsArticleSummary[], legacy: typeof staticArticles) {
  const managedCandidate = [...managed]
    .filter((article) => article.homepageSlot !== "hero" && article.homepageSlot !== "hidden")
    .sort((a, b) =>
      (slotWeight[a.homepageSlot] ?? 9) - (slotWeight[b.homepageSlot] ?? 9)
      || a.homepageRank - b.homepageRank
      || a.slug.localeCompare(b.slug),
    )[0];
  if (managedCandidate) return managedCandidate;

  return [...legacy]
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || a.slug.localeCompare(b.slug))[0];
}

export default async function Home() {
  const [snapshot, editions, settings] = await Promise.all([cmsSnapshot(), getEditions(), getSiteSettings()]);
  const managed = sortManaged(snapshot.articles.filter((article) => article.homepageSlot !== "hidden"));
  const legacyFallback = staticArticles.filter((article) => !snapshot.managedSlugs.has(article.slug));
  const publicArticles = [...managed, ...legacyFallback];
  // "Fuera del inicio" only affects placement: those stories still count for
  // their topic and their edition, which link to the complete archive.
  const wholeArchive = [...snapshot.articles, ...legacyFallback];
  const hero = managed.find((article) => article.homepageSlot === "hero") ?? fallbackHero(managed, legacyFallback);
  // Featured is its own homepage collection.  Do not derive the strip from a
  // mixed hero/featured/feed list: doing so can hide configured featured
  // stories whenever the hero or feed order changes.
  const configuredFeatured = managed.filter((article) => article.homepageSlot === "featured" && article.slug !== hero?.slug);
  const featured = configuredFeatured.length
    ? configuredFeatured
    : publicArticles.filter((article) => article.slug !== hero?.slug).slice(0, DISPLAY_LIMITS.featuredStripFallback);
  const recent = recentArticles(publicArticles);
  const topics = countTopics(wholeArchive).slice(0, DISPLAY_LIMITS.homepageTopics);
  const current = editions[0] ?? null;
  const currentStories = current
    ? wholeArchive.filter((article) => current.articleSlugs.includes(article.slug))
    : [];
  const currentMinutes = currentStories.reduce((total, article) => total + article.readingMinutes, 0);

  return <>
    {hero ? <section className="hero-grid page-shell">
      <Link href={`/articulos/${hero.slug}`} className="hero-image" tabIndex={-1} aria-hidden="true"><SafeImage src={hero.image} alt="" priority /></Link>
      <div className="hero-copy">
        <span className="eyebrow">{settings.heroEyebrow}, {hero.category}</span>
        <h1 data-long={hero.title.length > 60 || undefined}><Link href={`/articulos/${hero.slug}`}>{hero.title}</Link></h1>
        <p>{hero.dek}</p>
        <div className="byline">Por {hero.author} <span>·</span> {hero.readingMinutes} min</div>
        <Link className="arrow-link" href={`/articulos/${hero.slug}`}>Leer la historia <span aria-hidden="true">→</span></Link>
      </div>
    </section> : <section className="page-shell listing-intro"><h1>La próxima historia está en preparación.</h1></section>}

    {featured.length > 0 && <section className="story-strip page-shell" aria-label="Destacados">{featured.map((article) => <article className="story-card" key={article.slug}>
      <Link href={`/articulos/${article.slug}`}>
        <div className="story-image"><SafeImage src={article.image} alt="" /></div>
        <span className="eyebrow">{article.category}</span>
        <h2>{article.title}</h2>
        <p>{article.dek}</p>
        <div className="byline">{article.author} · {article.readingMinutes} min</div>
      </Link>
    </article>)}</section>}

    {current ? <section className="edition-feature">
      <div className="page-shell edition-grid">
        <Link href={`/ediciones/${current.slug}`} className="edition-feature-cover" tabIndex={-1} aria-hidden="true"><EditionCover edition={current} /></Link>
        <div className="edition-copy">
          <span className="eyebrow light">Edición actual, número {current.number}</span>
          <h2>{current.title}</h2>
          {current.summary ? <p>{current.summary}</p> : null}
          {currentStories.length > 0 && <p className="edition-facts">{currentStories.length === 1 ? "1 historia" : `${currentStories.length} historias`} para leer en la web, {currentMinutes} minutos en total.</p>}
          <Link className="button light-button" href={`/ediciones/${current.slug}`}>Explorar la edición <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section> : null}

    {recent.length > 0 && <section className="latest page-shell">
      <div className="section-heading"><h2>{settings.latestTitle}</h2><Link href="/articulos">Ver las {wholeArchive.length} historias <span aria-hidden="true">→</span></Link></div>
      {recent.map((article) => <Link className="feed-row" href={`/articulos/${article.slug}`} key={article.slug}>
        <SafeImage src={article.image} alt="" />
        <div><span className="eyebrow">{article.category}</span><h3>{article.title}</h3><p>{article.dek}</p></div>
        <div className="feed-meta">{article.author}<br />{article.readingMinutes} min</div>
      </Link>)}
    </section>}

    {topics.length ? <section className="topics page-shell">
      <h2>{settings.topicsTitle}</h2>
      <div className="topic-list">{topics.map(({ label, count }) => <Link href={`/articulos?tema=${encodeURIComponent(label)}`} key={label}>
        {label}<span>{count === 1 ? "1 historia" : `${count} historias`}</span>
      </Link>)}</div>
    </section> : null}

    <section className="newsletter"><h2>{settings.newsletterTitle}</h2>
      {isSignupEnabled() ? <NewsletterForm /> : <p className="newsletter-closed">{settings.newsletterClosedText} <a href={settings.instagramUrl}>Instagram</a> <a href="/rss.xml">RSS</a></p>}
    </section>
  </>;
}
