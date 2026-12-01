import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import { todayISO } from "@/lib/dates";
import { soonCutoff, sortCredentials, type Credential } from "./logic";

const COLUMNS = "id, name, purpose, location, expires_on, note";

export async function loadCredentials(): Promise<LoadResult<Credential[]>> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("credentials")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .limit(200);
  if (error) return { ok: false };
  return { ok: true, data: sortCredentials((data ?? []) as Credential[]) };
}

/** Aantal sleutels die verlopen zijn of binnen 14 dagen vervallen (voor het menu en Vandaag). */
export async function loadExpiringCount(): Promise<number> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("credentials")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .not("expires_on", "is", null)
    .lte("expires_on", soonCutoff(todayISO()));
  return error ? 0 : (count ?? 0);
}
