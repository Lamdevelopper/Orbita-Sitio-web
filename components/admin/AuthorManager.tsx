"use client";

import { useMemo, type FormEvent } from "react";
import { AUTHOR_LIMITS } from "../../lib/editorial-contract";
import { SafeImage } from "../SafeImage";
import { ImageField } from "./ImageField";
import type { ArticleSummary, Author } from "./types";

export type AuthorForm = Omit<Author, "id">;

type Props = {
  authors: Author[];
  articles: ArticleSummary[];
  author: AuthorForm;
  editingAuthor: number | null;
  busy: boolean;
  onChange: (author: AuthorForm) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  onEdit: (author: Author) => void;
  onRemove: (author: Author) => void;
  onViewArticles: (author: Author) => void;
  slugify: (value: string) => string;
};

/** Author CRUD and related-article navigation, kept separate from the tab coordinator. */
export function AuthorManager({ authors, articles, author, editingAuthor, busy, onChange, onSubmit, onCancel, onEdit, onRemove, onViewArticles, slugify }: Props) {
  const articleCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const { authorId, status } of articles) if (authorId !== null && status !== "archived") counts.set(authorId, (counts.get(authorId) ?? 0) + 1);
    return counts;
  }, [articles]);
  return <div className="admin-workspace">
    <form className="admin-form" onSubmit={onSubmit}>
      <h2>{editingAuthor ? "Editar autor" : "Nuevo autor"}</h2>
      <label>Nombre<input required maxLength={AUTHOR_LIMITS.name} value={author.name} onChange={(event) => { const name = event.target.value; const generated = !editingAuthor && (!author.slug || author.slug === slugify(author.name)); onChange({ ...author, name, ...(generated ? { slug: slugify(name) } : {}) }); }} /></label>
      <label>Identificador en la URL<input maxLength={AUTHOR_LIMITS.slug} value={author.slug} onChange={(event) => onChange({ ...author, slug: slugify(event.target.value) })} /></label>
      <label>Área<input maxLength={AUTHOR_LIMITS.area} value={author.area} onChange={(event) => onChange({ ...author, area: event.target.value })} /></label>
      <label>Descripción<textarea maxLength={AUTHOR_LIMITS.bio} value={author.bio} onChange={(event) => onChange({ ...author, bio: event.target.value })} /></label>
      <ImageField label="Foto de perfil" value={author.avatarUrl} previewClassName="admin-avatar" onChange={(avatarUrl) => onChange({ ...author, avatarUrl })} />
      <div className="admin-editor-actions"><button type="submit" disabled={busy}>{busy ? "Guardando…" : editingAuthor ? "Guardar autor" : "Añadir autor"}</button>{editingAuthor !== null && <button type="button" className="admin-secondary-button" onClick={onCancel}>Cancelar</button>}</div>
    </form>
    <section className="admin-list">
      <h2>Equipo editorial</h2>
      {authors.map((item) => {
        const count = articleCounts.get(item.id) ?? 0;
        return <article key={item.id}><div className="admin-author-row">{item.avatarUrl ? <SafeImage className="admin-avatar" src={item.avatarUrl} alt="" /> : <span className="author-initial" aria-hidden="true">{item.name.charAt(0)}</span>}<div><h3>{item.name}</h3><p>{item.area || "Sin área"}</p></div></div><div className="admin-actions"><button type="button" disabled={!count} onClick={() => onViewArticles(item)}>{count === 1 ? "Ver 1 artículo" : `Ver ${count} artículos`}</button><button type="button" onClick={() => onEdit(item)} aria-label={`Editar a ${item.name}`}>Editar</button>{!count && <button type="button" className="admin-danger-button" onClick={() => onRemove(item)} aria-label={`Quitar a ${item.name}`}>Quitar</button>}</div></article>;
      })}
    </section>
  </div>;
}
