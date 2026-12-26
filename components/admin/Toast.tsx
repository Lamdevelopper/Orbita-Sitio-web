"use client";

import { useEffect, useState, type ReactNode } from "react";

export type Notice = { id: number; kind: "success" | "error"; content: ReactNode; action?: { label: string; run: () => void } };

const SUCCESS_MS = 6_000;
/** Con algo que deshacer se da más tiempo para leer y decidir. */
const ACTION_MS = 10_000;

/** Aviso siempre a la vista. Un error se queda hasta que alguien lo cierra. */
export function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  // Conserva el último contenido mientras sale por donde entró.
  const [shown, setShown] = useState(notice);
  const [held, setHeld] = useState(false);
  if (notice && notice !== shown) setShown(notice);

  useEffect(() => {
    if (notice?.kind !== "success" || held) return;
    const timer = window.setTimeout(onClose, notice.action ? ACTION_MS : SUCCESS_MS);
    return () => window.clearTimeout(timer);
  }, [notice, held, onClose]);

  if (!shown) return null;
  return <div
    className={`admin-toast admin-toast-${shown.kind}`}
    role={shown.kind === "error" ? "alert" : "status"}
    data-open={notice !== null}
    inert={notice === null}
    onPointerEnter={() => setHeld(true)}
    onPointerLeave={() => setHeld(false)}
    onFocus={() => setHeld(true)}
    onBlur={() => setHeld(false)}
    onTransitionEnd={(event) => { if (event.target === event.currentTarget && !notice) { setShown(null); setHeld(false); } }}
  >
    <p>{shown.content}</p>
    {shown.action && <button type="button" className="admin-toast-action" onClick={() => { shown.action?.run(); onClose(); }}>{shown.action.label}</button>}
    <button type="button" onClick={onClose} aria-label="Cerrar aviso">Cerrar</button>
  </div>;
}
