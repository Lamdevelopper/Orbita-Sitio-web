/** Espera máxima de una lectura pública a D1 antes de mostrar el contenido de respaldo. */
export const PUBLIC_READ_TIMEOUT_MS = 5_000;

/**
 * Una base que no contesta es peor que una que falla: sin límite, la página se
 * queda esperando y nunca llega al respaldo estático. No cancela la consulta,
 * solo deja de esperarla.
 */
export async function withTimeout<T>(work: Promise<T>, label: string, ms = PUBLIC_READ_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}: sin respuesta en ${ms} ms`)), ms);
  });
  try { return await Promise.race([work, limit]); }
  finally { clearTimeout(timer); }
}
