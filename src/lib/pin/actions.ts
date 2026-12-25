"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/* De database controleert zelf wie er vraagt (auth.uid + tweede stap), telt foute pogingen en bewaart alleen een hash. */

export type PinState = { error?: string; ok?: string };
const pin = z.string().regex(/^\d{4,6}$/);
const MESSAGE: Record<string, string> = {
  fout: "Die code klopt niet.",
  geblokkeerd: "Te vaak fout. Probeer het over een kwartier opnieuw.",
  "opnieuw-inloggen": "Log eerst uit en weer in met je wachtwoord. Tik daarna binnen 5 minuten opnieuw op Code vergeten.",
};
const FAILED = "Dat lukt nu niet. Probeer het later opnieuw.";

export async function unlock(_prev: PinState, formData: FormData): Promise<PinState> {
  const input = pin.safeParse(formData.get("pin"));
  if (!input.success) return { error: "Vul 4 tot 6 cijfers in." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pin_openen", { p_pin: input.data });
  if (error) return { error: FAILED };
  return data === "ok" ? { ok: "open" } : { error: MESSAGE[String(data)] ?? FAILED };
}

export async function lockApp(): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("pin_sluiten");
}

export async function forgotPin(): Promise<PinState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pin_uitzetten", { p_pin: null });
  if (error) return { error: FAILED };
  if (data !== "ok") return { error: MESSAGE[String(data)] ?? FAILED };
  redirect("/instellingen");
}

export async function savePin(_prev: PinState, formData: FormData): Promise<PinState> {
  const input = pin.safeParse(formData.get("pin"));
  if (!input.success) return { error: "Kies 4 tot 6 cijfers." };
  if (input.data !== formData.get("again")) return { error: "De twee codes zijn niet gelijk." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("pin_instellen", { p_pin: input.data });
  if (error) return { error: FAILED };
  revalidatePath("/", "layout");
  return { ok: "De pincode staat aan." };
}

export async function removePin(_prev: PinState, formData: FormData): Promise<PinState> {
  const input = pin.safeParse(formData.get("pin"));
  if (!input.success) return { error: "Vul je huidige code in." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pin_uitzetten", { p_pin: input.data });
  if (error) return { error: FAILED };
  if (data !== "ok") return { error: MESSAGE[String(data)] ?? FAILED };
  revalidatePath("/", "layout");
  return { ok: "De pincode staat uit." };
}
