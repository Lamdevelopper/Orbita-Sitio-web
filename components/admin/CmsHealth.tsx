"use client";

import { useCallback, useEffect, useState } from "react";

type MigrationCount = { pending: number };
type Health = { state: "loading" } | { state: "down" } | { state: "ok"; articles: number; editions: number };

/**
 * Tells editors where the public site reads from. A D1 outage silently falls
 * back to the static archive, which looks like "the site did not update".
 * Pending counts are static-only records the CMS cannot edit until migrated.
 */
export function CmsHealth({ onMigrated }: { onMigrated: () => Promise<unknown> }) {
  const [health, setHealth] = useState<Health>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const check = useCallback(async () => {
    const response = await fetch("/api/admin/seed").catch(() => null);
    if (!response?.ok) { setHealth({ state: "down" }); return; }
    const data = await response.json() as { articles: MigrationCount; editions: MigrationCount };
    setHealth({ state: "ok", articles: data.articles.pending, editions: data.editions.pending });
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void check(); }, 0); return () => window.clearTimeout(timer); }, [check]);

  async function migrate() {
    setBusy(true); setError("");
    try {
      // PUT migrates editions, POST articles. Both skip slugs already in D1, so a retry is safe.
      for (const method of ["PUT", "POST"]) {
        const response = await fetch("/api/admin/seed", { method });
        const data = await response.json().catch(() => ({})) as { error?: string };
        if (!response.ok) throw new Error(data.error || "No se pudo migrar el archivo.");
      }
      await check();
      await onMigrated();
    } catch (problem) { setError(problem instanceof Error ? problem.message : "No se pudo migrar el archivo."); }
    finally { setBusy(false); }
  }

  if (health.state === "down") {
    return <p className="admin-message" role="alert">La base de datos del CMS no responde. El sitio público está mostrando el archivo estático y los cambios no aparecerán hasta que vuelva.</p>;
  }
  if (health.state !== "ok" || (!health.articles && !health.editions)) return null;
  return <div className="admin-message admin-message-action" role="status">
    <p>{[
      health.articles && (health.articles === 1 ? "1 artículo" : `${health.articles} artículos`),
      health.editions && (health.editions === 1 ? "1 edición" : `${health.editions} ediciones`),
    ].filter(Boolean).join(" y ")} del archivo histórico todavía no se pueden editar aquí.{error && ` ${error}`}</p>
    <button type="button" className="admin-secondary-button" disabled={busy} onClick={() => void migrate()}>{busy ? "Migrando…" : "Migrar al CMS"}</button>
  </div>;
}
