/** Explica por qué una cuenta no entra al panel: no autorizada, o lista de editores mal configurada. */
export function AccessDenied({ reason }: { reason: "denied" | "over-limit" }) {
  return <div className="page-shell status-page">
    <h1>{reason === "denied" ? "Este espacio editorial es privado." : "El panel está bloqueado por seguridad."}</h1>
    <p>{reason === "denied"
      ? "Tu cuenta no está en la lista de editores. Pide a quien administra el sitio que la agregue."
      : "La lista de editores tiene más cuentas de las permitidas. Quien administra el sitio debe revisar EDITOR_EMAILS o MAX_EDITORS."}</p>
  </div>;
}
