import { eq, or } from "drizzle-orm";
import { getDb } from "../../../../db";
import { articles, authors, editions } from "../../../../db/schema";
import { isEditor, routeError } from "../../../../lib/api";
import { staticEditions, staticArticles } from "../../../../lib/content";
import { placeArticle } from "../../../../lib/editorial";
import { publicationKey } from "../../../../lib/recent-articles";
import { ARTICLE_LIMITS, EDITION_LIMITS, FALLBACK_AUTHOR_NAME, editorialSlug, isEditionColor, parseEditionNumber } from "../../../../lib/editorial-contract";

// Only used when a legacy static article has no author metadata. This is a
// migration label, not a claim about a real person; profile fields stay empty.
async function getOrCreateAuthor(name: string) {
  const db = getDb();
  const clean = name.trim() || FALLBACK_AUTHOR_NAME;
  const slug = editorialSlug(clean, "equipo-orbita");
  const [existing] = await db.select().from(authors).where(eq(authors.slug, slug)).limit(1);
  if (existing) return existing.id;
  const now = new Date();
  const [created] = await db.insert(authors).values({ name: clean, slug, bio: "", area: "", createdAt: now }).returning();
  return created.id;
}

function bodyToMarkdown(body: typeof staticArticles[number]["body"]): string {
  return body.map(section => {
    const lines: string[] = [];
    if (section.heading) lines.push("## " + section.heading);
    if (section.paragraphs.length > 0) lines.push(section.paragraphs.join("\n\n"));
    if (section.quote) lines.push("> " + section.quote);
    // Legacy inline syntax read by articleSections(); keeps interior figures after migration.
    if (section.image) lines.push(`[IMAGEN ${section.image.url}${section.image.caption ? " | " + section.image.caption : ""}]`);
    return lines.join("\n");
  }).join("\n\n");
}

async function migrationStatus() {
  const rows = await getDb().select({ slug: articles.slug }).from(articles);
  const existing = new Set(rows.map((row) => row.slug));
  const pendingSlugs = staticArticles.map((article) => article.slug).filter((slug) => !existing.has(slug));
  return {
    total: staticArticles.length,
    migrated: staticArticles.length - pendingSlugs.length,
    pending: pendingSlugs.length,
    pendingSlugs,
  };
}

// An edition already in D1 may carry a different slug (`junio-2026` in the
// archive, `j` or `junio2026` in the CMS). The printed number is unique in D1,
// so it identifies the same issue regardless of how its slug was typed.
function sameEdition(rows: Array<{ slug: string; number: number }>, edition: typeof staticEditions[number]) {
  const number = parseEditionNumber(edition.number);
  return rows.some((row) => row.slug === edition.slug || (number !== undefined && row.number === number));
}

async function editionMigrationStatus() {
  const rows = await getDb().select({ slug: editions.slug, number: editions.number }).from(editions);
  const pendingSlugs = staticEditions.filter((edition) => !sameEdition(rows, edition)).map((edition) => edition.slug);
  return {
    total: staticEditions.length,
    migrated: staticEditions.length - pendingSlugs.length,
    pending: pendingSlugs.length,
    pendingSlugs,
  };
}

export async function GET(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  // Also the admin's health probe: a failure here means public pages are on the static fallback.
  try { return Response.json({ articles: await migrationStatus(), editions: await editionMigrationStatus() }); }
  catch (error) { return routeError(error); }
}

export async function POST(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    const db = getDb();
    const results: string[] = [];
    let imported = 0; let skipped = 0;

    for (const article of staticArticles) {
      const [existing] = await db.select({ id: articles.id }).from(articles).where(eq(articles.slug, article.slug)).limit(1);
      if (existing) { skipped++; continue; }

      const authorId = await getOrCreateAuthor(article.author);
      const now = new Date();
      // The archive's own date keeps migrated history out of "recently published".
      const dateKey = publicationKey(article);
      // Editions are migrated first (PUT); keep the print-edition relation so edition pages stay populated.
      const archiveNumber = parseEditionNumber(staticEditions.find((item) => item.slug === article.edition)?.number ?? "");
      const [edition] = article.edition
        ? await db.select({ id: editions.id }).from(editions).where(archiveNumber !== undefined
          ? or(eq(editions.slug, article.edition), eq(editions.number, archiveNumber))
          : eq(editions.slug, article.edition)).limit(1)
        : [];
      const [created] = await db.insert(articles).values({
        title: article.title.slice(0, ARTICLE_LIMITS.title),
        slug: article.slug,
        body: bodyToMarkdown(article.body).slice(0, ARTICLE_LIMITS.body),
        category: article.category.slice(0, ARTICLE_LIMITS.category),
        dek: article.dek.slice(0, ARTICLE_LIMITS.dek),
        authorId,
        editionId: edition?.id ?? null,
        heroUrl: article.image || null,
        heroCaption: article.imageCaption || null,
        homepageSlot: "hidden",
        homepageRank: 0,
        status: "published",
        readingMinutes: Math.max(ARTICLE_LIMITS.readingMin, Math.min(ARTICLE_LIMITS.readingMax, article.readingMinutes)),
        publishedAt: dateKey ? new Date(dateKey) : now,
        createdAt: now,
        updatedAt: now,
        images: [],
        tags: [],
      }).returning({ id: articles.id });
      // Appends to the slot without colliding with ranks editors already set.
      await placeArticle(created.id, article.featured ? "featured" : "feed");
      imported++;
      results.push(article.slug);
    }

    return Response.json({ imported, skipped, slugs: results, ...(await migrationStatus()) });
  } catch (error) { return routeError(error); }
}

export async function PUT(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    const db = getDb();
    const results: string[] = [];
    let imported = 0; let skipped = 0;

    const rows = await db.select({ slug: editions.slug, number: editions.number }).from(editions);
    for (const edition of staticEditions) {
      if (sameEdition(rows, edition)) { skipped++; continue; }

      const months: Record<string, number> = { enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7, septiembre: 8, octubre: 9, noviembre: 10, diciembre: 11 };
      const monthMatch = edition.slug.match(/^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)-(\d{4})$/);
      const publishedAt = monthMatch
        ? new Date(parseInt(monthMatch[2]), months[monthMatch[1]], 1)
        : null;

      await db.insert(editions).values({
        number: parseEditionNumber(edition.number) ?? 1,
        slug: edition.slug,
        title: edition.title.slice(0, EDITION_LIMITS.title),
        summary: edition.summary.slice(0, EDITION_LIMITS.summary),
        coverUrl: edition.coverImage || null,
        externalUrl: edition.externalUrl || null,
        color: isEditionColor(edition.color) ? edition.color : null,
        publishedAt,
        createdAt: new Date(),
      });
      rows.push({ slug: edition.slug, number: parseEditionNumber(edition.number) ?? 1 });
      imported++;
      results.push(edition.slug);
    }

    return Response.json({ imported, skipped, slugs: results, ...(await editionMigrationStatus()) });
  } catch (error) { return routeError(error); }
}
