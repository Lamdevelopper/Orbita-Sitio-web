import Link from "next/link";
import { SEARCH_HREF } from "../lib/site-config";

export default function NotFound() {
  return (
    <div className="page-shell status-page">
      <h1>Esta página no está en órbita.</h1>
      <p>Quizá el enlace ya no existe o el artículo cambió de dirección. Búscalo en el archivo por tema, autor o título.</p>
      <div className="status-actions">
        <Link className="button" href={SEARCH_HREF}>Buscar en el archivo</Link>
        <Link className="text-link" href="/">Ir a la portada</Link>
      </div>
    </div>
  );
}
