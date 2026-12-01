import { z } from "zod";
import { isValidISODate } from "@/lib/dates";
import { REPEATS } from "./logic";

export const paymentName = z
  .string()
  .trim()
  .min(1, "Geef de betaling een naam.")
  .max(80, "Maximaal 80 tekens.");

const MAX_CENTS = 100_000_000; // € 1.000.000

/**
 * "9,99", "9.99", "10" → eurocent. Leeg = geen bedrag (null).
 * Maximaal twee decimalen, nooit negatief.
 */
export function parseAmountToCents(input: string): number | null | "invalid" {
  const value = input.trim().replace(/^€\s*/, "").replace(/\s/g, "");
  if (value === "") return null;
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(value)) return "invalid";
  const cents = Math.round(Number(value.replace(",", ".")) * 100);
  return cents > MAX_CENTS ? "invalid" : cents;
}

export const paymentAmount = z.string().transform((value, ctx) => {
  const result = parseAmountToCents(value);
  if (result === "invalid") {
    ctx.addIssue({ code: "custom", message: "Vul een bedrag in zoals 9,99 (of laat het leeg)." });
    return z.NEVER;
  }
  return result;
});

export const paymentDate = z
  .string()
  .trim()
  .refine((v) => isValidISODate(v), "Kies een geldige datum.")
  .refine((v) => v >= "2000-01-01" && v <= "2100-12-31", "Kies een datum tussen 2000 en 2100.");

export const paymentRepeat = z.enum(REPEATS);
export const paymentId = z.uuid();

export const paymentFields = {
  name: paymentName,
  amount: paymentAmount,
  dueDate: paymentDate,
  repeat: paymentRepeat,
};

export const createPaymentSchema = z.object(paymentFields);
export const updatePaymentSchema = z.object({ id: paymentId, ...paymentFields });
export const paidSchema = z.object({ id: paymentId, paid: z.boolean() });
