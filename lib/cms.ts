import { and, asc, desc, eq, lte, or } from "drizzle-orm";
import { articleSections } from "./submission";
import { getDb } from "../db";
import { articles as articleTable, authors, editions as editionTable } from "../db/schema";
import type { Article, Edition, Author } from "./content";
import { EDITORIAL_LOCALE, FALLBACK_AUTHOR_NAME, isEditionColor, isPubliclyVisible, isRenderableImageUrl } from "./editorial-contract";
import { logError } from "./log";

/** SQL twin of `isPubliclyVisible`: published rows plus scheduled rows whose time has come. */
export function publicArticleFilter(now = new Date()) {
  return or(
    eq(articleTable.status, "published"),
    and(eq(articleTable.status, "scheduled"), lte(articleTable.publishedAt, now)),
  );
}

function formatDate(value: Date | null) {
  return value ? new Intl.DateTimeFormat(EDITORIAL_LOCALE, { month: "long", year: "numeric" }).format(value) : "recién publicado";
}

export type CmsArticle = Article & {
  homepageSlot: string;
  homepageRank: number;
  /** Optional SEO overrides entered in the CMS article form. */
  seoTitle?: string;
  seoDescription?: string;
};
export type CmsSnapshot = { articles: CmsArticle[]; managedSlugs: Set<string> };

// A CMS article can be published before its editor has uploaded a hero image.
// Keep the card valid with the neutral site OG artwork instead of borrowing a
// different article's portrait (which made unrelated stories look authored by
// Jorge Ferrer).
const DEFAULT_CMS_IMAGE = "/og.jpg";

function mapArticle(
  row: typeof articleTable.$inferSelect,
  authorName: string | null,
  authorSlug: string | null,
  editionSlug?: string | null,
): CmsArticle {
  const mapped: CmsArticle = {
    slug: row.slug,
    category: row.category,
    title: row.title,
    dek: row.dek,
    author: authorName || FALLBACK_AUTHOR_NAME,
    // `authors.slug` is selected in the join below; an empty slug means the
    // article has no resolvable author page and is rendered as plain text.
    authorSlug: authorSlug || "",
    readingMinutes: row.readingMinutes,
    published: formatDate(row.publishedAt),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : undefined,
    image: isRenderableImageUrl(row.heroUrl) ? row.heroUrl : DEFAULT_CMS_IMAGE,
    imageCaption: row.heroCaption || undefined,
    // No linked edition is represented by an empty slug.  The old
    // `en-preparacion` value looked like a real route and produced broken
    // edition links on published CMS articles.
    edition: editionSlug || "",
    seoTitle: row.seoTitle || undefined,
    seoDescription: row.seoDescription || undefined,
    sourceLabel: row.sourceLabel || undefined,
    body: articleSections(row.body, row.images?.length
      ? new Map(row.images.filter((img) => isRenderableImageUrl(img.url)).map((img) => [img.ref, { url: img.url, caption: img.caption }]))
      : undefined),
    homepageSlot: row.homepageSlot,
    homepageRank: row.homepageRank,
  };
  return mapped;
}

export async function cmsSnapshot(): Promise<CmsSnapshot> {
  try {
    const rows = await getDb().select({ article: articleTable, author: authors.name, authorSlug: authors.slug, editionSlug: editionTable.slug })
      .from(articleTable).leftJoin(authors, eq(articleTable.authorId, authors.id))
      .leftJoin(editionTable, eq(articleTable.editionId, editionTable.id))
      .orderBy(desc(articleTable.publishedAt), desc(articleTable.id));
    return {
      articles: rows
        .filter((row) => isPubliclyVisible(row.article.status, row.article.publishedAt))
        .map((row) => mapArticle(row.article, row.author, row.authorSlug, row.editionSlug)),
      managedSlugs: new Set(rows.map((row) => row.article.slug)),
    };
  } catch (error) {
    // Public pages fall back to the static archive; log so a D1 outage is visible.
    logError("cmsSnapshot", error);
    return { articles: [], managedSlugs: new Set<string>() };
  }
}

