import { getDb } from "../../../../db";
import { authors } from "../../../../db/schema";
import { checkSameOrigin, isEditor, readJsonObject, routeError, validSlug } from "../../../../lib/api";
import { createArticle, publicationDateFor, requireAuthor, requireEdition, requireImage, requireImages } from "../../../../lib/article-writes";
import { ARTICLE_DEFAULTS, ARTICLE_LIMITS, AUTHOR_LIMITS, boundedText, editorialSlug, editorialTextKey, isCreatableArticleStatus, isHomepageSlot, normalizeRank, normalizeReadingMinutes, normalizeTags, parseOptionalId } from "../../../../lib/editorial-contract";

export async function POST(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const body = await readJsonObject(request);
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

    if (body.status !== undefined && !isCreatableArticleStatus(body.status)) return Response.json({ error: "Estado no permitido al importar" }, { status: 400 });
    if (body.homepageSlot !== undefined && !isHomepageSlot(body.homepageSlot)) return Response.json({ error: "Ubicación inválida" }, { status: 400 });
    if (body.tags !== undefined && !Array.isArray(body.tags)) return Response.json({ error: "Tags inválidos" }, { status: 400 });
    const editionId = parseOptionalId(body.editionId);
    if (editionId === undefined && body.editionId !== undefined && body.editionId !== "") return Response.json({ error: "Edición inválida" }, { status: 400 });
    const status = isCreatableArticleStatus(body.status) ? body.status : ARTICLE_DEFAULTS.status;
    const publishedAt = publicationDateFor(status, body.publishedAt, new Date());
    if (typeof editionId === "number") await requireEdition(editionId);

    let authorId = parseOptionalId(body.authorId);
    if (body.authorId === undefined && authorName) {
      // Older import clients can still link an unambiguous registered name.
      const roster = await getDb().select({ id: authors.id, name: authors.name }).from(authors);
      const matches = roster.filter((author) => editorialTextKey(author.name) === editorialTextKey(authorName));
      if (matches.length === 1) authorId = matches[0].id;
    }
    authorId = await requireAuthor(authorId);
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
    return Response.json({ success: true, ...placement }, { status: 201 });
  } catch (error) { return routeError(error); }
}
