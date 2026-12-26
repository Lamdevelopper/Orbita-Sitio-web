import { SITE_KIND, SITE_NAME, SITE_URL } from "../../lib/site-config";
import { EDITORIAL_LOCALE } from "../../lib/editorial-contract";
import { newestFirst } from "../../lib/recent-articles";
import { getSiteSettings } from "../../lib/site-settings";
import { getArticles } from "../../lib/content";
import { articleIsoDate } from "../../lib/seo";

const esc = (x: string) =>
  x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** RFC 822 exigido por RSS 2.0; acepta precision de mes ("2026-03"). */
function rfc822(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toUTCString();
}

export async function GET() {
  const [articles, { siteDescription }] = await Promise.all([getArticles(), getSiteSettings()]);

  let items = "";
  let newestIso = "";
  for (const a of newestFirst(articles)) {
    const iso = articleIsoDate(a);
    const pubDate = rfc822(iso);
    if (iso && (!newestIso || iso > newestIso)) newestIso = iso;
    items += "<item><title>" + esc(a.title) + "</title>";
    items += "<link>" + SITE_URL + "/articulos/" + a.slug + "</link>";
    items += "<guid isPermaLink=\"true\">" + SITE_URL + "/articulos/" + a.slug + "</guid>";
    items += "<description>" + esc(a.dek) + "</description>";
    if (pubDate) items += "<pubDate>" + pubDate + "</pubDate>";
    items += "</item>";
  }
  const lastBuild = rfc822(newestIso);

  const head = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>";
  const self = "<atom:link href=\"" + SITE_URL + "/rss.xml\" rel=\"self\" type=\"application/rss+xml\" xmlns:atom=\"http://www.w3.org/2005/Atom\" />";
  const rss = head
    + "<rss version=\"2.0\" xmlns:atom=\"http://www.w3.org/2005/Atom\"><channel><title>" + esc(`${SITE_NAME} — ${SITE_KIND}`) + "</title>"
    + "<link>" + SITE_URL + "</link>"
    + "<description>" + esc(siteDescription) + "</description>"
    + "<language>" + EDITORIAL_LOCALE.toLowerCase() + "</language>"
    + self
    + (lastBuild ? "<lastBuildDate>" + lastBuild + "</lastBuildDate>" : "")
    + items
    + "</channel></rss>";

  return new Response(rss, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
}
