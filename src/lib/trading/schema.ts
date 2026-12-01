import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

const MAX_CENTS = 1_000_000_000; // $ 10.000.000

/**
 * "120,50", "+120.5", "-45", "−45", "$ 12" → USD-cent. Maximaal twee decimalen.
 * Geen duizendtalscheiding: schrijf 1250 in plaats van 1.250.
 */
export function parsePnlToCents(input: string): number | "invalid" {
  const value = input
    .trim()
    .replace(/−/g, "-")
    .replace(/\$/g, "")
    .replace(/\s/g, "");
  if (!/^[+-]?\d{1,7}([.,]\d{1,2})?$/.test(value)) return "invalid";
  const cents = Math.round(Number(value.replace(",", ".")) * 100);
  if (Number.isNaN(cents) || Math.abs(cents) > MAX_CENTS) return "invalid";
  return cents === 0 ? 0 : cents; // geen -0
}

export const tradePnl = z.string().transform((value, ctx) => {
  const result = parsePnlToCents(value);
  if (result === "invalid") {
    ctx.addIssue({
      code: "custom",
      message: "Vul het resultaat in USD in, bv. 120,50 of -45.",
    });
    return z.NEVER;
  }
  return result;
});

export const tradeDate = z
  .string()
  .trim()
  .refine((v) => isValidISODate(v), "Kies een geldige datum.")
  .refine((v) => v >= "2000-01-01" && v <= "2100-12-31", "Kies een datum tussen 2000 en 2100.");

/** Leeg = geen notitie. */
export const tradeNote = z
  .string()
  .max(5000, "Maximaal 5000 tekens.")
  .transform((v) => {
    const t = v.trim();
    return t === "" ? null : t;
  });

export const tradeId = z.uuid();

/** Formulierkeuze: "be" = breakeven, al de rest = gewoon TP of SL volgens het teken (veilige standaard). */
export const tradeOutcomeChoice = z
  .string()
  .nullish()
  .transform((v) => (v === "be" ? ("be" as const) : ("normal" as const)));

export const createTradeSchema = z.object({
  date: tradeDate,
  pnl: tradePnl,
  note: tradeNote,
  outcome: tradeOutcomeChoice,
});
export const updateTradeSchema = z.object({
  id: tradeId,
  pnl: tradePnl,
  note: tradeNote,
  outcome: tradeOutcomeChoice,
});
export const tradeOutcomeSchema = z.object({ id: tradeId, outcome: z.enum(["normal", "be"]) });
