import { SITE_CONTACT, SITE_DESCRIPTION } from "./site-config.ts";

/**
 * Textos y datos de contacto que se editan desde el CMS (pestaña «Sitio»).
 *
 * Este archivo es la única lista: el formulario, la validación del API y la
 * lectura pública se derivan de ella. Para hacer editable un texto nuevo basta
 * con agregar un campo aquí y usar `settings.<clave>` en la página.
 */
export type SettingKind = "text" | "textarea" | "email" | "url";
type SettingField = { group: string; label: string; kind: SettingKind; limit: number; fallback: string; hint?: string };

const field = (group: string, label: string, fallback: string, options: Partial<Pick<SettingField, "kind" | "limit" | "hint">> = {}): SettingField => {
  const kind = options.kind ?? "text";
  return { group, label, fallback, kind, limit: options.limit ?? (kind === "textarea" ? 600 : 160), ...(options.hint ? { hint: options.hint } : {}) };
};

const CONTACT = "Contacto y redes";
const FRAME = "Encabezado y pie";
const HOME = "Portada";
const LISTINGS = "Artículos, ediciones y autores";
const ABOUT = "Acerca de Órbita";

export const SITE_SETTING_FIELDS = {
  contactEmail: field(CONTACT, "Correo de contacto", SITE_CONTACT.contactEmail, { kind: "email" }),
  instagramUrl: field(CONTACT, "Perfil de Instagram", SITE_CONTACT.instagramUrl, { kind: "url", limit: 300, hint: "el @usuario se obtiene del enlace" }),

  utilityLeft: field(FRAME, "Barra superior, izquierda", "Divulgación científica desde la comunidad universitaria"),
  utilityRight: field(FRAME, "Barra superior, derecha", "AAFI · Facultad de Ingeniería"),
  brandTagline: field(FRAME, "Lema junto al logotipo", "Revista · Aerospace AAFI", { limit: 60 }),
  footerTagline: field(FRAME, "Frase del pie de página", "Ciencia, ingeniería y espacio contados desde la universidad.", { limit: 240 }),
  siteDescription: field(FRAME, "Descripción para buscadores y redes", SITE_DESCRIPTION, { kind: "textarea", limit: 320 }),

  heroEyebrow: field(HOME, "Etiqueta de la historia principal", "Historia de portada", { limit: 60 }),
  latestTitle: field(HOME, "Título de lo más reciente", "Últimas historias", { limit: 80 }),
  topicsTitle: field(HOME, "Título de los temas", "Una curiosidad lleva a otra.", { limit: 120 }),
  newsletterTitle: field(HOME, "Invitación al boletín", "Una selección de historias, una vez al mes.", { limit: 160 }),
  newsletterClosedText: field(HOME, "Mensaje si el boletín está cerrado", "El boletín abrirá pronto. Mientras tanto, síguenos en Instagram o por RSS.", { limit: 240, hint: "se muestra cuando las altas no están activas" }),

  articlesTitle: field(LISTINGS, "Título de Artículos", "Historias para seguir preguntando."),
  articlesIntro: field(LISTINGS, "Introducción de Artículos", "Explora entrevistas, investigaciones y explicaciones creadas desde la comunidad universitaria.", { kind: "textarea" }),
  editionsTitle: field(LISTINGS, "Título de Ediciones", "Cada número es una constelación."),
  editionsIntro: field(LISTINGS, "Introducción de Ediciones", "Explora las ediciones por fecha y abre sus mejores historias como artículos independientes.", { kind: "textarea" }),
  authorsTitle: field(LISTINGS, "Título de Autores", "La ciencia también tiene rostro."),
  authorsIntro: field(LISTINGS, "Introducción de Autores", "Personas del equipo de Divulgación AAFI Aerospace que convierten preguntas en historias.", { kind: "textarea" }),
  defaultSourceLabel: field(LISTINGS, "Origen de un artículo sin créditos propios", "Pieza desarrollada para el archivo web de Órbita y revisada por el equipo editorial.", { kind: "textarea", limit: 300 }),

  aboutTitle: field(ABOUT, "Título", "La curiosidad también necesita un lugar para encontrarse."),
  aboutLead: field(ABOUT, "Presentación", "Órbita es la revista universitaria de divulgación científica de Aerospace AAFI. Acercamos la ciencia, la ingeniería y la exploración aeroespacial a nuevas generaciones con historias que nacen desde la Facultad de Ingeniería.", { kind: "textarea", limit: 900 }),
  aboutMission: field(ABOUT, "Nuestra misión", "Inspirar la curiosidad y el interés por la ciencia en la sociedad, especialmente entre jóvenes estudiantes apasionados por la exploración aeroespacial. Creamos un espacio donde cada persona pueda descubrir y desarrollar su potencial científico.", { kind: "textarea", limit: 900 }),
  aboutVision: field(ABOUT, "Nuestra visión", "Fomentar la pasión por el mundo aeroespacial en México y en el mundo, para que más infancias y jóvenes se animen a estudiar una carrera STEM o a encontrar su propio camino hacia el espacio.", { kind: "textarea", limit: 900 }),
  aboutMethod: field(ABOUT, "Cómo lo hacemos", "Convertimos preguntas en historias: publicamos entrevistas, explicaciones y crónicas con acompañamiento editorial, fuentes claras y la mirada cercana de la comunidad universitaria.", { kind: "textarea", limit: 900 }),
} satisfies Record<string, SettingField>;

