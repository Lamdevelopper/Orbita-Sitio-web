import { env } from "cloudflare:workers";
import { describeApiError, RequestError } from "./api-errors";
import { logError } from "./log";

type Runtime = {
  EDITOR_API_KEY?: string;
  CODEX_ARTICLE_API_KEY?: string;
  EDITOR_EMAILS?: string;
  ANALYTICS_OWNER?: string;
  MAX_EDITORS?: string;
};

const DEFAULT_MAX_EDITORS = 2;

/** Número máximo de editores permitidos en el allowlist. Configurable vía Sites. */
function editorLimit(): number {
  const max = Number((env as unknown as Runtime).MAX_EDITORS);
  return Number.isSafeInteger(max) && max > 0 ? max : DEFAULT_MAX_EDITORS;
}

function configuredEmails(value?: string) { return (value ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean); }

export function getEditorEmails() {
  return configuredEmails((env as unknown as Runtime).EDITOR_EMAILS);
}

export function getAnalyticsEmails() {
  const runtime = env as unknown as Runtime;
  return configuredEmails(runtime.ANALYTICS_OWNER ?? runtime.EDITOR_EMAILS);
}

/**
 * Guard editorial principal. Solo acepta la identidad autenticada por la
 * plataforma (header oai-authenticated-user-email) contra EDITOR_EMAILS.
 * Rechaza cualquier otra fuente, incluyendo Bearer tokens.
 * Además impone un límite configurable al tamaño del allowlist para reducir
 * superficie de error humano o de configuración.
 */
export function isEditor(request: Request) {
  return editorAccess(request.headers.get("oai-authenticated-user-email")) === "granted";
}

/**
 * Misma regla para el API y para las páginas de /admin. `over-limit` distingue
 * una lista mal configurada de una cuenta ajena: antes el panel abría y cada
 * acción respondía «No autorizado» sin explicar el motivo.
 */
export function editorAccess(email: string | null | undefined): "granted" | "denied" | "over-limit" {
  if (!email) return "denied";
  const editors = getEditorEmails();
  if (!editors.includes(email.toLowerCase())) return "denied";
  return editors.length <= editorLimit() ? "granted" : "over-limit";
}

/**
 * Guard auxiliar para automatización controlada. Solo acepta el Bearer token
 * configurado en EDITOR_API_KEY. Las rutas que quieran aceptar este mecanismo
 * deben invocarlo explícitamente; no se mezcla con isEditor.
 */
export function isApiKeyEditor(request: Request): boolean {
  const configured = (env as unknown as Runtime).EDITOR_API_KEY;
  if (!configured) return false;
  return request.headers.get("authorization") === `Bearer ${configured}`;
}

/**
 * Dedicated server-to-server guard for Codex article ingestion. It is kept
 * separate from the human editor guard and uses a distinct Worker secret so a
 * leaked automation token cannot impersonate an OAuth editor elsewhere.
 */
export async function isCodexArticleApiClient(request: Request): Promise<boolean> {
  const configured = (env as unknown as Runtime).CODEX_ARTICLE_API_KEY;
  if (!configured || configured.length < 32 || configured.length > 512) return false;

  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1]?.trim() ?? "";
  if (!provided || provided.length > 512) return false;

  const [expectedDigest, providedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(configured)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(provided)),
  ]);
  const expected = new Uint8Array(expectedDigest);
  const actual = new Uint8Array(providedDigest);
  let difference = expected.length ^ actual.length;
  for (let index = 0; index < expected.length; index++) difference |= expected[index] ^ actual[index];
  return difference === 0;
}

export function cleanText(value: unknown, max = 5000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export function validSlug(value: string) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value); }
/** Respuesta de error uniforme: 400/409/503 cuando la causa se conoce y log de todo fallo del servidor. */
export function routeError(error: unknown) {
  const { status, error: message, log } = describeApiError(error);
  if (log) logError("api", error);
  return Response.json({ error: message }, { status, ...(status === 503 ? { headers: { "retry-after": "5" } } : {}) });
}

/** Lee un cuerpo JSON que debe ser un objeto; cualquier otra cosa es un 400, no un 500. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new RequestError("La solicitud debe ser un objeto JSON.");
  return body as Record<string, unknown>;
}

/**
 * Valida que la petición venga del mismo origen (anti-CSRF por Origin).
 * Se usa en rutas mutantes. Si no hay header Origin (p. ej. API clients),
 * permite la petición — la capa de autenticación ya cubre ese caso.
 */
export function checkSameOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    if (new URL(origin).origin !== new URL(request.url).origin)
      return Response.json({ error: "Origen no permitido" }, { status: 403 });
  } catch { return Response.json({ error: "Origen no permitido" }, { status: 403 }); }
  return null;
}
