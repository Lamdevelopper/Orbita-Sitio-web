import type { Metadata } from "next";
import { getSiteSettings } from "../../lib/site-settings";

export async function generateMetadata(): Promise<Metadata> {
  const { aboutLead } = await getSiteSettings();
  return { title: "Acerca", description: aboutLead.slice(0, 320), alternates: { canonical: "/acerca" } };
}

export default async function About() {
  const settings = await getSiteSettings();
  const values = [
    { title: "Nuestra misión", text: settings.aboutMission },
    { title: "Nuestra visión", text: settings.aboutVision },
    { title: "Cómo lo hacemos", text: settings.aboutMethod },
  ];
  return (
    <div className="about-page">
      <section className="page-shell about-hero">
        <div className="about-hero-grid">
          <div>
            <h1>{settings.aboutTitle}</h1>
            <p>{settings.aboutLead}</p>
            <a className="button-like about-social" href={settings.instagramUrl} target="_blank" rel="noopener noreferrer">
              Sigue a Aerospace AAFI en Instagram <span aria-hidden="true">↗</span><span className="sr-only">(se abre en una pestaña nueva)</span>
            </a>
          </div>
          <aside className="about-identity-card" aria-label="Aerospace AAFI">
            <strong>AAFI</strong>
            <p>Asociación Aeroespacial de la Facultad de Ingeniería</p>
            <small>Una comunidad para imaginar, aprender y construir.</small>
          </aside>
        </div>
      </section>
      <section className="about-blue">
        <div className="page-shell about-values">
          {values.map(({ title, text }) => <div key={title}><h2>{title}</h2><p>{text}</p></div>)}
        </div>
      </section>
    </div>
  );
}
