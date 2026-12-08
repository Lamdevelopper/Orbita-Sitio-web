import { adminGuard } from "../../../lib/newsletter-service";
import { storeImage } from "../../../lib/media-store";

/** Subida directa desde el CMS: valida formato, tamaño y firma en lib/media-store.ts. */
export async function POST(request: Request) {
  const denied = adminGuard(request);
  if (denied) return denied;

  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return Response.json({ error: "Usa una imagen JPG, PNG, WebP o GIF" }, { status: 400 });
  const stored = await storeImage(new Uint8Array(await file.arrayBuffer()), file.type);
  if ("error" in stored) return Response.json({ error: stored.error }, { status: 400 });
  return Response.json({ url: stored.url }, { status: 201 });
}
