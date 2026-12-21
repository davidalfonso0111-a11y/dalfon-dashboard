import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Lead } from "./logic";

const COLUMNS = "id, source, name, email, company, phone, kind, budget, timing, message, details, status, note, created_at";

/** Alle aanvragen van de landingspage, nieuwste eerst. Faalt zichtbaar, nooit stil. */
export async function loadAanvragen(): Promise<LoadResult<Lead[]>> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leads")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("Leads laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as Lead[] };
}

/** Aantal nieuwe aanvragen voor het getal in het menu. Bij een fout (bv. tabel nog niet aangemaakt): geen getal. */
export async function loadAanvragenCount(): Promise<number> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "new");
  return error ? 0 : (count ?? 0);
}
