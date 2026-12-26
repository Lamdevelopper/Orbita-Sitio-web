/** Error del API con su código, para distinguir un conflicto de edición de un fallo común. */
export class CmsRequestError extends Error {
  readonly code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = "CmsRequestError";
    this.code = code;
  }
}

/** Única puerta del panel hacia el API: sin red o con HTML inesperado también da un mensaje legible. */
export async function cmsRequest<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new CmsRequestError("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.");
  }
  const data = await response.json().catch(() => ({})) as { error?: string; code?: string };
  if (!response.ok) {
    throw new CmsRequestError(
      data.error || (response.status === 401 ? "Tu sesión terminó. Recarga la página para volver a entrar." : "No se pudo completar la operación."),
      data.code,
    );
  }
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}
