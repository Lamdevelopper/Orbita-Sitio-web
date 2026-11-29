import { inlineTokens } from "../lib/submission";
import type { Article } from "../lib/content";

/**
 * Renders the editorial inline subset (links, **bold**, *italic*) as React
 * nodes. Text is never injected as HTML, so submissions stay escaped.
 */
export function RichText({ text }: { text: string }) {
  return <>{inlineTokens(text).map((token, index) => {
    if (token.href) return <a key={index} href={token.href}>{token.text}</a>;
    if (token.strong) return <strong key={index}>{token.text}</strong>;
    if (token.em) return <em key={index}>{token.text}</em>;
    return token.text;
  })}</>;
}

/**
 * Reading preview shared by the import tool and the CMS editor. Images without
 * a URL (not attached yet) show a placeholder with their caption.
 */
export function ArticlePreview({ sections }: { sections: Article["body"] }) {
  return <>{sections.map((section, index) => <div key={index}>
    {section.heading && <h4>{section.heading}</h4>}
    {section.paragraphs.map((paragraph, order) => <p key={order}><RichText text={paragraph} /></p>)}
    {section.quote && <blockquote><RichText text={section.quote} /></blockquote>}
    {section.image && (section.image.url
      ? <figure><img src={section.image.url} alt="" />{section.image.caption && <figcaption>{section.image.caption}</figcaption>}</figure>
      : <p className="post-placeholder">Imagen interior · {section.image.caption || "sin vista previa"}</p>)}
  </div>)}</>;
}
