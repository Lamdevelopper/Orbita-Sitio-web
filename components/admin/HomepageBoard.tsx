"use client";

import { memo, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { DISPLAY_LIMITS, editorialTextKey } from "../../lib/editorial-contract";
import { SafeImage } from "../SafeImage";
import { useSortableList } from "./useSortableList";
import { articleStatusLabels, type ArticleSummary, type ArticleUpdates } from "./types";

type Props = {
  articles: ArticleSummary[];
  onUpdate: (article: ArticleSummary, updates: ArticleUpdates) => void;
  onEdit: (article: ArticleSummary) => void;
};

/** Sin búsqueda basta con lo más nuevo, para no empujar el catálogo fuera de la pantalla. */
const SUGGESTED_LIMIT = 3;
const SEARCH_LIMIT = 8;

/** Solo estos estados pueden verse en el sitio (programado aparece cuando llega su fecha). */
const isPublicStatus = (article: ArticleSummary) => article.status === "published" || article.status === "scheduled";

/**
 * Tablero de portada: refleja las dos zonas que el editor controla en el inicio
 * (historia de portada y tira de destacados) y las opera con botones. El resto
 * de historias aparece en "Últimas historias" ordenado por fecha, sin rank manual.
 * Cada botón responde al momento (AdminStudio anticipa el resultado).
 * Todas las acciones pasan por PATCH /api/articles/[slug], así placeArticle()
 * sigue garantizando un solo héroe y ranks contiguos.
 */
export const HomepageBoard = memo(function HomepageBoard({ articles, onUpdate, onEdit }: Props) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const live = articles.filter((item) => item.status !== "archived");
  const hero = live.find((item) => item.homepageSlot === "hero");
  const featured = live
    .filter((item) => item.homepageSlot === "featured")
    .sort((a, b) => (a.homepageRank ?? 0) - (b.homepageRank ?? 0));

  // Candidatos: historias públicas que aún no están en portada ni destacadas, más recientes primero.
  const candidates = useMemo(() => {
    const search = editorialTextKey(deferredQuery);
    return articles
      .filter((item) => isPublicStatus(item) && item.homepageSlot !== "hero" && item.homepageSlot !== "featured")
      .filter((item) => !search || editorialTextKey(item.title + " " + item.category).includes(search))
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .slice(0, search ? SEARCH_LIMIT : SUGGESTED_LIMIT);
  }, [articles, deferredQuery]);

  // Rank explícito al destacar: el PATCH conserva el rank previo cuando se omite.
  const feature = (item: ArticleSummary) => onUpdate(item, { homepageSlot: "featured", homepageRank: featured.length + 1 });
  const makeHero = (item: ArticleSummary) => onUpdate(item, { homepageSlot: "hero" });
  const removeFromHome = (item: ArticleSummary) => onUpdate(item, { homepageSlot: "feed" });
  const move = (item: ArticleSummary, delta: number) => onUpdate(item, { homepageRank: (item.homepageRank ?? 1) + delta });

  const { register, handleProps } = useSortableList(featured.map(({ id }) => id), (id, index) => {
    const item = featured.find((candidate) => candidate.id === id);
    if (item) onUpdate(item, { homepageRank: index + 1 });
  });

  /** Aviso cuando algo está colocado en el inicio pero todavía no es visible al público. */
  const visibility = (item: ArticleSummary) => isPublicStatus(item) ? null
    : <span className="admin-pill admin-pill-warning">{articleStatusLabels[item.status]} · no visible</span>;

  const card = (item: ArticleSummary, eyebrow: string, actions: ReactNode) => <>
    {item.heroUrl ? <SafeImage src={item.heroUrl} alt="" /> : <div className="homepage-board-noimg">Sin imagen</div>}
    <div><span className="eyebrow">{eyebrow}</span><strong>{item.title}</strong>{visibility(item)}</div>
    <div className="admin-actions">{actions}</div>
  </>;

  return <section className="admin-list homepage-board" aria-labelledby="homepage-board-title">
    <div className="admin-panel-title">
      <div><h2 id="homepage-board-title">Portada y destacados</h2></div>
      <a className="admin-secondary-link" href="/" target="_blank" rel="noreferrer">Ver el inicio</a>
    </div>

    <div className="homepage-board-grid">
      <div>
        <h3>Historia de portada</h3>
        {hero ? <article className="homepage-board-card">{card(hero, hero.category, <>
          <button type="button" onClick={() => onEdit(hero)}>Editar</button>
          <button type="button" onClick={() => removeFromHome(hero)}>Quitar</button>
        </>)}</article> : <p className="homepage-board-empty">Sin portada elegida: el sitio usa el primer destacado. Elige una abajo con “Portada”.</p>}
      </div>

      <div>
        <h3>Destacados <small>arrastra para cambiar el orden</small></h3>
        {featured.length ? <ol>{featured.map((item, index) => <li key={item.id} ref={register(item.id)} className="homepage-board-card homepage-board-sortable">
          {/* Con teclado y lector de pantalla se ordena con las flechas de la tarjeta. */}
          <span className="homepage-board-grip" aria-hidden="true" title="Arrastra para ordenar" {...handleProps(item.id)}><GripVertical size={18} /></span>
          {card(item, (index + 1) + ". " + item.category, <>
          <button type="button" aria-label={"Subir " + item.title} disabled={index === 0} onClick={() => move(item, -1)}>↑</button>
          <button type="button" aria-label={"Bajar " + item.title} disabled={index === featured.length - 1} onClick={() => move(item, 1)}>↓</button>
          <button type="button" onClick={() => makeHero(item)}>Portada</button>
          <button type="button" onClick={() => removeFromHome(item)}>Quitar</button>
        </>)}</li>)}</ol>
          : <p className="homepage-board-empty">Sin destacados: el inicio muestra automáticamente {DISPLAY_LIMITS.featuredStripFallback} historias.</p>}
      </div>
    </div>

    <div className="homepage-board-picker">
      <label>Agregar al inicio<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca una historia publicada o programada" /></label>
      {candidates.length ? <ul>{candidates.map((item) => <li key={item.id}>
        <span><strong>{item.title}</strong><small>{item.category} · {articleStatusLabels[item.status]}</small></span>
        <div className="admin-actions">
          <button type="button" onClick={() => makeHero(item)}>Portada</button>
          <button type="button" onClick={() => feature(item)}>Destacar</button>
        </div>
      </li>)}</ul> : <p className="homepage-board-empty">No hay historias publicadas que coincidan.</p>}
      <p className="admin-field-hint">Las demás historias publicadas aparecen solas en “Últimas historias”, de la más reciente a la más antigua.</p>
    </div>
  </section>;
});
