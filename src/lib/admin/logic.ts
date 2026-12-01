import { z } from "zod";
import { parseFeatures, type Feature } from "@/lib/auth-rules";

/** Pure regels voor gebruikersbeheer, los van Supabase zodat ze getest kunnen worden. */

export const MIN_PASSWORD = 12;
export const MAX_PASSWORD = 200;
export const MAX_MANAGED_USERS = 25;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const userIdSchema = z.string().regex(UUID_RE, "Ongeldige gebruiker");

export const passwordSchema = z
  .string()
  .min(MIN_PASSWORD, `Kies minstens ${MIN_PASSWORD} tekens.`)
  .max(MAX_PASSWORD, `Maximaal ${MAX_PASSWORD} tekens.`);

export const createUserSchema = z.object({
  email: z.email("Vul een geldig e-mailadres in.").max(254, "E-mailadres is te lang."),
  password: passwordSchema,
});

/** Haalt de aangevinkte functies uit een formulier; onbekende waarden verdwijnen. */
export function featuresFromForm(formData: FormData): Feature[] {
  return parseFeatures(formData.getAll("features"));
}

/** Een willekeurig wachtwoord zonder verwarrende tekens (geen 0/O, 1/l/I). */
export function generatePassword(randomBytes: (n: number) => Uint8Array, length = 16): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const limit = 256 - (256 % alphabet.length);
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte >= limit) continue; // geen modulo-vooroordeel
      out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

export type ManagedUser = {
  id: string;
  email: string;
  createdAt: string | null;
  lastSignInAt: string | null;
  features: Feature[];
};
