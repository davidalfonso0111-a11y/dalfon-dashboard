import { z } from "zod";
import { CATEGORIES, PAID_WITH, SOURCES } from "./logic";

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

/** Een echte kalenderdatum "2026-11-15" (zoals een datumveld het geeft). */
export const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "Kies een datum.")
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Kies een bestaande datum.")
  .refine((v) => v >= "2000-01-01" && v <= "2100-12-31", "Kies een datum tussen 2000 en 2100.");

/** Leeg = geen project, anders een geldig id. */
const optionalProjectId = z
  .union([z.literal(""), z.uuid("Onbekend project.")])
  .transform((v) => (v === "" ? null : v));

export const ledgerFields = z.object({
  date: isoDate,
  amount,
  category: z.enum(CATEGORIES, { message: "Kies een categorie." }),
  source: z.enum(SOURCES, { message: "Kies een bron." }),
  projectId: optionalProjectId,
  client: z.string().trim().max(80, "Klant: maximaal 80 tekens.").transform((v) => v || null).default(null),
  paidWith: z.union([z.literal(""), z.enum(PAID_WITH)]).transform((v) => v || null).default(null),
  bankRef: z.string().max(200).transform((v) => v || null).default(null),
  description: z.string().trim().min(1, "Geef een omschrijving, bv. Topstep 100k.").max(120, "Maximaal 120 tekens."),
});

export const ledgerId = z.uuid("Onbekende regel.");
