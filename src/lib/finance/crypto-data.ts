import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { CryptoChange } from "./auto";

/** Je crypto-wijzigingen (automatisch gelogd bij elke BTC-aanpassing). Faalt zichtbaar, nooit stil. */
export async function loadCryptoChanges(): Promise<LoadResult<CryptoChange[]>> {
  const user = await requireFeature("accounting");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crypto_changes")
    .select("id, holding_name, delta_sats, price_eur, is_start, changed_at")
    .eq("user_id", user.id)
    .order("changed_at", { ascending: false })
    .limit(2000);
  if (error) {
    console.error("Crypto-wijzigingen laden mislukt", { code: error.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: (data ?? []).map((r) => ({
      ...r,
      delta_sats: Number(r.delta_sats),
      price_eur: r.price_eur === null ? null : Number(r.price_eur),
    })) as CryptoChange[],
  };
}
