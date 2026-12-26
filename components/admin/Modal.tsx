"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = { open: boolean; titleId: string; onClose: () => void; children: ReactNode };

/**
 * Ventana del CMS sobre <dialog> nativo: atrapa el foco, cierra con Escape y
 * queda encima de todo. El CSS (`.newsletter-admin-dialog`) anima entrada y salida.
 */
export function Modal({ open, titleId, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Conserva lo último que mostró, para no vaciarse mientras sale.
  const [shown, setShown] = useState<ReactNode>(null);
  if (open && shown !== children) setShown(children);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  useEffect(() => {
    const element = dialog.current;
    // Presionar fuera de la ventana cae en el propio <dialog>.
    const onMouseDown = (event: MouseEvent) => { if (event.target === element) onClose(); };
    element?.addEventListener("mousedown", onMouseDown);
    return () => element?.removeEventListener("mousedown", onMouseDown);
  }, [onClose]);

  return <dialog ref={dialog} className="newsletter-admin-dialog" aria-labelledby={titleId} onClose={onClose}>
    <section className="newsletter-admin-modal">
      <button type="button" className="icon-button newsletter-admin-modal-close" aria-label="Cerrar" onClick={onClose}><X /></button>
      {shown}
    </section>
  </dialog>;
}
