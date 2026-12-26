"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ARTICLE_LIMITS, editorialSlug } from "../../lib/editorial-contract";
import { readStorage, removeStorage, writeStorage } from "../../lib/safe-storage";
import { articleSections } from "../../lib/submission";
import { ArticlePreview } from "../ArticleText";
import { formatDateTime } from "./formatters";
import { ImageField } from "./ImageField";
import { CmsRequestError, errorMessage } from "./request";
import {
  articleStatusLabels,
  homepageSlotLabels,
  localDateTimeValue,
  type Article,
  type ArticleForm,
  type ArticleStatus,
  type Author,
  type Edition,
  type HomepageSlot,
} from "./types";
import { useUnsavedGuard } from "./useUnsavedGuard";

type Props = {
  initial: ArticleForm;
  /** null mientras se redacta un artículo que todavía no existe. */
  source: Article | null;
  authors: Author[];
  editions: Edition[];
  categories: string[];
  /** `force` guarda aunque otra persona haya cambiado el artículo mientras tanto. */
  onSave: (form: ArticleForm, options: { force: boolean }) => Promise<Article>;
  onReload: (slug: string) => void;
  onClose: () => void;
};

type Backup = { form: ArticleForm; savedAt: string };

const slugify = (value: string) => editorialSlug(value, "");
const backupKey = (slug: string | undefined) => `orbita:cms:borrador:${slug ?? "nuevo"}`;
const BACKUP_DELAY_MS = 600;
/** Lectura pausada en español; solo sugiere un valor, el editor decide. */
const WORDS_PER_MINUTE = 200;

function readBackup(slug: string | undefined): Backup | null {
  try {
    const backup = JSON.parse(readStorage("local", backupKey(slug)) ?? "null") as Backup | null;
    return backup && typeof backup.form?.body === "string" && Array.isArray(backup.form.tags) && Array.isArray(backup.form.images) ? backup : null;
  } catch { return null; }
}

/**
 * Editor a pantalla completa del CMS. Guarda su propio estado para que escribir
 * no vuelva a pintar el catálogo, y respalda lo no guardado en este navegador.
 */
