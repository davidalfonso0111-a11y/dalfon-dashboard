import { z } from "zod";
import { CATEGORIES, SOURCES } from "./logic";

const MAX_CENTS = 100_000_000; // € 1.000.000

/**
 * "-138,15", "+1640,95", "53.06", "€ -45" → eurocent met teken.
 * Negatief = uitgave, positief = inkomst. Nul en meer dan twee decimalen zijn ongeldig.
 */
export function parseSignedAmount(input: string): number | "invalid" {
  const value = input.trim().replace(/€/g, "").replace(/\s/g, "").replace(/^−/, "-");
  const match = /^([+-]?)(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match) return "invalid";
  const cents = Number(match[2]) * 100 + Number((match[3] ?? "0").padEnd(2, "0"));
  if (cents === 0 || cents > MAX_CENTS) return "invalid";
  return match[1] === "-" ? -cents : cents;
}

const amount = z.string().transform((value, ctx) => {
  const result = parseSignedAmount(value);
  if (result === "invalid") {
    ctx.addIssue({ code: "custom", message: "Vul een bedrag in zoals -138,15 (uitgave) of 1640,95 (inkomst)." });
    return z.NEVER;
  }
  return result;
});

/** "2026-11" (zoals een maandveld het geeft) → "2026-11-01". */
const month = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Kies een maand.")
  .refine((v) => v >= "2000-01" && v <= "2100-12", "Kies een maand tussen 2000 en 2100.")
  .transform((v) => `${v}-01`);

export const ledgerFields = z.object({
  month,
  amount,
  category: z.enum(CATEGORIES, { message: "Kies een categorie." }),
  source: z.enum(SOURCES, { message: "Kies een bron." }),
  description: z.string().trim().min(1, "Geef een omschrijving, bv. Topstep 100k.").max(120, "Maximaal 120 tekens."),
});

export const ledgerId = z.uuid("Onbekende regel.");
