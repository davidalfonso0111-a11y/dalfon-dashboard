"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { holdingFields, holdingId } from "@/lib/finance/schema";
import type { ActionResult } from "@/lib/result";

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
  revalidatePath("/", "layout");
  return { ok: true };
}
