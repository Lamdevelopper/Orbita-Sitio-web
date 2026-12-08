import Link from "next/link";
import { NewsletterForm } from "../components/NewsletterForm";
import { getEditions, cmsSnapshot, type CmsArticle, staticArticles } from "../lib/content";
import { DISPLAY_LIMITS, EDITORIAL_LOCALE, editorialTextKey } from "../lib/editorial-contract";

import { recentArticles } from "../lib/recent-articles";

export const dynamic = "force-dynamic";

const slotWeight: Record<string, number> = { hero: 0, featured: 1, feed: 2, hidden: 3 };

/**
 * Topics follow the categories editors actually publish instead of a fixed
 * list, so every homepage link lands on a populated /articulos?tema= filter.
 * Most represented categories first, then alphabetical for stable rendering.
 */
function deriveTopics(articles: Array<{ category: string }>) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const article of articles) {
    const category = article.category.trim();
    if (!category) continue;
    const key = editorialTextKey(category);
    const topic = counts.get(key);
    if (topic) topic.count++;
    else counts.set(key, { label: category, count: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, EDITORIAL_LOCALE))
    .slice(0, DISPLAY_LIMITS.homepageTopics)
    .map(({ label }) => label);
}

function sortManaged(items: CmsArticle[]) {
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
function fallbackHero(managed: CmsArticle[], legacy: typeof staticArticles) {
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
  const [snapshot, editions] = await Promise.all([cmsSnapshot(), getEditions()]);
  const managed = sortManaged(snapshot.articles.filter((article) => article.homepageSlot !== "hidden"));
  const legacyFallback = staticArticles.filter((article) => !snapshot.managedSlugs.has(article.slug));
  const publicArticles = [...managed, ...legacyFallback];
  const hero = managed.find((article) => article.homepageSlot === "hero") ?? fallbackHero(managed, legacyFallback);
  // Featured is its own homepage collection.  Do not derive the strip from a
  // mixed hero/featured/feed list: doing so can hide configured featured
  // stories whenever the hero or feed order changes.
  const configuredFeatured = managed.filter((article) => article.homepageSlot === "featured" && article.slug !== hero?.slug);
  const featured = configuredFeatured.length
    ? configuredFeatured
    : publicArticles.filter((article) => article.slug !== hero?.slug).slice(0, DISPLAY_LIMITS.featuredStripFallback);
  const recent = recentArticles(publicArticles);
  const topics = deriveTopics(publicArticles);
  const current = editions[0] ?? null;
  const currentStories = current
    ? publicArticles.filter((article) => current.articleSlugs.includes(article.slug))
    : [];
  const currentMinutes = currentStories.reduce((total, article) => total + article.readingMinutes, 0);

  return <>
    {hero ? <section className="hero-grid page-shell">
      <Link href={`/articulos/${hero.slug}`} className="hero-image"><img src={hero.image} alt={hero.imageCaption ?? hero.title} fetchPriority="high" /><span className="image-index">ÓRBITA / {current?.number ?? "ARCHIVO"}</span></Link>
      <div className="hero-copy"><span className="eyebrow">{hero.category} · HISTORIA DE PORTADA</span><h1>{hero.title}</h1><p>{hero.dek}</p><div className="byline">Por {hero.author} <span>·</span> {hero.readingMinutes} min</div><Link className="arrow-link" href={`/articulos/${hero.slug}`}>Leer la historia <span aria-hidden="true">→</span></Link></div>
    </section> : <section className="page-shell listing-intro"><span className="eyebrow">ARCHIVO EDITORIAL</span><h1>La próxima historia está en preparación.</h1></section>}

    <section className="story-strip page-shell">{featured.map((article, index) => <article className="story-card" key={article.slug}><Link href={`/articulos/${article.slug}`}><div className="story-image"><img src={article.image} alt={article.imageCaption ?? article.title} loading="lazy" /><span>{String(index + 1).padStart(2, "0")}</span></div><span className="eyebrow">{article.category}</span><h2>{article.title}</h2><p>{article.dek}</p><div className="byline">{article.author} · {article.readingMinutes} min</div></Link></article>)}</section>

    {current ? <section className="edition-feature"><div className="page-shell edition-grid">{current.coverImage ? <div className="edition-feature-cover"><img src={current.coverImage} alt={`Portada de Órbita ${current.number}, ${current.title}`} loading="lazy" /></div> : <div className={`cover cover-${current.color}`}><span>ÓRBITA</span><strong>{current.number}</strong><div className="cover-orbit"></div><b className="cover-title">{current.title}</b><small>REVISTA DE DIVULGACIÓN CIENTÍFICA</small></div>}<div className="edition-copy"><span className="eyebrow light">EDICIÓN ACTUAL{current.year ? ` / ${current.year}` : ""}</span><h2>{current.title}</h2>{current.summary ? <p>{current.summary}</p> : null}<div className="edition-stats"><div><strong>{current.articleSlugs.length}</strong><span>{current.articleSlugs.length === 1 ? "historia web" : "historias web"}</span></div><div><strong>{currentMinutes}</strong><span>min de lectura</span></div><div><strong>{current.number}</strong><span>número</span></div></div><Link className="button light-button" href={`/ediciones/${current.slug}`}>Explorar la edición <span aria-hidden="true">→</span></Link></div></div></section> : null}

    {recent.length > 0 && <section className="latest page-shell"><div className="section-heading"><div><span className="eyebrow">PUBLICADO RECIENTEMENTE</span><h2>Últimas historias</h2></div><Link href="/articulos">Ver todos <span aria-hidden="true">→</span></Link></div>{recent.map((article) => <Link className="feed-row" href={`/articulos/${article.slug}`} key={article.slug}><img src={article.image} alt="" loading="lazy" decoding="async" /><div><span className="eyebrow">{article.category}</span><h3>{article.title}</h3><p>{article.dek}</p></div><div className="feed-meta">{article.author}<br />{article.readingMinutes} min <span aria-hidden="true">↗</span></div></Link>)}</section>}

    {topics.length ? <section className="topics page-shell"><div><span className="eyebrow">EXPLORA POR TEMA</span><h2>Una curiosidad lleva a otra.</h2></div><div className="topic-list">{topics.map((topic, index) => <Link href={`/articulos?tema=${encodeURIComponent(topic)}`} key={topic}><span>{String(index + 1).padStart(2, "0")}</span>{topic}<b aria-hidden="true">→</b></Link>)}</div></section> : null}
    <section className="newsletter"><div><span className="eyebrow light">MENSAJES DESDE ÓRBITA</span><h2>Una selección de historias, una vez al mes.</h2></div><NewsletterForm /></section>
  </>;
}
