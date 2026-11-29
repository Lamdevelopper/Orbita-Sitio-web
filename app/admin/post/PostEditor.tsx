"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ARTICLE_DEFAULTS, ARTICLE_LIMITS, ARTICLE_STATUS_LABELS, HOMEPAGE_SLOT_LABELS,
  EDITORIAL_MEDIA_EXTENSIONS, EDITORIAL_MEDIA_MAX_BYTES, editorialSlug, editorialTextKey,
  creatableArticleStatuses, homepageSlots, isCreatableArticleStatus, isHomepageSlot,
  type CreatableArticleStatus, type HomepageSlot,
} from "../../../lib/editorial-contract";
import { articleSections, parseSubmission, type ParsedSubmission } from "../../../lib/submission";
import { ArticlePreview } from "../../../components/ArticleText";
import { localDateTimeValue } from "../../../components/admin/types";

type Author = { id: number; name: string };
type Edition = { id: number; number: number; title: string; slug: string };
type SelectedImage = { file: File; preview: string };
const acceptImages = Object.keys(EDITORIAL_MEDIA_EXTENSIONS).join(",");

async function readResponse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "No se pudo completar la operación.");
  return data;
}

function matchingEdition(label: string | undefined, editions: Edition[]) {
  if (!label) return;
  const key = editorialTextKey(label);
  // Historical submissions also use labels such as "No. 2 · Agosto 2025".
  const number = key.match(/^(?:no\.?\s*)?(\d+)(?:\s*·|$)/)?.[1];
  return editions.find((edition) =>
    editorialTextKey(edition.slug) === key || editorialTextKey(edition.title) === key || edition.number === Number(number),
  );
}

function filenameKey(filename: string) {
  return (filename.split(/[/\\]/).at(-1) ?? "").trim().normalize("NFC").toLowerCase();
}

