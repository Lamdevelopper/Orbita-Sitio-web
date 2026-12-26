import { cache } from "react";
import { and, asc, desc, eq, lte, or } from "drizzle-orm";
import { articleSections } from "./submission";
import { getDb } from "../db";
import { articles as articleTable, authors, editions as editionTable } from "../db/schema";
import type { Article, ArticleSummary, Edition, Author } from "./content";
import { formatMonthYear, formatYear } from "./dates";
import { FALLBACK_AUTHOR_NAME, isEditionColor, isPubliclyVisible, isRenderableImageUrl } from "./editorial-contract";
import { logError } from "./log";
import { withTimeout } from "./resilience";
import { DEFAULT_SOCIAL_IMAGE } from "./site-config";

/** SQL twin of `isPubliclyVisible`: published rows plus scheduled rows whose time has come. */
export function publicArticleFilter(now = new Date()) {
  return or(
    eq(articleTable.status, "published"),
    and(eq(articleTable.status, "scheduled"), lte(articleTable.publishedAt, now)),
  );
}

export type CmsArticleSummary = ArticleSummary & {
  homepageSlot: string;
  homepageRank: number;
};
export type CmsArticle = CmsArticleSummary & Pick<Article, "body"> & {
  /** Optional SEO overrides entered in the CMS article form. */
  seoTitle?: string;
  seoDescription?: string;
};
export type CmsSnapshot = { articles: CmsArticleSummary[]; managedSlugs: Set<string> };

/**
 * Card fields only. The archive has well over a hundred stories: reading and
 * parsing every body to draw a listing made each page view pay for the whole
 * magazine.
 */
const summaryColumns = {
  slug: articleTable.slug, category: articleTable.category, title: articleTable.title, dek: articleTable.dek,
  readingMinutes: articleTable.readingMinutes, publishedAt: articleTable.publishedAt,
  heroUrl: articleTable.heroUrl, heroCaption: articleTable.heroCaption, sourceLabel: articleTable.sourceLabel,
  homepageSlot: articleTable.homepageSlot, homepageRank: articleTable.homepageRank,
  author: authors.name, authorSlug: authors.slug, editionSlug: editionTable.slug,
};
type SummaryRow = {
  slug: string; category: string; title: string; dek: string; readingMinutes: number; publishedAt: Date | null;
  heroUrl: string | null; heroCaption: string | null; sourceLabel: string | null; homepageSlot: string; homepageRank: number;
  author: string | null; authorSlug: string | null; editionSlug: string | null;
};

function mapSummary(row: SummaryRow): CmsArticleSummary {
  return {
    slug: row.slug,
    category: row.category,
    title: row.title,
    dek: row.dek,
    author: row.author || FALLBACK_AUTHOR_NAME,
    // An empty slug means the article has no resolvable author page and is
    // rendered as plain text.
    authorSlug: row.authorSlug || "",
    readingMinutes: row.readingMinutes,
    published: row.publishedAt ? formatMonthYear(row.publishedAt) : "recién publicado",
    publishedAt: row.publishedAt?.toISOString(),
    // A story without a usable hero gets the neutral site artwork instead of
    // borrowing a different article's portrait.
    image: isRenderableImageUrl(row.heroUrl) ? row.heroUrl : DEFAULT_SOCIAL_IMAGE.path,
    imageCaption: row.heroCaption || undefined,
    // No linked edition is an empty slug, never a placeholder route.
    edition: row.editionSlug || "",
    sourceLabel: row.sourceLabel || undefined,
    homepageSlot: row.homepageSlot,
    homepageRank: row.homepageRank,
  };
}

/** One read per render even when a page needs both the archive and the homepage slots. */
export const cmsSnapshot = cache(async (): Promise<CmsSnapshot> => {
  try {
    const db = getDb();
    const [rows, slugs] = await withTimeout(Promise.all([
      db.select(summaryColumns).from(articleTable)
        .leftJoin(authors, eq(articleTable.authorId, authors.id))
        .leftJoin(editionTable, eq(articleTable.editionId, editionTable.id))
        .where(publicArticleFilter())
        .orderBy(desc(articleTable.publishedAt), desc(articleTable.id)),
      // Every slug the CMS owns, public or not, so a draft also hides its static copy.
      db.select({ slug: articleTable.slug }).from(articleTable),
    ]), "cmsSnapshot");
    return { articles: rows.map(mapSummary), managedSlugs: new Set(slugs.map(({ slug }) => slug)) };
  } catch (error) {
    // Public pages fall back to the static archive; log so a D1 outage is visible.
    logError("cmsSnapshot", error);
    return { articles: [], managedSlugs: new Set<string>() };
  }
});

export async function cmsArticles() {
  return (await cmsSnapshot()).articles;
}

