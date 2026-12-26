import type { Metadata } from "next";
import { getArticles, getEditions } from "../../lib/content";
import { DISPLAY_LIMITS } from "../../lib/editorial-contract";
import { WRITER_GUIDE_PATH } from "../../lib/site-config";
import { getSiteSettings } from "../../lib/site-settings";
import { instagramHandle } from "../../lib/site-settings-model";
import { suggestedCategories } from "../../lib/topics";
import { BLANK_WRITER_TEMPLATE, exampleWriterTemplate } from "../../lib/writer-template";
import { CopyButton } from "../../components/CopyButton";

export const metadata: Metadata = {
  title: "Envía tu artículo",
  alternates: { canonical: "/enviar" },
  description: "Guía para colaborar con la revista Órbita. Aprende a enviar tu artículo usando nuestra plantilla.",
};

export default async function EnviarPage() {
  const [articles, editions, settings] = await Promise.all([getArticles(), getEditions(), getSiteSettings()]);
  const categories = suggestedCategories(articles, DISPLAY_LIMITS.categoryChips);
  const example = exampleWriterTemplate({ category: categories[0], edition: editions[0]?.title ?? "La próxima edición" });
  return (
    <div className="listing-page">
      <div className="page-shell">
        <div className="listing-intro">
          <h1>Envía tu artículo a Órbita</h1>
          <p>
            ¿Tienes una historia sobre ciencia, ingeniería o exploración espacial que quieras compartir?
            En Órbita publicamos voces de la comunidad aeroespacial mexicana y latinoamericana.
            Usa esta guía para preparar una sola carpeta con tu texto y tus imágenes.
          </p>
        </div>

        <section className="template-guide">
          <h2>Una carpeta por artículo</h2>
          <p className="lead">
            Crea una carpeta con un nombre corto, guarda dentro el archivo <code>.txt</code> o <code>.md</code>{" "}
            y agrega todas las imágenes originales. El nombre escrito en <code>RUTA:</code> debe ser idéntico
            al nombre del archivo, incluida su extensión.
          </p>
          <div className="template-example">
            <pre>{`mi-articulo-cansat/
  articulo.txt
  foto-del-evento.webp
  equipo-en-lanzamiento.jpg`}</pre>
          </div>
        </section>

        <section className="template-guide">
          <h2>La plantilla</h2>
          <p className="lead">
            Todos los artículos deben seguir este formato para que podamos procesarlos correctamente.
            Cada campo va en una línea aparte, con el nombre del campo en mayúsculas, dos puntos y el valor.
          </p>
          <div className="template-example">
            <pre>{example}</pre>
          </div>
        </section>

        <section className="template-guide">
          <h2>Paso a paso</h2>
          <ol>
            <li>
              <strong>Elige un tema.</strong> Debe estar relacionado con ciencia, tecnología, ingeniería o exploración
              espacial, con conexión a México o Latinoamérica.
            </li>
            <li>
              <strong>Escribe tu artículo.</strong> Usa la plantilla de arriba y guarda el resultado como archivo
              <code>.txt</code> o <code>.md</code>. También puedes pegar el texto directamente en tu mensaje.
            </li>
            <li>
              <strong>Las secciones con ##</strong> se convierten en subtítulos dentro del artículo. Úsalas para dividir
              tu texto en partes lógicas.
            </li>
            <li>
              <strong>Las citas con &gt;</strong> aparecen destacadas en azul dentro del artículo. Úsalas para frases
              que quieras resaltar.
            </li>
            <li>
              <strong>Numera cada imagen.</strong> Escribe un bloque <code>[IMAGEN 1]</code>, seguido por
              <code> RUTA:</code> y <code>PIE DE FOTO:</code>. Repite con 2, 3 y así sucesivamente.
            </li>
            <li>
              <strong>Elige una categoría.</strong> Las más usadas en Órbita: {categories.join(", ")}.
            </li>
            <li>
              <strong>Envía la carpeta.</strong> Comprímela como <code>.zip</code> y escríbenos con el asunto
              &ldquo;Propuesta de artículo&rdquo;. Si no puedes comprimirla, comparte el texto y todas las imágenes juntas.
            </li>
          </ol>
        </section>

        <section className="template-guide">
          <h2>Plantilla lista para copiar</h2>
          <p className="lead">
            Copia este bloque, pégalo en tu editor y reemplaza cada campo con tu contenido.
            También puedes <a href={WRITER_GUIDE_PATH}>descargar la guía en PDF</a>.
          </p>
          <div className="template-copy">
            <CopyButton text={BLANK_WRITER_TEMPLATE} />
            <pre>{BLANK_WRITER_TEMPLATE}</pre>
          </div>
        </section>

        <section className="template-guide template-faq">
          <h2>¿Dudas?</h2>
          <p>
            Si tienes preguntas sobre el formato, el proceso o quieres proponer un tema antes de escribirlo,
            escríbenos. El equipo editorial de Órbita revisa cada propuesta y te respondemos en unos días.
          </p>
          <p>
            Escríbenos a <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a> o síguenos en{" "}
            <a href={settings.instagramUrl} target="_blank" rel="noreferrer">Instagram ({instagramHandle(settings.instagramUrl)})</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
