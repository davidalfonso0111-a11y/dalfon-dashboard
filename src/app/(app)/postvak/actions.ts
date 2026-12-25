"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { inboxId } from "@/lib/ai-inbox/schema";

/** Afvinken en opruimen van de kopie in het dashboard. De mail in Gmail verandert hier nooit door. */

const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

export async function setMailDone(id: string, done: boolean): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success || typeof done !== "boolean") return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mails")
    .update({ status: done ? "done" : "new", processed_at: done ? new Date().toISOString() : null })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  revalidatePath("/postvak");
  return { ok: true };
}

export async function deleteMail(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mails")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("status", "done")
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  revalidatePath("/postvak");
  return { ok: true };
}
