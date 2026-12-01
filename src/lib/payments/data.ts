import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Payment } from "./logic";

const COLUMNS = "id, name, amount_cents, due_date, repeat, anchor_day, paid_at, created_at";

/** Alle betalingen van jou. Faalt zichtbaar, nooit stil. */
export async function loadPayments(): Promise<LoadResult<Payment[]>> {
  const user = await requireFeature("payments");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("payments")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("due_date", { ascending: true })
    .limit(1000);

  if (error) {
    console.error("Betalingen laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as Payment[] };
}