/** `null`: the CMS owns the slug but it is not public. `undefined`: unknown to the CMS, or D1 is down. */
export async function cmsArticle(slug: string): Promise<CmsArticle | null | undefined> {
  try {
    const [row] = await withTimeout(getDb().select({
      ...summaryColumns, status: articleTable.status, body: articleTable.body, images: articleTable.images,
      seoTitle: articleTable.seoTitle, seoDescription: articleTable.seoDescription,
    }).from(articleTable)
      .leftJoin(authors, eq(articleTable.authorId, authors.id))
      .leftJoin(editionTable, eq(articleTable.editionId, editionTable.id))
      .where(eq(articleTable.slug, slug)).limit(1), "cmsArticle");
    if (!row) return undefined;
    // A managed but unpublished slug must suppress the static copy as well.
    if (!isPubliclyVisible(row.status, row.publishedAt)) return null;
    return {
      ...mapSummary(row),
      seoTitle: row.seoTitle || undefined,
      seoDescription: row.seoDescription || undefined,
      body: articleSections(row.body, new Map(row.images
        .filter((image) => isRenderableImageUrl(image.url))
        .map((image) => [image.ref, { url: image.url, caption: image.caption }]))),
    };
  } catch (error) { logError("cmsArticle", error); return undefined; }
}

// The printed title ("Julio 2025") is what readers see, so its year wins over
// `publishedAt`, which older rows set to the day they were loaded. No year
// renders as an empty string, never as a placeholder dash.
function editionYear(row: typeof editionTable.$inferSelect): string {
  const fromTitle = row.title.match(/\b(?:19|20)\d{2}\b/)?.[0];
  if (fromTitle) return fromTitle;
  return row.publishedAt ? formatYear(row.publishedAt) : "";
}

function mapEdition(row: typeof editionTable.$inferSelect, articleSlugs: string[] = []): Edition {
  // Editor-chosen cover palette wins. Legacy rows without a stored color keep
  // the derived variety (rather than making every CMS edition blue) by using
  // the edition number.
  const number = Math.abs(row.number);
  const color = isEditionColor(row.color) ? row.color : (["blue", "ink", "red"] as const)[number % 3];
  return {
    slug: row.slug,
    number: String(row.number),
    year: editionYear(row),
    title: row.title,
    // Sin resumen se deja vacío: la UI lo omite en lugar de mostrar un texto de relleno.
    summary: row.summary?.trim() || "",
    color,
    articleSlugs,
    coverImage: isRenderableImageUrl(row.coverUrl) ? row.coverUrl : undefined,
    coverAlt: row.coverAlt?.trim() || undefined,
    externalUrl: row.pdfUrl || row.externalUrl || undefined,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : undefined,
  };
}

export async function cmsEditions() {
  try {
    const db = getDb();
    // Fetch all relations in one additional query, avoiding an N+1 query per
    // edition while keeping articleSlugs limited to published web stories.
    const [editionRows, articleRows] = await withTimeout(Promise.all([
      db.select().from(editionTable).orderBy(desc(editionTable.isCurrent), desc(editionTable.number)),
      db.select({ slug: articleTable.slug, editionId: articleTable.editionId })
        .from(articleTable)
        .where(publicArticleFilter())
        .orderBy(desc(articleTable.publishedAt), desc(articleTable.id)),
    ]), "cmsEditions");
    const slugsByEdition = new Map<number, string[]>();
    for (const article of articleRows) {
      if (article.editionId === null) continue;
      const slugs = slugsByEdition.get(article.editionId) ?? [];
      slugs.push(article.slug);
      slugsByEdition.set(article.editionId, slugs);
    }
    return editionRows.map((edition) => mapEdition(edition, slugsByEdition.get(edition.id) ?? []));
  }
  catch (error) { logError("cmsEditions", error); return [] as Edition[]; }
}

/** `null`: no such edition in D1. `undefined`: D1 did not answer. */
export async function cmsEdition(where: { slug: string } | { number: number }): Promise<Edition | null | undefined> {
  try {
    const db = getDb();
    const [row] = await withTimeout(db.select().from(editionTable)
      .where("slug" in where ? eq(editionTable.slug, where.slug) : eq(editionTable.number, where.number)).limit(1), "cmsEdition");
    if (!row) return null;
    const articleRows = await withTimeout(db.select({ slug: articleTable.slug })
      .from(articleTable)
      .where(and(eq(articleTable.editionId, row.id), publicArticleFilter()))
      .orderBy(desc(articleTable.publishedAt), desc(articleTable.id)), "cmsEdition");
    return mapEdition(row, articleRows.map((article) => article.slug));
  } catch (error) { logError("cmsEdition", error); return undefined; }
}

export async function cmsAuthors(): Promise<Author[]> {
  try {
    const rows = await withTimeout(getDb().select({
      slug: authors.slug,
      name: authors.name,
      area: authors.area,
      bio: authors.bio,
      avatarUrl: authors.avatarUrl,
    })
      .from(authors)
      .orderBy(asc(authors.name)), "cmsAuthors");
    // Una foto que el lector no puede cargar se muestra como inicial.
    return rows.map((row) => ({ ...row, avatarUrl: isRenderableImageUrl(row.avatarUrl) ? row.avatarUrl : null }));
  }
  catch (error) { logError("cmsAuthors", error); return [] as Author[]; }
}

