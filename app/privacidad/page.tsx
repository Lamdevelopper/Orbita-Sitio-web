import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacidad y cookies",
  description: "Qué mide Órbita, qué nunca hace con tus datos y cómo configurar tus cookies.",
  alternates: { canonical: "/privacidad" },
};

export default function Privacy() {
  return (
    <div className="page-shell legal-page">
      <h1>Privacidad y cookies</h1>
      <p className="lead">Queremos aprender qué funciona sin convertir tu lectura en mercancía.</p>

      <h2>Qué guardamos siempre</h2>
      <p>
        Una preferencia local y una cookie funcional recuerdan si aceptaste o rechazaste la analítica.
        Son necesarias para no preguntarte en cada visita.
      </p>

      <h2>Qué medimos con permiso</h2>
      <p>
        Vistas de página, tiempo activo, avance de lectura, artículos compartidos, navegación hacia una segunda
        historia y apertura de ediciones. Usamos identificadores aleatorios; no necesitamos tu nombre para estas métricas.
      </p>

      <h2>Qué no hacemos</h2>
      <p>
        No vendemos información, no creamos perfiles publicitarios y no activamos grabaciones de sesión.
        Los datos se usan para decisiones editoriales y mejora del sitio.
      </p>

      <h2>Tu control</h2>
      <p>
        Puedes cambiar tu decisión desde “Configurar cookies” al pie de cualquier página. También puedes borrar
        los datos del sitio desde la configuración de tu navegador.
      </p>
      <button type="button" className="button-like" data-cookie-settings>Configurar cookies</button>
    </div>
  );
}
