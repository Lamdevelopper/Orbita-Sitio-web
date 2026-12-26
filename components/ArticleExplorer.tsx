"use client";

import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Article } from "../lib/content";
import { DISPLAY_LIMITS, editorialTextKey } from "../lib/editorial-contract";
import { readStorage, writeStorage } from "../lib/safe-storage";
import { countTopics } from "../lib/topics";
import { SafeImage } from "./SafeImage";
import { Button } from "./ui/button";
import { track } from "./Analytics";

type ArticleCard = Pick<Article, "slug" | "category" | "title" | "dek" | "author" | "readingMinutes" | "image" | "published">;
type Props = { articles: ArticleCard[]; initialCategory?: string; initialQuery?: string };

const PAGE_SIZE = DISPLAY_LIMITS.articlePageSize;
// Sobrevive a la navegación a un artículo para que "volver" conserva el avance del listado.
const VISIBLE_STORAGE_KEY = "orbita:articulos:visibles";

export function ArticleExplorer({ articles, initialCategory, initialQuery }: Props) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const [visible, setVisible] = useState<number>(PAGE_SIZE);
  const [allTopics, setAllTopics] = useState(false);
  const { topics, categories, index } = useMemo(() => {
    const topics = countTopics(articles);
    return {
      topics,
      categories: new Map(topics.map(({ key, label }) => [key, label])),
      index: articles.map((article) => ({
        article,
        key: editorialTextKey(article.category),
        text: editorialTextKey(`${article.title} ${article.dek} ${article.author} ${article.category}`),
      })),
    };
  }, [articles]);
  const [category, setCategory] = useState(() => {
    const key = editorialTextKey(initialCategory ?? "");
    return categories.has(key) ? key : "";
  });
  // Escribir nunca espera a que se filtre el archivo completo.
  const search = editorialTextKey(useDeferredValue(query));
  const filtered = useMemo(
    () => index.filter(({ key, text }) => (!category || key === category) && text.includes(search)),
    [index, category, search],
  );
  // Las categorías frecuentes bastan; la activa se muestra aunque sea de las raras.
  const shownTopics = allTopics ? topics : topics.filter(({ key }, position) => position < DISPLAY_LIMITS.categoryChips || key === category);

  // Restaura cuántas tarjetas se habían cargado; el mínimo siempre es una página.
  useEffect(() => {
    const stored = Number(readStorage("session", VISIBLE_STORAGE_KEY));
    // sessionStorage solo existe en el cliente; sincronizar tras montar evita
    // un desajuste de hidratación entre el HTML del servidor y el avance guardado.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isFinite(stored) && stored > PAGE_SIZE) setVisible(Math.floor(stored));
  }, []);

  // Mantiene la barra de direcciones sincronizada para compartir o volver atrás con el filtro puesto.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const categoryLabel = categories.get(category) ?? "";
    if (categoryLabel) params.set("tema", categoryLabel);
    else params.delete("tema");
    if (query.trim()) params.set("q", query.trim());
    else params.delete("q");
    const next = `${window.location.pathname}${params.size ? `?${params}` : ""}`;
    window.history.replaceState(window.history.state, "", next);
  }, [query, category, categories]);

  function resetProgress() {
    setVisible(PAGE_SIZE);
    writeStorage("session", VISIBLE_STORAGE_KEY, String(PAGE_SIZE));
  }

  function filterBy(key: string) {
    setCategory(key);
    resetProgress();
  }

  function clearFilters() {
    setQuery("");
    setCategory("");
    resetProgress();
  }

  function showMore() {
    const next = Math.min(visible + PAGE_SIZE, filtered.length);
    setVisible(next);
    writeStorage("session", VISIBLE_STORAGE_KEY, String(next));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    track("search_used", { query: query.slice(0, DISPLAY_LIMITS.searchQuery), results: filtered.length });
  }

  const hasFilters = Boolean(query.trim() || category);
  const shown = Math.min(visible, filtered.length);

  return <>
    <form className="article-search" role="search" onSubmit={submit}>
      <label htmlFor="article-query">Buscar en Órbita</label>
      <div>
        <input id="article-query" type="search" value={query} onChange={(event) => {
          setQuery(event.target.value);
          resetProgress();
        }} placeholder="Tema, autor o palabra clave" />
        <Button type="submit" size="lg">Buscar</Button>
      </div>
    </form>
    <div className="filter-row" role="group" aria-label="Filtros por categoría">
      <Button type="button" variant={!category ? "default" : "outline"} onClick={() => filterBy("")} aria-pressed={!category}>Todos</Button>
      {shownTopics.map(({ key, label, count }) => <Button type="button" key={key} variant={category === key ? "default" : "outline"} onClick={() => filterBy(key)} aria-pressed={category === key}>{label} <span className="filter-count">{count}</span></Button>)}
      {topics.length > DISPLAY_LIMITS.categoryChips && <Button type="button" variant="ghost" onClick={() => setAllTopics((open) => !open)} aria-expanded={allTopics}>{allTopics ? "Menos temas" : "Más temas"}</Button>}
    </div>
    <div className="article-results-bar">
      <p className="article-result-count" role="status">{shown} de {filtered.length} {filtered.length === 1 ? "historia" : "historias"}</p>
      {hasFilters && <button type="button" className="article-clear-filter" onClick={clearFilters}>Quitar filtro</button>}
    </div>
    <div className="article-grid">
      {filtered.slice(0, visible).map(({ article }, position) => <Link href={`/articulos/${article.slug}`} className={position === 0 ? "article-tile wide" : "article-tile"} key={article.slug}>
        <SafeImage src={article.image} alt="" priority={position === 0} />
        <div>
          <span className="eyebrow">{article.category}</span>
          <h2>{article.title}</h2>
          <p>{article.dek}</p>
          <small>{article.author} · {article.readingMinutes} min<time className="article-card-date" dateTime={article.published || undefined}>{article.published}</time></small>
        </div>
      </Link>)}
      {filtered.length === 0 && <p className="empty-note">No encontramos historias con esa búsqueda. Prueba otro tema o autor.</p>}
    </div>
    {visible < filtered.length && <Button type="button" variant="outline" className="article-more" onClick={showMore}>Mostrar más artículos</Button>}
  </>;
}
