import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Mail } from "./logic";

const COLUMNS =
  "id, message_id, received_at, from_name, from_address, reply_to, subject, body, category, urgency, summary, action, sorted, status, processed_at";

/** Je gesorteerde mails, nieuwste eerst. Faalt zichtbaar, nooit stil. */
export async function loadMails(): Promise<LoadResult<Mail[]>> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mails")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("received_at", { ascending: false })
    .limit(300);
  if (error) {
    console.error("Mails laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as Mail[] };
}

/** Open mails die aandacht vragen (niet "kan wachten"), voor het getal in het menu. Bij een fout: geen getal. */
export async function loadMailCount(): Promise<number> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("mails")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "new")
    .in("urgency", ["dringend", "normaal"]);
  return error ? 0 : (count ?? 0);
}
