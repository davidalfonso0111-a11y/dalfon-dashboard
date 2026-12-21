import { allowedUserId } from "@/lib/env";
import { forwardLeadToN8n } from "@/lib/digital/lead-webhook";
import { createClient } from "@/lib/supabase/server";
import { leadSchema, looksLikeSpam } from "@/lib/aanvragen/schema";

/**
 * POST /api/lead: een nieuwe lead van de DALFON-homepage (contactformulier of DALFON AI).
 * Publiek, zonder login. Bewaart in Supabase (tabel leads, alleen toevoegen) en/of stuurt door naar
 * N8N_WEBHOOK_URL. Gelukt zodra minstens één van de twee lukt. De ontvanger is altijd ALLOWED_USER_ID.
 */

const FAILED = "Je aanvraag kon niet worden verstuurd. Probeer het later opnieuw of mail naar dalfondigital@gmail.com.";
const MAX_BODY = 16_000;

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) return Response.json({ ok: false, error: FAILED }, { status: 413 });

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("geen object");
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: FAILED }, { status: 400 });
  }

  // Bots: doe alsof het gelukt is, zodat ze niet blijven proberen.
  if (looksLikeSpam(body.website, body.started)) return Response.json({ ok: true });

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return Response.json(
      { ok: false, error: issue?.message ?? FAILED, field: issue?.path[0]?.toString() },
      { status: 422 },
    );
  }
  const lead = parsed.data;

  const owner = allowedUserId();
  const [saved, forwarded] = await Promise.all([
    owner ? saveLead(owner, lead) : Promise.resolve(false),
    forwardLeadToN8n(lead),
  ]);

  if (!saved && !forwarded) return Response.json({ ok: false, error: FAILED }, { status: 502 });
  return Response.json({ ok: true });
}

async function saveLead(owner: string, lead: ReturnType<typeof leadSchema.parse>): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("leads").insert({ ...lead, user_id: owner, status: "new" });
    if (error) console.error("Lead opslaan mislukt", { code: error.code });
    return !error;
  } catch {
    console.error("Lead opslaan mislukt");
    return false;
  }
}
