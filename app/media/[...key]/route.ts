import { env } from "cloudflare:workers";
import { logError } from "../../../lib/log";
import { IMMUTABLE_CACHE } from "../../../lib/media-store";

/** Sirve la biblioteca R2. Las claves llevan UUID y nunca se reescriben, así que se cachean para siempre. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const object = await env.MEDIA?.get((await params).key.join("/"));
    if (!object) return new Response("No encontrado", { status: 404 });
    return new Response(object.body, {
      headers: {
        "content-type": object.httpMetadata?.contentType || "application/octet-stream",
        "content-disposition": "inline",
        "x-content-type-options": "nosniff",
        "cache-control": IMMUTABLE_CACHE,
      },
    });
  } catch (error) {
    // Un fallo pasajero no debe quedar cacheado como si la imagen no existiera.
    logError("media", error);
    return new Response("La imagen no está disponible en este momento", { status: 503, headers: { "cache-control": "no-store", "retry-after": "5" } });
  }
}
