import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Aanvraag } from "./logic";

const COLUMNS = "id, name, email, company, phone, kind, budget, timing, description, status, note, created_at";

/** Alle aanvragen van de landingspage, nieuwste eerst. Faalt zichtbaar, nooit stil. */
export async function loadAanvragen(): Promise<LoadResult<Aanvraag[]>> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("aanvragen")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("Aanvragen laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as Aanvraag[] };
}

/** Aantal nieuwe aanvragen voor het getal in het menu. Bij een fout (bv. tabel nog niet aangemaakt): geen getal. */
export async function loadAanvragenCount(): Promise<number> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("aanvragen")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "new");
  return error ? 0 : (count ?? 0);
}
