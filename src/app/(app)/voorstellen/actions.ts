"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { inboxId } from "@/lib/ai-inbox/schema";
import { SENDING_STALE_MINUTES } from "@/lib/ai-inbox/logic";

/**
 * Goedkeuren gebeurt alleen in Telegram (Verstuur/Annuleer bij Eunice). Hier kun je een voorstel enkel weghalen.
 * Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 */

const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/voorstellen");
  revalidatePath("/");
}

export async function dismissInboxItem(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const staleBefore = new Date(Date.now() - SENDING_STALE_MINUTES * 60_000).toISOString();
  const { data, error } = await supabase
    .from("ai_inbox")
    .update({ status: "dismissed", processed_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .or(`status.in.(new,failed),and(status.eq.sending,processed_at.lt.${staleBefore})`)
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  refresh();
  return { ok: true };
}

export async function deleteInboxItem(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_inbox")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .in("status", ["accepted", "dismissed", "sent"])
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  refresh();
  return { ok: true };
}
