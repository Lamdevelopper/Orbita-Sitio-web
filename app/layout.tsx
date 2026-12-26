import type { Metadata } from "next";
import { Newsreader, Inter } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { CookieConsent } from "../components/CookieConsent";
import { Analytics } from "../components/Analytics";
import { cn } from "@/lib/utils";
import { DEFAULT_SOCIAL_IMAGE, SITE_KIND, SITE_NAME, SITE_SHORT_NAME, SITE_URL } from "../lib/site-config";
import { EDITORIAL_LOCALE } from "../lib/editorial-contract";
import { getSiteSettings } from "../lib/site-settings";
import { absoluteUrl, jsonLdHtml, siteJsonLd } from "../lib/seo";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});
const serif = Newsreader({
  variable: "--font-serif",
  // El eje óptico afina los trazos en titulares y los refuerza en texto pequeño.
  axes: ["opsz"],
  subsets: ["latin"],
});

// El dominio canonico es fijo: las URLs de canonical/OG/sitemap/RSS nunca
// dependen del Host header recibido (evita contenido duplicado entre hosts).
export async function generateMetadata(): Promise<Metadata> {
  const { siteDescription } = await getSiteSettings();
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${SITE_NAME} — ${SITE_KIND}`, template: `%s · ${SITE_SHORT_NAME}` },
    description: siteDescription,
    alternates: { canonical: "/", types: { "application/rss+xml": `${SITE_URL}/rss.xml` } },
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon.ico", sizes: "48x48" },
      ],
      apple: "/apple-touch-icon.png",
    },
    openGraph: {
      title: SITE_NAME,
      description: siteDescription,
      type: "website",
      locale: EDITORIAL_LOCALE.replace("-", "_"),
      siteName: SITE_NAME,
      url: `${SITE_URL}/`,
      images: [{ url: absoluteUrl(DEFAULT_SOCIAL_IMAGE.path), width: DEFAULT_SOCIAL_IMAGE.width, height: DEFAULT_SOCIAL_IMAGE.height, alt: SITE_NAME }],
    },
    twitter: { card: "summary_large_image", title: SITE_NAME, description: siteDescription, images: [absoluteUrl(DEFAULT_SOCIAL_IMAGE.path)] },
  };
}

/** El encabezado y el pie leen ajustes del CMS en cada visita, así que ninguna página se congela en el build. */
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSiteSettings();
  return (
    <html lang="es" className={cn("font-sans", inter.variable)}>
      <body className={`${inter.variable} ${serif.variable}`}>
        <a href="#contenido" className="skip-link">Saltar al contenido</a>
        <link rel="alternate" type="application/rss+xml" title={`${SITE_SHORT_NAME} — ${SITE_KIND}`} href="/rss.xml" />
        <SiteHeader utilityLeft={settings.utilityLeft} utilityRight={settings.utilityRight} tagline={settings.brandTagline} />
        <main id="contenido">{children}</main>
        <SiteFooter settings={settings} />
        <CookieConsent />
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(siteJsonLd(settings.siteDescription)) }}
        />
      </body>
    </html>
  );
}
