import { getDb } from "../../../../db";
import { articles, authors, editions } from "../../../../db/schema";
import { eq } from "drizzle-orm";
import { isEditor, routeError } from "../../../../lib/api";
import { ARTICLE_LIMITS, AUTHOR_LIMITS, EDITION_LIMITS, isRenderableImageUrl } from "../../../../lib/editorial-contract";
import { importImageUrl } from "../../../../lib/media-store";
import { adminGuard } from "../../../../lib/newsletter-service";

/**
 * Auditoría y reparación de imágenes guardadas antes de la biblioteca propia.
 * GET lista registros cuya imagen no es una ruta del sitio (enlaces externos o
 * data: recortados). POST intenta copiarlas a R2 y actualiza cada registro.
 */
type Problem = { label: string; url: string; reason?: string };
type Fix = { problem: Problem; limit: number; apply: (url: string | null) => Promise<unknown> };

const isLocal = (url: string | null | undefined): url is string => Boolean(url && url.startsWith("/") && !url.startsWith("//"));
const needsRepair = (url: string | null | undefined): url is string => Boolean(url) && !isLocal(url);
/** Recorta data: URIs para no mandar kilobytes de base64 al panel. */
const shortUrl = (url: string) => url.length > 90 ? url.slice(0, 90) + "…" : url;

async function collectFixes(): Promise<Fix[]> {
  const db = getDb();
  const [articleRows, editionRows, authorRows] = await Promise.all([
    db.select({ id: articles.id, title: articles.title, heroUrl: articles.heroUrl, images: articles.images }).from(articles),
    db.select({ id: editions.id, title: editions.title, coverUrl: editions.coverUrl }).from(editions),
    db.select({ id: authors.id, name: authors.name, avatarUrl: authors.avatarUrl }).from(authors),
  ]);
  const fixes: Fix[] = [];
  for (const row of articleRows) {
    if (needsRepair(row.heroUrl)) fixes.push({
      problem: { label: "Artículo: " + row.title + " (portada)", url: row.heroUrl }, limit: ARTICLE_LIMITS.heroUrl,
      apply: (url) => db.update(articles).set({ heroUrl: url }).where(eq(articles.id, row.id)),
    });
    row.images.forEach((image) => {
      if (needsRepair(image.url)) fixes.push({
        problem: { label: "Artículo: " + row.title + " (" + image.ref + ")", url: image.url }, limit: ARTICLE_LIMITS.imageUrl,
        // Relee el arreglo y ubica por ref: otras imágenes del artículo pudieron cambiar antes.
        apply: async (url) => {
          const [current] = await db.select({ images: articles.images }).from(articles).where(eq(articles.id, row.id));
          const images = current.images.flatMap((item) => item.ref !== image.ref ? [item] : url ? [{ ...item, url }] : []);
          return db.update(articles).set({ images }).where(eq(articles.id, row.id));
        },
      });
    });
  }
  for (const row of editionRows) if (needsRepair(row.coverUrl)) fixes.push({
    problem: { label: "Edición: " + row.title, url: row.coverUrl }, limit: EDITION_LIMITS.coverUrl,
    apply: (url) => db.update(editions).set({ coverUrl: url }).where(eq(editions.id, row.id)),
  });
  for (const row of authorRows) if (needsRepair(row.avatarUrl)) fixes.push({
    problem: { label: "Autor: " + row.name, url: row.avatarUrl }, limit: AUTHOR_LIMITS.avatarUrl,
    apply: (url) => db.update(authors).set({ avatarUrl: url }).where(eq(authors.id, row.id)),
  });
  return fixes;
}

export async function GET(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  try {
    const fixes = await collectFixes();
    return Response.json({ problems: fixes.map(({ problem }) => ({ ...problem, url: shortUrl(problem.url) })) });
  } catch (error) { return routeError(error); }
}

export async function POST(request: Request) {
  const denied = adminGuard(request);
  if (denied) return denied;
  try {
    let repaired = 0;
    const pending: Problem[] = [];
    // En serie: cada reparación descarga y sube a R2; evita saturar subrequests.
    for (const fix of await collectFixes()) {
      const result = await importImageUrl(fix.problem.url, fix.limit);
      if ("url" in result) { await fix.apply(result.url); repaired++; continue; }
      // Un data: recortado no se puede recuperar: se limpia para que el sitio use su imagen neutra.
      if (!isRenderableImageUrl(fix.problem.url)) await fix.apply(null);
      pending.push({ label: fix.problem.label, url: shortUrl(fix.problem.url), reason: result.error });
    }
    return Response.json({ repaired, pending });
  } catch (error) { return routeError(error); }
}