export function ArticleEditor({ initial, source, authors, editions, categories, onSave, onReload, onClose }: Props) {
  const [form, setForm] = useState(initial);
  const [tagText, setTagText] = useState(initial.tags.join(", "));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [backup, setBackup] = useState<Backup | null>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const latest = useRef(form);
  useUnsavedGuard(dirty);

  const change = useCallback((next: ArticleForm) => {
    latest.current = next;
    setForm(next);
    setDirty(true);
  }, []);
  const update = (patch: Partial<ArticleForm>) => change({ ...latest.current, ...patch });

  useEffect(() => {
    heading.current?.focus();
    const stored = readBackup(source?.slug);
    // El respaldo solo existe en el navegador; se ofrece tras montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored && JSON.stringify(stored.form) !== JSON.stringify(initial)) setBackup(stored);
    // Solo al abrir: `source` cambia después de cada guardado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      writeStorage("local", backupKey(source?.slug), JSON.stringify({ form, savedAt: new Date().toISOString() } satisfies Backup));
    }, BACKUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [dirty, form, source?.slug]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
      // Otra pestaña del panel puede estar al frente con el editor todavía montado.
      if (!formElement.current?.offsetParent) return;
      event.preventDefault();
      formElement.current.requestSubmit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function discardBackup() {
    removeStorage("local", backupKey(source?.slug));
    setBackup(null);
  }

  function restoreBackup() {
    if (!backup) return;
    change(backup.form);
    setTagText(backup.form.tags.join(", "));
    setBackup(null);
  }

  async function save(options: { close: boolean; force: boolean }) {
    if (saving) return;
    const sent = latest.current;
    setSaving(true);
    setError("");
    try {
      const saved = await onSave(sent, { force: options.force });
      removeStorage("local", backupKey(source?.slug));
      setBackup(null);
      setStale(false);
      const unchanged = latest.current === sent;
      if (unchanged) {
        // El servidor normaliza etiquetas y copia imágenes externas a la biblioteca.
        latest.current = saved;
        setForm(saved);
        setTagText(saved.tags.join(", "));
        setDirty(false);
      }
      if (options.close && unchanged) onClose();
    } catch (problem) {
      setStale(problem instanceof CmsRequestError && problem.code === "stale");
      setError(errorMessage(problem));
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void save({ close: submitter?.value === "close", force: false });
  }

  function close() {
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Cerrar y descartarlos?")) return;
    if (dirty) removeStorage("local", backupKey(source?.slug));
    onClose();
  }

  // Deferred so typing in a long body stays responsive while the preview re-parses.
  const previewBody = useDeferredValue(form.body);
  const sections = useMemo(() => articleSections(previewBody, new Map(form.images.map((image) => [image.ref, { url: image.url, caption: image.caption }]))), [previewBody, form.images]);
  const words = useMemo(() => previewBody.split(/\s+/).filter(Boolean).length, [previewBody]);
  const suggestedMinutes = Math.min(Math.max(Math.round(words / WORDS_PER_MINUTE), ARTICLE_LIMITS.readingMin), ARTICLE_LIMITS.readingMax);

  return <section className="admin-form admin-article-form" aria-labelledby="article-editor-title">
    <div className="admin-editor-heading">
      <div>
        <h2 id="article-editor-title" ref={heading} tabIndex={-1}>{source ? "Editar artículo" : "Artículo nuevo"}</h2>
        {source && <p className="admin-updated">Guardado por última vez: {formatDateTime(source.updatedAt)}{source.status === "published" && <> · <a href={`/articulos/${source.slug}`} target="_blank" rel="noreferrer">Ver en el sitio</a></>}</p>}
      </div>
      <button type="button" className="admin-close-button" onClick={close}>Volver al catálogo</button>
    </div>

    {backup && <div className="admin-notice" role="status">
      <p>Este navegador conserva cambios sin guardar del {formatDateTime(backup.savedAt)}.</p>
      <button type="button" className="admin-secondary-button" onClick={restoreBackup}>Recuperarlos</button>
      <button type="button" className="admin-secondary-button" onClick={discardBackup}>Descartarlos</button>
    </div>}

    <form ref={formElement} className="admin-article-editor-fields" onSubmit={submit}>
      <div className="admin-editor-main">
        <label>Título<input required maxLength={ARTICLE_LIMITS.title} value={form.title} onChange={(event) => {
          const title = event.target.value;
          const generated = !source && (!form.slug || form.slug === slugify(form.title));
          update({ title, ...(generated ? { slug: slugify(title) } : {}) });
        }} /></label>
        <label>Subtítulo<textarea maxLength={ARTICLE_LIMITS.dek} value={form.dek} onChange={(event) => update({ dek: event.target.value })} /></label>
        <label>Texto <span className="admin-field-hint">{words === 1 ? "1 palabra" : `${words} palabras`}</span><textarea required maxLength={ARTICLE_LIMITS.body} className="article-editor" value={form.body} onChange={(event) => update({ body: event.target.value })} /></label>
        <details>
          <summary>Vista previa de lectura</summary>
          <div className="post-preview-body"><ArticlePreview sections={sections} /></div>
        </details>
        <details>
          <summary>Buscadores y créditos</summary>
          <div className="admin-editor-group">
            <label>Título para buscadores<input maxLength={ARTICLE_LIMITS.seoTitle} value={form.seoTitle || ""} placeholder={form.title || "Usa el título del artículo"} onChange={(event) => update({ seoTitle: event.target.value || null })} /></label>
            <label>Descripción para buscadores<textarea maxLength={ARTICLE_LIMITS.seoDescription} value={form.seoDescription || ""} placeholder={form.dek || "Usa el subtítulo del artículo"} onChange={(event) => update({ seoDescription: event.target.value || null })} /></label>
            <label>Créditos de origen <span className="admin-field-hint">p. ej. edición impresa y páginas</span><input maxLength={ARTICLE_LIMITS.sourceLabel} value={form.sourceLabel || ""} onChange={(event) => update({ sourceLabel: event.target.value || null })} /></label>
          </div>
        </details>
      </div>

      <div className="admin-editor-side">
        <label>Estado<select value={form.status} onChange={(event) => update({ status: event.target.value as ArticleStatus })}>{(Object.entries(articleStatusLabels) as Array<[string, string]>).filter(([value]) => source || value !== "archived").map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        {(form.status === "scheduled" || form.status === "published") && <label>{form.status === "scheduled" ? "Publicar el" : "Fecha de publicación"} <span className="admin-field-hint">{form.status === "scheduled" ? "aparece en el sitio a esta hora" : "vacía usa la fecha automática"}</span><input type="datetime-local" required={form.status === "scheduled"} value={localDateTimeValue(form.publishedAt)} onChange={(event) => update({ publishedAt: event.target.value ? new Date(event.target.value).toISOString() : null })} /></label>}
        <label>Autor<select required value={form.authorId ?? ""} onChange={(event) => update({ authorId: event.target.value ? Number(event.target.value) : null })}><option value="">Selecciona un autor</option>{authors.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Categoría<input required list="article-categories" maxLength={ARTICLE_LIMITS.category} value={form.category} onChange={(event) => update({ category: event.target.value })} /></label>
        <datalist id="article-categories">{categories.map((category) => <option value={category} key={category} />)}</datalist>
        <label>Edición<select value={form.editionId || ""} onChange={(event) => update({ editionId: event.target.value ? Number(event.target.value) : null })}><option value="">Sin edición</option>{editions.map((item) => <option value={item.id} key={item.id}>No. {item.number} · {item.title}</option>)}</select></label>
        <div className="admin-pair">
          <label>Ubicación<select value={form.homepageSlot} onChange={(event) => update({ homepageSlot: event.target.value as HomepageSlot, homepageRank: undefined })}>{(Object.entries(homepageSlotLabels) as Array<[string, string]>).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <label>Orden en destacados<input type="number" min="1" disabled={form.homepageSlot !== "featured"} value={form.homepageSlot === "featured" ? form.homepageRank || "" : ""} placeholder={form.homepageSlot === "featured" ? "Al final" : "—"} onChange={(event) => update({ homepageRank: event.target.value ? Number(event.target.value) : undefined })} /></label>
        </div>
        <ImageField label="Imagen principal" value={form.heroUrl} onChange={(heroUrl) => update({ heroUrl })} />
        <label>Pie de imagen<input maxLength={ARTICLE_LIMITS.caption} value={form.heroCaption || ""} onChange={(event) => update({ heroCaption: event.target.value || null })} /></label>
        <label>Etiquetas <span className="admin-field-hint">separadas por comas</span><input value={tagText} onChange={(event) => {
          // El texto se conserva tal cual: normalizarlo en cada tecla impedía escribir comas y espacios.
          setTagText(event.target.value);
          update({ tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, ARTICLE_LIMITS.tags) });
        }} /></label>
        <label>Minutos de lectura<input type="number" required min={ARTICLE_LIMITS.readingMin} max={ARTICLE_LIMITS.readingMax} value={form.readingMinutes || ""} onChange={(event) => update({ readingMinutes: Number(event.target.value) })} /></label>
        {words > 0 && suggestedMinutes !== form.readingMinutes && <button type="button" className="admin-secondary-button" onClick={() => update({ readingMinutes: suggestedMinutes })}>Usar {suggestedMinutes} min, según el texto</button>}
        <label>Dirección del artículo <span className="admin-field-hint">/articulos/…</span><input required maxLength={ARTICLE_LIMITS.slug} value={form.slug} onChange={(event) => update({ slug: slugify(event.target.value) })} /></label>
        {source?.status === "published" && form.slug !== source.slug && <p className="admin-updated">Al cambiar la dirección dejan de funcionar los enlaces ya compartidos.</p>}
      </div>

      <div className="admin-editor-actions">
        {error ? <p className="admin-editor-state admin-editor-error" role="alert">{error}{stale && source && <>
          {" "}<button type="button" className="admin-secondary-button" onClick={() => void save({ close: false, force: true })}>Guardar mi versión</button>
          {" "}<button type="button" className="admin-secondary-button" onClick={() => onReload(source.slug)}>Abrir la versión nueva</button>
        </>}</p> : <p className="admin-editor-state">{saving ? "Guardando…" : dirty ? "Cambios sin guardar" : source ? "Todo guardado" : ""}</p>}
        <button type="submit" className="admin-secondary-button" value="stay" disabled={saving} title="Ctrl + S">Guardar</button>
        <button type="submit" className="admin-submit" value="close" disabled={saving}>Guardar y cerrar</button>
      </div>
    </form>
  </section>;
}
