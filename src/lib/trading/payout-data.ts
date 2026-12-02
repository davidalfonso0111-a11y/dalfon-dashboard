import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Payout } from "./payouts";

/** Je propfirm-payouts (Boekhouding, bron Trading, categorie Payouts), nieuwste eerst. */
export async function loadTradingPayouts(): Promise<LoadResult<Payout[]>> {
  const user = await requireFeature("trading");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ledger_entries")
    .select("id, entry_date, amount_cents, amount_usd_cents, description, created_at")
    .eq("user_id", user.id)
    .eq("source", "trading")
    .eq("category", "payout")
    .order("entry_date", { ascending: false })
    .limit(500);
  if (error) {
    console.error("Payouts laden mislukt", { code: error.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: (data ?? []).map((r) => ({
      ...r,
      amount_cents: Number(r.amount_cents),
      amount_usd_cents: r.amount_usd_cents == null ? null : Number(r.amount_usd_cents),
    })) as Payout[],
  };
}
