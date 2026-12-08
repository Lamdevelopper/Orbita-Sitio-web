"use client";

import { useState } from "react";
import { EDITORIAL_MEDIA_EXTENSIONS } from "../../lib/editorial-contract";

/** Formatos aceptados por /api/media, derivados del contrato editorial. */
const ACCEPTED_TYPES = Object.keys(EDITORIAL_MEDIA_EXTENSIONS).join(",");

/** Decodifica un data: base64 sin fetch (la CSP del sitio no permite connect-src data:). */
function dataUriToBlob(text: string) {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(text);
  if (!match) return null;
  try {
    const binary = atob(match[2].replace(/\s/g, ""));
    return new Blob([Uint8Array.from(binary, (char) => char.charCodeAt(0))], { type: match[1] });
  } catch { return null; }
}

type Props = {
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  previewClassName?: string;
};

/**
 * Campo de imagen del CMS. El editor puede subir un archivo, pegar una imagen
 * copiada (desde Docs, Drive o una captura) o escribir un enlace https.
 * Archivos e imágenes pegadas se suben a /api/media al momento; los enlaces
 * externos los copia el servidor a la biblioteca al guardar (lib/media-store.ts).
 */
export function ImageField({ label, value, onChange, previewClassName = "admin-cover-preview" }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: Blob) {
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/media", { method: "POST", body: form });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "No se pudo subir la imagen.");
      onChange(data.url);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  }

  return <div className="admin-image-field">
    <span>{label}</span>
    {value && <img className={previewClassName} src={value} alt="" />}
    <input type="file" accept={ACCEPTED_TYPES} disabled={uploading} aria-label={"Subir " + label} onChange={(event) => {
      const file = event.target.files?.[0];
      event.currentTarget.value = "";
      if (file) void upload(file);
    }} />
    <input value={value || ""} disabled={uploading} placeholder="…o pega aquí la imagen o un enlace https"
      onPaste={(event) => {
        // Una imagen copiada llega como archivo en el portapapeles.
        const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
        if (file) { event.preventDefault(); void upload(file); }
      }}
      onChange={(event) => {
        const text = event.target.value.trim();
        // Un data: pegado como texto se convierte en archivo en vez de guardarse en la base.
        if (!text.startsWith("data:image/")) { onChange(text || null); return; }
        const blob = dataUriToBlob(text);
        if (blob) void upload(blob);
        else setError("La imagen pegada está incompleta. Sube el archivo.");
      }} />
    {uploading && <small role="status">Subiendo imagen…</small>}
    {error && <small className="admin-image-error" role="alert">{error}</small>}
  </div>;
}

