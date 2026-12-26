/**
 * Biblioteca de imágenes editoriales (R2 `MEDIA`).
 *
 * Toda imagen que el CMS guarda termina como ruta propia `/media/editorial/...`
 * o como archivo estático del sitio (`/articles/...`). Así el sitio no depende de
 * enlaces externos que caducan o piden sesión (Drive, Canva) ni de `data:` URIs
 * que el formulario recortaba a 1000 caracteres.
 */
import { env } from "cloudflare:workers";
import { EDITORIAL_MEDIA_EXTENSIONS, EDITORIAL_MEDIA_MAX_BYTES } from "./editorial-contract";

type Runtime = { MEDIA?: R2Bucket };
export type ImageResolution = { url: string | null } | { error: string };

export const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
export const UNSUPPORTED_IMAGE = "Usa una imagen JPG, PNG, WebP o GIF";
const IMAGE_TOO_LARGE = `La imagen no puede exceder ${EDITORIAL_MEDIA_MAX_BYTES / 1024 ** 2} MB`;
/** Un servidor externo que no contesta no debe dejar colgado el guardado del editor. */
const REMOTE_IMAGE_TIMEOUT_MS = 12_000;

/** Lee la respuesta sin pasar del límite: `content-length` puede faltar o mentir. */
async function readBounded(response: Response, limit: number): Promise<Uint8Array | null> {
  if (Number(response.headers.get("content-length")) > limit) return null;
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel().catch(() => undefined); return null; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

/** Compara los bytes iniciales con el formato declarado; evita guardar HTML disfrazado de imagen. */
export function hasImageSignature(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value);
  const text = new TextDecoder("ascii").decode(bytes.slice(0, 16));
  if (type === "image/webp") return text.slice(0, 4) === "RIFF" && text.slice(8, 12) === "WEBP";
  if (type === "image/gif") return text.startsWith("GIF87a") || text.startsWith("GIF89a");
  return false;
}

/**
 * Comprueba el final del archivo: un data: recortado conserva la cabecera
 * válida pero pierde el cierre, y se vería como imagen rota.
 */
export function isCompleteImage(bytes: Uint8Array, type: string) {
  const tail = bytes.slice(-32);
  if (type === "image/jpeg") return tail.some((value, index) => value === 0xff && tail[index + 1] === 0xd9);
  if (type === "image/png") return new TextDecoder("ascii").decode(tail).includes("IEND");
  if (type === "image/gif") return tail.includes(0x3b);
  if (type === "image/webp") return new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true) + 8 <= bytes.byteLength;
  return false;
}

/** Valida y guarda bytes en R2. Devuelve la ruta pública o un mensaje para el editor. */
export async function storeImage(bytes: Uint8Array, declaredType: string): Promise<ImageResolution> {
  const type = declaredType.split(";")[0].trim().toLowerCase();
  const extension = EDITORIAL_MEDIA_EXTENSIONS[type];
  if (!extension) return { error: UNSUPPORTED_IMAGE };
  if (bytes.byteLength > EDITORIAL_MEDIA_MAX_BYTES) return { error: IMAGE_TOO_LARGE };
  if (!hasImageSignature(bytes, type)) return { error: "El contenido no coincide con una imagen válida" };
  const bucket = (env as unknown as Runtime).MEDIA;
  if (!bucket) return { error: "El almacenamiento de imágenes aún no está disponible" };
  const key = `editorial/${Date.now()}-${crypto.randomUUID()}.${extension}`;
  await bucket.put(key, bytes, {
    httpMetadata: { contentType: type, cacheControl: IMMUTABLE_CACHE, contentDisposition: "inline" },
  });
  return { url: `/media/${key}` };
}

/**
 * Normaliza cualquier valor de imagen recibido por el API:
 * - vacío → null; ruta del sitio (`/...`) → se conserva;
 * - `data:image/...;base64` completo → se decodifica y se guarda en R2;
 * - `https://` → se descarga una sola vez y se guarda en R2 (si responde HTML,
 *   como un enlace de Drive con sesión, se rechaza con un mensaje claro).
 */
export async function importImageUrl(value: unknown, limit: number): Promise<ImageResolution> {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return { url: null };
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return raw.length <= limit ? { url: raw } : { error: "La ruta de la imagen es demasiado larga" };
  }

  const dataUri = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(raw);
  if (dataUri) {
    try {
      const binary = atob(dataUri[2].replace(/\s/g, ""));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      // Solo aquí: los data: llegaron recortados a 1000 caracteres en el formulario anterior.
      if (!isCompleteImage(bytes, dataUri[1].toLowerCase())) return { error: "La imagen está incompleta. Vuelve a exportarla y súbela." };
      return await storeImage(bytes, dataUri[1]);
    } catch {
      return { error: "La imagen pegada está incompleta. Sube el archivo con el botón." };
    }
  }
  if (raw.startsWith("data:")) return { error: "La imagen pegada está incompleta. Sube el archivo con el botón." };

  let url: URL;
  try { url = new URL(raw); } catch { return { error: "El enlace de la imagen no es válido" }; }
  if (url.protocol !== "https:") return { error: "Usa un enlace https o sube el archivo" };
  const signal = AbortSignal.timeout(REMOTE_IMAGE_TIMEOUT_MS);
  const response = await fetch(url, { redirect: "follow", signal }).catch(() => null);
  if (!response?.ok) return { error: `No se pudo descargar la imagen (${response?.status ?? "sin respuesta"}). Descárgala y súbela.` };
  let bytes: Uint8Array | null;
  try { bytes = await readBounded(response, EDITORIAL_MEDIA_MAX_BYTES); }
  catch { return { error: "La descarga de la imagen se interrumpió. Descárgala y súbela." }; }
  if (!bytes) return { error: IMAGE_TOO_LARGE };
  const stored = await storeImage(bytes, response.headers.get("content-type") ?? "");
  return "error" in stored
    ? { error: "El enlace no entrega una imagen pública (¿pide iniciar sesión?). Descárgala y súbela." }
    : stored;
}

