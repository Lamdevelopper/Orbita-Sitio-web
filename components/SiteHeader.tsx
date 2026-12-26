"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND_LOGO_PATH, SEARCH_HREF, SITE_SECTIONS, SITE_SHORT_NAME } from "../lib/site-config";

type Props = { utilityLeft: string; utilityRight: string; tagline: string };

export function SiteHeader({ utilityLeft, utilityRight, tagline }: Props) {
  const pathname = usePathname();
  // El nav colapsa bajo 900px. Sin esto, Autores/Acerca/búsqueda quedaban
  // inalcanzables en móvil (antes se ocultaban con display:none).
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  // Oculta el header al bajar y lo devuelve al subir: más espacio para leer.
  const [hidden, setHidden] = useState(false);
  // El borde solo aparece cuando hay contenido pasando por debajo.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 34);
        if (Math.abs(y - lastY) < 6) return;
        setHidden(y > lastY && y > 160);
        lastY = y;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const header = menuToggle.current?.closest("header");
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuToggle.current?.focus();
    }
    header?.addEventListener("keydown", closeOnEscape);
    return () => header?.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return <>
    <div className="utility-bar"><span>{utilityLeft}</span><span>{utilityRight}</span></div>
    <header className="site-header" data-hidden={hidden && !menuOpen} data-scrolled={scrolled}>
      <Link href="/" className="brand" aria-label="Órbita · Divulgación AAFI, inicio">
        <img className="brand-logo" src={BRAND_LOGO_PATH} alt="" aria-hidden="true" />
        <span className="brand-copy">
          <span className="brand-word">{SITE_SHORT_NAME}</span>
          <span className="brand-tagline">{tagline}</span>
        </span>
      </Link>
      <nav id="primary-nav" className="primary-nav" aria-label="Navegación principal" data-open={menuOpen}>
        {SITE_SECTIONS.map(({ href, label }) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : pathname?.startsWith(`${href}/`) ? "true" : undefined} onClick={() => setMenuOpen(false)}>{label}</Link>
        ))}
        <Link href={SEARCH_HREF} className="mobile-search-link" onClick={() => setMenuOpen(false)}>
          Buscar artículos
        </Link>
      </nav>
      <div className="header-end">
        <Link href={SEARCH_HREF} className="search-link" aria-label="Buscar artículos">Buscar</Link>
        <Link href={SEARCH_HREF} className="search-icon" aria-label="Buscar artículos">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" /></svg>
        </Link>
        <button
          type="button"
          ref={menuToggle}
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-nav"
          onClick={() => setMenuOpen((value) => !value)}
        >
          <span className="sr-only">{menuOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación"}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            {menuOpen
              ? <><line x1="5" y1="5" x2="19" y2="19" /><line x1="19" y1="5" x2="5" y2="19" /></>
              : <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>}
          </svg>
        </button>
      </div>
    </header>
    <div className="nav-scrim" data-open={menuOpen} aria-hidden="true" onClick={() => setMenuOpen(false)} />
  </>;
}
