"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { monthOf } from "@/lib/ledger/logic";
import { ledgerId } from "@/lib/ledger/schema";
import { loadBtcPrices } from "@/lib/finance/btc-price";
import { usdCentsToEur, usdToEurRate } from "@/lib/finance/rules";
import { payoutDescription, tradingPayoutFields } from "@/lib/trading/payouts";

/**
 * Propfirm-payouts. Elke payout wordt meteen een inkomst in de Boekhouding
 * (bron Trading, categorie Payouts), in euro, met het dollarbedrag erbij.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function refresh() {
  for (const path of ["/", "/trading", "/trading/payouts", "/boekhouding", "/financien"]) revalidatePath(path);
}

export async function addTradingPayout(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = tradingPayoutFields.safeParse({
    date: fd.get("date") ?? "",
    firm: fd.get("firm") ?? "",
    amountUsd: fd.get("amountUsd") ?? "",
    amountEur: fd.get("amountEur") ?? "",
    note: fd.get("note") ?? "",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  let eurCents = parsed.data.amountEur;
  if (eurCents === null) {
    const rate = usdToEurRate(await loadBtcPrices());
    if (rate === null) {
      return { ok: false, error: "De dollarkoers is nu niet beschikbaar. Vul het bedrag in euro zelf in." };
    }
    eurCents = usdCentsToEur(parsed.data.amountUsd, rate);
  }

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").insert({
    user_id: user.id,
    entry_date: parsed.data.date,
    entry_month: monthOf(parsed.data.date),
    amount_cents: eurCents,
    amount_usd_cents: parsed.data.amountUsd,
    category: "payout",
    source: "trading",
    description: payoutDescription(parsed.data.firm, parsed.data.note),
  });
  if (error) {
    console.error("Payout opslaan mislukt", { code: error.code });
    return { ok: false, error: SAVE_FAILED };
  }
  refresh();
  return { ok: true };
}

export async function deleteTradingPayout(id: string): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = ledgerId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende payout." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("ledger_entries")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("source", "trading")
    .eq("category", "payout");
  if (error) return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  refresh();
  return { ok: true };
}
