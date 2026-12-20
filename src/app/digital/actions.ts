"use server";

import { revalidatePath } from "next/cache";
import { allowedUserId } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { aanvraagSchema, looksLikeSpam } from "@/lib/aanvragen/schema";

/**
 * De enige publieke schrijfactie van de app: een bezoeker van de landingspage dient een aanvraag in.
 * Geen login nodig. De database laat bezoekers alleen een NIEUWE aanvraag toevoegen (nooit lezen of
 * wijzigen). De ontvanger is altijd de superadmin uit ALLOWED_USER_ID, nooit iets uit het formulier.
 */

export type AanvraagState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; error: string; field?: string };

const FAILED = "Je aanvraag kon niet worden verstuurd. Probeer het later opnieuw.";

export async function submitAanvraag(_prev: AanvraagState, formData: FormData): Promise<AanvraagState> {
  // Bots: doe alsof het gelukt is, zodat ze niet gaan proberen tot het lukt.
  if (looksLikeSpam(formData.get("website"), formData.get("started"))) return { status: "sent" };

  const parsed = aanvraagSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    company: formData.get("company") ?? "",
    phone: formData.get("phone") ?? "",
    kind: formData.get("kind") ?? "",
    budget: formData.get("budget") ?? "",
    timing: formData.get("timing") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { status: "error", error: issue?.message ?? FAILED, field: issue?.path[0]?.toString() };
  }

  const owner = allowedUserId();
  if (!owner) {
    console.error("Aanvraag: ALLOWED_USER_ID ontbreekt");
    return { status: "error", error: FAILED };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("aanvragen").insert({ ...parsed.data, user_id: owner, status: "new" });
  if (error) {
    console.error("Aanvraag opslaan mislukt", { code: error.code });
    return { status: "error", error: FAILED };
  }

  revalidatePath("/aanvragen");
  return { status: "sent" };
}
