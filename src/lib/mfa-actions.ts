"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type MfaResult = { ok: true } | { ok: false; error: string };
const code = z.string().transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^\d{6}$/));
const WRONG = "Die code klopt niet. Controleer de tijd op je telefoon en probeer de nieuwste code.";

/** Staat tweestaps aan? Geeft het nummer van de gekoppelde app. */
export async function mfaFactor(): Promise<string | null> {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  return data?.totp[0]?.id ?? null;
}

export async function startMfa(): Promise<{ ok: true; factorId: string; qr: string; secret: string } | { ok: false; error: string }> {
  await requireUser();
  const supabase = await createClient();
  // Een eerder afgebroken poging opruimen, anders weigert Supabase een nieuwe.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Dashboard ${Date.now()}` });
  if (error) return { ok: false, error: "Instellen lukt nu niet. Probeer het later opnieuw." };
  return { ok: true, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmMfa(factorId: string, input: string): Promise<MfaResult> {
  await requireUser();
  const parsed = code.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Vul de 6 cijfers in." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: parsed.data });
  if (error) return { ok: false, error: WRONG };
  revalidatePath("/instellingen");
  return { ok: true };
}

export async function disableMfa(): Promise<MfaResult> {
  // requireUser stuurt een sessie zonder code weg, dus uitzetten kan alleen na de tweede stap.
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  for (const f of data?.totp ?? []) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) return { ok: false, error: "Uitzetten lukt niet. Log opnieuw in en probeer het nog eens." };
  }
  revalidatePath("/instellingen");
  return { ok: true };
}

/** De tweede stap bij het inloggen. Werkt op de sessie van wie net zijn wachtwoord gaf. */
export async function verifyLoginCode(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const parsed = code.safeParse(String(formData.get("code") ?? ""));
  if (!parsed.success) return { error: "Vul de 6 cijfers in." };
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const factorId = data?.totp[0]?.id;
  if (!factorId) redirect("/login");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: parsed.data });
  if (error) return { error: error.status === 429 ? "Te veel pogingen. Wacht even." : WRONG };
  redirect("/");
}

export async function cancelLogin(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
