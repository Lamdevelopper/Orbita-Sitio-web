import type { Edition } from "../lib/content";
import { SITE_KIND, SITE_SHORT_NAME } from "../lib/site-config";
import { SafeImage } from "./SafeImage";

/** Portada de una edición: la imagen del CMS o, si no hay o no carga, una generada con su número y color. */
export function EditionCover({ edition, className, priority = false }: { edition: Edition; className?: string; priority?: boolean }) {
  const generated = <div className={`cover cover-${edition.color}`}>
    <span>{SITE_SHORT_NAME}</span><strong>{edition.number}</strong><div className="cover-orbit" />
    <b className="cover-title">{edition.title}</b><small>{SITE_KIND}</small>
  </div>;
  if (!edition.coverImage) return generated;
  return <SafeImage
    className={className}
    src={edition.coverImage}
    alt={edition.coverAlt ?? `Portada de ${SITE_SHORT_NAME} ${edition.number}, ${edition.title}`}
    priority={priority}
    fallback={generated}
  />;
}
