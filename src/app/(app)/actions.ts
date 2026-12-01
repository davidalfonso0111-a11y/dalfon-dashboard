"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type PasswordState = { error?: string; done?: boolean };

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(12, "Kies minstens 12 tekens.")
      .max(200, "Maximaal 200 tekens."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: "De twee wachtwoorden zijn niet gelijk.",
  });

export async function setPassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  await requireUser();

  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ongeldig wachtwoord." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      error:
        "Het wachtwoord kon niet worden opgeslagen. Kies een ander wachtwoord of probeer het opnieuw.",
    };
  }
  return { done: true };
}
