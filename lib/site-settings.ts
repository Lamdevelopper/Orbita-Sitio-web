import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { siteSettings } from "../db/schema";
import { logError } from "./log";
import { withTimeout } from "./resilience";
import { defaultSiteSettings, resolveSiteSettings, type SiteSettingKey, type SiteSettings } from "./site-settings-model";

/** Sin respaldo: el CMS debe ver el error en lugar de editar encima de valores de fábrica. */
export async function readSiteSettings(): Promise<SiteSettings> {
  return resolveSiteSettings(await getDb().select({ key: siteSettings.settingKey, value: siteSettings.value }).from(siteSettings));
}

/** Lectura pública: una consulta por render y valores de fábrica si D1 falla o falta la migración 0010. */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try { return await withTimeout(readSiteSettings(), "getSiteSettings"); }
  catch (error) { logError("getSiteSettings", error); return defaultSiteSettings; }
});

/** Escritura del CMS: falla de forma explícita si D1 no está disponible. */
export async function saveSiteSettings(changes: ReadonlyMap<SiteSettingKey, string | null>): Promise<SiteSettings> {
  const db = getDb();
  const updatedAt = new Date();
  const statements = [...changes].map(([settingKey, value]) => value === null
    ? db.delete(siteSettings).where(eq(siteSettings.settingKey, settingKey))
    : db.insert(siteSettings).values({ settingKey, value, updatedAt })
      .onConflictDoUpdate({ target: siteSettings.settingKey, set: { value, updatedAt } }));
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
  return readSiteSettings();
}
