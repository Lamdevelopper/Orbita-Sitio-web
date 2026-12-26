"use client";

import { memo, useDeferredValue, useMemo, useRef, useState } from "react";
import { EDITORIAL_LOCALE, editorialTextKey } from "../../lib/editorial-contract";
import { countTopics } from "../../lib/topics";
import {
  articleStatusLabels,
  homepageSlotLabels,
  type ArticleSummary,
  type ArticleUpdates,
  type Author,
  type Edition,
  type HomepageSlot,
} from "./types";
import { formatDateTime } from "./formatters";

type Props = {
  articles: ArticleSummary[];
  authors: Author[];
  editions: Edition[];
  displacedSlugs: string[];
  loading: boolean;
  authorFilter: number | null;
  onAuthorFilterChange: (id: number | null) => void;
  onEdit: (article: ArticleSummary) => void;
  onCreate: () => void;
  onUpdate: (article: ArticleSummary, updates: ArticleUpdates) => void;
};

const PAGE_SIZE = 50;
const statusOptions = Object.entries(articleStatusLabels) as Array<[string, string]>;
const slotOptions = Object.entries(homepageSlotLabels) as Array<[HomepageSlot, string]>;
const slotOrder = new Map(slotOptions.map(([slot], index) => [slot, index]));

const byTitle = (a: ArticleSummary, b: ArticleSummary) => a.title.localeCompare(b.title, EDITORIAL_LOCALE);
const SORTS = {
  modified: { label: "Modificados hace poco", compare: (a: ArticleSummary, b: ArticleSummary) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id },
  published: { label: "Publicación más reciente", compare: (a: ArticleSummary, b: ArticleSummary) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || b.id - a.id },
  title: { label: "Título, A a Z", compare: byTitle },
  placement: {
    label: "Ubicación en el inicio",
    compare: (a: ArticleSummary, b: ArticleSummary) => (slotOrder.get(a.homepageSlot) ?? 9) - (slotOrder.get(b.homepageSlot) ?? 9) || a.homepageRank - b.homepageRank || byTitle(a, b),
  },
} as const;
type Sort = keyof typeof SORTS;

/** Avoids overlapping placement requests by committing rank only on blur/Enter. */
function RankInput({ article, onCommit }: { article: ArticleSummary; onCommit: (rank: number) => void }) {
  const [value, setValue] = useState(String(article.homepageRank || 1));
  const lastCommitted = useRef(article.homepageRank || 1);

  const commit = () => {
    const next = Math.max(1, Math.floor(Number(value) || 1));
    setValue(String(next));
    if (next !== lastCommitted.current) {
      lastCommitted.current = next;
      onCommit(next);
    }
  };

  return <input
    aria-label={`Posición de ${article.title}`}
    type="number"
    min="1"
    value={value}
    onChange={(event) => setValue(event.target.value)}
    onBlur={commit}
    onKeyDown={(event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      }
    }}
  />;
}

type RowProps = Pick<Props, "onEdit" | "onUpdate"> & { item: ArticleSummary; author: string; edition: string; displaced: boolean };

