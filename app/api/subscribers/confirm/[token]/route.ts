import { plainPage } from "../../../../../lib/plain-page";
import { confirmSubscriber } from "../../../../../lib/newsletter-service";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try { await confirmSubscriber((await params).token); } catch { /* Generic page prevents enumeration. */ }
  return plainPage("Suscripción confirmada", "Ya puedes cerrar esta ventana.");
}
