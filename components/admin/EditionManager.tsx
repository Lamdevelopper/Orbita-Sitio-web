"use client";

import type { FormEvent } from "react";
import { EDITION_COLOR_LABELS, EDITION_LIMITS, editionColors } from "../../lib/editorial-contract";
import { dateInputValue, formatDateOnly } from "./formatters";
import { ImageField } from "./ImageField";
import type { Edition } from "./types";

export type EditionForm = Omit<Edition, "id">;

type Props = {
  editions: Edition[];
  edition: EditionForm;
  editingEdition: number | null;
  busy: boolean;
  onChange: (edition: EditionForm) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  onEdit: (edition: Edition) => void;
  slugify: (value: string) => string;
};

/** Edition CRUD. La portada usa ImageField, que sube el archivo a la biblioteca. */
export function EditionManager({ editions, edition, editingEdition, busy, onChange, onSubmit, onCancel, onEdit, slugify }: Props) {
  return <div className="admin-workspace">
    <form className="admin-form" onSubmit={onSubmit}>
      <h2>{editingEdition ? "Editar edición" : "Nueva edición"}</h2>
      <label>Número<input required type="number" min="1" value={edition.number} onChange={(event) => onChange({ ...edition, number: Number(event.target.value) })} /></label>
      <label>Título<input required maxLength={EDITION_LIMITS.title} value={edition.title} onChange={(event) => { const title = event.target.value; const generated = !editingEdition && (!edition.slug || edition.slug === slugify(edition.title)); onChange({ ...edition, title, ...(generated ? { slug: slugify(title) } : {}) }); }} /></label>
      <label>Dirección en el sitio<input maxLength={EDITION_LIMITS.slug} value={edition.slug} onChange={(event) => onChange({ ...edition, slug: slugify(event.target.value) })} /></label>
      <label>Fecha de publicación<input required type="date" value={dateInputValue(edition.publishedAt)} onChange={(event) => onChange({ ...edition, publishedAt: event.target.value || null })} /></label>
      <label>Descripción<textarea required placeholder="Qué trae esta edición: temas y artículos principales" maxLength={EDITION_LIMITS.summary} value={edition.summary} onChange={(event) => onChange({ ...edition, summary: event.target.value })} /></label>
      <label>Enlace de la revista<input maxLength={EDITION_LIMITS.externalUrl} value={edition.externalUrl || ""} onChange={(event) => onChange({ ...edition, externalUrl: event.target.value || null })} /></label>
      <label>URL PDF<input maxLength={EDITION_LIMITS.pdfUrl} value={edition.pdfUrl || ""} onChange={(event) => onChange({ ...edition, pdfUrl: event.target.value || null })} /></label>
      <ImageField label="Portada" value={edition.coverUrl} onChange={(coverUrl) => onChange({ ...edition, coverUrl })} />
      <label>Color de portada<select value={edition.color ?? ""} onChange={(event) => onChange({ ...edition, color: event.target.value || null })}><option value="">Automático</option>{editionColors.map((color) => <option value={color} key={color}>{EDITION_COLOR_LABELS[color]}</option>)}</select></label>
      <label>Texto alternativo<textarea maxLength={EDITION_LIMITS.coverAlt} value={edition.coverAlt || ""} placeholder="Describe la portada para lectores de pantalla" onChange={(event) => onChange({ ...edition, coverAlt: event.target.value || null })} /></label>
      <label className="admin-check"><input type="checkbox" checked={edition.isCurrent} onChange={(event) => onChange({ ...edition, isCurrent: event.target.checked })} /> Edición actual</label>
      <div className="admin-editor-actions"><button type="submit" disabled={busy}>{busy ? "Guardando…" : editingEdition ? "Guardar edición" : "Crear edición"}</button>{editingEdition !== null && <button type="button" className="admin-secondary-button" onClick={onCancel}>Cancelar</button>}</div>
    </form>
    <section className="admin-list"><h2>Ediciones</h2>{editions.map((item) => <article key={item.id}><div><span className="admin-pill">No. {item.number}</span><h3>{item.title}</h3><p>{formatDateOnly(item.publishedAt)}{item.isCurrent ? " · Edición actual" : ""}</p></div><div className="admin-actions"><button type="button" onClick={() => onEdit(item)} aria-label={`Editar ${item.title}`}>Editar</button></div></article>)}</section>
  </div>;
}
