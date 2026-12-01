import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Holding } from "./logic";

const COLUMNS = "id, kind, name, amount_cents, amount_sats, updated_at";

/** Al jouw bezittingen (rekeningen, BTC, overig). Faalt zichtbaar, nooit stil. */
export async function loadHoldings(): Promise<LoadResult<Holding[]>> {
  const user = await requireFeature("accounting");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("holdings")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("kind")
    .order("name")
    .limit(200);
  if (error) {
    console.error("Bezittingen laden mislukt", { code: error.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: (data ?? []).map((r) => ({
      ...r,
      amount_cents: r.amount_cents === null ? null : Number(r.amount_cents),
      amount_sats: r.amount_sats === null ? null : Number(r.amount_sats),
    })) as Holding[],
  };
}