export function PostEditor({ email }: { email: string }) {
  const [text, setText] = useState("");
  const [filename, setFilename] = useState("");
  const [previewedText, setPreviewedText] = useState("");
  const [submission, setSubmission] = useState<ParsedSubmission | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [authorId, setAuthorId] = useState<string>();
  const [authors, setAuthors] = useState<Author[]>([]);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">("loading");
  const [editionChoice, setEditionChoice] = useState<string>();
  const [imageFiles, setImageFiles] = useState(new Map<string, SelectedImage>());
  const [captions, setCaptions] = useState(new Map<string, string>());
  const [hero, setHero] = useState<SelectedImage>();
  const [heroCaption, setHeroCaption] = useState("");
  const [readingMinutes, setReadingMinutes] = useState<string>(String(ARTICLE_DEFAULTS.readingMinutes));
  const [homepageSlot, setHomepageSlot] = useState<HomepageSlot>(ARTICLE_DEFAULTS.homepageSlot);
  const [homepageRank, setHomepageRank] = useState("");
  const [status, setStatus] = useState<CreatableArticleStatus>(ARTICLE_DEFAULTS.status);
  // ISO instant chosen for a scheduled article; the server rejects scheduled saves without it.
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [savedSlug, setSavedSlug] = useState("");
  const [savedStatus, setSavedStatus] = useState<CreatableArticleStatus>(ARTICLE_DEFAULTS.status);
  const [busy, setBusy] = useState(false);
  const previewUrls = useRef(new Set<string>());
  const uploaded = useRef(new WeakMap<File, string>());
  const fileRead = useRef(0);

  useEffect(() => {
    if (catalogState !== "loading") return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      fetch("/api/authors?scope=all", options).then(readResponse),
      fetch("/api/editions?scope=all", options).then(readResponse),
    ]).then(([authorData, editionData]) => {
      if (controller.signal.aborted) return;
      setAuthors(authorData.authors ?? []);
      setEditions(editionData.editions ?? []);
      setCatalogState("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setCatalogState("error");
    });
    return () => controller.abort();
  }, [catalogState]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function release(image: SelectedImage | undefined) {
    if (!image) return;
    URL.revokeObjectURL(image.preview);
    previewUrls.current.delete(image.preview);
  }

  function selectImage(file: File) {
    if (!Object.hasOwn(EDITORIAL_MEDIA_EXTENSIONS, file.type) || file.size > EDITORIAL_MEDIA_MAX_BYTES) {
      setError(`${file.name}: usa JPG, PNG, WebP o GIF de hasta ${EDITORIAL_MEDIA_MAX_BYTES / 1024 ** 2} MB.`);
      return;
    }
    const preview = URL.createObjectURL(file);
    previewUrls.current.add(preview);
    return { file, preview };
  }

  async function loadText(file: File | undefined) {
    if (!file) return;
    setError("");
    const request = ++fileRead.current;
    try {
      const source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (request !== fileRead.current) return;
      setText(source);
      setFilename(file.name);
      preview(source);
    } catch {
      if (request === fileRead.current) setError(`No se pudo leer ${file.name}. Guarda la plantilla como texto UTF-8.`);
    }
  }

  function preview(source: string) {
    setError("");
    setSavedSlug("");
    try {
      const next = parseSubmission(source);
      const kept = new Map<string, SelectedImage>();
      const keptCaptions = new Map<string, string>();
      for (const img of next.images) {
        const previous = submission?.images.find((item) => item.ref === img.ref && item.fileName === img.fileName);
        if (!previous) continue;
        const selected = imageFiles.get(img.ref);
        if (selected) kept.set(img.ref, selected);
        const caption = captions.get(img.ref);
        if (caption !== undefined && previous.caption === img.caption) keptCaptions.set(img.ref, caption);
      }
      for (const [ref, image] of imageFiles) if (!kept.has(ref)) release(image);
      setImageFiles(kept);
      setCaptions(keptCaptions);
      if (next.author !== submission?.author) setAuthorId(undefined);
      if (next.edition !== submission?.edition) setEditionChoice(undefined);
      if (next.title !== submission?.title) {
        setTitle(next.title);
        setSlug("");
      }
      if (next.readingMinutes !== submission?.readingMinutes) {
        setReadingMinutes(String(next.readingMinutes ?? ARTICLE_DEFAULTS.readingMinutes));
      }
      setSubmission(next);
      setPreviewedText(source);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo leer la plantilla.");
    }
  }

  function attachImages(files: FileList | null) {
    if (!submission || !files?.length) return;
    setError("");
    const next = new Map(imageFiles);
    const unmatched: string[] = [];
    for (const file of Array.from(files)) {
      const refs = submission.images.filter((image) => filenameKey(image.fileName) === filenameKey(file.name));
      if (!refs.length) {
        unmatched.push(file.name);
        continue;
      }
      for (const { ref } of refs) {
        const image = selectImage(file);
        if (!image) continue;
        release(next.get(ref));
        next.set(ref, image);
      }
    }
    setImageFiles(next);
    if (unmatched.length) setError(`Estos archivos no coinciden con RUTA: ${unmatched.join(", ")}.`);
  }

  async function mediaUrl(image: SelectedImage) {
    // Keep successful uploads across article-save retries.
    const cached = uploaded.current.get(image.file);
    if (cached) return cached;
    setProgress(`Subiendo ${image.file.name}…`);
    const form = new FormData();
    form.append("file", image.file);
    try {
      const data = await fetch("/api/media", { method: "POST", body: form }).then(readResponse);
      if (typeof data.url !== "string" || !data.url) throw new Error("No se recibió la URL de la imagen.");
      uploaded.current.set(image.file, data.url);
      return data.url;
    } catch (problem) {
      throw new Error(`${image.file.name} · ${problem instanceof Error ? problem.message : "La carga falló."}`);
    }
  }

  const matchedAuthors = submission
    ? authors.filter((author) => editorialTextKey(author.name) === editorialTextKey(submission.author))
    : [];
  const selectedAuthorId = authorId ?? (matchedAuthors.length === 1 ? String(matchedAuthors[0].id) : "");
  const editionId = editionChoice ?? String(matchingEdition(submission?.edition, editions)?.id ?? "");
  const finalSlug = slug || editorialSlug(title, "");
  const stale = Boolean(submission && previewedText !== text);
  const missing = submission?.images.filter(({ ref }) => !imageFiles.has(ref)) ?? [];

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || !submission || stale || !selectedAuthorId || missing.length) return;
    setBusy(true);
    setError("");
    try {
      const heroUrl = hero ? await mediaUrl(hero) : undefined;
      const images = [];
      for (const image of submission.images) {
        const file = imageFiles.get(image.ref);
        if (!file) throw new Error(`Falta adjuntar ${image.fileName}.`);
        images.push({ ref: image.ref, url: await mediaUrl(file), caption: captions.get(image.ref) ?? image.caption });
      }
      setProgress("Guardando el artículo…");
      const data = await fetch("/api/submissions/save", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title, slug: finalSlug, authorId: Number(selectedAuthorId), category: submission.category,
          dek: submission.dek, body: submission.body, readingMinutes: Number(readingMinutes),
          editionId: editionId || undefined, homepageSlot, homepageRank: homepageRank || undefined, status,
          publishedAt: status === "scheduled" ? scheduledAt : undefined,
          heroUrl, heroCaption, images,
        }),
      }).then(readResponse);
      setSavedSlug(data.article?.slug ?? finalSlug);
      setSavedStatus(status);
      if (data.displacedHeroCount > 0) setProgress("La portada anterior se movió al feed.");
      release(hero);
      imageFiles.forEach(release);
      setSubmission(null);
      setText("");
      setFilename("");
      setHero(undefined);
      setHeroCaption("");
      setImageFiles(new Map());
      setCaptions(new Map());
      setAuthorId(undefined);
      setEditionChoice(undefined);
      setReadingMinutes(String(ARTICLE_DEFAULTS.readingMinutes));
      setHomepageSlot(ARTICLE_DEFAULTS.homepageSlot);
      setHomepageRank("");
      setStatus(ARTICLE_DEFAULTS.status);
      setScheduledAt(null);
      if (!data.displacedHeroCount) setProgress("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No se pudo guardar el artículo.");
      setProgress("");
    } finally {
      setBusy(false);
    }
  }

  const sections = submission ? articleSections(submission.body, new Map(submission.images.map((image) => [
    image.ref, { url: imageFiles.get(image.ref)?.preview ?? "", caption: captions.get(image.ref) ?? image.caption },
  ]))) : [];

  return <div className="admin-studio">
    <header>
      <div><span className="eyebrow light">ÓRBITA · MESA EDITORIAL</span><h1>Importar artículo</h1><p>Sesión privada: {email}</p></div>
      <Link href="/admin">Volver al CMS</Link>
    </header>
    {savedSlug && <p className="admin-message" role="status">
      {savedStatus === "published" ? <>Artículo publicado. <Link href={`/articulos/${savedSlug}`}>Ver artículo</Link></>
        : <>Artículo guardado como {ARTICLE_STATUS_LABELS[savedStatus].toLowerCase()}. <Link href="/admin">Abrir el CMS</Link></>}
    </p>}
    {progress && <p className="admin-message" role="status">{progress}</p>}
    {error && <p className="admin-message" role="alert">{error}</p>}
    <section className="admin-layout" style={{ alignItems: "start" }}>
      <form className="admin-form" onSubmit={(event) => { event.preventDefault(); preview(text); }}>
        <label>Pega la plantilla<textarea className="article-editor" value={text} required disabled={busy}
          onChange={(event) => { fileRead.current++; setText(event.target.value); }} /></label>
        <label>O carga un archivo .txt o .md
          <input type="file" accept=".txt,.md" disabled={busy} onChange={(event) => {
            void loadText(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }} />
        </label>
        {filename && <small>{filename}</small>}
        <a href="/docs/Guia_entrega_articulos_Orbita.pdf">Consultar la guía de entrega</a>
        <button type="submit" disabled={busy}>Previsualizar</button>
      </form>

      {submission && <form className="admin-list post-meta-fields" onSubmit={save}>
        <h2>Revisar artículo</h2>
        {stale && <p role="status">El texto cambió. Actualiza la vista previa para guardar.</p>}
        {submission.warnings.length > 0 && <ul className="post-warnings" role="status">
          {submission.warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>}
        <fieldset className="post-import-fields" disabled={busy}>
          <label>Título<input required maxLength={ARTICLE_LIMITS.title} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <label>Slug de la URL<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={ARTICLE_LIMITS.slug} value={finalSlug}
            onChange={(event) => setSlug(event.target.value)} /></label>
          <label>Autor registrado<select required value={selectedAuthorId} onChange={(event) => setAuthorId(event.target.value)}>
            <option value="">Selecciona un autor</option>
            {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
          </select></label>
          <p>Firma en la plantilla: {submission.author}. {!selectedAuthorId && catalogState === "ready" && <>Elige su perfil o regístralo en Autores del CMS.</>}</p>
          {catalogState === "loading" && <p role="status">Cargando autores y ediciones…</p>}
          {catalogState === "error" && <p role="alert">No se pudo cargar el catálogo. <button type="button" onClick={() => setCatalogState("loading")}>Reintentar</button></p>}
          <label>Edición<select value={editionId} onChange={(event) => setEditionChoice(event.target.value)}>
            <option value="">Sin edición</option>
            {editions.map((edition) => <option key={edition.id} value={edition.id}>No. {edition.number} · {edition.title}</option>)}
          </select></label>
          {submission.edition && !editionId && <p>Edición en la plantilla: {submission.edition}.</p>}
          <label>Minutos de lectura<input type="number" required min={ARTICLE_LIMITS.readingMin} max={ARTICLE_LIMITS.readingMax}
            value={readingMinutes} onChange={(event) => setReadingMinutes(event.target.value)} /></label>
          <div className="admin-pair">
            <label>Ubicación<select value={homepageSlot} onChange={(event) => { if (isHomepageSlot(event.target.value)) setHomepageSlot(event.target.value); }}>
              {homepageSlots.map((slot) => <option key={slot} value={slot}>{HOMEPAGE_SLOT_LABELS[slot]}</option>)}
            </select></label>
            <label>Prioridad<input type="number" min={1} placeholder="Al final" disabled={homepageSlot === "hero" || homepageSlot === "hidden"}
              value={homepageRank} onChange={(event) => setHomepageRank(event.target.value)} /></label>
          </div>
          <label>Estado<select value={status} onChange={(event) => { if (isCreatableArticleStatus(event.target.value)) setStatus(event.target.value); }}>
            {creatableArticleStatuses.map((item) => <option key={item} value={item}>{ARTICLE_STATUS_LABELS[item]}</option>)}
          </select></label>
          {status === "scheduled" && <label>Publicar el<input type="datetime-local" required value={localDateTimeValue(scheduledAt)}
            onChange={(event) => setScheduledAt(event.target.value ? new Date(event.target.value).toISOString() : null)} /></label>}
          <label>Imagen de portada (opcional)<input type="file" accept={acceptImages} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            setError("");
            const image = file && selectImage(file);
            if (image) { release(hero); setHero(image); }
          }} /></label>
          {hero && <img src={hero.preview} alt="Vista previa de la portada" className="post-image-thumb" />}
          <label>Pie de foto de portada<input maxLength={ARTICLE_LIMITS.caption} value={heroCaption} onChange={(event) => setHeroCaption(event.target.value)} /></label>
          {submission.images.length > 0 && <div className="post-images-section">
            <h3>Imágenes interiores</h3>
            <label>Adjuntar archivos por nombre<input type="file" multiple accept={acceptImages} onChange={(event) => {
              attachImages(event.currentTarget.files);
              event.currentTarget.value = "";
            }} /></label>
            <p role="status">{missing.length ? `Faltan ${missing.length} de ${submission.images.length} imágenes.` : "Todas las imágenes están adjuntas."}</p>
            {submission.images.map((image) => <div key={image.ref} className="post-image-entry">
              <label>{image.fileName} · {imageFiles.has(image.ref) ? imageFiles.get(image.ref)?.file.name : "Pendiente"}
                <input type="file" accept={acceptImages} onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  setError("");
                  const selected = file && selectImage(file);
                  if (selected) {
                    release(imageFiles.get(image.ref));
                    setImageFiles(new Map(imageFiles).set(image.ref, selected));
                  }
                }} />
              </label>
              <label>Pie de foto<input maxLength={ARTICLE_LIMITS.caption} value={captions.get(image.ref) ?? image.caption}
                onChange={(event) => setCaptions(new Map(captions).set(image.ref, event.target.value))} /></label>
            </div>)}
          </div>}
          <details open>
            <summary>Vista previa de lectura</summary>
            <div className="post-preview-body">
              <h3>{title}</h3>
              <p>{authors.find((author) => String(author.id) === selectedAuthorId)?.name || submission.author} · {submission.category}</p>
              {submission.dek && <p>{submission.dek}</p>}
              <ArticlePreview sections={sections} />
            </div>
          </details>
          <button className="admin-form-button" type="submit" disabled={busy || stale || catalogState !== "ready" || !selectedAuthorId || missing.length > 0}>
            {busy ? "Guardando…" : status === "published" ? "Publicar artículo" : "Guardar artículo"}
          </button>
        </fieldset>
      </form>}
    </section>
  </div>;
}
