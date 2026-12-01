"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { credentialFields, credentialId } from "@/lib/credentials/schema";
import type { ActionResult } from "@/lib/result";

const SAVE_FAILED = "Opslaan is niet gelukt. Probeer het opnieuw.";

function fields(formData: FormData) {
  return credentialFields.safeParse({
    name: formData.get("name") ?? "",
    purpose: formData.get("purpose") ?? "",
    location: formData.get("location") ?? "",
    expires_on: formData.get("expires_on") ?? "",
    note: formData.get("note") ?? "",
  });
}

function refresh() {
  revalidatePath("/tokens");
  revalidatePath("/", "layout");
}

export async function createCredential(formData: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = fields(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { error } = await supabase.from("credentials").insert({ user_id: user.id, ...parsed.data });
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function updateCredential(formData: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const id = credentialId.safeParse(formData.get("id"));
  const parsed = fields(formData);
  if (!id.success) return { ok: false, error: "Onbekende sleutel." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("credentials")
    .update(parsed.data)
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function deleteCredential(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = credentialId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende sleutel." };

  const supabase = await createClient();
  const { error } = await supabase.from("credentials").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Verwijderen is niet gelukt." };
  refresh();
  return { ok: true };
}
