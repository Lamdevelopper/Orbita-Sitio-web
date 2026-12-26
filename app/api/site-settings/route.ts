import { isEditor, readJsonObject, routeError } from "../../../lib/api";
import { adminGuard } from "../../../lib/newsletter-service";
import { readSiteSettings, saveSiteSettings } from "../../../lib/site-settings";
import { parseSiteSettingsInput } from "../../../lib/site-settings-model";

export async function GET(request: Request) {
  if (!isEditor(request)) return Response.json({ error: "No autorizado" }, { status: 401 });
  try { return Response.json({ settings: await readSiteSettings() }); }
  catch (error) { return routeError(error); }
}

export async function PATCH(request: Request) {
  const denied = adminGuard(request);
  if (denied) return denied;
  try {
    const parsed = parseSiteSettingsInput(await readJsonObject(request));
    if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
    return Response.json({ settings: await saveSiteSettings(parsed.changes) });
  } catch (error) { return routeError(error); }
}
