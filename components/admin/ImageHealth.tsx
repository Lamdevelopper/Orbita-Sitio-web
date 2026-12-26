"use client";

import { useCallback, useEffect, useState } from "react";

type Problem = { label: string; url: string; reason?: string };

/**
 * Avisa cuando hay imágenes guardadas como enlaces externos o data: dañados
 * (no cargan para lectores) y ofrece copiarlas a la biblioteca en un clic.
 * Lo que no se puede recuperar queda listado para volver a subirlo a mano.
 */
export function ImageHealth({ onRepaired }: { onRepaired: () => Promise<unknown> }) {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [pending, setPending] = useState<Problem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const check = useCallback(async () => {
    const response = await fetch("/api/admin/images").catch(() => null);
    if (response?.ok) setProblems(((await response.json()) as { problems: Problem[] }).problems);
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void check(); }, 0); return () => window.clearTimeout(timer); }, [check]);

  async function repair() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/images", { method: "POST" });
      const data = await response.json() as { repaired?: number; pending?: Problem[]; error?: string };
      if (!response.ok) throw new Error(data.error || "No se pudieron reparar las imágenes.");
      setMessage("Imágenes copiadas a la biblioteca: " + (data.repaired ?? 0) + ".");
      setPending(data.pending ?? []);
      await check();
      await onRepaired();
    } catch (problem) { setMessage(problem instanceof Error ? problem.message : "No se pudieron reparar las imágenes."); }
    finally { setBusy(false); }
  }

  if (!problems.length && !message) return null;
  return <div className="admin-message" role="status">
    {problems.length > 0 && <div className="admin-message-action"><p>{problems.length === 1 ? "1 imagen depende de un enlace externo o está dañada" : problems.length + " imágenes dependen de enlaces externos o están dañadas"} y pueden no verse en el sitio.</p>
      <button type="button" className="admin-secondary-button" disabled={busy} onClick={() => void repair()}>{busy ? "Copiando…" : "Copiar a la biblioteca"}</button></div>}
    {message && <p>{message}</p>}
    {pending && pending.length > 0 && <><p>Vuelve a subir estas imágenes desde su ficha:</p><ul className="admin-image-pending">{pending.map((item) => <li key={item.label}><strong>{item.label}</strong> — {item.reason}</li>)}</ul></>}
  </div>;
}

