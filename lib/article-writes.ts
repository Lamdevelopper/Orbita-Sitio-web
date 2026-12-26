import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { articles, authors, editions } from "../db/schema";
import { RequestError } from "./api-errors";
import { ARTICLE_LIMITS, normalizeImages, parseScheduledAt, SCHEDULED_AT_REQUIRED, type CreatableArticleStatus, type EditorialImage, type HomepageSlot } from "./editorial-contract";
import { placeArticle } from "./editorial";
import { importImageUrl } from "./media-store";

/** Pasos comunes a las tres vías de alta: formulario del CMS, importador y automatización. */

export async function requireAuthor(authorId: unknown): Promise<number> {
  if (typeof authorId === "number") {
    const [author] = await getDb().select({ id: authors.id }).from(authors).where(eq(authors.id, authorId)).limit(1);
    if (author) return author.id;
  }
  throw new RequestError("Selecciona un autor registrado");
}

export async function requireEdition(editionId: number): Promise<number> {
  const [edition] = await getDb().select({ id: editions.id }).from(editions).where(eq(editions.id, editionId)).limit(1);
  if (!edition) throw new RequestError("La edición seleccionada no existe");
  return edition.id;
}

/**
 * Copia una imagen externa o pegada a la biblioteca propia, o explica por qué
 * no se pudo. Un valor que ya estaba guardado (`known`) se conserva tal cual:
 * una imagen vieja que ya no se puede descargar no debe impedir corregir el
 * texto; el aviso de imágenes del CMS se encarga de repararla.
 */
export async function requireImage(value: unknown, limit: number, known?: ReadonlySet<string>): Promise<string | null> {
  if (typeof value === "string" && known?.has(value)) return value;
  const image = await importImageUrl(value, limit);
  if ("error" in image) throw new RequestError(image.error);
  return image.url;
}

/** Imágenes interiores: mismas reglas que la portada, para que ninguna dependa de un enlace externo. */
export async function requireImages(value: unknown, known?: ReadonlySet<string>): Promise<EditorialImage[]> {
  const images = normalizeImages(value);
  if (!images) throw new RequestError("Imágenes inválidas");
  const stored: EditorialImage[] = [];
  for (const image of images) {
    const url = await requireImage(image.url, ARTICLE_LIMITS.imageUrl, known);
    if (url) stored.push({ ...image, url });
  }
  return stored;
}

/** Fecha de una pieza nueva: obligatoria si se programa, corregible si ya se publica. */
export function publicationDateFor(status: CreatableArticleStatus, value: unknown, now: Date): Date | null {
  if (status === "scheduled") {
    const scheduledAt = parseScheduledAt(value);
    if (!scheduledAt) throw new RequestError(SCHEDULED_AT_REQUIRED);
    return scheduledAt;
  }
  if (status !== "published") return null;
  if (!value) return now;
  const publishedAt = parseScheduledAt(value);
  if (!publishedAt) throw new RequestError("Fecha de publicación inválida");
  return publishedAt;
}

type NewArticle = Omit<typeof articles.$inferInsert, "id" | "homepageSlot" | "homepageRank" | "createdAt" | "updatedAt">;

/**
 * Inserta oculto y luego coloca: el id autoincremental solo se conoce tras el
 * INSERT y D1 no permite incluirlo en el batch de ubicación. Si colocar falla
 * se retira la fila para que el slug se pueda reintentar.
 */
export async function createArticle(values: NewArticle, slot: HomepageSlot, rank?: number) {
  const db = getDb();
  const now = new Date();
  const [created] = await db.insert(articles)
    .values({ ...values, homepageSlot: "hidden", homepageRank: 0, createdAt: now, updatedAt: now }).returning();
  if (slot === "hidden") return { article: created, displacedHeroCount: 0, displacedHeroSlugs: [] as string[], placements: [] };
  try {
    return await placeArticle(created.id, slot, rank);
  } catch (error) {
    await db.delete(articles).where(eq(articles.id, created.id)).catch(() => undefined);
    throw error;
  }
}
