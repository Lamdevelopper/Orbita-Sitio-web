import { and, count, desc, eq, getTableColumns, lte } from "drizzle-orm";
import { getDb } from "../../../db";
import { articles } from "../../../db/schema";
import { checkSameOrigin, isEditor, readJsonObject, routeError, validSlug } from "../../../lib/api";
import { createArticle, publicationDateFor, requireAuthor, requireEdition, requireImage, requireImages } from "../../../lib/article-writes";
import { ARTICLE_DEFAULTS, ARTICLE_LIMITS, boundedText, isCreatableArticleStatus, isHomepageSlot, normalizeRank, normalizeReadingMinutes, normalizeTags, PAGINATION_LIMITS, parseOptionalId } from "../../../lib/editorial-contract";
import { publicArticleFilter } from "../../../lib/cms";

/** `view=list`: todo menos el texto y sus imágenes, que el CMS pide solo al abrir un artículo. */
function listColumns() {
  const { body, images, ...columns } = getTableColumns(articles);
  void body; void images;
  return columns;
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const includeDrafts = params.get("scope") === "all" && isEditor(request);
    // Keep public responses bounded while allowing the authenticated admin to
    // load the complete editorial queue in one request (or paginate it).
    const maxLimit = includeDrafts ? PAGINATION_LIMITS.editorMax : PAGINATION_LIMITS.publicMax;
    const requestedLimit = Number(params.get("limit") || PAGINATION_LIMITS.default);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(Math.floor(requestedLimit), 1), maxLimit) : PAGINATION_LIMITS.default;
    const requestedOffset = Number(params.get("offset") || 0);
    const offset = Number.isFinite(requestedOffset) ? Math.min(Math.max(Math.floor(requestedOffset), 0), PAGINATION_LIMITS.maxOffset) : 0;
    const db = getDb();
    if (includeDrafts && offset === 0) {
      // Public reads already show due scheduled articles; persisting the state
      // here keeps the editor's catalog truthful without a cron job. updatedAt
      // stays: nobody edited the story, and an open editor would see a conflict.
      await db.update(articles).set({ status: "published" })
        .where(and(eq(articles.status, "scheduled"), lte(articles.publishedAt, new Date())));
    }
    const visible = includeDrafts ? undefined : publicArticleFilter();
    // The id breaks ties so bulk imports sharing a timestamp never repeat or skip rows between pages.
    const order = includeDrafts ? [desc(articles.updatedAt), desc(articles.id)] : [desc(articles.publishedAt), desc(articles.id)];
    const [rows, [{ total }]] = await Promise.all([
      params.get("view") === "list"
        ? db.select(listColumns()).from(articles).where(visible).orderBy(...order).limit(limit).offset(offset)
        : db.select().from(articles).where(visible).orderBy(...order).limit(limit).offset(offset),
      db.select({ total: count() }).from(articles).where(visible),
    ]);
    return Response.json({ articles: rows, pagination: { limit, offset, total: Number(total), hasMore: offset + rows.length < Number(total) } });
  } catch (error) { return routeError(error); }
}

export async function POST(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const body = await readJsonObject(request);
    const title = boundedText(body.title, ARTICLE_LIMITS.title);
    const slug = boundedText(body.slug, ARTICLE_LIMITS.slug);
    const content = boundedText(body.body, ARTICLE_LIMITS.body);
    const category = boundedText(body.category, ARTICLE_LIMITS.category);
    if (!title || !validSlug(slug) || !content || !category) {
      return Response.json({ error: "Título, slug, texto y categoría son obligatorios" }, { status: 400 });
    }
    if (body.status !== undefined && !isCreatableArticleStatus(body.status)) {
      return Response.json({ error: "Estado no permitido al crear el artículo" }, { status: 400 });
    }
    if (body.homepageSlot !== undefined && !isHomepageSlot(body.homepageSlot)) {
      return Response.json({ error: "Ubicación inválida" }, { status: 400 });
    }
    if (body.tags !== undefined && !Array.isArray(body.tags)) return Response.json({ error: "Tags inválidos" }, { status: 400 });
    const editionId = parseOptionalId(body.editionId);
    if (editionId === undefined && body.editionId !== undefined && body.editionId !== "") {
      return Response.json({ error: "Edición inválida" }, { status: 400 });
    }
    const status = isCreatableArticleStatus(body.status) ? body.status : ARTICLE_DEFAULTS.status;
    const publishedAt = publicationDateFor(status, body.publishedAt, new Date());
    const authorId = await requireAuthor(parseOptionalId(body.authorId));
    if (typeof editionId === "number") await requireEdition(editionId);
    // Imágenes externas o pegadas se copian a la biblioteca propia antes de guardar.
    const heroUrl = await requireImage(body.heroUrl, ARTICLE_LIMITS.heroUrl);
    const images = await requireImages(body.images);
    const placement = await createArticle({
      title, slug, body: content, category, authorId, editionId: editionId ?? null,
      dek: boundedText(body.dek, ARTICLE_LIMITS.dek),
      heroUrl, heroCaption: boundedText(body.heroCaption, ARTICLE_LIMITS.caption) || null,
      tags: normalizeTags(body.tags), images, status,
      readingMinutes: normalizeReadingMinutes(body.readingMinutes),
      seoTitle: boundedText(body.seoTitle, ARTICLE_LIMITS.seoTitle) || null,
      seoDescription: boundedText(body.seoDescription, ARTICLE_LIMITS.seoDescription) || null,
      sourceLabel: boundedText(body.sourceLabel, ARTICLE_LIMITS.sourceLabel) || null,
      publishedAt,
    }, isHomepageSlot(body.homepageSlot) ? body.homepageSlot : ARTICLE_DEFAULTS.homepageSlot, normalizeRank(body.homepageRank));
    return Response.json(placement, { status: 201 });
  } catch (error) { return routeError(error); }
}
