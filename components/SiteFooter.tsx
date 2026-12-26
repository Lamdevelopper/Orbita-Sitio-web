import Link from "next/link";
import { SITE_INFO_PAGES, SITE_NAME, SITE_SECTIONS, SITE_SHORT_NAME } from "../lib/site-config";
import { instagramHandle, type SiteSettings } from "../lib/site-settings-model";

const [collaborate, ...transparency] = SITE_INFO_PAGES;

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  return <footer className="site-footer">
    <div>
      <div className="footer-orbit">{SITE_SHORT_NAME}</div>
      <p>{settings.footerTagline}</p>
      <img className="aafi-official" src="/brand/aafi-white.png" width={393} height={225} loading="lazy" alt="AAFI, Asociación Aeroespacial de la Facultad de Ingeniería" />
    </div>
    <div>
      <h2>Explora</h2>
      {SITE_SECTIONS.map(({ href, label }) => <Link href={href} key={href}>{label}</Link>)}
    </div>
    <div>
      <h2>Participa</h2>
      <Link href={collaborate.href}>{collaborate.label}</Link>
      <a href={`mailto:${settings.contactEmail}`}>Contacto</a>
      <a href={settings.instagramUrl}>{instagramHandle(settings.instagramUrl)}</a>
      <a href="/rss.xml">RSS</a>
    </div>
    <div>
      <h2>Transparencia</h2>
      {transparency.map(({ href, label }) => <Link href={href} key={href}>{label}</Link>)}
      <button type="button" className="text-button" data-cookie-settings>Configurar cookies</button>
    </div>
    <div className="footer-bottom">
      <span>© {new Date().getFullYear()} {SITE_NAME}</span>
      <span>Hecho para despertar curiosidad.</span>
    </div>
  </footer>;
}