export async function cmsArticles() {
  return (await cmsSnapshot()).articles;
}

export async function cmsArticle(slug: string) {
  try {
    const [row] = await getDb().select({ article: articleTable, author: authors.name, authorSlug: authors.slug, editionSlug: editionTable.slug })
      .from(articleTable).leftJoin(authors, eq(articleTable.authorId, authors.id))
      .leftJoin(editionTable, eq(articleTable.editionId, editionTable.id))
      .where(eq(articleTable.slug, slug)).limit(1);
    // A managed but unpublished slug must suppress the static copy as well.
    if (!row) return undefined;
    return isPubliclyVisible(row.article.status, row.article.publishedAt) ? mapArticle(row.article, row.author, row.authorSlug, row.editionSlug) : null;
  } catch (error) { logError("cmsArticle", error); return undefined; }
}

// The printed title ("Julio 2025") is what readers see, so its year wins over
// `publishedAt`, which older rows set to the day they were loaded. No year
// renders as an empty string, never as a placeholder dash.
function editionYear(row: typeof editionTable.$inferSelect): string {
  const fromTitle = row.title.match(/\b(?:19|20)\d{2}\b/)?.[0];
  if (fromTitle) return fromTitle;
  return row.publishedAt ? new Intl.DateTimeFormat(EDITORIAL_LOCALE, { year: "numeric" }).format(row.publishedAt) : "";
}

function mapEdition(row: typeof editionTable.$inferSelect, articleSlugs: string[] = []): Edition {
  // Editor-chosen cover palette wins. Legacy rows without a stored color keep
  // the derived variety (rather than making every CMS edition blue) by using
  // the edition number.
  const number = Math.abs(row.number);
  const derivedColor = number % 3 === 0 ? "blue" : number % 3 === 1 ? "ink" : "red";
  const color = isEditionColor(row.color) ? row.color : derivedColor;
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
    externalUrl: row.pdfUrl || row.externalUrl || undefined,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : undefined,
  };
}

export async function cmsEditions() {
  try {
    const db = getDb();
    // Fetch all relations in one additional query, avoiding an N+1 query per
    // edition while keeping articleSlugs limited to published web stories.
    const [editionRows, articleRows] = await Promise.all([
      db.select().from(editionTable).orderBy(desc(editionTable.isCurrent), desc(editionTable.number)),
      db.select({ slug: articleTable.slug, editionId: articleTable.editionId })
        .from(articleTable)
        .where(publicArticleFilter())
        .orderBy(desc(articleTable.publishedAt), desc(articleTable.id)),
    ]);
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

export async function cmsEdition(slug: string) {
  try {
    const db = getDb();
    const [row] = await db.select().from(editionTable).where(eq(editionTable.slug, slug)).limit(1);
    if (!row) return null;
    const articleRows = await db.select({ slug: articleTable.slug })
      .from(articleTable)
      .where(and(eq(articleTable.editionId, row.id), publicArticleFilter()))
      .orderBy(desc(articleTable.publishedAt), desc(articleTable.id));
    return mapEdition(row, articleRows.map((article) => article.slug));
  } catch (error) { logError("cmsEdition", error); return null; }
}

export async function cmsAuthors(): Promise<Author[]> {
  try {
    const rows = await getDb().select({
      slug: authors.slug,
      name: authors.name,
      area: authors.area,
      bio: authors.bio,
      avatarUrl: authors.avatarUrl,
    })
      .from(authors)
      .orderBy(asc(authors.name));
    // Una foto que el lector no puede cargar se muestra como inicial.
    return rows.map((row) => ({ ...row, avatarUrl: isRenderableImageUrl(row.avatarUrl) ? row.avatarUrl : null }));
  }
  catch (error) { logError("cmsAuthors", error); return [] as Author[]; }
}

