import type { Metadata } from "next";
import Link from "next/link";
import { getEditions } from "../../lib/content";
import { getSiteSettings } from "../../lib/site-settings";
import { EditionCover } from "../../components/EditionCover";

export const metadata: Metadata = { title: "Ediciones", description: "El archivo completo de la revista Órbita.", alternates: { canonical: "/ediciones" } };

export const dynamic = "force-dynamic";

export default async function EditionsPage() {
  const [allEditions, settings] = await Promise.all([getEditions(), getSiteSettings()]);
  return (
    <div className="page-shell listing-page">
      <div className="listing-intro">
        <h1>{settings.editionsTitle}</h1>
        <p>{settings.editionsIntro}</p>
      </div>
      <div className="edition-archive">
        {allEditions.map((edition) => (
          <Link href={`/ediciones/${edition.slug}`} key={edition.slug}>
            <div className="edition-thumbnail"><EditionCover edition={edition} /></div>
            <div className="edition-label">
              <span>Número {edition.number}{edition.articleSlugs.length ? `, ${edition.articleSlugs.length === 1 ? "1 historia" : `${edition.articleSlugs.length} historias`}` : ""}</span>
              <h2>{edition.title}</h2>
              {edition.summary ? <p>{edition.summary}</p> : null}
              <b>Explorar edición</b>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
