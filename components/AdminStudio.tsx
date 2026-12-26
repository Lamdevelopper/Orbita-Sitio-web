"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AdminNewsletter } from "./AdminNewsletter";
import { ArticleCatalog } from "./admin/ArticleCatalog";
import { ArticleEditor } from "./admin/ArticleEditor";
import { AuthorManager, type AuthorForm } from "./admin/AuthorManager";
import { applyPlacements, mergeSaved, predictUpdate } from "./admin/catalog-state";
import { CmsHealth } from "./admin/CmsHealth";
import { EditionManager, type EditionForm } from "./admin/EditionManager";
import { HomepageBoard } from "./admin/HomepageBoard";
import { ImageHealth } from "./admin/ImageHealth";
import { cmsRequest, errorMessage } from "./admin/request";
import { SiteSettingsForm } from "./admin/SiteSettingsForm";
import { Toast, type Notice } from "./admin/Toast";
import type { Article, ArticleForm, ArticleSummary, ArticleUpdates, Author, Edition, PlacementResult } from "./admin/types";
import { ARTICLE_DEFAULTS, editorialSlug, PAGINATION_LIMITS } from "../lib/editorial-contract";
import { WRITER_GUIDE_PATH } from "../lib/site-config";
import { countTopics } from "../lib/topics";

const TABS = [
  ["articles", "Artículos"], ["authors", "Autores"], ["editions", "Ediciones"], ["newsletter", "Newsletter"], ["site", "Sitio"],
] as const;
type Tab = typeof TABS[number][0];
const isTab = (value: string | null): value is Tab => TABS.some(([tab]) => tab === value);

const slugify = (value: string) => editorialSlug(value, "");

/** Factories deliberately leave editorial relationships empty until an editor chooses them. */
const createBlankArticle = (): ArticleForm => ({ title: "", slug: "", dek: "", body: "", category: "", authorId: null, editionId: null, status: ARTICLE_DEFAULTS.status, homepageSlot: ARTICLE_DEFAULTS.homepageSlot, homepageRank: undefined, heroUrl: null, heroCaption: null, readingMinutes: ARTICLE_DEFAULTS.readingMinutes, tags: [], images: [], seoTitle: null, seoDescription: null, sourceLabel: null, publishedAt: null });
const createBlankAuthor = (): AuthorForm => ({ name: "", slug: "", bio: "", area: "", avatarUrl: null });
const createBlankEdition = (editions: Edition[]): EditionForm => ({ number: Math.max(0, ...editions.map((item) => item.number)) + 1, slug: "", title: "", summary: "", coverUrl: null, coverAlt: null, externalUrl: null, pdfUrl: null, color: null, isCurrent: false, publishedAt: null });

/** El catálogo no necesita el texto de cada artículo: se pide al abrir el editor. */
function toSummary({ body, images, ...summary }: Article): ArticleSummary {
  void body; void images;
  return summary;
}

async function fetchAllArticles() {
  const output: ArticleSummary[] = [];
  let hasMore = true;
  while (hasMore) {
    const data = await cmsRequest<{ articles?: ArticleSummary[]; pagination?: { hasMore?: boolean } }>(
      `/api/articles?scope=all&view=list&limit=${PAGINATION_LIMITS.editorMax}&offset=${output.length}`,
    );
    const page = data.articles ?? [];
    output.push(...page);
    hasMore = Boolean(data.pagination?.hasMore && page.length);
  }
  return output;
}

type EditorSession = { key: number; loading: true; title: string } | { key: number; loading: false; initial: ArticleForm; source: Article | null };

/** Refleja pestaña y artículo abierto en la URL para recargar o compartir sin perder el lugar. */
function syncUrl(tab: Tab, articleSlug: string | null) {
  const params = new URLSearchParams();
  if (tab !== "articles") params.set("tab", tab);
  if (articleSlug) params.set("articulo", articleSlug);
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
}

