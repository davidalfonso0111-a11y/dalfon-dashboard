"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ledgerFields, ledgerId } from "@/lib/ledger/schema";
import { monthOf, normalizeCategory } from "@/lib/ledger/logic";
import type { ActionResult } from "@/lib/result";

/** Boekhouding: alleen jouw eigen regels. Gebruiker controleren → invoer valideren → alleen eigen rijen. */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function refresh() {
  for (const path of ["/", "/boekhouding", "/financien", "/projecten", "/clipping", "/trading/payouts"]) revalidatePath(path);
}

function parse(formData: FormData) {
  return ledgerFields.safeParse({
    date: formData.get("date") ?? "",
    amount: formData.get("amount") ?? "",
    category: formData.get("category") ?? "",
    source: formData.get("source") ?? "trading",
    projectId: formData.get("projectId") ?? "",
    description: formData.get("description") ?? "",
  });
}

function row(data: ReturnType<typeof parse> & { success: true }) {
  return {
    entry_month: monthOf(data.data.date),
    entry_date: data.data.date,
    project_id: data.data.projectId,
    amount_cents: data.data.amount,
    // Inkomsten krijgen de naam van hun bron: "Payouts" alleen bij trading.
    category: normalizeCategory(data.data.category, data.data.source, data.data.amount),
    source: data.data.source,
    description: data.data.description,
  };
}

export async function createLedgerEntry(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").insert({ user_id: user.id, ...row(parsed) });
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function updateLedgerEntry(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const id = ledgerId.safeParse(formData.get("id"));
  const parsed = parse(formData);
  if (!id.success) return { ok: false, error: "Onbekende regel." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ledger_entries")
    .update(row(parsed))
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function deleteLedgerEntry(id: string): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = ledgerId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende regel." };

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  refresh();
  return { ok: true };
}
