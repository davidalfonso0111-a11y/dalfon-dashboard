"use server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isPushEndpoint, subscriptionSchema, type PushDevice } from "@/lib/push/logic";
import type { ActionResult } from "@/lib/result";

/** Meldingen aan- en uitzetten voor het toestel waarop je dit doet. */

const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

export async function savePushDevice(device: PushDevice): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(device);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ user_id: user.id, ...parsed.data }, { onConflict: "user_id,endpoint" });
  if (error) console.error("Toestel bewaren mislukt", { code: error.code });
  return error ? { ok: false, error: FAILED } : { ok: true };
}

export async function removePushDevice(endpoint: string): Promise<ActionResult> {
  const user = await requireUser();
  if (typeof endpoint !== "string" || !isPushEndpoint(endpoint)) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("user_id", user.id);
  return error ? { ok: false, error: FAILED } : { ok: true };
}

/** Loopt via de database, precies zoals een echte melding. */
export async function sendTestPush(): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("test_push");
  if (error) console.error("Testmelding mislukt", { code: error.code });
  return error ? { ok: false, error: FAILED } : { ok: true };
}
