export function logError(context: string, error: unknown) {
  const entry = {
    ts: new Date().toISOString(),
    context,
    message: error instanceof Error ? error.message : String(error),
    // Drizzle wraps the D1/SQLite reason (missing table, column, binding) in `cause`.
    cause: error instanceof Error && error.cause !== undefined ? String(error.cause) : undefined,
    stack: error instanceof Error ? error.stack : undefined,
  };
  console.error(JSON.stringify(entry));
}

export function logWarn(context: string, message: string) {
  console.warn(JSON.stringify({ ts: new Date().toISOString(), context, message }));
}
