"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";

/** Eén wijziging van Eunice terugdraaien. De database controleert dat het jouw regel is. */
export async function undoChange(id: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isSafeInteger(id) || id < 1) return { ok: false, error: "Ongeldige regel." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("dashboard_herstel", { p_id: id });
  if (error) {
    console.error("Terugdraaien mislukt", { code: error.code });
    return { ok: false, error: "Terugdraaien lukt niet. Misschien is er intussen iets anders aan veranderd." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
