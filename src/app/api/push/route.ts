import { z } from "zod";
import { sendQueuedPush } from "@/lib/push/send";

/**
 * POST /api/push: de database tikt dit adres aan als er een melding klaarstaat. Publiek, zonder login:
 * het willekeurige ID is de sleutel en werkt één keer. Zonder geldig ID gebeurt er niets.
 */

export const maxDuration = 30;

const bodySchema = z.object({ id: z.uuid() });

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 200) return new Response(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return new Response(null, { status: 400 });

  await sendQueuedPush(parsed.data.id);
  // Altijd hetzelfde antwoord, zodat je niet kunt zien of een ID bestaat.
  return new Response(null, { status: 204 });
}
