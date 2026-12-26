"use client";

import { useState, type ReactNode } from "react";
import { DEFAULT_SOCIAL_IMAGE } from "../lib/site-config";

type Props = { src: string; alt: string; className?: string; priority?: boolean; fallback?: ReactNode };

/**
 * Imagen editorial que nunca se ve rota: si el archivo no carga (enlace externo
 * caducado, borrado de la biblioteca) muestra `fallback` o, si no se
 * indica, la imagen neutra del sitio.
 */
export function SafeImage({ src, alt, className, priority = false, fallback }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  if (failed && fallback) return fallback;
  return <img
    // El fallo puede ocurrir antes de hidratar, cuando onError todavía no existe.
    ref={(image) => { if (image?.complete && image.naturalWidth === 0 && !failed) setFailedSrc(src); }}
    className={className}
    src={failed ? DEFAULT_SOCIAL_IMAGE.path : src}
    alt={alt}
    onError={() => setFailedSrc(src)}
    decoding="async"
    {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
  />;
}
