import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { articles } from "../../../../db/schema";
import { checkSameOrigin, isEditor, readJsonObject, routeError, validSlug } from "../../../../lib/api";
import { RequestError } from "../../../../lib/api-errors";
import { requireAuthor, requireEdition, requireImage, requireImages } from "../../../../lib/article-writes";
import { archiveArticle, placeArticle } from "../../../../lib/editorial";
import { ARTICLE_LIMITS, boundedText, isArticleStatus, isHomepageSlot, isPubliclyVisible, normalizeRank, normalizeReadingMinutes, normalizeTags, parseOptionalId, parseScheduledAt, SCHEDULED_AT_REQUIRED } from "../../../../lib/editorial-contract";

type ArticleRow = typeof articles.$inferSelect;

const TEXT_FIELDS = {
  title: { limit: ARTICLE_LIMITS.title, required: "El título" },
  body: { limit: ARTICLE_LIMITS.body, required: "El texto" },
  category: { limit: ARTICLE_LIMITS.category, required: "La categoría" },
  dek: { limit: ARTICLE_LIMITS.dek },
  heroCaption: { limit: ARTICLE_LIMITS.caption },
  seoTitle: { limit: ARTICLE_LIMITS.seoTitle },
  seoDescription: { limit: ARTICLE_LIMITS.seoDescription },
  sourceLabel: { limit: ARTICLE_LIMITS.sourceLabel },
} satisfies Record<string, { limit: number; required?: string }>;

async function findBySlug(slug: string): Promise<ArticleRow | undefined> {
  return (await getDb().select().from(articles).where(eq(articles.slug, slug)).limit(1))[0];
}