export function AdminStudio({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>("articles");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [editor, setEditor] = useState<EditorSession | null>(null);
  const [author, setAuthor] = useState<AuthorForm>(createBlankAuthor);
  // null hasta que alguien escribe: así el número sugerido sigue al catálogo recién cargado.
  const [editionDraft, setEditionDraft] = useState<EditionForm | null>(null);
  const [editingAuthor, setEditingAuthor] = useState<number | null>(null);
  const [editingEdition, setEditingEdition] = useState<number | null>(null);
  const [articleAuthorFilter, setArticleAuthorFilter] = useState<number | null>(null);
  const [displacedSlugs, setDisplacedSlugs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const articleMutationQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingMutations = useRef(0);
  const noticeId = useRef(0);
  const editorKey = useRef(0);
  const tabsNav = useRef<HTMLElement>(null);
  // En pantallas angostas las pestañas se deslizan: la activa siempre queda a la vista.
  useEffect(() => {
    const nav = tabsNav.current;
    const active = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && active) nav.scrollLeft = active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [tab]);
  const latestArticles = useRef(articles);
  useEffect(() => { latestArticles.current = articles; }, [articles]);
  const catalogScroll = useRef(0);

  // ReactNode so a save confirmation can carry a link to the public page.
  const notify = useCallback((kind: Notice["kind"], content: ReactNode, action?: Notice["action"]) => setNotice({ id: ++noticeId.current, kind, content, action }), []);
  const closeNotice = useCallback(() => setNotice(null), []);

  const load = useCallback(async () => {
    try {
      const [articleRows, authorData, editionData] = await Promise.all([
        fetchAllArticles(),
        cmsRequest<{ authors?: Author[] }>("/api/authors?scope=all"),
        cmsRequest<{ editions?: Edition[] }>("/api/editions?scope=all"),
      ]);
      setArticles(articleRows);
      setAuthors(authorData.authors ?? []);
      setEditions(editionData.editions ?? []);
      setLoadState("ready");
    } catch (error) {
      setLoadState((state) => state === "ready" ? state : "error");
      notify("error", errorMessage(error));
    }
  }, [notify]);

  const openEditor = useCallback(async (item?: { slug: string; title: string }) => {
    const key = ++editorKey.current;
    catalogScroll.current = window.scrollY;
    setTab("articles");
    window.scrollTo({ top: 0 });
    if (!item) {
      setEditor({ key, loading: false, initial: createBlankArticle(), source: null });
      return;
    }
    setEditor({ key, loading: true, title: item.title });
    syncUrl("articles", item.slug);
    try {
      const { article } = await cmsRequest<{ article: Article }>(`/api/articles/${encodeURIComponent(item.slug)}?scope=all`);
      if (editorKey.current === key) setEditor({ key, loading: false, initial: article, source: article });
    } catch (error) {
      if (editorKey.current !== key) return;
      setEditor(null);
      syncUrl("articles", null);
      notify("error", errorMessage(error));
    }
  }, [notify]);

  useEffect(() => {
    // La URL solo se conoce en el navegador; leerla tras montar evita desajustes de hidratación.
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("tab");
      const slug = params.get("articulo");
      if (isTab(requested)) setTab(requested);
      if (slug) void openEditor({ slug, title: slug });
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, openEditor]);

  const closeEditor = useCallback(() => {
    editorKey.current++;
    setEditor(null);
    syncUrl("articles", null);
    // El catálogo siguió montado: volver al mismo punto conserva filtros y lugar.
    window.requestAnimationFrame(() => window.scrollTo({ top: catalogScroll.current }));
  }, []);

  function changeTab(next: Tab) {
    setTab(next);
    syncUrl(next, next === "articles" && editor && !editor.loading ? editor.source?.slug ?? null : null);
  }

  async function saveArticle(form: ArticleForm, { force }: { force: boolean }) {
    const source = editor && !editor.loading ? editor.source : null;
    const result = await cmsRequest<PlacementResult>(
      source ? `/api/articles/${encodeURIComponent(source.slug)}` : "/api/articles",
      source ? "PATCH" : "POST",
      source && !force ? { ...form, baseUpdatedAt: source.updatedAt } : form,
    );
    const saved = result.article;
    setArticles((rows) => mergeSaved(rows, toSummary(saved), result.placements));
    setEditor((current) => current && !current.loading ? { ...current, source: saved } : current);
    syncUrl("articles", saved.slug);
    setDisplacedSlugs(result.displacedHeroSlugs);
    notify("success", <>
      {result.displacedHeroCount ? "Artículo guardado. La portada anterior pasó a Últimas historias." : "Artículo guardado."}
      {saved.status === "published" && <> <a href={`/articulos/${saved.slug}`} target="_blank" rel="noreferrer">Ver en el sitio</a></>}
    </>);
    return saved;
  }

  /**
   * Acciones rápidas (ubicación, orden, publicar, archivar). La pantalla cambia
   * al instante y las peticiones viajan en fila: el servidor serializa la
   * portada y dos cambios seguidos no deben llegar en desorden. Ninguna pide
   * confirmación si se puede revertir: el aviso ofrece «Deshacer».
   */
  const updateArticle = useCallback(function update(item: ArticleSummary, updates: ArticleUpdates, undoing = false) {
    setDisplacedSlugs([]);
    setArticles((rows) => predictUpdate(rows, item.id, updates));
    pendingMutations.current++;
    const run = async () => {
      try {
        const result = await cmsRequest<PlacementResult>(`/api/articles/${encodeURIComponent(item.slug)}`, "PATCH", updates);
        pendingMutations.current--;
        const { homepageSlot, homepageRank, ...saved } = toSummary(result.article);
        setArticles((rows) => {
          const merged = rows.map((row) => row.id === saved.id ? { ...row, ...saved } : row);
          // Con más acciones en fila, la ubicación en pantalla ya va adelante de esta respuesta.
          return pendingMutations.current ? merged : applyPlacements(merged, [...result.placements, { id: saved.id, homepageSlot, homepageRank }]);
        });
        if (undoing) {
          notify("success", "Cambio deshecho.");
          return;
        }
        const previousHero = latestArticles.current.find((row) => row.slug === result.displacedHeroSlugs[0]);
        const undo = {
          label: "Deshacer",
          run: () => {
            // Primero vuelve la portada anterior; eso libera el lugar de esta historia.
            if (previousHero) update(previousHero, { homepageSlot: "hero" }, true);
            update(item, {
              homepageSlot: item.homepageSlot, homepageRank: item.homepageRank,
              ...(updates.status ? { status: item.status, publishedAt: item.publishedAt } : {}),
            }, true);
          },
        };
        if (previousHero) setDisplacedSlugs(result.displacedHeroSlugs);
        notify("success",
          previousHero ? "Portada actualizada. La anterior pasó a Últimas historias."
            : updates.status === "published" ? "Artículo publicado."
              : updates.status === "archived" ? `«${item.title}» se archivó.`
                : updates.status ? "Artículo restaurado como borrador." : "Inicio actualizado.",
          undo);
      } catch (error) {
        pendingMutations.current--;
        notify("error", <>No se guardó el cambio en «{item.title}». {errorMessage(error)}</>);
        // Lo anticipado ya no vale: se vuelve a lo que hay en la base.
        await load();
      }
    };
    articleMutationQueue.current = articleMutationQueue.current.then(run, run);
  }, [load, notify]);

  /** Envuelve los guardados con formulario: bloquea el botón y muestra cualquier error. */
  async function submitForm(event: FormEvent, task: () => Promise<void>) {
    event.preventDefault();
    setBusy(true);
    try { await task(); } catch (error) { notify("error", errorMessage(error)); } finally { setBusy(false); }
  }

  const resetAuthor = () => { setEditingAuthor(null); setAuthor(createBlankAuthor()); };
  const saveAuthor = (event: FormEvent) => submitForm(event, async () => {
    const { author: saved } = await cmsRequest<{ author: Author }>(editingAuthor ? `/api/authors/${editingAuthor}` : "/api/authors", editingAuthor ? "PATCH" : "POST", { ...author, slug: author.slug || slugify(author.name) });
    setAuthors((rows) => [...rows.filter((row) => row.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, "es")));
    resetAuthor();
    notify("success", "Autor guardado.");
  });
  async function removeAuthor(item: Author) {
    if (!window.confirm(`¿Quitar a ${item.name}?`)) return;
    try {
      await cmsRequest(`/api/authors/${item.id}`, "DELETE");
      setAuthors((rows) => rows.filter((row) => row.id !== item.id));
      if (editingAuthor === item.id) resetAuthor();
      notify("success", "Autor eliminado.");
    } catch (error) { notify("error", errorMessage(error)); }
  }

  const edition = editionDraft ?? createBlankEdition(editions);
  const resetEdition = () => { setEditingEdition(null); setEditionDraft(null); };
  const saveEdition = (event: FormEvent) => submitForm(event, async () => {
    const { edition: saved } = await cmsRequest<{ edition: Edition }>("/api/editions", editingEdition ? "PATCH" : "POST", { ...edition, id: editingEdition || undefined, slug: edition.slug || slugify(edition.title) });
    setEditions((rows) => [...rows.filter((row) => row.id !== saved.id).map((row) => saved.isCurrent && row.isCurrent ? { ...row, isCurrent: false } : row), saved].sort((a, b) => b.number - a.number));
    resetEdition();
    notify("success", <>Edición guardada. <a href={`/ediciones/${saved.slug}`} target="_blank" rel="noreferrer">Ver en el sitio</a></>);
  });

  const viewAuthorArticles = (item: Author) => { setArticleAuthorFilter(item.id); changeTab("articles"); };
  const editAuthor = (item: Author) => { setEditingAuthor(item.id); setAuthor({ name: item.name, slug: item.slug, bio: item.bio, area: item.area, avatarUrl: item.avatarUrl }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const editEdition = (item: Edition) => { setEditingEdition(item.id); setEditionDraft({ ...item, publishedAt: item.publishedAt ? item.publishedAt.slice(0, 10) : null }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const categories = useMemo(() => countTopics(articles).map(({ label }) => label), [articles]);
  const editArticle = useCallback((item: ArticleSummary) => { void openEditor(item); }, [openEditor]);
  const createArticle = useCallback(() => { void openEditor(); }, [openEditor]);
  const loading = loadState === "loading";

  return <div className="admin-studio">
    <header>
      <div><h1>Mesa editorial</h1><p>Sesión de {email}</p></div>
      <div className="admin-header-actions"><a href="/admin/post">Importación automática</a><a href={WRITER_GUIDE_PATH} target="_blank" rel="noreferrer">Guía para escritores</a><a href="/admin/analytics">Audiencia</a></div>
    </header>
    <nav ref={tabsNav} className="admin-tabs" aria-label="Secciones del CMS">{TABS.map(([value, label]) => <button type="button" key={value} className={tab === value ? "active" : ""} onClick={() => changeTab(value)} aria-current={tab === value ? "page" : undefined}>{label}</button>)}</nav>
    <CmsHealth onMigrated={load} />
    {tab === "articles" && !editor && <ImageHealth onRepaired={load} />}
    {loadState === "error" && <p className="admin-message" role="alert">No se pudo cargar el CMS. <button type="button" className="admin-secondary-button" onClick={() => { setLoadState("loading"); void load(); }}>Reintentar</button></p>}

    {/* La pestaña queda montada para no perder un artículo a medio escribir ni los filtros. */}
    <div hidden={tab !== "articles"}>
      {editor && <div className="admin-workspace">
        {editor.loading ? <section className="admin-list admin-table-panel" role="status"><h2>{editor.title}</h2><p>Abriendo el artículo…</p></section>
          : <ArticleEditor key={editor.key} initial={editor.initial} source={editor.source} authors={authors} editions={editions} categories={categories} onSave={saveArticle} onReload={(slug) => void openEditor({ slug, title: slug })} onClose={closeEditor} />}
      </div>}
      <div className="admin-workspace" hidden={editor !== null}>
        <HomepageBoard articles={articles} onUpdate={updateArticle} onEdit={editArticle} />
        <ArticleCatalog articles={articles} authors={authors} editions={editions} displacedSlugs={displacedSlugs} loading={loading} authorFilter={articleAuthorFilter} onAuthorFilterChange={setArticleAuthorFilter} onEdit={editArticle} onCreate={createArticle} onUpdate={updateArticle} />
      </div>
    </div>
    {tab === "authors" && <AuthorManager authors={authors} articles={articles} author={author} editingAuthor={editingAuthor} busy={busy} onChange={setAuthor} onSubmit={saveAuthor} onCancel={resetAuthor} onEdit={editAuthor} onRemove={removeAuthor} onViewArticles={viewAuthorArticles} slugify={slugify} />}
    {tab === "editions" && <EditionManager editions={editions} edition={edition} editingEdition={editingEdition} busy={busy} onChange={setEditionDraft} onSubmit={saveEdition} onCancel={resetEdition} onEdit={editEdition} slugify={slugify} />}
    {tab === "newsletter" && <AdminNewsletter />}
    {tab === "site" && <SiteSettingsForm onSaved={() => notify("success", <>Sitio actualizado. <a href="/" target="_blank" rel="noreferrer">Ver el inicio</a></>)} onError={(message) => notify("error", message)} />}
    <Toast notice={notice} onClose={closeNotice} />
  </div>;
}
