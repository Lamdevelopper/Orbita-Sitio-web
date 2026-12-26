"use client";

import { useEffect, useState, type FormEvent } from "react";
import { SITE_SETTING_FIELDS, siteSettingKeys, type SiteSettingKey, type SiteSettings } from "../../lib/site-settings-model";
import { cmsRequest, errorMessage } from "./request";
import { useUnsavedGuard } from "./useUnsavedGuard";

const groups = [...new Set(siteSettingKeys.map((key) => SITE_SETTING_FIELDS[key].group))]
  .map((title) => ({ title, keys: siteSettingKeys.filter((key) => SITE_SETTING_FIELDS[key].group === title) }));

type Props = { onSaved: () => void; onError: (message: string) => void };

/** Formulario generado desde SITE_SETTING_FIELDS: un campo nuevo ahí aparece aquí sin tocar este archivo. */
export function SiteSettingsForm({ onSaved, onError }: Props) {
  const [saved, setSaved] = useState<SiteSettings | null>(null);
  const [draft, setDraft] = useState<SiteSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const changed = saved && draft ? siteSettingKeys.filter((key) => saved[key] !== draft[key]) : [];
  useUnsavedGuard(changed.length > 0);

  useEffect(() => {
    let active = true;
    cmsRequest<{ settings: SiteSettings }>("/api/site-settings").then(({ settings }) => {
      if (!active) return;
      setSaved(settings);
      setDraft(settings);
      setLoadError("");
    }).catch((error) => { if (active) setLoadError(errorMessage(error)); });
    return () => { active = false; };
  }, [attempt]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft || !changed.length) return;
    setSaving(true);
    try {
      const { settings } = await cmsRequest<{ settings: SiteSettings }>("/api/site-settings", "PATCH", Object.fromEntries(changed.map((key) => [key, draft[key]])));
      setSaved(settings);
      setDraft(settings);
      onSaved();
    } catch (error) { onError(errorMessage(error)); } finally { setSaving(false); }
  }

  if (loadError) return <div className="admin-workspace"><div className="admin-list admin-table-panel admin-empty-state">
    <strong>No se pudieron cargar los ajustes del sitio.</strong><span>{loadError}</span>
    <button type="button" onClick={() => setAttempt((value) => value + 1)}>Reintentar</button>
  </div></div>;
  if (!draft) return <div className="admin-workspace"><p className="admin-list admin-table-panel" role="status">Cargando ajustes…</p></div>;

  const set = (key: SiteSettingKey, value: string) => setDraft({ ...draft, [key]: value });
  return <div className="admin-workspace">
    <form className="admin-form admin-site-form" onSubmit={submit}>
      <div><h2>Textos y contacto del sitio</h2><p>Los cambios se ven en el sitio en cuanto guardas. Un campo vacío vuelve a su texto original.</p></div>
      {groups.map(({ title, keys }) => <fieldset key={title}>
        <legend>{title}</legend>
        {keys.map((key) => {
          const { label, kind, limit, fallback, hint } = SITE_SETTING_FIELDS[key];
          const props = { id: `setting-${key}`, maxLength: limit, value: draft[key], placeholder: fallback };
          return <div className={kind === "textarea" ? "admin-setting wide" : "admin-setting"} key={key}>
            <label htmlFor={props.id}>{label}{hint && <> <span className="admin-field-hint">{hint}</span></>}</label>
            {kind === "textarea"
              ? <textarea {...props} onChange={(event) => set(key, event.target.value)} />
              : <input {...props} type={kind} onChange={(event) => set(key, event.target.value)} />}
            {draft[key] !== fallback && <button type="button" className="admin-text-button" onClick={() => set(key, fallback)}>Usar el texto original</button>}
          </div>;
        })}
      </fieldset>)}
      <div className="admin-editor-actions">
        <p className="admin-editor-state">{changed.length ? (changed.length === 1 ? "1 cambio sin guardar" : `${changed.length} cambios sin guardar`) : "Todo guardado"}</p>
        {changed.length > 0 && <button type="button" className="admin-secondary-button" onClick={() => setDraft(saved)}>Descartar</button>}
        <button type="submit" className="admin-submit" disabled={saving || !changed.length}>{saving ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </form>
  </div>;
}
