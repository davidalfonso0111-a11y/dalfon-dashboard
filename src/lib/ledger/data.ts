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
  const query = (columns: string) =>
    supabase.from("ledger_entries").select(columns).eq("user_id", user.id).order("entry_date", { ascending: false }).limit(2000);
  let { data, error } = await query(`${COLUMNS}, client, paid_with, bank_ref`);
  // 42703 = de nieuwe kolommen bestaan nog niet (SQL nog niet uitgevoerd): toon de bestaande boekhouding.
  if (error?.code === "42703") ({ data, error } = await query(COLUMNS));
  if (error) {
    console.error("Boekhouding laden mislukt", { code: error.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: ((data ?? []) as unknown as LedgerEntry[]).map((r) => ({
      ...r,
      amount_cents: Number(r.amount_cents),
      amount_usd_cents: r.amount_usd_cents == null ? null : Number(r.amount_usd_cents),
    })),
  };
}