/** Público: solo lo visible. Con `scope=all`, el CMS obtiene el artículo completo para editarlo. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const row = await findBySlug((await params).slug);
    const editing = new URL(request.url).searchParams.get("scope") === "all" && isEditor(request);
    if (!row || !(editing || isPubliclyVisible(row.status, row.publishedAt))) return Response.json({ error: "No encontrado" }, { status: 404 });
    return Response.json({ article: row });
  } catch (error) { return routeError(error); }
}

/** Valida el cambio parcial sin escribir nada todavía. */
async function parseUpdates(body: Record<string, unknown>, existing: ArticleRow): Promise<Partial<ArticleRow>> {
  const updates: Partial<ArticleRow> = {};
  if ("slug" in body) {
    const slug = boundedText(body.slug, ARTICLE_LIMITS.slug);
    if (!validSlug(slug)) throw new RequestError("Slug inválido");
    updates.slug = slug;
  }
  if (body.status !== undefined && !isArticleStatus(body.status)) throw new RequestError("Estado inválido");
  if (body.homepageSlot !== undefined && !isHomepageSlot(body.homepageSlot)) throw new RequestError("Ubicación inválida");
  for (const [key, field] of Object.entries(TEXT_FIELDS)) {
    if (!(key in body)) continue;
    const value = boundedText(body[key], field.limit);
    if ("required" in field && !value) throw new RequestError(`${field.required} no puede quedar vacío`);
    Object.assign(updates, { [key]: key === "dek" ? value : value || null });
  }
  if ("readingMinutes" in body) updates.readingMinutes = normalizeReadingMinutes(body.readingMinutes);
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) throw new RequestError("Tags inválidos");
    updates.tags = normalizeTags(body.tags);
  }

  const status = isArticleStatus(body.status) ? body.status : existing.status;
  // Archivar cambia estado y ubicación juntos en archiveArticle().
  if (isArticleStatus(body.status) && status !== "archived") updates.status = status;
  if (body.status === "scheduled") {
    const scheduledAt = parseScheduledAt(body.publishedAt);
    if (!scheduledAt) throw new RequestError(SCHEDULED_AT_REQUIRED);
    updates.publishedAt = scheduledAt;
  } else if (status === "published") {
    // Editors may correct the date of a published story (e.g. historical print
    // articles imported later). An empty value keeps the automatic date.
    if (body.publishedAt) {
      const correctedAt = parseScheduledAt(body.publishedAt);
      if (!correctedAt) throw new RequestError("Fecha de publicación inválida");
      updates.publishedAt = correctedAt;
    } else if (existing.status !== "published") updates.publishedAt = new Date();
  }

  if ("authorId" in body) updates.authorId = await requireAuthor(parseOptionalId(body.authorId));
  if ("editionId" in body) {
    const editionId = parseOptionalId(body.editionId);
    if (editionId === undefined && body.editionId !== "") throw new RequestError("Edición inválida");
    updates.editionId = typeof editionId === "number" ? await requireEdition(editionId) : null;
  }
  // Al final: puede descargar y guardar archivos, y no debe hacerlo si otro campo es inválido.
  // No pasa por boundedText: recortar un data: URI lo dejaba roto.
  if ("heroUrl" in body) updates.heroUrl = await requireImage(body.heroUrl, ARTICLE_LIMITS.heroUrl, new Set(existing.heroUrl ? [existing.heroUrl] : []));
  if ("images" in body) updates.images = await requireImages(body.images, new Set(existing.images.map((image) => image.url)));
  return updates;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const existing = await findBySlug((await params).slug);
    if (!existing) return Response.json({ error: "No encontrado" }, { status: 404 });
    const body = await readJsonObject(request);
    const conflict = () => Response.json({
      error: "Alguien más guardó cambios en este artículo mientras lo editabas.", code: "stale", updatedAt: existing.updatedAt,
    }, { status: 409 });
    // The full editor sends the version it opened; quick actions do not.
    if (typeof body.baseUpdatedAt === "string" && Date.parse(body.baseUpdatedAt) !== existing.updatedAt.getTime()) return conflict();

    const updates = await parseUpdates(body, existing);
    const db = getDb();
    // Compare-and-set on the version just read: two simultaneous saves cannot both win.
    const [updated] = await db.update(articles).set({ ...updates, updatedAt: new Date() })
      .where(and(eq(articles.id, existing.id), eq(articles.updatedAt, existing.updatedAt))).returning();
    if (!updated) return conflict();

    const archiving = body.status === "archived";
    const archived = existing.status === "archived" && (body.status === undefined || archiving);
    const requestedSlot = archived ? "hidden" : isHomepageSlot(body.homepageSlot) ? body.homepageSlot : existing.homepageSlot;
    const slotChanged = requestedSlot !== existing.homepageSlot;
    const requestedRank = "homepageRank" in body ? normalizeRank(body.homepageRank) : undefined;
    const ranked = requestedSlot === "featured" || requestedSlot === "feed";
    const rankChanged = ranked && requestedRank !== undefined && requestedRank !== existing.homepageRank;
    // Text edits do not touch the homepage: skipping placement avoids the
    // editorial lock and a rewrite of every rank on each save.
    if (!archiving && !slotChanged && !rankChanged) {
      return Response.json({ article: updated, displacedHeroCount: 0, displacedHeroSlugs: [], placements: [] });
    }
    try {
      return Response.json(archiving
        ? await archiveArticle(existing.id)
        // A move without an explicit position appends to the destination.
        : await placeArticle(existing.id, requestedSlot, requestedRank));
    } catch (error) {
      // Metadata was written before placement because D1 cannot wrap the
      // read/compute/write flow in BEGIN. Restore it when no placement batch
      // committed; a committed placement is left intact.
      if (!(error && typeof error === "object" && (error as { placementCommitted?: boolean }).placementCommitted)) {
        const original = Object.fromEntries(Object.keys(updates).map((key) => [key, existing[key as keyof ArticleRow]]));
        await db.update(articles).set({ ...original, updatedAt: existing.updatedAt }).where(eq(articles.id, existing.id)).catch(() => undefined);
      }
      throw error;
    }
  } catch (error) { return routeError(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const existing = await findBySlug((await params).slug);
    if (!existing) return Response.json({ error: "No encontrado" }, { status: 404 });
    return Response.json(await archiveArticle(existing.id));
  } catch (error) { return routeError(error); }
}
