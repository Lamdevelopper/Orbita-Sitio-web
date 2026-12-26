import { plainPage } from "../../../../../lib/plain-page";
import { unsubscribeSubscriber } from "../../../../../lib/newsletter-service";

async function unsubscribe(params: Promise<{ token: string }>) {
  try { await unsubscribeSubscriber((await params).token); } catch { /* Generic page prevents enumeration. */ }
  return plainPage("Suscripción anulada", "No recibirás nuevos mensajes de esta lista.");
}

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) { return unsubscribe(params); }
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) { return unsubscribe(params); }
