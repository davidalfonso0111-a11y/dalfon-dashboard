"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { aanvraagId, setNoteSchema, setStatusSchema } from "@/lib/aanvragen/schema";

/** Wat jij met een aanvraag doet: status, eigen notitie, verwijderen. Alleen de superadmin, alleen eigen rijen. */

const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/aanvragen");
}

export async function setAanvraagStatus(id: string, status: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = setStatusSchema.safeParse({ id, status });
  if (!parsed.success) return { ok: false, error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("aanvragen")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: FAILED };
  refresh();
  return { ok: true };
}

export async function setAanvraagNote(id: string, note: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = setNoteSchema.safeParse({ id, note });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? FAILED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("aanvragen")
    .update({ note: parsed.data.note })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: FAILED };
  refresh();
  return { ok: true };
}

export async function deleteAanvraag(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = aanvraagId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase.from("aanvragen").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: FAILED };
  refresh();
  return { ok: true };
}
