/**
 * Traduce excepciones a respuestas HTTP. Es puro (sin D1 ni Workers) para poder
 * probar cada caso. Drizzle envuelve el motivo real de SQLite en `cause`, así
 * que mirar solo `error.message` convertía todo en un 500 genérico.
 */
export class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "RequestError";
    this.status = status;
  }
}

export type ApiFailure = {
  status: number;
  error: string;
  /** false cuando la causa es lo que envió el cliente: no ensucia el log de errores. */
  log: boolean;
};

const UNIQUE_MESSAGES: Record<string, string> = {
  "articles.slug": "Ya existe un artículo con ese slug. Cámbialo o edita el artículo existente.",
  "authors.slug": "Ya existe un autor con ese slug.",
  "editions.slug": "Ya existe una edición con ese slug.",
  "editions.number": "Ya existe una edición con ese número.",
};

/** Mensajes del error y de todas sus causas, del más externo al más interno. */
export function errorChain(error: unknown): string {
  const messages: string[] = [];
  let current: unknown = error;
  for (let depth = 0; current && depth < 6; depth += 1) {
    messages.push(current instanceof Error ? current.message : String(current));
    current = current instanceof Error ? current.cause : undefined;
  }
  return messages.join("\n");
}

export function describeApiError(error: unknown): ApiFailure {
  if (error instanceof RequestError) return { status: error.status, error: error.message, log: error.status >= 500 };
  if (error instanceof SyntaxError) return { status: 400, error: "La solicitud no contiene JSON válido.", log: false };

  const detail = errorChain(error);
  const unique = /UNIQUE constraint failed:\s*([a-z_]+\.[a-z_]+)/i.exec(detail);
  if (unique) return { status: 409, error: UNIQUE_MESSAGES[unique[1].toLowerCase()] ?? "Ya existe un registro con esos datos.", log: false };
  if (/FOREIGN KEY constraint failed/i.test(detail)) {
    return { status: 409, error: "Otro registro depende de este. Reasígnalo antes de continuar.", log: false };
  }
  if (/no such (table|column)|D1 binding|DB` is unavailable/i.test(detail)) {
    return { status: 503, error: "La base editorial todavía no está inicializada.", log: true };
  }
  if (/network connection lost|storage caused object to be reset|overloaded|timed? ?out|sin respuesta en/i.test(detail)) {
    return { status: 503, error: "La base de datos tardó en responder. Intenta de nuevo en unos segundos.", log: true };
  }
  return { status: 500, error: "No fue posible completar la operación.", log: true };
}