/** Memorizada: una acción rápida solo vuelve a pintar las filas que cambiaron. */
const CatalogRow = memo(function CatalogRow({ item, author, edition, displaced, onEdit, onUpdate }: RowProps) {
  // Publicar sí pregunta: el texto queda a la vista de cualquiera al instante.
  const publish = () => {
    if (window.confirm(`¿Publicar ahora «${item.title}»?`)) onUpdate(item, { status: "published" });
  };
  return <tr className={displaced ? "admin-displaced" : undefined}>
    <td><button type="button" className="admin-title-button" onClick={() => onEdit(item)}>{item.title}</button><small>{item.category}</small></td>
    <td>{author}</td>
    <td>{edition}</td>
    <td><span className={`admin-pill admin-pill-${item.status}`}>{articleStatusLabels[item.status]}</span></td>
    <td><select aria-label={`Ubicación de ${item.title}`} value={item.homepageSlot} disabled={item.status === "archived"} onChange={(event) => {
      // Cada slot tiene su propio ranking; una mudanza comienza arriba.
      onUpdate(item, { homepageSlot: event.target.value as HomepageSlot, homepageRank: 1 });
    }}>{slotOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></td>
    {/* Solo los destacados tienen orden visible; "Últimas historias" se ordena por fecha. */}
    <td>{item.homepageSlot === "featured" && <RankInput key={item.homepageRank} article={item} onCommit={(rank) => onUpdate(item, { homepageRank: rank })} />}</td>
    <td>{formatDateTime(item.updatedAt)}</td>
    <td><div className="admin-actions">
      <button type="button" onClick={() => onEdit(item)} aria-label={`Editar ${item.title}`}>Editar</button>
      {(item.status === "draft" || item.status === "review") && <button type="button" onClick={publish} aria-label={`Publicar ${item.title}`}>Publicar</button>}
      {item.status === "archived"
        ? <button type="button" onClick={() => onUpdate(item, { status: "draft" })} aria-label={`Restaurar ${item.title}`}>Restaurar</button>
        : <button type="button" className="admin-danger-button" onClick={() => onUpdate(item, { status: "archived" })} aria-label={`Archivar ${item.title}`}>Archivar</button>}
    </div></td>
  </tr>;
});

/** Catálogo editorial con filtros combinables y agrupación de ediciones tipo carpeta. */
export const ArticleCatalog = memo(function ArticleCatalog({
  articles, authors, editions, displacedSlugs, loading, authorFilter, onAuthorFilterChange, onEdit, onCreate, onUpdate,
}: Props) {
  const [query, setQuery] = useState("");
  const [editionFilter, setEditionFilter] = useState<number | "all" | "none">("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sort, setSort] = useState<Sort>("modified");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [showArchived, setShowArchived] = useState(false);
  // La lista se crea al abrirla y luego se conserva, para que pueda plegarse con su contenido.
  const [archivedSeen, setArchivedSeen] = useState(false);
  const search = editorialTextKey(useDeferredValue(query));

  const authorNames = useMemo(() => new Map(authors.map((item) => [item.id, item.name])), [authors]);
  const editionTitles = useMemo(() => new Map(editions.map((item) => [item.id, item.title])), [editions]);
  const searchText = useMemo(() => new Map(articles.map((item) => [
    item.id, editorialTextKey(`${item.title} ${item.slug} ${item.dek} ${item.category} ${item.tags.join(" ")} ${authorNames.get(item.authorId ?? -1) ?? ""}`),
  ])), [articles, authorNames]);
  const active = useMemo(() => articles.filter((item) => item.status !== "archived"), [articles]);
  const archived = useMemo(() => articles.filter((item) => item.status === "archived"), [articles]);
  const categories = useMemo(() => countTopics(articles).sort((a, b) => a.label.localeCompare(b.label, EDITORIAL_LOCALE)), [articles]);
  const folders = useMemo(() => {
    const counts = new Map<number | null, number>();
    for (const item of active) counts.set(item.editionId, (counts.get(item.editionId) ?? 0) + 1);
    return {
      unassigned: counts.get(null) ?? 0,
      editions: [...editions].sort((a, b) => b.number - a.number).map((edition) => ({ ...edition, count: counts.get(edition.id) ?? 0 })),
    };
  }, [editions, active]);

  // Archivados quedan colapsados, salvo que el editor los filtre expresamente.
  const matching = useMemo(() => (statusFilter === "archived" ? archived : active).filter((item) =>
    (!search || searchText.get(item.id)?.includes(search))
    && (categoryFilter === "all" || editorialTextKey(item.category) === categoryFilter)
    && (editionFilter === "all" || (editionFilter === "none" ? item.editionId === null : item.editionId === editionFilter))
    && (authorFilter === null || item.authorId === authorFilter)
    && (statusFilter === "all" || item.status === statusFilter)
    && (locationFilter === "all" || item.homepageSlot === locationFilter),
  // La portada desplazada sube al principio: es la fila que quizá haya que reordenar.
  ).sort((a, b) => Number(displacedSlugs.includes(b.slug)) - Number(displacedSlugs.includes(a.slug)) || SORTS[sort].compare(a, b)),
  [active, archived, search, searchText, categoryFilter, editionFilter, authorFilter, statusFilter, locationFilter, sort, displacedSlugs]);

  /** Cada filtro nuevo empieza desde el principio de la lista. */
  const filter = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setVisible(PAGE_SIZE); };
  const filterEdition = filter(setEditionFilter);
  const clearFilters = () => {
    setQuery("");
    setCategoryFilter("all");
    setEditionFilter("all");
    onAuthorFilterChange(null);
    setStatusFilter("all");
    setLocationFilter("all");
    setVisible(PAGE_SIZE);
  };
  const activeFilters = Boolean(query || categoryFilter !== "all" || editionFilter !== "all" || authorFilter !== null || statusFilter !== "all" || locationFilter !== "all");

  return <section className="admin-list admin-table-panel" aria-labelledby="article-catalog-title">
    <div className="admin-panel-title">
      <h2 id="article-catalog-title">Todos los artículos</h2>
      <div className="admin-header-buttons"><a className="admin-primary-link" href="/admin/post">Subir artículo</a><button type="button" className="admin-secondary-button" onClick={onCreate}>Redactar a mano</button></div>
    </div>

    <div className="admin-catalog-filters" role="search" aria-label="Filtrar artículos">
      <label>Buscar<input type="search" value={query} onChange={(event) => filter(setQuery)(event.target.value)} placeholder="Título, autor, categoría o etiqueta" /></label>
      <label>Categoría<select value={categoryFilter} onChange={(event) => filter(setCategoryFilter)(event.target.value)}><option value="all">Todas las categorías</option>{categories.map(({ key, label, count }) => <option value={key} key={key}>{label} ({count})</option>)}</select></label>
      <label>Autor<select value={authorFilter ?? "all"} onChange={(event) => filter(onAuthorFilterChange)(event.target.value === "all" ? null : Number(event.target.value))}><option value="all">Todos los autores</option>{authors.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Estado<select value={statusFilter} onChange={(event) => filter(setStatusFilter)(event.target.value)}><option value="all">Todos los estados</option>{statusOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label>Ubicación<select value={locationFilter} onChange={(event) => filter(setLocationFilter)(event.target.value)}><option value="all">Todas las ubicaciones</option>{slotOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label>Ordenar por<select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>{Object.entries(SORTS).map(([value, { label }]) => <option value={value} key={value}>{label}</option>)}</select></label>
    </div>

    <div className="admin-edition-folders" role="group" aria-label="Carpetas por edición">
      <button type="button" aria-pressed={editionFilter === "all"} onClick={() => filterEdition("all")}>Todas <span>{active.length}</span></button>
      <button type="button" aria-pressed={editionFilter === "none"} onClick={() => filterEdition("none")}>Sin edición <span>{folders.unassigned}</span></button>
      {folders.editions.map((folder) => <button type="button" key={folder.id} aria-pressed={editionFilter === folder.id} onClick={() => filterEdition(folder.id)}>{folder.title} <span>{folder.count}</span></button>)}
    </div>

    <div className="admin-results-bar">
      <p role="status">{loading ? "Cargando el catálogo…" : matching.length === 1 ? "1 artículo" : `${matching.length} artículos`}</p>
      {activeFilters && <button type="button" className="admin-text-button" onClick={clearFilters}>Limpiar filtros</button>}
    </div>

    {matching.length > 0 && <div className="admin-table-wrap"><table>
      <thead><tr><th>Título</th><th>Autor</th><th>Edición</th><th>Estado</th><th>Ubicación</th><th>Orden</th><th>Modificado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
      <tbody>{matching.slice(0, visible).map((item) => <CatalogRow
        key={item.id}
        item={item}
        author={authorNames.get(item.authorId ?? -1) ?? "Sin autor"}
        edition={editionTitles.get(item.editionId ?? -1) ?? "Sin edición"}
        displaced={displacedSlugs.includes(item.slug)}
        onEdit={onEdit}
        onUpdate={onUpdate}
      />)}</tbody>
    </table></div>}
    {matching.length > visible && <button type="button" className="admin-secondary-button admin-more" onClick={() => setVisible((value) => value + PAGE_SIZE)}>Mostrar {Math.min(PAGE_SIZE, matching.length - visible)} más</button>}
    {!loading && matching.length === 0 && (activeFilters
      ? <div className="admin-empty-state"><strong>No hay artículos con estos filtros.</strong><span>Prueba otra combinación o limpia los filtros para ver el catálogo completo.</span><button type="button" onClick={clearFilters}>Limpiar filtros</button></div>
      : <div className="admin-empty-state"><strong>Todavía no hay artículos.</strong><span>Sube una plantilla o redacta el primero a mano.</span><button type="button" onClick={onCreate}>Redactar a mano</button></div>)}

    {archived.length > 0 && statusFilter !== "archived" && <details open={showArchived} onToggle={(event) => { setShowArchived(event.currentTarget.open); if (event.currentTarget.open) setArchivedSeen(true); }}><summary>Archivados ({archived.length})</summary>{archivedSeen && archived.map((item) => <div className="admin-archive-row" key={item.id}><span>{item.title}</span><button type="button" onClick={() => onUpdate(item, { status: "draft" })}>Restaurar a borrador</button></div>)}</details>}
  </section>;
});
