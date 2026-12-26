import { routeError } from "../../../lib/api";
import { adminGuard } from "../../../lib/newsletter-service";
import { storeImage, UNSUPPORTED_IMAGE } from "../../../lib/media-store";
import { RequestError } from "../../../lib/api-errors";

/** Subida directa desde el CMS: valida formato, tamaño y firma en lib/media-store.ts. */
export async function POST(request: Request) {
  const denied = adminGuard(request);
  if (denied) return denied;
  try {
    const form = await request.formData().catch(() => { throw new RequestError("La subida llegó incompleta. Intenta de nuevo."); });
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: UNSUPPORTED_IMAGE }, { status: 400 });
    const stored = await storeImage(new Uint8Array(await file.arrayBuffer()), file.type);
    if ("error" in stored) return Response.json({ error: stored.error }, { status: 400 });
    return Response.json({ url: stored.url }, { status: 201 });
  } catch (error) { return routeError(error); }
}
