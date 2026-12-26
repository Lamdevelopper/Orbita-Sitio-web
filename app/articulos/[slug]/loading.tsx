export default function Loading() {
  return (
    <div className="page-shell skeleton-page" role="status" aria-busy="true">
      <span className="sr-only">Cargando el artículo…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-hero" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line short" />
    </div>
  );
}
