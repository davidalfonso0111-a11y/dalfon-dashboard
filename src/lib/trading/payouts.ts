/** Propfirm-payouts: pure regels (testbaar). Ze staan in de Boekhouding als bron Trading, categorie Payouts. */
import { z } from "zod";
import { parseBalance } from "@/lib/finance/schema";
import { isoDate } from "@/lib/ledger/schema";
import type { LedgerEntry } from "@/lib/ledger/logic";

export type Payout = Pick<LedgerEntry, "id" | "entry_date" | "amount_cents" | "amount_usd_cents" | "description" | "created_at">;

function positiveCents(label: string, example: string) {
  return z.string().transform((value, ctx) => {
    const cents = parseBalance(value);
    if (cents === "invalid" || cents <= 0) {
      ctx.addIssue({ code: "custom", message: `Vul het bedrag in ${label} in, bv. ${example}.` });
      return z.NEVER;
    }
    return cents;
  });
}

export const tradingPayoutFields = z.object({
  date: isoDate,
  firm: z.string().trim().min(1, "Van welke propfirm? Bv. Topstep.").max(60, "Maximaal 60 tekens."),
  amountUsd: positiveCents("dollar", "1250"),
  /** Leeg = omrekenen met de koers van vandaag. Ingevuld = wat er echt op je rekening kwam. */
  amountEur: z.union([z.literal(""), positiveCents("euro", "1150,40")]).transform((v) => (v === "" ? null : v)),
  note: z.string().trim().max(50, "Notitie: maximaal 50 tekens."),
});

/** Omschrijving in de Boekhouding: "Topstep payout" of "Topstep payout · 2e van de maand". */
export function payoutDescription(firm: string, note: string): string {
  return note ? `${firm} payout · ${note}` : `${firm} payout`;
}

export type PayoutStats = {
  count: number;
  usdTotal: number;
  eurTotal: number;
  usdThisYear: number;
  eurThisYear: number;
  largestUsd: number;
};

export function payoutStats(payouts: Payout[], today: string): PayoutStats {
  const year = today.slice(0, 4);
  const stats: PayoutStats = { count: 0, usdTotal: 0, eurTotal: 0, usdThisYear: 0, eurThisYear: 0, largestUsd: 0 };
  for (const p of payouts) {
    const usd = p.amount_usd_cents ?? 0;
    stats.count++;
    stats.usdTotal += usd;
    stats.eurTotal += p.amount_cents;
    stats.largestUsd = Math.max(stats.largestUsd, usd);
    if (p.entry_date.startsWith(year)) {
      stats.usdThisYear += usd;
      stats.eurThisYear += p.amount_cents;
    }
  }
  return stats;
}

/** "Topstep payout · notitie" → firma bovenaan de lijst. */
export function firmOf(description: string): string {
  return description.replace(/ payout( · .*)?$/, "");
}

/** "$1.250,00" zonder plusteken. */
export function formatDollar(cents: number): string {
  const body = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
  return `$${body}`;
}
