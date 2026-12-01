import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { InboxItem } from "./logic";

const COLUMNS =
  "id, kind, title, body, due_date, to_address, send_error, sent_at, status, processed_at, created_at";

/** Je AI-postvak. Faalt zichtbaar, nooit stil. */
export async function loadInbox(): Promise<LoadResult<InboxItem[]>> {
  const user = await requireAdmin();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("ai_inbox")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    console.error("Postvak laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as InboxItem[] };
}

/** Aantal nieuwe voorstellen voor het getal in het menu. Bij een fout: geen getal. */
export async function loadInboxCount(): Promise<number> {
  const user = await requireAdmin();
  const supabase = await createClient();

  const { count, error } = await supabase
    .from("ai_inbox")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .in("status", ["new", "failed", "sending"]);

  return error ? 0 : (count ?? 0);
}
