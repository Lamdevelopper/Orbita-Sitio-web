export default function Loading() {
  return (
    <div className="page-shell skeleton-page" role="status" aria-busy="true">
      <span className="sr-only">Cargando la edición…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton-grid">
        {[1, 2, 3].map((item) => <div className="skeleton skeleton-cover" key={item} />)}
      </div>
    </div>
  );
}