export type SiteSettingKey = keyof typeof SITE_SETTING_FIELDS;
export type SiteSettings = Record<SiteSettingKey, string>;
export const siteSettingKeys = Object.keys(SITE_SETTING_FIELDS) as SiteSettingKey[];

function isValid(kind: SettingKind, value: string) {
  if (kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (kind === "url") {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }
  return true;
}

export const defaultSiteSettings = Object.fromEntries(
  siteSettingKeys.map((key) => [key, SITE_SETTING_FIELDS[key].fallback]),
) as SiteSettings;

/** Une lo guardado con los valores de fábrica; ignora claves viejas y valores que ya no son válidos. */
export function resolveSiteSettings(rows: ReadonlyArray<{ key: string; value: string }>): SiteSettings {
  const settings = { ...defaultSiteSettings };
  for (const { key, value } of rows) {
    if (!Object.hasOwn(SITE_SETTING_FIELDS, key) || !value.trim()) continue;
    const known = key as SiteSettingKey;
    if (isValid(SITE_SETTING_FIELDS[known].kind, value)) settings[known] = value;
  }
  return settings;
}

/**
 * Valida un cambio parcial del CMS. Un campo vacío, o igual al de fábrica,
 * vuelve al texto original (`null` = borrar la fila).
 */
export function parseSiteSettingsInput(input: Record<string, unknown>): { changes: Map<SiteSettingKey, string | null> } | { error: string } {
  const changes = new Map<SiteSettingKey, string | null>();
  for (const [key, raw] of Object.entries(input)) {
    if (!Object.hasOwn(SITE_SETTING_FIELDS, key)) return { error: `Ajuste desconocido: ${key.slice(0, 60)}` };
    const known = key as SiteSettingKey;
    const { label, kind, limit, fallback } = SITE_SETTING_FIELDS[known];
    if (typeof raw !== "string") return { error: `«${label}» debe ser texto` };
    const value = raw.trim();
    if (value.length > limit) return { error: `«${label}» admite hasta ${limit} caracteres` };
    if (value && !isValid(kind, value)) {
      return { error: kind === "email" ? `«${label}» no es un correo válido` : `«${label}» debe ser un enlace https` };
    }
    changes.set(known, !value || value === fallback ? null : value);
  }
  return { changes };
}

/** "https://www.instagram.com/aerospaceaafi/" → "@aerospaceaafi". */
export function instagramHandle(url: string) {
  try {
    const user = new URL(url).pathname.split("/").filter(Boolean)[0];
    return user ? `@${user}` : "Instagram";
  } catch { return "Instagram"; }
}
