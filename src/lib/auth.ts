import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { allowedUserId } from "@/lib/env";
import { FEATURES, canUse, isAllowedUser, parseFeatures, type Feature } from "@/lib/auth-rules";

export type AuthorizedUser = {
  id: string;
  email: string | null;
  /** De superadmin (ALLOWED_USER_ID): alle functies plus postvak, n8n, GitHub en gebruikersbeheer. */
  isAdmin: boolean;
  features: Feature[];
};

type Resolved =
  | { state: "anon" }
  | { state: "denied" }
  /** Wachtwoord klopt, maar de code van de tweede stap ontbreekt nog. */
  | { state: "mfa" }
  /** Ingelogd, maar de app is op slot tot de pincode is ingegeven. */
  | { state: "pin" }
  | { state: "ok"; user: AuthorizedUser };

/**
 * Data Access Layer: de enige plek die bepaalt of iemand toegang heeft en waartoe.
 * getUser() controleert de sessie bij de Supabase Auth-server zelf (niet alleen de cookie),
 * dus een ingetrokken of verwijderd account werkt meteen niet meer.
 * Toegang = de superadmin, of een rij in user_access (die je alleen kunt LEZEN als die van jou is).
 */
const resolve = cache(async (): Promise<Resolved> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { state: "anon" };

  // Heeft dit account tweestapsverificatie, dan telt de sessie pas na de code (niveau aal2).
  if (data.user.factors?.some((f) => f.status === "verified")) {
    const claims = await supabase.auth.getClaims();
    if (claims.data?.claims.aal !== "aal2") return { state: "mfa" };
  }

  const pin = await supabase.rpc("pin_status");
  // PGRST202 = de functie bestaat nog niet (migratie niet toegepast). Elke andere fout: op slot.
  const locked = pin.error ? pin.error.code !== "PGRST202" : pin.data === "dicht";

  const base = { id: data.user.id, email: data.user.email ?? null };
  if (isAllowedUser(data.user.id, allowedUserId())) {
    return locked ? { state: "pin" } : { state: "ok", user: { ...base, isAdmin: true, features: [...FEATURES] } };
  }

  const access = await supabase
    .from("user_access")
    .select("features")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (access.error || !access.data) return { state: "denied" };
  if (locked) return { state: "pin" };
  return { state: "ok", user: { ...base, isAdmin: false, features: parseFeatures(access.data.features) } };
});

export const getAuthorizedUser = cache(async (): Promise<AuthorizedUser | null> => {
  const resolved = await resolve();
  return resolved.state === "ok" ? resolved.user : null;
});

/** Gebruik in elke pagina, actie en datafunctie. Stuurt door als het niet klopt. */
export async function requireUser(): Promise<AuthorizedUser> {
  const resolved = await resolve();
  if (resolved.state === "anon") redirect("/login");
  if (resolved.state === "denied") redirect("/geen-toegang");
  if (resolved.state === "mfa") redirect("/tweestaps");
  if (resolved.state === "pin") redirect("/pincode");
  return resolved.user;
}

/** Zoals requireUser, maar ook de functie moet voor deze gebruiker aan staan. */
export async function requireFeature(feature: Feature): Promise<AuthorizedUser> {
  const user = await requireUser();
  if (!canUse(user, feature)) redirect("/");
  return user;
}

/** Alleen de superadmin. Anderen krijgen "niet gevonden", alsof de pagina niet bestaat. */
export async function requireAdmin(): Promise<AuthorizedUser> {
  const user = await requireUser();
  if (!user.isAdmin) notFound();
  return user;
}

/** Wacht deze sessie nog op de code van de tweede stap? */
export async function mfaPending(): Promise<boolean> {
  return (await resolve()).state === "mfa";
}

/** Staat de app op slot? Voor het pincodescherm zelf. */
export async function pinPending(): Promise<boolean> {
  return (await resolve()).state === "pin";
}
