import { and, count, eq, sql } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { newsletterCampaigns, subscribers } from "../../../../../db/schema";
import { routeError } from "../../../../../lib/api";
import { queueDeliveriesStatement } from "../../../../../lib/batch-statements";
import { renderNewsletter, UNSUBSCRIBE_PLACEHOLDER } from "../../../../../lib/newsletter-render";
import { adminGuard, campaignDto, editorEmail, getCampaign, getNewsletterSettings, parseCampaignContent, writeAudit } from "../../../../../lib/newsletter-service";

export async function POST(request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const denied = adminGuard(request);
  if (denied) return denied;
  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length > 160) return Response.json({ error: "Idempotency-Key es obligatorio" }, { status: 400 });
  try {
    const publicId = (await params).publicId;
    const campaign = await getCampaign(publicId);
    if (!campaign) return Response.json({ error: "Newsletter no encontrada" }, { status: 404 });
    if (campaign.idempotencyKey === idempotencyKey && campaign.status !== "draft") return Response.json({ ok: true, newsletter: campaignDto(campaign), idempotent: true });
    if (campaign.status !== "draft") return Response.json({ error: "El borrador ya fue encolado" }, { status: 409 });
    if (campaign.testedRevision !== campaign.revision) return Response.json({ error: "Prueba la última revisión antes de enviar" }, { status: 409 });
    const settings = await getNewsletterSettings();
    if (!settings.readyToSend) return Response.json({ error: "Configuración incompleta", missingConfiguration: settings.missingConfiguration }, { status: 409 });

    const db = getDb();
    const [{ active }] = await db.select({ active: count() }).from(subscribers).where(eq(subscribers.status, "active"));
    if (active === 0) return Response.json({ error: "No hay suscriptores activos" }, { status: 409 });
    const now = new Date();
    const viewUrl = `${settings.publicBaseUrl}/newsletter/${campaign.publicId}`;
    const snapshot = renderNewsletter(parseCampaignContent(campaign.content), settings, UNSUBSCRIBE_PLACEHOLDER, viewUrl);
    // INSERT ... SELECT keeps the statement at a handful of parameters. Listing
    // one row per subscriber hit D1's limit of 100 bound parameters at around
    // fifteen subscribers. Same batch as the status change: a failed queue
    // leaves neither orphan deliveries nor a campaign without recipients.
    const [, [queued]] = await db.batch([
      queueDeliveriesStatement(db, campaign.id, now),
      db.update(newsletterCampaigns).set({
        status: "queued",
        idempotencyKey,
        recipientCount: sql`(SELECT count(*) FROM newsletter_deliveries WHERE campaign_id = ${campaign.id})`,
        contentHtml: snapshot.html,
        contentText: snapshot.text,
        queuedAt: now,
        updatedAt: now,
      }).where(and(eq(newsletterCampaigns.id, campaign.id), eq(newsletterCampaigns.status, "draft"))).returning(),
    ]);
    if (!queued) return Response.json({ error: "El borrador ya fue encolado" }, { status: 409 });
    await writeAudit("newsletter.queued", "campaign", campaign.id, editorEmail(request), { recipientCount: queued.recipientCount, revision: campaign.revision });
    return Response.json({ ok: true, newsletter: campaignDto(queued) });
  } catch (error) { return routeError(error); }
}
