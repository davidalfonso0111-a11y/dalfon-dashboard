"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { allowedUserId, siteUrl } from "@/lib/env";
import { isAllowedUser } from "@/lib/auth-rules";

export type FormState = { error?: string; message?: string };

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

const GENERIC_LOGIN_ERROR = "E-mailadres of wachtwoord klopt niet.";

export async function signIn(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: GENERIC_LOGIN_ERROR };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Supabase beperkt zelf het aantal pogingen; geef dat netjes door.
    if (error.status === 429) {
      return { error: "Te veel pogingen. Wacht even en probeer opnieuw." };
    }
    return { error: GENERIC_LOGIN_ERROR };
  }

  let hasAccess = isAllowedUser(data.user?.id, allowedUserId());
  if (!hasAccess && data.user) {
    const access = await supabase.from("user_access").select("user_id").eq("user_id", data.user.id).maybeSingle();
    hasAccess = !access.error && Boolean(access.data);
  }
  if (!hasAccess) {
    // Geldig account, maar zonder toegang: meteen weer uitloggen.
    await supabase.auth.signOut();
    return { error: GENERIC_LOGIN_ERROR };
  }

  redirect("/");
}

const resetSchema = z.object({ email: z.email().max(254) });

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const done: FormState = {
    message:
      "Als dit adres bij een account hoort, staat er binnen enkele minuten een link in je mailbox.",
  };

  const parsed = resetSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Vul een geldig e-mailadres in." };

  const supabase = await createClient();
  // Altijd hetzelfde antwoord, of het adres nu bestaat of niet.
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/wachtwoord-instellen`,
  });
  return done;
}
