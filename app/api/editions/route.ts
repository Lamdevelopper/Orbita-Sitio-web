import { desc, eq, ne } from "drizzle-orm";
import { getDb } from "../../../db";
import { editions } from "../../../db/schema";
import { checkSameOrigin, isEditor, readJsonObject, routeError, validSlug } from "../../../lib/api";
import { RequestError } from "../../../lib/api-errors";
import { requireImage } from "../../../lib/article-writes";
import { EDITION_LIMITS, boundedText, normalizeEditionColor, parseDateOnlyUtc, parseEditionNumber, parseStrictBoolean } from "../../../lib/editorial-contract";

export async function GET() {
  try { return Response.json({ editions: await getDb().select().from(editions).orderBy(desc(editions.isCurrent), desc(editions.number)) }); }
  catch (error) { return routeError(error); }
}

type EditionValues = {
  number: number; title: string; slug: string; summary: string; coverUrl: string | null; coverAlt: string | null;
  externalUrl: string | null; pdfUrl: string | null; isCurrent?: boolean; publishedAt?: Date | null;
};

/** Cada fallo dice qué campo corregir; antes todos respondían «Número de edición inválido». */
function editionValues(body: Record<string, unknown>, forCreate = false): EditionValues {
  const number = parseEditionNumber(body.number);
  if (number === undefined) throw new RequestError("El número de edición debe ser un entero desde 1");
  // Absent color means the automatic palette; an unrecognized value is rejected.
  const parsedColor = normalizeEditionColor(body.color);
  if (parsedColor === undefined && body.color !== undefined && body.color !== "") throw new RequestError("Color de portada inválido");
  const color = parsedColor ?? null;
  const values: EditionValues & { color: string | null } = {
    number,
    title: boundedText(body.title, EDITION_LIMITS.title), slug: boundedText(body.slug, EDITION_LIMITS.slug),
    summary: boundedText(body.summary, EDITION_LIMITS.summary), coverUrl: null /* lo resuelve requireImage() en POST/PATCH */, coverAlt: boundedText(body.coverAlt, EDITION_LIMITS.coverAlt) || null,
    externalUrl: boundedText(body.externalUrl, EDITION_LIMITS.externalUrl) || null, pdfUrl: boundedText(body.pdfUrl, EDITION_LIMITS.pdfUrl) || null,
    color,
  };
  if ("isCurrent" in body || forCreate) {
    const isCurrent = "isCurrent" in body ? parseStrictBoolean(body.isCurrent) : false;
    if (isCurrent === undefined) throw new RequestError("Indica si es la edición actual con verdadero o falso");
    values.isCurrent = isCurrent;
  }
  // Missing publication date stays null on create and untouched on update.
  if (forCreate || "publishedAt" in body) {
    if (!body.publishedAt) values.publishedAt = null;
    else {
      const date = parseDateOnlyUtc(body.publishedAt);
      if (date === undefined) throw new RequestError("La fecha debe tener el formato AAAA-MM-DD");
      values.publishedAt = date;
    }
  }
  if (!values.title || !validSlug(values.slug)) throw new RequestError("Título y slug válidos son obligatorios");
  return values;
}

export async function POST(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const body = await readJsonObject(request);
    const values = editionValues(body, true);
    values.coverUrl = await requireImage(body.coverUrl, EDITION_LIMITS.coverUrl);
    const db = getDb();
    const [edition] = await db.insert(editions).values({ ...values, isCurrent: false, createdAt: new Date() }).returning();
    if (values.isCurrent) await db.batch([
      db.update(editions).set({ isCurrent: false }).where(ne(editions.id, edition.id)),
      db.update(editions).set({ isCurrent: true }).where(eq(editions.id, edition.id)),
    ]);
    const [saved] = await db.select().from(editions).where(eq(editions.id, edition.id)).limit(1);
    return Response.json({ edition: saved }, { status: 201 });
  } catch (error) { return routeError(error); }
}

export async function PATCH(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const origin = checkSameOrigin(request); if (origin) return origin;
  try {
    const body = await readJsonObject(request);
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ error: "Edición inválida" }, { status: 400 });
    const values = editionValues(body);
    const db = getDb();
    // Check first: activating an id that does not exist used to leave the site without a current edition.
    const [existing] = await db.select({ coverUrl: editions.coverUrl }).from(editions).where(eq(editions.id, id)).limit(1);
    if (!existing) return Response.json({ error: "Edición no encontrada" }, { status: 404 });
    values.coverUrl = await requireImage(body.coverUrl, EDITION_LIMITS.coverUrl, new Set(existing.coverUrl ? [existing.coverUrl] : []));
    const updateTarget = db.update(editions).set(values).where(eq(editions.id, id));
    if (values.isCurrent === true) {
      await db.batch([
        db.update(editions).set({ isCurrent: false }).where(ne(editions.id, id)),
        updateTarget,
      ]);
    } else {
      await updateTarget;
    }
    const [edition] = await db.select().from(editions).where(eq(editions.id, id)).limit(1);
    return Response.json({ edition });
  } catch (error) { return routeError(error); }
}
