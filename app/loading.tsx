export default function Loading() {
  return (
    <div className="page-shell skeleton-page" role="status" aria-busy="true">
      <span className="sr-only">Cargando…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton-grid">
        {[1, 2, 3].map((item) => <div key={item}>
          <div className="skeleton skeleton-image" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>)}
      </div>
    </div>
  );
}
