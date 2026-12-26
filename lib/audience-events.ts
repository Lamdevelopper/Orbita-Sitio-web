/** Eventos de audiencia que el sitio puede registrar y cómo los nombra el panel. Única lista para el API y la analítica. */
export const AUDIENCE_EVENT_LABELS = {
  page_viewed: "Página vista",
  active_read_30_seconds: "Lectura activa (30 s)",
  article_25_percent: "Artículo 25%",
  article_50_percent: "Artículo 50%",
  article_75_percent: "Artículo 75%",
  article_90_percent: "Artículo completado",
  share_clicked: "Compartir",
  link_copied: "Enlace copiado",
  related_article_clicked: "Historia relacionada",
  edition_opened: "Edición abierta",
  pdf_opened: "PDF abierto",
  pdf_downloaded: "PDF descargado",
  search_used: "Búsqueda",
} as const;

export function audienceEventLabel(name: string) {
  return Object.hasOwn(AUDIENCE_EVENT_LABELS, name) ? AUDIENCE_EVENT_LABELS[name as keyof typeof AUDIENCE_EVENT_LABELS] : name;
}
