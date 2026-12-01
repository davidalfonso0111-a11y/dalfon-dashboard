import { z } from "zod";
import { HOLDING_KINDS, parseBtcAmount } from "./logic";

const MAX_CENTS = 10_000_000_000; // € 100 miljoen

/** "12.345,67", "-50", "1234.5" → eurocent (mag negatief, bv. een kredietkaart). */
export function parseBalance(input: string): number | "invalid" {
  const value = input.trim().replace(/€/g, "").replace(/\s/g, "").replace(/^−/, "-");
  // Duizendtallen met punt toelaten als er ook een komma staat: "12.345,67".
  const normalized = /,\d{1,2}$/.test(value) ? value.replace(/\./g, "") : value;
  const match = /^(-?)(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(normalized);
  if (!match) return "invalid";
  const cents = Number(match[2]) * 100 + Number((match[3] ?? "0").padEnd(2, "0"));
  if (cents > MAX_CENTS) return "invalid";
  return match[1] === "-" ? -cents : cents;
}

export const holdingFields = z
  .object({
    kind: z.enum(HOLDING_KINDS, { message: "Kies een soort." }),
    name: z.string().trim().min(1, "Geef een naam, bv. Wise of Ledger-wallet.").max(60, "Maximaal 60 tekens."),
    amount: z.string().trim().min(1, "Vul een bedrag in."),
  })
  .transform((v, ctx) => {
    if (v.kind === "btc") {
      const sats = parseBtcAmount(v.amount);
      if (sats === "invalid") {
        ctx.addIssue({ code: "custom", message: "Vul een hoeveelheid BTC in zoals 0,0523." });
        return z.NEVER;
      }
      return { kind: v.kind, name: v.name, amount_sats: sats, amount_cents: null };
    }
    const cents = parseBalance(v.amount);
    if (cents === "invalid") {
      ctx.addIssue({ code: "custom", message: "Vul een saldo in euro in zoals 1250,50." });
      return z.NEVER;
    }
    return { kind: v.kind, name: v.name, amount_cents: cents, amount_sats: null };
  });

export const holdingId = z.uuid("Onbekend bezit.");
