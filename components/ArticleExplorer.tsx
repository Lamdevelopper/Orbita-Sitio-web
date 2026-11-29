"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Article } from "../lib/content";
import { DISPLAY_LIMITS, editorialTextKey } from "../lib/editorial-contract";
import { Button } from "./ui/button";
import { track } from "./Analytics";

type ArticleCard = Pick<Article, "slug" | "category" | "title" | "dek" | "author" | "readingMinutes" | "image">;

export function ArticleExplorer({ articles, initialCategory }: { articles: ArticleCard[]; initialCategory?: string }) {
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState<number>(DISPLAY_LIMITS.articlePageSize);
  const { categories, index } = useMemo(() => {
    const categories = new Map<string, string>();
    const index = articles.map((article) => {
      const key = editorialTextKey(article.category);
      if (key && !categories.has(key)) categories.set(key, article.category.trim());
      return { article, key, text: editorialTextKey(`${article.title} ${article.dek} ${article.author} ${article.category}`) };
    });
    return { categories, index };
  }, [articles]);
  const [category, setCategory] = useState(() => {
    const key = editorialTextKey(initialCategory ?? "");
    return categories.has(key) ? key : "";
  });
  const search = editorialTextKey(query);
  const filtered = index.filter(({ key, text }) => (!category || key === category) && text.includes(search));

  function filterBy(key: string) {
    setCategory(key);
    setVisible(DISPLAY_LIMITS.articlePageSize);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    track("search_used", { query: query.slice(0, 80), results: filtered.length });
  }

  return <>
    <form className="article-search" role="search" onSubmit={submit}>
      <label htmlFor="article-query">Buscar en Órbita</label>
      <div>
        <input id="article-query" type="search" value={query} onChange={(event) => {
          setQuery(event.target.value);
          setVisible(DISPLAY_LIMITS.articlePageSize);
        }} placeholder="Tema, autor o palabra clave" />
        <Button type="submit" size="lg">Buscar</Button>
      </div>
    </form>
    <div className="filter-row" role="group" aria-label="Filtros por categoría">
      <Button type="button" variant={!category ? "default" : "outline"} onClick={() => filterBy("")} aria-pressed={!category}>Todos</Button>
      {[...categories].map(([key, label]) => <Button type="button" key={key} variant={category === key ? "default" : "outline"} onClick={() => filterBy(key)} aria-pressed={category === key}>{label}</Button>)}
    </div>
    <p className="sr-only" role="status">{filtered.length === 1 ? "1 historia encontrada" : `${filtered.length} historias encontradas`}</p>
    <div className="article-grid">
      {filtered.slice(0, visible).map(({ article }, index) => <Link href={`/articulos/${article.slug}`} className={index === 0 ? "article-tile wide" : "article-tile"} key={article.slug}>
        <img src={article.image} alt="" loading={index === 0 ? "eager" : "lazy"} decoding="async" />
        <div>
          <span className="eyebrow">{article.category}</span>
          <h2>{article.title}</h2>
          <p>{article.dek}</p>
          <small>{article.author} · {article.readingMinutes} min</small>
        </div>
      </Link>)}
      {filtered.length === 0 && <p className="empty-note">No encontramos historias con esa búsqueda. Prueba otro tema o autor.</p>}
    </div>
    {visible < filtered.length && <Button type="button" variant="outline" className="article-more" onClick={() => setVisible((count) => count + DISPLAY_LIMITS.articlePageSize)}>Mostrar más artículos</Button>}
  </>;
}
