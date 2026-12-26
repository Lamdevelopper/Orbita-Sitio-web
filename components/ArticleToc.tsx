"use client";

import { useEffect, useState } from "react";

type Heading = { heading: string; index: number };

/** Índice que señala en qué parte de la historia va el lector. */
export function ArticleToc({ headings }: { headings: Heading[] }) {
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const sections = headings.flatMap(({ index }) => document.getElementById(`seccion-${index}`) ?? []);
    let frame = 0;
    const locate = () => {
      frame = 0;
      // La sección en lectura es la última cuyo inicio ya pasó el primer tercio de la pantalla.
      const line = window.innerHeight / 3;
      const current = sections.findLast((section) => section.getBoundingClientRect().top <= line);
      setActive(current ? Number(current.id.replace("seccion-", "")) : null);
    };
    const onScroll = () => { frame ||= window.requestAnimationFrame(locate); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); window.cancelAnimationFrame(frame); };
  }, [headings]);

  return <nav className="article-toc" aria-label="Secciones de esta historia">
    <p>En esta historia</p>
    {headings.map(({ heading, index }) => <a href={`#seccion-${index}`} key={index} aria-current={active === index ? "location" : undefined}>{heading}</a>)}
  </nav>;
}
