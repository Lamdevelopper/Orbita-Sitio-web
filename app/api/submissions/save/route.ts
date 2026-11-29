import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { articles, authors, editions } from "../../../../db/schema";
import { checkSameOrigin, isEditor, routeError, validSlug } from "../../../../lib/api";
import { placeArticle } from "../../../../lib/editorial";
import { ARTICLE_DEFAULTS, ARTICLE_LIMITS, AUTHOR_LIMITS, boundedText, editorialSlug, editorialTextKey, isCreatableArticleStatus, isHomepageSlot, normalizeImages, normalizeRank, normalizeReadingMinutes, normalizeTags, parseOptionalId, parseScheduledAt, SCHEDULED_AT_REQUIRED } from "../../../../lib/editorial-contract";

export async function POST(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const body = await request.json() as Record<string, unknown>;
    const title = boundedText(body.title, ARTICLE_LIMITS.title);
    if (typeof body.title === "string" && body.title.trim().length > ARTICLE_LIMITS.title) {
      return Response.json({ error: `El título admite hasta ${ARTICLE_LIMITS.title} caracteres` }, { status: 400 });
    }
    const slug = typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : editorialSlug(title, "");
    if (!title || slug.length > ARTICLE_LIMITS.slug || !validSlug(slug)) return Response.json({ error: "Indica un título y un slug válido (letras, números y guiones)" }, { status: 400 });
    const content = boundedText(body.body, ARTICLE_LIMITS.body);
    const category = boundedText(body.category, ARTICLE_LIMITS.category);
    const authorName = boundedText(body.author, AUTHOR_LIMITS.name);
    if (!content || !category) return Response.json({ error: "Cuerpo y categoría son obligatorios" }, { status: 400 });

    const now = new Date();
    if (body.status !== undefined && !isCreatableArticleStatus(body.status)) return Response.json({ error: "Estado no permitido al importar" }, { status: 400 });
    if (body.homepageSlot !== undefined && !isHomepageSlot(body.homepageSlot)) return Response.json({ error: "Ubicación inválida" }, { status: 400 });
    const status = isCreatableArticleStatus(body.status) ? body.status : ARTICLE_DEFAULTS.status;
    const scheduledAt = status === "scheduled" ? parseScheduledAt(body.publishedAt) : null;
    if (status === "scheduled" && !scheduledAt) return Response.json({ error: SCHEDULED_AT_REQUIRED }, { status: 400 });
    const homepageSlot = isHomepageSlot(body.homepageSlot) ? body.homepageSlot : ARTICLE_DEFAULTS.homepageSlot;
    const editionId = parseOptionalId(body.editionId);
    if (editionId === undefined && body.editionId !== undefined && body.editionId !== "") return Response.json({ error: "Edición inválida" }, { status: 400 });
    if (typeof editionId === "number") {
      const [edition] = await getDb().select({ id: editions.id }).from(editions).where(eq(editions.id, editionId)).limit(1);
      if (!edition) return Response.json({ error: "La edición seleccionada no existe" }, { status: 400 });
    }

    const imageEntries = normalizeImages(body.images);
    if (!imageEntries) return Response.json({ error: "Imágenes inválidas" }, { status: 400 });
    if (body.tags !== undefined && !Array.isArray(body.tags)) return Response.json({ error: "Tags inválidos" }, { status: 400 });

    // Insert in hidden state first, then let placeArticle handle slot and rank.
    const db = getDb();
    const selectedAuthorId = parseOptionalId(body.authorId);
    let authorId: number | undefined;
    if (typeof selectedAuthorId === "number") {
      const [author] = await db.select({ id: authors.id }).from(authors).where(eq(authors.id, selectedAuthorId)).limit(1);
      authorId = author?.id;
    } else if (body.authorId === undefined && authorName) {
      // Older import clients can still link an unambiguous registered name.
      const roster = await db.select({ id: authors.id, name: authors.name }).from(authors);
      const matches = roster.filter((author) => editorialTextKey(author.name) === editorialTextKey(authorName));
      if (matches.length === 1) authorId = matches[0].id;
    }
    if (!authorId) return Response.json({ error: "Selecciona un autor registrado en el CMS" }, { status: 400 });

    const [article] = await db.insert(articles).values({
      title, slug, body: content, category,
      authorId,
      dek: boundedText(body.dek, ARTICLE_LIMITS.dek),
      editionId: editionId ?? null,
      heroUrl: boundedText(body.heroUrl, ARTICLE_LIMITS.heroUrl) || null,
      heroCaption: boundedText(body.heroCaption, ARTICLE_LIMITS.caption) || null,
      homepageSlot: "hidden", homepageRank: 0,
      tags: normalizeTags(body.tags),
      images: imageEntries,
      status, readingMinutes: normalizeReadingMinutes(body.readingMinutes),
      seoTitle: boundedText(body.seoTitle, ARTICLE_LIMITS.seoTitle) || null,
      seoDescription: boundedText(body.seoDescription, ARTICLE_LIMITS.seoDescription) || null,
      publishedAt: status === "published" ? now : scheduledAt,
      createdAt: now, updatedAt: now,
    }).onConflictDoNothing({ target: articles.slug }).returning();
    if (!article) return Response.json({ error: "Ya existe un artículo con ese slug. Cambia el identificador o edita el artículo existente." }, { status: 409 });

    let placement;
    try {
      placement = await placeArticle(article.id, homepageSlot, normalizeRank(body.homepageRank));
    } catch (error) {
      await db.delete(articles).where(eq(articles.id, article.id));
      throw error;
    }
    return Response.json({
      article: placement.article,
      success: true,
      displacedHeroCount: placement.displacedHeroCount,
      displacedHeroSlugs: placement.displacedHeroSlugs,
    }, { status: 201 });
  } catch (error) { return routeError(error); }
}
