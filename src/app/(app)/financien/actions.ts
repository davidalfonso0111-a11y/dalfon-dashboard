"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { holdingFields, holdingId } from "@/lib/finance/schema";
import type { ActionResult } from "@/lib/result";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";

/**
 * Crypto-wijzigingen worden door een databasetrigger gelogd; hier vullen we de BTC-koers van
 * dit moment in, zodat de euro-waarde in de Boekhouding later niet meeschuift. Faalt stil:
 * zonder koers gebruikt de Boekhouding gewoon de koers van nu.
 */
async function stampCryptoPrice(user: { id: string }) {
  try {
    const price = await loadBtcPriceEur();
    if (price === null) return;
    const supabase = await createClient();
    await supabase
      .from("crypto_changes")
      .update({ price_eur: Math.round(price * 100) / 100 })
      .eq("user_id", user.id)
      .is("price_eur", null)
      .eq("is_start", false);
  } catch {
    // Tabel nog niet aangemaakt of koers niet bereikbaar: niets aan de hand.
  }
}

/** Financiën: alleen jouw eigen bezittingen. Gebruiker controleren → invoer valideren → alleen eigen rijen. */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function parse(formData: FormData) {
  return holdingFields.safeParse({
    kind: formData.get("kind") ?? "",
    name: formData.get("name") ?? "",
    amount: formData.get("amount") ?? "",
  });
}

export async function createHolding(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { error } = await supabase.from("holdings").insert({ user_id: user.id, ...parsed.data });
  if (error) return { ok: false, error: SAVE_FAILED };
  await stampCryptoPrice(user);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateHolding(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const id = holdingId.safeParse(formData.get("id"));
  const parsed = parse(formData);
  if (!id.success) return { ok: false, error: "Onbekend bezit." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("holdings")
    .update(parsed.data)
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  await stampCryptoPrice(user);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteHolding(id: string): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = holdingId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekend bezit." };

  const supabase = await createClient();
  const { error } = await supabase.from("holdings").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  await stampCryptoPrice(user);
  revalidatePath("/", "layout");
  return { ok: true };
}
