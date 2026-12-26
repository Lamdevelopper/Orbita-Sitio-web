"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(JSON.stringify({
      ts: new Date().toISOString(),
      context: "ErrorBoundary",
      message: error.message,
      stack: error.stack,
    }));
  }, [error]);

  return (
    <div className="page-shell status-page">
      <h1>Esta página no pudo cargar.</h1>
      <p>Suele ser algo momentáneo. Vuelve a intentarlo; si continúa, regresa en unos minutos.</p>
      <div className="status-actions">
        <button type="button" className="button" onClick={reset}>Intentar de nuevo</button>
        <Link className="text-link" href="/">Ir a la portada</Link>
      </div>
    </div>
  );
}
