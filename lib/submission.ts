import { ARTICLE_LIMITS, AUTHOR_LIMITS } from "./editorial-contract.ts";
import type { Article } from "./content";

export interface ParsedSubmission {
  title: string;
  author: string;
  category: string;
  dek: string;
  edition?: string;
  readingMinutes?: number;
  body: string;
  images: Array<{ ref: string; fileName: string; caption: string }>;
  /** Non-blocking notices (ignored or unknown metadata) shown before saving. */
  warnings: string[];
}

/** Normalized metadata keys the guide documents; anything else is reported, never silently lost. */
const KNOWN_FIELDS = new Set([
  "TITULO", "AUTOR", "CATEGORIA", "SUBTITULO", "BAJADA", "EDICION", "TIEMPO DE LECTURA", "TIEMPO DE LECTURA ESTIMADO",
]);

function headerKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

/**
 * Parse a writer's Markdown-compatible submission into structured article data.
 * Header keys tolerate missing accents for friendly handoffs; the canonical
 * template still uses the accented Spanish labels shown in the guide.
 */
export function parseSubmission(text: string): ParsedSubmission {
  const sepMatch = text.match(/\r?\n[ \t]*---[ \t]*(?:\r?\n|$)/);
  if (!sepMatch || sepMatch.index === undefined) {
    throw new Error("Formato inválido: falta el separador '---' después de los metadatos.");
  }

  const headerRaw = text.slice(0, sepMatch.index).trim();
  const bodyRaw = text.slice(sepMatch.index + sepMatch[0].length).trim();

  const fields = new Map<string, string>();
  const warnings: string[] = [];
  for (const line of headerRaw.split(/\r?\n/)) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) {
      // A leading "---" opens optional front matter; other loose lines usually mean a broken field.
      if (line.trim() && line.trim() !== "---") warnings.push(`Línea ignorada en los metadatos: "${line.trim().slice(0, 60)}".`);
      continue;
    }
    const label = line.slice(0, colonIdx);
    const key = headerKey(label.replace(/\*\*/g, ""));
    if (fields.has(key)) throw new Error(`Formato inválido: el campo '${key}' está repetido.`);
    if (!KNOWN_FIELDS.has(key)) warnings.push(`Campo '${key}' no reconocido; se ignoró. Revisa la ortografía si debía ser un metadato.`);
    let value = line.slice(colonIdx + 1).trim();
    if (/^\s*\*\*/.test(label) && !label.trimEnd().endsWith("**")) value = value.replace(/^\*\*\s*/, "");
    fields.set(key, value);
  }

  const title = fields.get("TITULO");
  const author = fields.get("AUTOR");
  const category = fields.get("CATEGORIA");
  const dek = fields.get("SUBTITULO") || fields.get("BAJADA") || "";
  if (!title) throw new Error("Formato inválido: falta 'TÍTULO' en los metadatos.");
  if (!author) throw new Error("Formato inválido: falta 'AUTOR' en los metadatos.");
  if (!category) throw new Error("Formato inválido: falta 'CATEGORÍA' en los metadatos.");
  if (!bodyRaw) throw new Error("Formato inválido: falta el texto después del separador.");
  for (const [label, field, limit] of [
    ["TÍTULO", title, ARTICLE_LIMITS.title], ["AUTOR", author, AUTHOR_LIMITS.name],
    ["CATEGORÍA", category, ARTICLE_LIMITS.category], ["SUBTÍTULO", dek, ARTICLE_LIMITS.dek],
  ] as const) {
    if (field.length > limit) throw new Error(`Formato inválido: '${label}' admite hasta ${limit} caracteres.`);
  }

  const readingValue = fields.get("TIEMPO DE LECTURA") || fields.get("TIEMPO DE LECTURA ESTIMADO");
  const readingMinutes = readingValue
    ? Number(readingValue.match(/^(\d+)(?:\s*(?:min\.?|minutos?))?$/i)?.[1] ?? NaN)
    : undefined;
  const { readingMin, readingMax, imageCount, caption } = ARTICLE_LIMITS;
  if (readingMinutes !== undefined && (!Number.isInteger(readingMinutes) || readingMinutes < readingMin || readingMinutes > readingMax)) {
    throw new Error(`Formato inválido: 'TIEMPO DE LECTURA' debe ser un número entero entre ${readingMin} y ${readingMax} minutos.`);
  }

  // Keep image metadata one field per line so captions cannot consume body text.
  // Writers often bold the labels (**RUTA:**) or write [Imagen 1]; normalize before matching.
  const imageLabels = bodyRaw.replace(
    /^\*\*(\[IMAGEN \d+\]|RUTA|PIE DE FOTO):?\*\*:?/gim,
    (_match, label: string) => label.startsWith("[") ? label : `${label}:`,
  );
  const imgBlockRegex =
    /^\[IMAGEN (\d+)\][ \t]*\r?\nRUTA:[ \t]*([^\r\n]+)\r?\nPIE DE FOTO:[ \t]*([^\r\n]*)/gim;

  const images: ParsedSubmission["images"] = [];
  const body = imageLabels.replace(imgBlockRegex, (_match, n: string, path: string, imageCaption: string) => {
    const ref = `IMAGEN ${n}`;
    const fileName = path.trim();
    if (!fileName || imageCaption.trim().length > caption) throw new Error(`Formato inválido: revisa RUTA y PIE DE FOTO de ${ref}.`);
    if (images.some((image) => image.ref === ref)) throw new Error(`Formato inválido: ${ref} está repetida.`);
    images.push({ ref, fileName, caption: imageCaption.trim() });
    return `{{IMG:${n}}}`;
  });
  const incomplete = body.match(/^\s*\[(IMAGEN \d+)\][ \t]*$/im);
  if (incomplete) throw new Error(`Formato inválido: ${incomplete[1].toUpperCase()} necesita las líneas RUTA y PIE DE FOTO.`);
  if (images.length > imageCount) throw new Error(`Formato inválido: se admiten hasta ${imageCount} imágenes interiores.`);
  if (body.length > ARTICLE_LIMITS.body) throw new Error(`Formato inválido: el texto admite hasta ${ARTICLE_LIMITS.body} caracteres.`);

  return {
    title, author, category, dek, edition: fields.get("EDICION") || undefined, readingMinutes, body, images, warnings,
  };
}

