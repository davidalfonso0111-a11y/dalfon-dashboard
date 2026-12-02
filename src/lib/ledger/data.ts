import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { LedgerEntry } from "./logic";

const COLUMNS =
  "id, entry_month, entry_date, amount_cents, amount_usd_cents, category, source, project_id, project_name, description, created_at";

/** Alle boekhoudregels van jou. Faalt zichtbaar, nooit stil. */
export async function loadLedger(): Promise<LoadResult<LedgerEntry[]>> {
  const user = await requireFeature("accounting");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ledger_entries")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("entry_date", { ascending: false })
    .limit(2000);
  if (error) {
    console.error("Boekhouding laden mislukt", { code: error.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: (data ?? []).map((r) => ({
      ...r,
      amount_cents: Number(r.amount_cents),
      amount_usd_cents: r.amount_usd_cents == null ? null : Number(r.amount_usd_cents),
    })) as LedgerEntry[],
  };
}