export type InlineToken = { text: string; href?: string; strong?: true; em?: true };

// Safe inline subset, in priority order: [label](url), bare http(s) URL, **strong**, *em*.
// Links only accept http(s), mailto and same-site paths, so javascript: or //host never become hrefs.
// Bare URLs drop trailing punctuation so "(ver https://x.org)." links only the address.
const INLINE_PATTERN =
  /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:|\/(?!\/))[^\s)]+)\)|(https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"»])|\*\*([^*\n]+?)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*/g;

/** Split one paragraph into plain and formatted runs; rendering stays in React (no HTML injection). */
export function inlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    if (match.index > last) tokens.push({ text: text.slice(last, match.index) });
    const [, label, href, url, strong, em] = match;
    if (href) tokens.push({ text: label, href });
    else if (url) tokens.push({ text: url, href: url });
    else if (strong) tokens.push({ text: strong, strong: true });
    else tokens.push({ text: em, em: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last) });
  return tokens;
}

/** The preview and reader share block order and the legacy inline image syntax. */
export function articleSections(body: string, images?: ReadonlyMap<string, { url: string; caption?: string }>) {
  const sections: Article["body"] = [];
  let current: Article["body"][number] = { paragraphs: [] };
  function flush() {
    if (current.heading || current.quote || current.paragraphs.length) sections.push(current);
    current = { paragraphs: [] };
  }
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const marker = line.match(/^\{\{IMG:(\d+)\}\}$/);
    const legacy = line.match(/^\[IMAGEN\s(.+)\]$/);
    // Any Markdown heading level becomes a section; "#tag" without a space stays text.
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    const quote = line.match(/^>\s*(.*)$/);
    if (marker || legacy) {
      const inner = legacy?.[1] ?? "";
      const pipe = inner.lastIndexOf(" | ");
      const image = marker ? images?.get(`IMAGEN ${marker[1]}`) : {
        url: (pipe < 0 ? inner : inner.slice(0, pipe)).trim(),
        caption: pipe < 0 ? undefined : inner.slice(pipe + 3).trim(),
      };
      if (image) {
        flush();
        sections.push({ paragraphs: [], image });
      }
    } else if (heading) {
      flush();
      current.heading = heading[1].trim();
    } else if (quote) {
      // A bare ">" spacer line carries no text.
      if (quote[1]) {
        current.quote = quote[1];
        flush();
      }
    } else {
      current.paragraphs.push(line);
    }
  }
  flush();
  return sections;
}
